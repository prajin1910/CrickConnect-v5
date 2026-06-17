import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider, useAuth } from "@/hooks/use-auth";
import { ThemeProvider } from "@/components/theme-provider";
import { setBaseUrl, setAuthTokenGetter } from "@workspace/api-client-react";

import { Navbar, BottomNav } from "@/components/layout";
import Home from "@/pages/home";
import Login from "@/pages/login";
import Register from "@/pages/register";
import VerifyEmail from "@/pages/verify-email";
import Dashboard from "@/pages/dashboard";
import NotFound from "@/pages/not-found";

import Players from "@/pages/players";
import PlayerProfile from "@/pages/player-profile";
import Teams from "@/pages/teams";
import CreateTeam from "@/pages/create-team";
import TeamDetail from "@/pages/team-detail";
import NeedPlayers from "@/pages/need-players";
import CreateNeedPlayer from "@/pages/create-need-player";
import Matches from "@/pages/matches";
import CreateMatch from "@/pages/create-match";
import MatchDetail from "@/pages/match-detail";
import Notifications from "@/pages/notifications";
import Leaderboards from "@/pages/leaderboards";
import Profile from "@/pages/profile";
import Stats from "@/pages/stats";

setBaseUrl("/api");
setAuthTokenGetter(() => localStorage.getItem("crickconnect_token") || "");

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

function ProtectedRoute({ component: Component, ...rest }: any) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) return <div className="p-8">Loading...</div>;

  return isAuthenticated ? <Component {...rest} /> : <Login />;
}

function Router() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 pb-16 md:pb-0">
        <Switch>
          <Route path="/" component={Home} />
          <Route path="/login" component={Login} />
          <Route path="/register" component={Register} />
          <Route path="/verify-email" component={VerifyEmail} />
          <Route path="/players" component={Players} />
          <Route path="/players/:userId" component={PlayerProfile} />
          
          <Route path="/dashboard">{() => <ProtectedRoute component={Dashboard} />}</Route>
          <Route path="/teams">{() => <ProtectedRoute component={Teams} />}</Route>
          <Route path="/teams/new">{() => <ProtectedRoute component={CreateTeam} />}</Route>
          <Route path="/teams/:teamId">{() => <ProtectedRoute component={TeamDetail} />}</Route>
          <Route path="/need-players">{() => <ProtectedRoute component={NeedPlayers} />}</Route>
          <Route path="/need-players/new">{() => <ProtectedRoute component={CreateNeedPlayer} />}</Route>
          <Route path="/matches">{() => <ProtectedRoute component={Matches} />}</Route>
          <Route path="/matches/new">{() => <ProtectedRoute component={CreateMatch} />}</Route>
          <Route path="/matches/:matchId">{() => <ProtectedRoute component={MatchDetail} />}</Route>
          <Route path="/notifications">{() => <ProtectedRoute component={Notifications} />}</Route>
          <Route path="/leaderboards">{() => <ProtectedRoute component={Leaderboards} />}</Route>
          <Route path="/profile">{() => <ProtectedRoute component={Profile} />}</Route>
          <Route path="/stats">{() => <ProtectedRoute component={Stats} />}</Route>
          
          <Route component={NotFound} />
        </Switch>
      </main>
      <BottomNav />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider defaultTheme="dark">
      <QueryClientProvider client={queryClient}>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <AuthProvider>
            <TooltipProvider>
              <Router />
              <Toaster />
            </TooltipProvider>
          </AuthProvider>
        </WouterRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;