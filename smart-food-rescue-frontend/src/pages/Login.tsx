import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { errorMessage } from "../lib/api";
import { ErrorBox } from "../components/Spinner";

export const Login = () => {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(
        user.role === "Donor"
          ? "/donor"
          : user.role === "Charity"
            ? "/charity"
            : "/admin",
        { replace: true },
      );
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center gap-3">
          <img src="/leaf.svg" alt="" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-semibold">Smart Food Rescue</h1>
            <p className="text-sm text-slate-500">
              Rescue surplus food, feed people
            </p>
          </div>
        </div>

        <form onSubmit={submit} className="card space-y-4">
          <h2 className="text-base font-semibold">Sign in</h2>
          {error ? <ErrorBox message={error} /> : null}
          {!error && sessionExpired ? (
            <ErrorBox message="Your session expired, please sign in again" />
          ) : null}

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

          <div>
            <label className="label" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          <div className="text-right text-sm">
            <Link
              to="/forgot-password"
              className="text-brand-700 hover:underline"
            >
              Forgot your password?
            </Link>
          </div>

          <button className="btn-primary w-full" disabled={loading}>
            {loading ? "Signing in..." : "Sign in"}
          </button>

          <p className="text-center text-sm text-slate-500">
            New here?{" "}
            <Link to="/signup" className="text-brand-700 hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
};
