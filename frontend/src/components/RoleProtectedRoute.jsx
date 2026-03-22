import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function RoleProtectedRoute({ children, role = "admin" }) {
  const { user } = useAuth();

  if (!user || user.role !== role) {
    return <Navigate to="/app" replace />;
  }

  return children;
}

export default RoleProtectedRoute;
