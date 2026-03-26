import { Navigate } from "react-router";

type RoleRouteProps = {
  children: React.ReactNode;
  allowedRoles: Array<"organizer" | "player">;
  fallbackTo?: string;
};

export function RoleRoute({
  children,
  allowedRoles,
  fallbackTo = "/login",
}: RoleRouteProps) {
  let token: string | null = null;
  let role: string | null = null;
  try {
    token = localStorage.getItem("auth_token");
    role = localStorage.getItem("auth_role");
  } catch {
    token = null;
    role = null;
  }

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  if (!role || !allowedRoles.includes(role as "organizer" | "player")) {
    return <Navigate to={fallbackTo} replace />;
  }

  return <>{children}</>;
}
