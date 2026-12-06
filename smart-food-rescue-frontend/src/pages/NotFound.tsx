import { Link } from "react-router-dom";

export const NotFound = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-3">
    <p className="text-3xl font-semibold text-slate-700">404</p>
    <p className="text-sm text-slate-500">This page does not exist.</p>
    <Link to="/" className="btn-primary">
      Go home
    </Link>
  </div>
);
