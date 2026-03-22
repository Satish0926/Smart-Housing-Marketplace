import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import EMICalculator from "../components/EMICalculator";
import EMISelector from "../components/EMISelector";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import { useAuth } from "../context/AuthContext";
import { applyEmi } from "../services/emiService";
import { buyProperty, getPropertyById } from "../services/propertyService";
import { searchProperties } from "../services/propertyService";
import { upsertVisitPlan } from "../services/visitPlanner";
import { resolveAssetUrl } from "../utils/assetUrl";
import { calculateTaxBreakdown, formatCurrency } from "../utils/formatters";
import { calculateEmi, getAiPurchaseRecommendation } from "../utils/propertyInsights";
import { sanitizeDigitsInput, sanitizeEmailInput, sanitizeNumericInput, sanitizeTextInput } from "../utils/sanitizeInput";
import { setNavbarPropertyName } from "../components/TopNavbar";

function EMIPage() {
  const { propertyId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;

  const [property, setProperty] = useState(null);
  const [similarProperties, setSimilarProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("card");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [showEmiForm, setShowEmiForm] = useState(false);
  const [loanAmount, setLoanAmount] = useState(0);
  const [interestRate, setInterestRate] = useState(8);
  const [tenure, setTenure] = useState(24);
  const [cardForm, setCardForm] = useState({
    buyerName: "",
    cardholder: "",
    cardNumber: "",
    expiry: "",
    cvv: ""
  });
  const [cashForm, setCashForm] = useState({
    buyerName: "",
    visitSlot: "",
    note: ""
  });
  const [emiForm, setEmiForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    monthlyIncome: "",
    employmentType: "Salaried",
    companyName: ""
  });

  useEffect(() => {
    setCardForm({ buyerName: user?.name || "", cardholder: user?.name || "", cardNumber: "", expiry: "", cvv: "" });
    setEmiForm({
      fullName: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
      monthlyIncome: "",
      employmentType: "Salaried",
      companyName: ""
    });
  }, [user?.id]);

  useEffect(() => {
    async function loadProperty() {
      setLoading(true);
      setError("");
      try {
        const data = await getPropertyById(propertyId);
        setProperty(data);
        setNavbarPropertyName(data.title);
        setLoanAmount(Number(data.price || 0));
        // Fetch similar listings for AI comparison
        try {
          const similar = await searchProperties({ city: data.city, bhk: data.bhk, limit: 12 });
          setSimilarProperties(similar?.items || []);
        } catch {
          setSimilarProperties([]);
        }
      } catch (apiError) {
        setError(apiError?.response?.data?.detail || "Unable to load the property for payment.");
      } finally {
        setLoading(false);
      }
    }

    loadProperty();
  }, [propertyId]);

  const emiSummary = useMemo(() => calculateEmi(loanAmount, interestRate, tenure / 12), [interestRate, loanAmount, tenure]);
  const taxBreakdown = useMemo(() => calculateTaxBreakdown(property?.price || 0), [property?.price]);
  const aiRec = useMemo(() => property ? getAiPurchaseRecommendation(property, similarProperties) : null, [property, similarProperties]);
  const propertyImage = property?.gallery_image_urls?.[0] || property?.image_url || "";
  const isAvailable = String(property?.status || "").toLowerCase() === "available";
  const minLoan = Math.max(100000, Math.round(Number(property?.price || 0) * 0.4));
  const maxLoan = Math.max(minLoan, Number(property?.price || 0));

  useEffect(() => {
    if (!property?.price) return;
    setLoanAmount((prev) => {
      if (!prev) return Number(property.price);
      return Math.min(maxLoan, Math.max(minLoan, prev));
    });
  }, [maxLoan, minLoan, property?.price]);

  function updateCardField(event) {
    const { name, value } = event.target;
    setCardForm((prev) => ({
      ...prev,
      [name]:
        name === "cardholder"
          ? sanitizeTextInput(value, 80)
          : name === "expiry"
          ? sanitizeTextInput(value, 5).replace(/[^\d/]/g, "")
          : sanitizeDigitsInput(value, name === "cvv" ? 3 : 16)
    }));
  }

  function updateCashField(event) {
    const { name, value } = event.target;
    setCashForm((prev) => ({
      ...prev,
      [name]: name === "note" ? sanitizeTextInput(value, 160) : name === "buyerName" ? sanitizeTextInput(value, 80) : value
    }));
  }

  function updateEmiField(event) {
    const { name, value } = event.target;
    setEmiForm((prev) => ({
      ...prev,
      [name]:
        name === "email"
          ? sanitizeEmailInput(value)
          : name === "phone"
          ? sanitizeDigitsInput(value, 10)
          : name === "monthlyIncome"
          ? sanitizeNumericInput(value, 9)
          : sanitizeTextInput(value, 120)
    }));
  }

  async function handleCardOrCashSubmit(event) {
    event.preventDefault();
    setError("");

    if (paymentMethod === "card") {
      if (!cardForm.buyerName.trim()) {
        setError("Your full name is required.");
        return;
      }
      if (!cardForm.cardholder.trim()) {
        setError("Cardholder name is required.");
        return;
      }
      if (cardForm.cardNumber.length !== 16) {
        setError("Card number must be 16 digits.");
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardForm.expiry)) {
        setError("Expiry must be in MM/YY format.");
        return;
      }
      if (cardForm.cvv.length !== 3) {
        setError("CVV must be 3 digits.");
        return;
      }
    }

    if (paymentMethod === "cash" && !cashForm.buyerName.trim()) {
      setError("Your full name is required for cash booking.");
      return;
    }

    if (paymentMethod === "cash" && !cashForm.visitSlot) {
      setError("Visit slot is required for cash payment.");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        paymentMethod === "cash"
          ? {
              payment_method: "cash",
              visit_slot: new Date(cashForm.visitSlot).toISOString(),
              buyer_name: cashForm.buyerName.trim() || user?.name || ""
            }
          : {
              payment_method: "card",
              buyer_name: cardForm.buyerName.trim() || user?.name || ""
            };

      await buyProperty(propertyId, payload);

      // Auto-insert a visit plan so the cash visit appears in the visit planner list
      if (paymentMethod === "cash" && cashForm.visitSlot && property) {
        upsertVisitPlan(
          property,
          {
            visitAt: new Date(cashForm.visitSlot).toISOString(),
            priority: "soon",
            note: cashForm.note.trim() || "Cash payment visit — bring full amount.",
            status: "planned",
          },
          user?.id
        );
      }

      // Payment submitted — now waiting for seller to confirm. Show waiting screen.
      setSubmitted(true);
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Payment could not be completed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmiSubmit(event) {
    event.preventDefault();
    setError("");

    if (!emiForm.fullName.trim() || !emiForm.email.trim() || !emiForm.phone.trim() || !emiForm.monthlyIncome.trim() || !emiForm.companyName.trim()) {
      setError("Please complete all EMI application fields.");
      return;
    }
    if (!/^\d{10}$/.test(emiForm.phone)) {
      setError("Phone number must be exactly 10 digits.");
      return;
    }
    if (Number(emiForm.monthlyIncome) <= 0) {
      setError("Monthly income must be a valid number.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await applyEmi({
        property_id: propertyId,
        loan_amount: loanAmount,
        interest_rate: interestRate,
        tenure,
        full_name: emiForm.fullName,
        email: emiForm.email,
        phone: emiForm.phone,
        monthly_income: Number(emiForm.monthlyIncome),
        employment_type: emiForm.employmentType,
        company_name: emiForm.companyName
      });

      navigate(`/app/emi/processing?applicationId=${result.id}`, {
        replace: true,
        state: {
          applicationId: result.id,
          property
        }
      });
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "EMI application could not be submitted.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section className="space-y-4">
        <div className="panel reveal-up p-6 text-center sm:p-10">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-4xl">
            ⏳
          </div>
          <h1 className="mt-6 text-2xl font-semibold text-textMain">
            {paymentMethod === "cash" ? "Cash Visit Scheduled" : "Payment Received"}
          </h1>
          <p className="mt-3 max-w-md mx-auto text-sm leading-relaxed text-textDim">
            Your {paymentMethod === "cash" ? "cash booking" : "card payment"} has been submitted for <span className="font-semibold text-textMain">{property?.title}</span>.
            The seller needs to verify and confirm before ownership is transferred to you.
          </p>

          <div className="mt-6 mx-auto max-w-sm rounded-[22px] border border-amber-200 bg-amber-50 p-5 text-left">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-700">Transaction summary</p>
            <div className="mt-3 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-textDim">Buyer</span>
                <span className="font-semibold text-textMain">{paymentMethod === "cash" ? cashForm.buyerName : cardForm.buyerName}</span>
              </div>
              {property?.seller_name ? (
                <div className="flex justify-between text-sm">
                  <span className="text-textDim">Seller</span>
                  <span className="font-semibold text-textMain">{property.seller_name}</span>
                </div>
              ) : null}
              <div className="flex justify-between text-sm">
                <span className="text-textDim">Method</span>
                <span className="font-semibold capitalize text-textMain">{paymentMethod}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 mx-auto max-w-sm rounded-[22px] border border-amber-200 bg-amber-50 p-5 text-left">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-700">What happens next</p>
            <ol className="mt-3 space-y-2">
              {[
                paymentMethod === "cash" ? "Visit the property on your scheduled slot with the full amount." : "The seller has been notified of your card payment.",
                "The seller will verify the payment and click \"Confirm Sale\" on their end.",
                "Once confirmed, the property is officially yours and your agreement is generated.",
                "You will see the ownership dashboard in your profile.",
              ].map((step, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-amber-800">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-200 text-xs font-bold">{i + 1}</span>
                  {step}
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button type="button" className="btn-primary px-5 py-2.5" onClick={() => navigate("/app/profile")}>
              Go to My Profile
            </button>
            <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate("/app")}>
              Go to Dashboard
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <div className="panel grid min-h-[320px] place-items-center p-6 text-center">
        <div>
          <div className="mx-auto flex justify-center gap-3">
            <span className="loader-orb" />
            <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
            <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
          </div>
          <p className="mt-5 text-sm font-medium text-textDim">Preparing payment workspace...</p>
        </div>
      </div>
    );
  }

  if (!property) {
    return <EmptyState title="Payment unavailable" description={error || "This property could not be loaded."} />;
  }

  if (!isAvailable) {
    return (
      <EmptyState
        title="This property is not available"
        description={`Current status: ${property.status || "unavailable"}. Open the marketplace to choose another home.`}
      />
    );
  }

  return (
    <section className="space-y-4">
      <header className="hero-surface reveal-up p-4 text-white sm:p-5">
        <div className="relative z-10 grid gap-5 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="link-chip border-white/16 bg-white/10 text-white">Buy property</p>
            <h1 className="hero-title mt-4 text-white">Choose how you want to pay</h1>
            <p className="body-copy-light mt-3 max-w-2xl">
              Keep the existing cash and card flow, or switch to EMI for a loan-style installment plan.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button type="button" className="btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/18" onClick={() => navigate(`/app/property/${propertyId}`)}>
                Back to property
              </button>
              <button type="button" className="btn-secondary border-white/20 bg-white/10 text-white hover:bg-white/18" onClick={() => navigate("/app/search")}>
                Browse more homes
              </button>
            </div>
          </div>

          <article className="hero-glass-card overflow-hidden p-4">
            <div className="flex items-center gap-4">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[18px] bg-white/10">
                {propertyImage ? <img src={resolveAssetUrl(propertyImage, publicBaseUrl)} alt={property.title} className="h-full w-full object-cover" /> : null}
              </div>
              <div className="min-w-0">
                <p className="line-clamp-2 text-lg font-semibold text-white">{property.title}</p>
                <p className="mt-2 text-sm text-blue-50/78">
                  {property.area_name}, {property.city}
                </p>
                <p className="mt-3 text-xl font-semibold text-white">{formatCurrency(property.price)}</p>
              </div>
            </div>
          </article>
        </div>
      </header>

      <div className="panel reveal-up space-y-5 p-4 sm:p-5">
        <div>
          <p className="eyebrow-text">Payment methods</p>
          <h2 className="card-title mt-2">Select your preferred payment route</h2>
        </div>

        <EMISelector value={paymentMethod} onChange={(next) => {
          setPaymentMethod(next);
          setShowEmiForm(false);
          setError("");
        }} />

        {paymentMethod === "emi" ? (
          <>
            <EMICalculator
              propertyPrice={property.price}
              loanAmount={loanAmount}
              interestRate={interestRate}
              tenure={tenure}
              summary={emiSummary}
              onLoanAmountChange={setLoanAmount}
              onInterestRateChange={setInterestRate}
              onTenureChange={setTenure}
            />

            {!showEmiForm ? (
              <div className="rounded-[24px] border border-[#dce8fb] bg-gradient-to-r from-[#f8fbff] to-[#eef6ff] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-textMain">Ready to move with EMI?</p>
                    <p className="mt-1 text-sm text-textDim">We will collect a few details and simulate approval inside the same payment flow.</p>
                  </div>
                  <button type="button" className="btn-primary px-5 py-2.5" onClick={() => setShowEmiForm(true)}>
                    Apply for EMI
                  </button>
                </div>
              </div>
            ) : (
              <form className="rounded-[26px] border border-[#dce8fb] bg-white p-4 shadow-[0_14px_32px_rgba(14,39,80,0.08)] sm:p-5" onSubmit={handleEmiSubmit} noValidate>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="eyebrow-text">EMI application</p>
                    <h2 className="card-title mt-2">Submit loan details</h2>
                  </div>
                  <div className="rounded-[18px] border border-[#dce8fb] bg-[#f7fbff] px-4 py-3 text-right">
                    <p className="text-xs uppercase tracking-[0.12em] text-textDim">Plan summary</p>
                    <p className="mt-1 text-sm font-semibold text-textMain">
                      {tenure} months | {interestRate}% | {formatCurrency(emiSummary.monthlyEmi)}/month
                    </p>
                  </div>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="label">Full Name</label>
                    <input className="input" name="fullName" value={emiForm.fullName} onChange={updateEmiField} required />
                  </div>
                  <div>
                    <label className="label">Email</label>
                    <input className="input" name="email" type="email" value={emiForm.email} onChange={updateEmiField} required />
                  </div>
                  <div>
                    <label className="label">Phone</label>
                    <input className="input" name="phone" value={emiForm.phone} onChange={updateEmiField} maxLength={10} required />
                  </div>
                  <div>
                    <label className="label">Monthly Income</label>
                    <input className="input" name="monthlyIncome" value={emiForm.monthlyIncome} onChange={updateEmiField} required />
                  </div>
                  <div>
                    <label className="label">Employment Type</label>
                    <select className="input" name="employmentType" value={emiForm.employmentType} onChange={updateEmiField}>
                      <option value="Salaried">Salaried</option>
                      <option value="Self-employed">Self-employed</option>
                      <option value="Contract">Contract</option>
                    </select>
                  </div>
                  <div>
                    <label className="label">Company Name</label>
                    <input className="input" name="companyName" value={emiForm.companyName} onChange={updateEmiField} required />
                  </div>
                </div>

                <ErrorText message={error} />

                <div className="mt-5 flex flex-wrap gap-3">
                  <button type="submit" className="btn-primary px-5 py-2.5" disabled={submitting}>
                    {submitting ? "Submitting..." : "Apply for EMI"}
                  </button>
                  <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => setShowEmiForm(false)} disabled={submitting}>
                    Back
                  </button>
                </div>
              </form>
            )}
          </>
        ) : (
          <form className="grid gap-4 lg:grid-cols-[0.94fr_1.06fr] lg:items-start" onSubmit={handleCardOrCashSubmit} noValidate>
            <section className="rounded-[26px] border border-[#dce8fb] bg-white p-4 shadow-[0_14px_32px_rgba(14,39,80,0.08)] sm:p-5">
              <p className="eyebrow-text">{paymentMethod === "card" ? "Card payment" : "Cash booking"}</p>
              <h2 className="card-title mt-2">
                {paymentMethod === "card" ? "Pay and close instantly" : "Reserve with a visit slot"}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-textDim">
                {paymentMethod === "card"
                  ? "This keeps the existing instant purchase flow. Payment details are mocked for UI validation only."
                  : "Cash mode books the property with a scheduled visit slot before completion."}
              </p>

              {paymentMethod === "card" ? (
                <div className="mt-5 grid gap-4">
                  <div>
                    <label className="label">Your Full Name</label>
                    <input className="input" name="buyerName" value={cardForm.buyerName} onChange={updateCardField} placeholder="As it should appear on the agreement" required />
                  </div>
                  <div>
                    <label className="label">Cardholder Name</label>
                    <input className="input" name="cardholder" value={cardForm.cardholder} onChange={updateCardField} required />
                  </div>
                  <div>
                    <label className="label">Card Number</label>
                    <input className="input" name="cardNumber" value={cardForm.cardNumber} onChange={updateCardField} maxLength={16} required />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label">Expiry</label>
                      <input className="input" name="expiry" placeholder="MM/YY" value={cardForm.expiry} onChange={updateCardField} maxLength={5} required />
                    </div>
                    <div>
                      <label className="label">CVV</label>
                      <input className="input" name="cvv" value={cardForm.cvv} onChange={updateCardField} maxLength={3} required />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid gap-4">
                  <div>
                    <label className="label">Your Full Name</label>
                    <input className="input" name="buyerName" value={cashForm.buyerName} onChange={updateCashField} placeholder="As it should appear on the agreement" required />
                  </div>
                  <div>
                    <label className="label">Visit Slot</label>
                    <input className="input" type="datetime-local" name="visitSlot" value={cashForm.visitSlot} onChange={updateCashField} required />
                  </div>
                  <div>
                    <label className="label">Note</label>
                    <textarea className="input min-h-[120px]" name="note" value={cashForm.note} onChange={updateCashField} placeholder="Optional note for the offline closing visit." />
                  </div>
                </div>
              )}
            </section>

            <section className="rounded-[26px] border border-[#dce8fb] bg-gradient-to-br from-white via-[#f8fbff] to-[#eef6ff] p-4 shadow-[0_14px_32px_rgba(14,39,80,0.08)] sm:p-5">
              <p className="eyebrow-text">Payment summary</p>
              <h2 className="card-title mt-2">{property.title}</h2>
              <p className="mt-2 text-sm text-textDim">
                {property.area_name}, {property.city}
              </p>
              {property.seller_name ? (
                <div className="mt-2 flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef5ff] text-xs font-bold text-[#1769ff]">
                    {property.seller_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-xs text-textDim">Seller: <span className="font-semibold text-textMain">{property.seller_name}</span></span>
                </div>
              ) : null}

              {/* ── Tax breakdown ── */}
              <div className="mt-5 rounded-[20px] border border-[#dce8fb] bg-white p-4">
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-textDim">Cost breakdown</p>
                <div className="mt-3 space-y-2">
                  {[
                    { label: "Base property price", amount: taxBreakdown.base, highlight: false },
                    { label: "Stamp duty (5%)", amount: taxBreakdown.stampDuty, highlight: false },
                    { label: "Registration fee (1%, max ₹30k)", amount: taxBreakdown.registrationFee, highlight: false },
                    { label: "GST — under construction (5%)", amount: taxBreakdown.gst, highlight: false },
                    { label: "Legal & documentation charges", amount: taxBreakdown.legalCharges, highlight: false },
                    { label: "Platform service fee (0.5%, max ₹50k)", amount: taxBreakdown.platformFee, highlight: false },
                  ].map(({ label, amount }) => (
                    <div key={label} className="flex items-center justify-between gap-2">
                      <span className="text-sm text-textDim">{label}</span>
                      <span className="text-sm font-semibold text-textMain tabular-nums">{formatCurrency(amount)}</span>
                    </div>
                  ))}
                  <div className="mt-2 border-t border-dashed border-slate-200 pt-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase tracking-[0.1em] text-textDim">Total taxes &amp; fees</span>
                      <span className="text-sm font-bold text-rose-600 tabular-nums">{formatCurrency(taxBreakdown.totalTaxes)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* ── Total payable ── */}
              <div className="mt-3 rounded-[20px] border-2 border-[#1769ff] bg-[linear-gradient(135deg,rgba(23,105,255,0.07)_0%,rgba(19,163,179,0.09)_100%)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.12em] text-[#1769ff]">Total amount payable</p>
                    <p className="mt-1 text-xs text-textDim">Base price + all taxes &amp; charges</p>
                  </div>
                  <p className="text-2xl font-bold text-[#0f2d5e] tabular-nums">{formatCurrency(taxBreakdown.totalPayable)}</p>
                </div>
              </div>

              {/* ── Method + status ── */}
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                <div className="rounded-[18px] border border-[#dce8fb] bg-white/88 px-4 py-3">
                  <p className="eyebrow-text">Payment method</p>
                  <p className="mt-1 text-base font-bold capitalize text-textMain">{paymentMethod}</p>
                </div>
                <div className="rounded-[18px] border border-[#dce8fb] bg-white/88 px-4 py-3">
                  <p className="eyebrow-text">Status after</p>
                  <p className="mt-1 text-base font-bold text-textMain">Pending Approval</p>
                </div>
              </div>

              {/* ── AI recommendation ── */}
              {aiRec && (
                <div className={`mt-3 rounded-[20px] border p-4 ${
                  aiRec.verdictColor === "emerald" ? "border-emerald-200 bg-emerald-50"
                  : aiRec.verdictColor === "sky" ? "border-sky-200 bg-sky-50"
                  : aiRec.verdictColor === "rose" ? "border-rose-200 bg-rose-50"
                  : "border-amber-200 bg-amber-50"
                }`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-[0.1em] text-textDim">AI purchase recommendation</p>
                      <p className={`mt-1 text-base font-bold ${
                        aiRec.verdictColor === "emerald" ? "text-emerald-700"
                        : aiRec.verdictColor === "sky" ? "text-sky-700"
                        : aiRec.verdictColor === "rose" ? "text-rose-700"
                        : "text-amber-700"
                      }`}>{aiRec.verdictLabel}</p>
                    </div>
                    <div className="shrink-0 rounded-[14px] border border-white/80 bg-white px-3 py-2 text-center shadow-sm">
                      <p className="text-xs text-textDim">Score</p>
                      <p className="text-xl font-bold text-textMain">{aiRec.score}</p>
                      <p className="text-[10px] text-textDim">{aiRec.confidence}% conf.</p>
                    </div>
                  </div>
                  <ul className="mt-3 space-y-1">
                    {aiRec.insights.map((ins) => (
                      <li key={ins} className="flex items-start gap-2 text-xs text-textDim">
                        <span className="mt-0.5 shrink-0">•</span>
                        <span>{ins}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <ErrorText message={error} />

              <div className="mt-5 flex flex-wrap gap-3">
                <button type="submit" className="btn-primary px-5 py-2.5" disabled={submitting}>
                  {submitting ? "Processing..." : paymentMethod === "card" ? "Pay now" : "Book with cash"}
                </button>
                <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate(`/app/property/${propertyId}`)} disabled={submitting}>
                  Cancel
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </section>
  );
}

export default EMIPage;
