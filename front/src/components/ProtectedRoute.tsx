import { RoleRoute } from "./RoleRoute";

type ProtectedRouteProps = {
  children: React.ReactNode;
};

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  return (
    <RoleRoute allowedRoles={["organizer"]} fallbackTo="/join">
      {children}
    </RoleRoute>
  );
}
