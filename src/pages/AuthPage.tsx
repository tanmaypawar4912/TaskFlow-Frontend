import { isAxiosError } from "axios";
import { useState, type FormEvent } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import Logo from "../components/Logo";
import GoogleLoginButton from "../components/GoogleLoginButton";
import { useAuth } from "../context/AuthContext";

interface AuthPageProps {
  mode: "login" | "register";
}

const duplicate = "This email already has a TaskFlow account.";
interface LocationState {
  email?: string;
  from?: string;
}

export default function AuthPage({ mode }: AuthPageProps) {
  const loginMode = mode === "login";

  const { login, register } = useAuth();

  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    name: "",
    email: loginMode
      ? (location.state as LocationState | null)?.email || ""
      : "",
    password: "",
    confirm: "",
  });

  const [showPassword, setShowPassword] = useState(false);

  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const locationState = location.state as LocationState | null;

  const next = locationState?.from || "/dashboard";

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((previous) => ({
      ...previous,
      [field]: value,
    }));

    if (error) {
      setError("");
    }
  };

  const validateForm = (): boolean => {
    const email = form.email.trim();
    const password = form.password;

    if (!email || !password) {
      setError("Email and password are required.");
      return false;
    }

    if (!loginMode && form.name.trim().length < 2) {
      setError("Please enter your full name.");
      return false;
    }

    if (!loginMode && form.confirm !== password) {
      setError("Passwords do not match.");
      return false;
    }

    if (password.length < 8) {
      setError("Use at least 8 characters for your password.");
      return false;
    }

    return true;
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    setError("");

    if (!validateForm()) {
      return;
    }

    setBusy(true);

    try {
      if (loginMode) {
        await login({
          email: form.email.trim(),
          password: form.password,
        });
      } else {
        await register({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        });
      }

      navigate(next, {
        replace: true,
      });
    } catch (submitError: unknown) {
      const status = isAxiosError(submitError)
        ? submitError.response?.status
        : undefined;
      setShowPassword(false);
      setShowConfirmPassword(false);
      if (!loginMode && status === 409) {
        setError(duplicate);
        setForm((prev) => ({ ...prev, password: "", confirm: "" }));
      } else if (loginMode && status === 401) {
        setError(
          "Email or password didn’t match. If you joined with Google, use Continue with Google below.",
        );
      } else if (status === 429)
        setError("Too many attempts. Please wait before trying again.");
      else if (status === 400 || status === 422)
        setError("Check your email and password requirements.");
      else
        setError(
          "Could not reach the sign-in service. Please try again later.",
        );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      {/* LEFT VISUAL */}
      <div className="authArt">
        <Logo />
        <div>
          <h1>
            Make room
            <br /> for focus.
          </h1>
          <p>Your tasks, calendar and AI planner in one place.</p>
        </div>
      </div>
      <div
        className="auth-panel"
        style={{ gridTemplateColumns: "minmax(0,1fr)" }}
      >
        <div className="auth-card">
          {/* MOBILE LOGO */}
          <div className="auth-mobile-logo">
            <Logo />
          </div>

          {/* HEADING */}
          <div className="auth-heading">
            <span className="eyebrow">
              {loginMode ? "SIGN IN" : "GET STARTED"}
            </span>

            <h2>{loginMode ? "Welcome back" : "Create your account"}</h2>

            <p>
              {loginMode
                ? "Sign in to continue your workspace."
                : "Create your workspace and make your next move clear."}
            </p>
          </div>

          {/* FORM */}
          <form onSubmit={submit} className="auth-form" noValidate>
            {/* NAME */}
            {!loginMode && (
              <label>
                Full name
                <input
                  value={form.name}
                  onChange={(event) => updateField("name", event.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                  disabled={busy}
                />
              </label>
            )}

            {/* EMAIL */}
            <label>
              Email
              <input
                value={form.email}
                onChange={(event) => updateField("email", event.target.value)}
                placeholder="you@example.com"
                type="email"
                autoComplete="email"
                disabled={busy}
              />
            </label>

            {/* PASSWORD */}
            <label>
              Password
              <div className="password-wrap">
                <input
                  value={form.password}
                  onChange={(event) =>
                    updateField("password", event.target.value)
                  }
                  placeholder="Minimum 8 characters"
                  type={showPassword ? "text" : "password"}
                  autoComplete={loginMode ? "current-password" : "new-password"}
                  disabled={busy}
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((previous) => !previous)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  disabled={busy}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>

            {/* CONFIRM PASSWORD */}
            {!loginMode && (
              <label>
                Confirm password
                <div className="password-wrap">
                  <input
                    value={form.confirm}
                    onChange={(event) =>
                      updateField("confirm", event.target.value)
                    }
                    placeholder="Repeat password"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    disabled={busy}
                  />

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowConfirmPassword((previous) => !previous)
                    }
                    aria-label={
                      showConfirmPassword
                        ? "Hide confirmation password"
                        : "Show confirmation password"
                    }
                    disabled={busy}
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </label>
            )}

            {/* ERROR */}
            {error && (
              <div className="form-error" role="alert" aria-live="polite">
                <ShieldCheck size={16} />

                <span>
                  {error}
                  {error === duplicate && (
                    <>
                      {" "}
                      <Link
                        style={{
                          textDecoration: "underline",
                          color: "inherit",
                        }}
                        to="/login"
                        state={{ email: form.email.trim(), from: next }}
                      >
                        Sign in instead
                      </Link>{" "}
                      or continue with Google below if you used Google.
                    </>
                  )}
                </span>
              </div>
            )}

            {/* SUBMIT */}
            <button type="submit" className="btn primary wide" disabled={busy}>
              {busy ? "Working…" : loginMode ? "Sign in" : "Create account"}

              <ArrowRight size={17} />
            </button>
          </form>

          {import.meta.env.VITE_GOOGLE_CLIENT_ID && (
            <>
              <div className="divider">
                <span>or continue with</span>
              </div>

              {/* GOOGLE */}
              <GoogleLoginButton />
            </>
          )}

          {/* AUTH SWITCH */}
          <p className="auth-switch">
            {loginMode ? (
              <>
                New to TaskFlow? <Link to="/register">Create an account</Link>
              </>
            ) : (
              <>
                Already have an account? <Link to="/login">Sign in</Link>
              </>
            )}
          </p>

          {/* TRUST */}
          <div className="trust-row">
            <span>
              <CheckCircle2 size={15} />
              Secure session
            </span>

            <span>
              <ShieldCheck size={15} />
              Your tasks stay private
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
