import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import ErrorText from "../components/ErrorText";
import { resetPassword } from "../services/authService";
import { brand } from "../utils/branding";
import { sanitizePasswordInput } from "../utils/sanitizeInput";

function generateCaptcha() {
  const ops = ["+", "-", "×"];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let a, b, answer;
  if (op === "+") {
    a = Math.floor(Math.random() * 20) + 1;
    b = Math.floor(Math.random() * 20) + 1;
    answer = a + b;
  } else if (op === "-") {
    a = Math.floor(Math.random() * 20) + 10;
    b = Math.floor(Math.random() * 10) + 1;
    answer = a - b;
  } else {
    a = Math.floor(Math.random() * 9) + 2;
    b = Math.floor(Math.random() * 9) + 2;
    answer = a * b;
  }
  return { question: `${a} ${op} ${b}`, answer };
}

function PasswordStrength({ password }) {
  const strength = useMemo(() => {
    if (!password) return { score: 0, label: "", color: "" };
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    if (score <= 1) return { score, label: "Weak", color: "bg-rose-500" };
    if (score <= 3) return { score, label: "Fair", color: "bg-amber-500" };
    if (score === 4) return { score, label: "Good", color: "bg-blue-500" };
    return { score, label: "Strong", color: "bg-emerald-500" };
  }, [password]);

  if (!password) return null;
  return (
    <div className="mt-2">
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-all duration-300 ${
              i <= strength.score ? strength.color : "bg-slate-200"
            }`}
          />
        ))}
      </div>
      <p className={`mt-1 text-xs font-semibold ${
        strength.label === "Weak" ? "text-rose-600" :
        strength.label === "Fair" ? "text-amber-600" :
        strength.label === "Good" ? "text-blue-600" : "text-emerald-600"
      }`}>{strength.label}</p>
    </div>
  );
}

function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [token, setToken] = useState(searchParams.get("token") || "");
  const [form, setForm] = useState({ newPassword: "", confirmPassword: "" });
  const [captcha, setCaptcha] = useState(generateCaptcha);
  const [captchaInput, setCaptchaInput] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    const t = searchParams.get("token");
    if (t) setToken(t);
  }, [searchParams]);

  function refreshCaptcha() {
    setCaptcha(generateCaptcha());
    setCaptchaInput("");
  }

  async function onSubmit(event) {
    event.preventDefault();
    setError("");

    if (!token.trim()) {
      setError("Reset token is required.");
      return;
    }
    if (form.newPassword.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (parseInt(captchaInput, 10) !== captcha.answer) {
      setError("Incorrect CAPTCHA answer. Please try again.");
      refreshCaptcha();
      return;
    }

    setSubmitting(true);
    try {
      await resetPassword(token.trim(), form.newPassword);
      setDone(true);
    } catch (apiError) {
      setError(apiError?.response?.data?.detail || "Reset failed. The token may be invalid or expired.");
      refreshCaptcha();
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4 py-8">
        <div className="panel w-full max-w-md p-7 sm:p-8 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-4xl">
            🔐
          </div>
          <h1 className="page-title mt-6">Password Reset!</h1>
          <p className="body-copy mt-3 mx-auto max-w-sm">
            Your password has been updated successfully. All previous sessions have been signed out for your security.
          </p>
          <div className="mt-6 space-y-3">
            <button
              type="button"
              className="btn-primary w-full px-5 py-3"
              onClick={() => navigate("/login")}
            >
              Sign In with New Password
            </button>
            <Link to="/" className="btn-secondary inline-flex w-full items-center justify-center px-5 py-3">
              Go to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-8 sm:px-8">
      <div className="grid w-full max-w-5xl gap-6 lg:grid-cols-[1fr_1fr]">

        {/* Left panel */}
        <section className="panel relative hidden overflow-hidden p-7 lg:flex lg:flex-col lg:justify-between sm:p-8">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/15" />
          <div className="absolute -bottom-16 left-4 h-48 w-48 rounded-full bg-emerald-300/20" />

          <div className="relative z-10">
            <p className="eyebrow-text">{brand.name}</p>
            <h1 className="hero-title mt-3 text-balance text-textMain">
              Set a strong new password for your account.
            </h1>
            <p className="body-copy mt-4 max-w-sm">
              Use a mix of uppercase, numbers, and symbols for the best protection.
            </p>
          </div>

          <div className="relative z-10 space-y-3">
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">One-time Token</p>
              <p className="mt-1 text-xs text-textDim">Each reset token works only once and expires in 1 hour.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">CAPTCHA Verified</p>
              <p className="mt-1 text-xs text-textDim">Solve the math question to confirm you are human.</p>
            </div>
            <div className="panel-soft p-4">
              <p className="text-sm font-semibold text-textMain">Instant Effect</p>
              <p className="mt-1 text-xs text-textDim">All active sessions are revoked immediately after reset.</p>
            </div>
          </div>
        </section>

        {/* Right form */}
        <div className="panel w-full max-w-md justify-self-center p-7 sm:p-8">
          <div className="mb-7">
            <p className="eyebrow-text">Account Recovery</p>
            <h2 className="page-title mt-2">Reset Password</h2>
            <p className="body-copy mt-2">Enter your reset token, choose a new password, and solve the CAPTCHA.</p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">

            {/* Token field */}
            <div>
              <label className="label" htmlFor="token">Reset Token *</label>
              <input
                id="token"
                type="text"
                className="input font-mono text-sm"
                placeholder="Paste your reset token here"
                value={token}
                onChange={(e) => setToken(e.target.value.trim())}
                required
              />
              <p className="mt-1 text-xs text-textDim">
                Don't have one?{" "}
                <Link to="/forgot-password" className="font-semibold text-accent hover:text-accentSoft">
                  Request a token
                </Link>
              </p>
            </div>

            {/* New password */}
            <div>
              <label className="label" htmlFor="newPassword">New Password *</label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showNew ? "text" : "password"}
                  className="input pr-12"
                  placeholder="At least 8 characters"
                  value={form.newPassword}
                  onChange={(e) => setForm((p) => ({ ...p, newPassword: sanitizePasswordInput(e.target.value, 128) }))}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNew((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-textDim hover:text-textMain"
                >
                  {showNew ? "Hide" : "Show"}
                </button>
              </div>
              <PasswordStrength password={form.newPassword} />
            </div>

            {/* Confirm password */}
            <div>
              <label className="label" htmlFor="confirmPassword">Confirm Password *</label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  className={`input pr-12 ${
                    form.confirmPassword && form.confirmPassword !== form.newPassword
                      ? "border-rose-400 focus:border-rose-400"
                      : form.confirmPassword && form.confirmPassword === form.newPassword
                      ? "border-emerald-400 focus:border-emerald-400"
                      : ""
                  }`}
                  placeholder="Re-enter new password"
                  value={form.confirmPassword}
                  onChange={(e) => setForm((p) => ({ ...p, confirmPassword: sanitizePasswordInput(e.target.value, 128) }))}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-textDim hover:text-textMain"
                >
                  {showConfirm ? "Hide" : "Show"}
                </button>
              </div>
              {form.confirmPassword && form.confirmPassword !== form.newPassword && (
                <p className="mt-1 text-xs font-semibold text-rose-600">Passwords do not match</p>
              )}
              {form.confirmPassword && form.confirmPassword === form.newPassword && (
                <p className="mt-1 text-xs font-semibold text-emerald-600">✓ Passwords match</p>
              )}
            </div>

            {/* CAPTCHA */}
            <div className="rounded-[18px] border border-[#dce8fb] bg-gradient-to-br from-[#f7fbff] to-[#eef5ff] p-4">
              <p className="eyebrow-text mb-3">Security Check</p>
              <div className="flex items-center gap-4">
                <div className="flex h-14 min-w-[7rem] items-center justify-center rounded-[14px] border-2 border-dashed border-[#b8d4ff] bg-white px-4 select-none">
                  <span className="font-display text-2xl font-bold tracking-widest text-[#1453cf]">
                    {captcha.question} = ?
                  </span>
                </div>
                <button
                  type="button"
                  onClick={refreshCaptcha}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-textDim hover:border-accent hover:text-accent"
                  title="Get a new question"
                >
                  ↻ New
                </button>
              </div>
              <div className="mt-3">
                <label className="label" htmlFor="captcha">Your Answer *</label>
                <input
                  id="captcha"
                  type="number"
                  className="input"
                  placeholder="Enter the answer"
                  value={captchaInput}
                  onChange={(e) => setCaptchaInput(e.target.value)}
                  required
                />
              </div>
            </div>

            <ErrorText message={error} />

            <button
              type="submit"
              disabled={submitting}
              className="btn-primary w-full py-3"
            >
              {submitting ? "Resetting..." : "Reset Password"}
            </button>
          </form>

          <p className="mt-6 text-sm text-textDim">
            Remembered it?{" "}
            <Link to="/login" className="font-semibold text-accent hover:text-accentSoft">
              Back to Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default ResetPasswordPage;
