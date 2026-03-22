import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import EmptyState from "../components/EmptyState";
import ErrorText from "../components/ErrorText";
import { getEmiApplication } from "../services/emiService";
import { getPropertyById } from "../services/propertyService";
import { resolveAssetUrl } from "../utils/assetUrl";
import { formatCurrency } from "../utils/formatters";

function EMISuccess() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const publicBaseUrl = import.meta.env.VITE_API_PUBLIC_BASE_URL;

  const mode = searchParams.get("mode") || "emi";
  const applicationId = searchParams.get("applicationId") || "";
  const propertyId = searchParams.get("propertyId") || "";

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [property, setProperty] = useState(location.state?.property || null);
  const [application, setApplication] = useState(null);

  useEffect(() => {
    async function load() {
      setLoading(true);
      setError("");
      try {
        if (mode === "emi" && applicationId) {
          const result = await getEmiApplication(applicationId);
          setApplication(result);
          setProperty(result.property || null);
        }

        if (mode === "purchase" && propertyId && !property) {
          const propertyResult = await getPropertyById(propertyId);
          setProperty(propertyResult);
        }
      } catch (apiError) {
        setError(apiError?.response?.data?.detail || "Unable to load the completion details.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [applicationId, mode, propertyId]);

  const propertyImage = property?.gallery_image_urls?.[0] || property?.image_url || "";
  const agreementUrl = useMemo(() => {
    const relative = property?.agreement_url || "";
    return resolveAssetUrl(relative, publicBaseUrl);
  }, [property?.agreement_url, publicBaseUrl]);

  if (loading) {
    return (
      <div className="panel grid min-h-[320px] place-items-center p-6 text-center">
        <div>
          <div className="mx-auto flex justify-center gap-3">
            <span className="loader-orb" />
            <span className="loader-orb" style={{ animationDelay: "0.12s" }} />
            <span className="loader-orb" style={{ animationDelay: "0.24s" }} />
          </div>
          <p className="mt-5 text-sm font-medium text-textDim">Loading completion details...</p>
        </div>
      </div>
    );
  }

  if (!property && !application) {
    return <EmptyState title="Details unavailable" description={error || "We could not load the payment result."} />;
  }

  const isEmi = mode === "emi";
  const isCash = mode === "cash";
  const isApproved = application?.status === "approved";
  const title = isEmi
    ? isApproved ? "Loan Approved 🎉" : "Application Under Review"
    : isCash
    ? "Cash Visit Scheduled ✅"
    : "Payment Successful 🎉";
  const subtitle = isEmi
    ? isApproved
      ? "Your EMI application is approved and the property is now reserved for you."
      : "Your EMI application is submitted and is currently under review."
    : isCash
    ? "Your cash visit slot has been booked. The property is reserved for you until you confirm the payment in person."
    : "Your property payment has been completed successfully.";

  return (
    <section className="space-y-4">
      <header className="hero-surface reveal-up p-5 text-white sm:p-6">
        <div className="relative z-10 max-w-3xl">
          <p className="link-chip border-white/16 bg-white/10 text-white">{isEmi ? "EMI result" : isCash ? "Cash visit booked" : "Payment result"}</p>
          <h1 className="hero-title mt-4 text-white">{title}</h1>
          <p className="body-copy-light mt-3 max-w-2xl">{subtitle}</p>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1.04fr_0.96fr]">
        <article className="panel p-4 sm:p-5">
          <p className="eyebrow-text">Property summary</p>
          <div className="mt-4 flex items-center gap-4">
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-[20px] bg-gradient-to-br from-[#d8e8ff] via-[#eff6ff] to-[#ddf4f0]">
              {propertyImage ? <img src={resolveAssetUrl(propertyImage, publicBaseUrl)} alt={property?.title} className="h-full w-full object-cover" /> : null}
            </div>
            <div className="min-w-0">
              <p className="line-clamp-2 text-lg font-semibold text-textMain">{property?.title}</p>
              <p className="mt-2 text-sm text-textDim">
                {property?.area_name}, {property?.city}
              </p>
              <p className="mt-3 text-lg font-bold text-textMain">{formatCurrency(property?.price || 0)}</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Bedrooms</p>
              <p className="mt-2 text-lg font-bold text-textMain">{property?.bhk || 0}</p>
            </div>
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Bathrooms</p>
              <p className="mt-2 text-lg font-bold text-textMain">{property?.bathrooms || 0}</p>
            </div>
            <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
              <p className="eyebrow-text">Status</p>
              <p className="mt-2 text-lg font-bold capitalize text-textMain">{property?.status || application?.status || "confirmed"}</p>
            </div>
          </div>
        </article>

        <article className="panel p-4 sm:p-5">
          <p className="eyebrow-text">{isEmi ? "EMI details" : "Payment details"}</p>
          <h2 className="card-title mt-2">{isEmi ? "Loan summary" : "Transaction summary"}</h2>

          {isEmi ? (
            <div className="mt-5 grid gap-3">
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <p className="eyebrow-text">Monthly EMI</p>
                <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(application?.monthly_emi || 0)}</p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                  <p className="eyebrow-text">Tenure</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{application?.tenure || 0} months</p>
                </div>
                <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                  <p className="eyebrow-text">Interest rate</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{application?.interest_rate || 0}%</p>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                  <p className="eyebrow-text">Total payable</p>
                  <p className="mt-2 text-lg font-bold text-textMain">{formatCurrency(application?.total_amount || 0)}</p>
                </div>
                <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                  <p className="eyebrow-text">Decision</p>
                  <p className="mt-2 text-lg font-bold capitalize text-textMain">{application?.status || "pending"}</p>
                </div>
              </div>
            </div>
          ) : isCash ? (
            <div className="mt-5 grid gap-3">
              <div className="rounded-[18px] border border-amber-200 bg-amber-50 px-4 py-4">
                <p className="eyebrow-text text-amber-700">Property status</p>
                <p className="mt-2 text-lg font-bold text-amber-800">Reserved — Awaiting Cash Payment</p>
                <p className="mt-1 text-sm text-amber-700">This property is held exclusively for you until your scheduled visit.</p>
              </div>
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <p className="eyebrow-text">Scheduled visit slot</p>
                <p className="mt-2 text-lg font-bold text-textMain">
                  {property?.visit_slot
                    ? new Date(property.visit_slot).toLocaleString("en-IN", { dateStyle: "full", timeStyle: "short" })
                    : "Visit slot confirmed"}
                </p>
              </div>
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <p className="eyebrow-text">What happens next</p>
                <ol className="mt-2 space-y-1 text-sm text-textDim list-decimal list-inside">
                  <li>Visit the property on your scheduled date</li>
                  <li>Hand over the cash amount to the seller</li>
                  <li>The seller will confirm receipt and complete the sale on their end</li>
                  <li>Your agreement PDF will be generated instantly after seller confirms</li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="mt-5 grid gap-3">
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <p className="eyebrow-text">Payment method</p>
                <p className="mt-2 text-lg font-bold capitalize text-textMain">Card</p>
              </div>
              <div className="rounded-[18px] border border-[#dce8fb] bg-[#f8fbff] px-4 py-4">
                <p className="eyebrow-text">Agreement</p>
                {agreementUrl ? (
                  <a className="mt-2 inline-flex rounded-full border border-[#94beff] bg-white px-4 py-2 text-sm font-semibold text-accent" href={agreementUrl} target="_blank" rel="noreferrer">
                    Open agreement PDF
                  </a>
                ) : (
                  <p className="mt-2 text-sm text-textDim">Agreement will appear as soon as it is ready.</p>
                )}
              </div>
            </div>
          )}

          <ErrorText message={error} />

          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="btn-primary px-5 py-2.5" onClick={() => navigate("/app/profile")}>
              View My Properties
            </button>
            <button type="button" className="btn-secondary px-5 py-2.5" onClick={() => navigate("/app")}>
              Go to Dashboard
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}

export default EMISuccess;
