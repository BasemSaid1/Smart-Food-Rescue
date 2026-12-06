import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import type { Role } from "../types";
import { Spinner } from "./Spinner";

export const ProtectedRoute = ({
  roles,
  children,
}: {
  roles: Role[];
  children: ReactNode;
}) => {
  const { user, loading } = useAuth();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to="/" replace />;

  return <>{children}</>;
};
