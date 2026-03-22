import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import ErrorText from "../components/ErrorText";
import { useAuth } from "../context/AuthContext";
import { brand } from "../utils/branding";
import { sanitizeEmailInput, sanitizePasswordInput } from "../utils/sanitizeInput";

function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/app";

  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === "email" ? sanitizeEmailInput(value) : sanitizePasswordInput(value, 128)
    }));
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.email || !form.password) {
      setError("Email and password are required.");
      return;
    }
    setSubmitting(true);
    try {
      await login(form);
      navigate(from, { replace: true });
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Unable to login. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
      <div className="grid w-full max-w-6xl gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="panel relative hidden overflow-hidden p-7 lg:flex lg:flex-col lg:justify-between sm:p-8">
          <div className="absolute -left-20 -top-20 h-52 w-52 rounded-full bg-accent/20" />
          <div className="absolute -bottom-20 right-5 h-52 w-52 rounded-full bg-emerald-300/25" />

          <div className="relative z-10">
            <p className="eyebrow-text">{brand.name}</p>
            <h1 className="hero-title mt-3 max-w-xl text-balance text-textMain">Discover, track, and manage verified homes from one clean platform.</h1>
            <p className="body-copy mt-4 max-w-lg">
              Verified listings, smarter search, and a clearer property journey.
            </p>
          </div>

          <div className="relative z-10 grid grid-cols-3 gap-3">
            <div className="panel-soft p-4">
              <p className="text-xs uppercase tracking-wide text-textDim">Cities</p>
              <p className="metric-value">35+</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-xs uppercase tracking-wide text-textDim">Verified</p>
              <p className="metric-value">99.2%</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-xs uppercase tracking-wide text-textDim">Avg Closing</p>
              <p className="metric-value">7 Days</p>
            </div>
          </div>
        </section>

        <div className="panel w-full max-w-xl justify-self-center p-7 sm:p-8">
          <div className="mb-7">
            <p className="eyebrow-text">Welcome Back</p>
            <h2 className="page-title mt-2">Sign in to {brand.name}</h2>
            <p className="body-copy mt-2">Access your dashboard, saved homes, and activity.</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email *
              </label>
              <input
                id="email"
                name="email"
                className="input"
                type="email"
                placeholder="name@example.com"
                value={form.email}
                onChange={updateField}
                autoComplete="email"
                required
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label" htmlFor="password">Password *</label>
                <Link to="/forgot-password" className="text-[11px] font-semibold text-accent hover:text-accentSoft">
                  Forgot password?
                </Link>
              </div>
              <input
                id="password"
                name="password"
                className="input"
                type="password"
                placeholder="Enter your password"
                value={form.password}
                onChange={updateField}
                autoComplete="current-password"
                required
              />
            </div>
            <ErrorText message={error} />
            <button type="submit" disabled={submitting} className="btn-primary mt-2 w-full">
              {submitting ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-6 text-sm text-textDim">
            New user?{" "}
            <Link to="/register" className="font-semibold text-accent hover:text-accentSoft">
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-sm text-textDim">
            Want a quick product overview?{" "}
            <Link to="/intro" className="font-semibold text-accent hover:text-accentSoft">
              View intro page
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default LoginPage;
