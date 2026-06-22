import { Toaster } from "@/components/ui/toaster";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClientInstance } from "@/lib/query-client";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import PageNotFound from "./lib/PageNotFound";
import { AuthProvider, useAuth } from "@/lib/AuthContext";
import UserNotRegisteredError from "@/components/UserNotRegisteredError";
import ScrollToTop from "./components/ScrollToTop";
import { useEffect } from "react";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import ForgotPassword from "@/pages/ForgotPassword";
import ResetPassword from "@/pages/ResetPassword";
import Layout from "@/components/Layout";
import Home from "@/pages/Home";
import Discover from "@/pages/Discover";
import Profile from "@/pages/Profile";
import Teams from "@/pages/Teams";
import TeamDetail from "@/pages/TeamDetail";
import Matches from "@/pages/Matches";
import MatchDetail from "@/pages/MatchDetail";
import NeedPlayers from "@/pages/NeedPlayers";
import Leaderboards from "@/pages/Leaderboards";
import LiveScoring from "@/pages/LiveScoring";
import AdminPortal from "@/pages/AdminPortal";

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } =
    useAuth();

  // Handle auth redirect in useEffect to avoid render-during-render issues
  useEffect(() => {
    if (authError?.type === "auth_required") {
      // Clear stale token before redirecting
      localStorage.removeItem("token");
      localStorage.removeItem("base44_access_token");
      navigateToLogin();
    }
  }, [authError, navigateToLogin]);

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-[3px] border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-sm text-muted-foreground font-medium">
            Loading CrickConnect...
          </p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === "user_not_registered") {
      return <UserNotRegisteredError />;
    } else if (authError.type === "auth_required") {
      // Redirect is handled by useEffect above, render nothing while it fires
      return null;
    }
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/discover" element={<Discover />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/teams" element={<Teams />} />
        <Route path="/teams/:teamId" element={<TeamDetail />} />
        <Route path="/matches" element={<Matches />} />
        <Route path="/matches/:matchId" element={<MatchDetail />} />
        <Route path="/matches/:matchId/score" element={<LiveScoring />} />
        <Route path="/need-players" element={<NeedPlayers />} />
        <Route path="/leaderboards" element={<Leaderboards />} />
        <Route path="/admin" element={<AdminPortal />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  useEffect(() => {
    const theme = localStorage.getItem("crickconnect-theme") || "dark";
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <AuthenticatedApp />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}

export default App;