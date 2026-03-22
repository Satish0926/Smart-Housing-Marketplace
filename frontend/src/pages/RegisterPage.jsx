import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import ErrorText from "../components/ErrorText";
import { registerUser } from "../services/authService";
import { brand } from "../utils/branding";
import { sanitizeDigitsInput, sanitizeEmailInput, sanitizePasswordInput, sanitizeTextInput } from "../utils/sanitizeInput";

function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        name === "email"
          ? sanitizeEmailInput(value)
          : name === "phone"
          ? sanitizeDigitsInput(value, 10)
          : name === "password"
          ? sanitizePasswordInput(value, 128)
          : sanitizeTextInput(value, 80)
    }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (!/^\d{10}$/.test(form.phone)) {
      setError("Mobile number must be exactly 10 digits.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setSubmitting(true);
    try {
      await registerUser(form);
      navigate("/login");
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
      <div className="grid w-full max-w-6xl gap-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div className="panel w-full max-w-xl justify-self-center p-7 sm:p-8">
          <div className="mb-7">
            <p className="eyebrow-text">Create Your Account</p>
            <h1 className="page-title mt-2">Create your {brand.name} account</h1>
            <p className="body-copy mt-2">Join to discover, list, save, and track homes from one clear workspace.</p>
          </div>

          <form onSubmit={onSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="name">Name *</label>
              <input id="name" name="name" className="input" placeholder="Enter full name" value={form.name} onChange={updateField} required />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="email">Email *</label>
              <input id="email" name="email" type="email" className="input" placeholder="name@example.com" value={form.email} onChange={updateField} required />
            </div>
            <div>
              <label className="label" htmlFor="phone">Mobile Number *</label>
              <input id="phone" name="phone" className="input" placeholder="10-digit mobile number" value={form.phone} onChange={updateField} pattern="[0-9]{10}" maxLength={10} required />
            </div>
            <div>
              <label className="label" htmlFor="password">Password *</label>
              <input id="password" name="password" type="password" className="input" placeholder="At least 8 characters" value={form.password} onChange={updateField} required />
            </div>
            <div className="sm:col-span-2">
              <ErrorText message={error} />
            </div>
            <div className="sm:col-span-2">
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? "Creating..." : "Create Account"}
              </button>
            </div>
          </form>

          <p className="mt-6 text-sm text-textDim">
            Already have an account?{" "}
            <Link to="/login" className="font-semibold text-accent hover:text-accentSoft">Login</Link>
          </p>
        </div>

        <section className="panel relative hidden overflow-hidden p-7 lg:flex lg:flex-col lg:justify-between sm:p-8">
          <div className="absolute -right-20 -top-24 h-56 w-56 rounded-full bg-accent/20" />
          <div className="absolute -bottom-24 left-8 h-56 w-56 rounded-full bg-emerald-300/25" />

          <div className="relative z-10">
            <p className="eyebrow-text">Why buyers choose {brand.name}</p>
            <h2 className="hero-title mt-3 text-balance text-textMain">Built for trust, speed, and clearer property decisions.</h2>
            <p className="body-copy mt-4 max-w-lg">One connected flow for discovery, comparison, documentation, and post-sale tracking.</p>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">Verified Sellers</p>
              <p className="mt-1 text-xs text-textDim">Each listing follows owner and document verification checks.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">Instant Agreements</p>
              <p className="mt-1 text-xs text-textDim">Digital agreements are generated as soon as a transaction is confirmed.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">Role-ready Security</p>
              <p className="mt-1 text-xs text-textDim">Protected routes, secure sessions, and account-level controls built in.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default RegisterPage;
