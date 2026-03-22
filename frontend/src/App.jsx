import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleProtectedRoute from "./components/RoleProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import AddPropertyPage from "./pages/AddPropertyPage";
import AdminReadyPage from "./pages/AdminReadyPage";
import DashboardPage from "./pages/DashboardPage";
import EMIPage from "./pages/EMIPage";
import EMIProcessing from "./pages/EMIProcessing";
import EMISuccess from "./pages/EMISuccess";
import ForgotPasswordPage from "./pages/ForgotPasswordPage";
import IntroPage from "./pages/IntroPage";
import LoginPage from "./pages/LoginPage";
import OwnedProperty from "./pages/OwnedProperty";
import ProfilePage from "./pages/ProfilePage";
import PropertyDetailsPage from "./pages/PropertyDetailsPage";
import RegisterPage from "./pages/RegisterPage";
import ResetPasswordPage from "./pages/ResetPasswordPage";
import SearchPropertiesPage from "./pages/SearchPropertiesPage";

function App() {
  return (
    <Routes>
      <Route path="/" element={<IntroPage />} />
      <Route path="/intro" element={<Navigate to="/" replace />} />
      <Route path="/search" element={<Navigate to="/" replace />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="add-property" element={<AddPropertyPage />} />
        <Route path="search" element={<SearchPropertiesPage />} />
        <Route path="my-property/:propertyId" element={<OwnedProperty />} />
        <Route path="property/:propertyId" element={<PropertyDetailsPage />} />
        <Route path="property/:propertyId/buy" element={<EMIPage />} />
        <Route path="emi/processing" element={<EMIProcessing />} />
        <Route path="emi/success" element={<EMISuccess />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route
          path="admin"
          element={
            <RoleProtectedRoute role="admin">
              <AdminReadyPage />
            </RoleProtectedRoute>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
