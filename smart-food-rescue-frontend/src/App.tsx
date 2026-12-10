import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./lib/auth";
import { Layout } from "./components/Layout";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Spinner } from "./components/Spinner";
import { Login } from "./pages/Login";
import { Signup } from "./pages/Signup";
import { ForgotPassword } from "./pages/ForgotPassword";
import { ResetPassword } from "./pages/ResetPassword";
import { NotFound } from "./pages/NotFound";
import { DonorDashboard } from "./pages/donor/Dashboard";
import { NewDonation } from "./pages/donor/NewDonation";
import { DonorDonationDetail } from "./pages/donor/DonationDetail";
import { IncomingRequests } from "./pages/donor/IncomingRequests";
import { CharityBrowse } from "./pages/charity/Browse";
import { CharityMap } from "./pages/charity/BrowseMap";
import { CharityDonationDetail } from "./pages/charity/DonationDetail";
import { MyRequests } from "./pages/charity/MyRequests";
import { Recommendations } from "./pages/charity/Recommendations";
import { NeedProfile } from "./pages/charity/NeedProfile";
import { Profile } from "./pages/Profile";
import { Impact } from "./pages/Impact";
import { AdminDashboard } from "./pages/admin/Dashboard";
import { AdminUsers } from "./pages/admin/Users";
import { AdminDonations } from "./pages/admin/Donations";
import { AdminRequests } from "./pages/admin/Requests";
import { AdminAudit } from "./pages/admin/Audit";

const Home = () => {
  const { user, loading } = useAuth();

  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;

  if (user.role === "Donor") return <Navigate to="/donor" replace />;
  if (user.role === "Charity") return <Navigate to="/charity" replace />;
  return <Navigate to="/admin" replace />;
};

const App = () => (
  <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/signup" element={<Signup />} />
    <Route path="/forgot-password" element={<ForgotPassword />} />
    <Route path="/reset-password" element={<ResetPassword />} />

    <Route
      element={
        <ProtectedRoute roles={["Donor", "Charity", "Admin"]}>
          <Layout />
        </ProtectedRoute>
      }
    >
      <Route
        path="/donor"
        element={
          <ProtectedRoute roles={["Donor"]}>
            <DonorDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/donor/new"
        element={
          <ProtectedRoute roles={["Donor"]}>
            <NewDonation />
          </ProtectedRoute>
        }
      />
      <Route
        path="/donor/donations/:donationId"
        element={
          <ProtectedRoute roles={["Donor"]}>
            <DonorDonationDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/donor/requests"
        element={
          <ProtectedRoute roles={["Donor"]}>
            <IncomingRequests />
          </ProtectedRoute>
        }
      />

      <Route
        path="/charity"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <CharityBrowse />
          </ProtectedRoute>
        }
      />
      <Route
        path="/charity/map"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <CharityMap />
          </ProtectedRoute>
        }
      />
      <Route
        path="/charity/donations/:donationId"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <CharityDonationDetail />
          </ProtectedRoute>
        }
      />
      <Route
        path="/charity/requests"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <MyRequests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/charity/recommendations"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <Recommendations />
          </ProtectedRoute>
        }
      />

      <Route
        path="/charity/needs"
        element={
          <ProtectedRoute roles={["Charity"]}>
            <NeedProfile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/impact"
        element={
          <ProtectedRoute roles={["Donor", "Charity", "Admin"]}>
            <Impact />
          </ProtectedRoute>
        }
      />

      <Route
        path="/profile"
        element={
          <ProtectedRoute roles={["Donor", "Charity", "Admin"]}>
            <Profile />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={["Admin"]}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute roles={["Admin"]}>
            <AdminUsers />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/donations"
        element={
          <ProtectedRoute roles={["Admin"]}>
            <AdminDonations />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/requests"
        element={
          <ProtectedRoute roles={["Admin"]}>
            <AdminRequests />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit"
        element={
          <ProtectedRoute roles={["Admin"]}>
            <AdminAudit />
          </ProtectedRoute>
        }
      />
    </Route>

    <Route path="/" element={<Home />} />
    <Route path="*" element={<NotFound />} />
  </Routes>
);

export default App;
