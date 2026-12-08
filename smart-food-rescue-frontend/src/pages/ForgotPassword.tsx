import { useState } from "react";
import { Link } from "react-router-dom";
import { api, errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";

export const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [devToken, setDevToken] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await api<{ resetToken?: string }>(
        "/auth/forgot-password",
        { method: "POST", body: { email } },
      );
      // في التطوير بس الـ API بيرجّع التوكن، عشان نجرّب من غير SMTP
      setDevToken(response.data.resetToken ?? "");
      setSent(true);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <form onSubmit={submit} className="card space-y-4">
          <h1 className="text-base font-semibold">Forgot your password?</h1>
          <p className="text-sm text-slate-500">
            Enter your account email and we will send you a link to choose a new
            password.
          </p>

          {error ? <ErrorBox message={error} /> : null}

          {sent ? (
            <div className="space-y-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              <p>
                If this email has an account, a reset link is on its way. The
                link is valid for 30 minutes.
              </p>
              {devToken ? (
                <p>
                  Development mode:{" "}
                  <Link
                    className="font-medium underline"
                    to={`/reset-password?token=${devToken}`}
                  >
                    open the reset page
                  </Link>
                </p>
              ) : null}
            </div>
          ) : (
            <>
              <div>
                <label className="label" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>

              <button className="btn-primary w-full" disabled={loading}>
                {loading ? "Sending..." : "Send reset link"}
              </button>
            </>
          )}

          <p className="text-center text-sm text-slate-500">
            <Link to="/login" className="text-brand-700 hover:underline">
              Back to sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
