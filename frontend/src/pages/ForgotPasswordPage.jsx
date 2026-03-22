import { useState } from "react";
import { Link } from "react-router-dom";
import ErrorText from "../components/ErrorText";
import { forgotPassword } from "../services/authService";
import { brand } from "../utils/branding";
import { sanitizeEmailInput } from "../utils/sanitizeInput";

function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [resetToken, setResetToken] = useState("");

  async function onSubmit(event) {
    event.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }
    setSubmitting(true);
    try {
      const data = await forgotPassword(email.trim());
      setResetToken(data.reset_token);
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (resetToken) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8">
        <div className="panel w-full max-w-md p-7 sm:p-8 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-3xl">
            ✓
          </div>
          <h1 className="page-title mt-5">Reset Token Ready</h1>
          <p className="body-copy mt-3">
            Copy the token below and use it on the reset password page to set your new password.
          </p>

          <div className="mt-5 rounded-[18px] border border-[#dce8fb] bg-[#f7fbff] px-4 py-4 text-left">
            <p className="eyebrow-text mb-2">Your Reset Token</p>
            <p className="break-all rounded-[12px] border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-textMain select-all">
              {resetToken}
            </p>
            <p className="mt-2 text-xs text-textDim">This token expires in 1 hour. Do not share it.</p>
          </div>

          <Link
            to={`/reset-password?token=${encodeURIComponent(resetToken)}`}
            className="btn-primary mt-5 inline-flex w-full items-center justify-center px-5 py-3"
          >
            Continue to Reset Password →
          </Link>

          <p className="mt-4 text-sm text-textDim">
            <Link to="/login" className="font-semibold text-accent hover:text-accentSoft">
              Back to Login
            </Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[1fr_1fr]">

        {/* Left panel */}
        <section className="panel relative hidden overflow-hidden p-7 lg:flex lg:flex-col lg:justify-between sm:p-8">
          <div className="absolute -left-16 -top-16 h-48 w-48 rounded-full bg-accent/15" />
          <div className="absolute -bottom-16 right-4 h-48 w-48 rounded-full bg-emerald-300/20" />

          <div className="relative z-10">
            <p className="eyebrow-text">{brand.name}</p>
            <h1 className="hero-title mt-3 text-balance text-textMain">
              Forgot your password? No problem.
            </h1>
            <p className="body-copy mt-4 max-w-sm">
              Enter your registered email and we will generate a secure reset token for you instantly.
            </p>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">Secure Reset</p>
              <p className="mt-1 text-xs text-textDim">Token expires in 1 hour and can only be used once.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">CAPTCHA Protected</p>
              <p className="mt-1 text-xs text-textDim">Math verification prevents automated abuse on the reset step.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">All Sessions Revoked</p>
              <p className="mt-1 text-xs text-textDim">After reset, all active sessions are signed out for your safety.</p>
            </div>
          </div>
        </section>

        {/* Right form */}
        <div className="panel w-full max-w-md justify-self-center p-7 sm:p-8">
          <div className="mb-7">
            <p className="eyebrow-text">Account Recovery</p>
            <h2 className="page-title mt-2">Forgot Password</h2>
            <p className="body-copy mt-2">
              Enter the email address linked to your account and we will issue a reset token.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">Registered Email *</label>
              <input
                id="email"
                type="email"
                className="input"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(sanitizeEmailInput(e.target.value))}
                autoComplete="email"
                required
              />
            </div>

            <ErrorText message={error} />

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? "Checking..." : "Send Reset Token"}
            </button>
          </form>

          <p className="mt-6 text-sm text-textDim">
            Remembered it?{" "}
            <Link to="/login" className="font-semibold text-accent hover:text-accentSoft">
              Back to Login
            </Link>
          </p>
          <p className="mt-2 text-sm text-textDim">
            New here?{" "}
            <Link to="/register" className="font-semibold text-accent hover:text-accentSoft">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ForgotPasswordPage;
