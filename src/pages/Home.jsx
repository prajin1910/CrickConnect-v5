import React, { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Swords,
  Shield,
  Trophy,
  Users,
  Clock,
  Calendar,
  MapPin,
  Bell,
  ArrowRight,
  Activity,
  UserCircle,
} from "lucide-react";

export default function Home() {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [upcomingMatches, setUpcomingMatches] = useState([]);
  const [recentMatches, setRecentMatches] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [needPosts, setNeedPosts] = useState([]);
  const [teamRequests, setTeamRequests] = useState([]);
  const [matchChallenges, setMatchChallenges] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboard() {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);

        const [
          profileData,
          matches,
          notifs,
          posts,
          userTeams,
          allMembers,
        ] = await Promise.all([
          base44.entities.Profile
            .filter({ created_by_id: currentUser.id })
            .then((r) => r[0] || null)
            .catch(() => null),
          base44.entities.Match
            .list("-date", 20)
            .catch(() => []),
          base44.entities.Notification
            .filter({ user_id: currentUser.id, read: false }, "-created_date", 10)
            .catch(() => []),
          base44.entities.NeedPlayerPost
            .filter({ status: "open" }, "-created_date", 5)
            .catch(() => []),
          base44.entities.Team.list().catch(() => []),
          base44.entities.TeamMember
            .filter({ user_id: currentUser.id })
            .catch(() => []),
        ]);

        setProfile(profileData);
        setNotifications(notifs);
        setNeedPosts(posts);
        setTeams(userTeams);

        const memberTeamIds = allMembers.map((m) => m.team_id);

        const upcoming = matches.filter((m) => m.status === "upcoming");
        const recent = matches
          .filter((m) => m.status === "completed" || m.status === "live")
          .slice(0, 5);

        setUpcomingMatches(upcoming);
        setRecentMatches(recent);

        if (memberTeamIds.length > 0) {
          const [reqs, challenges] = await Promise.all([
            base44.entities.TeamJoinRequest
              .filter({ team_id: { $in: memberTeamIds }, status: "pending" })
              .catch(() => []),
            base44.entities.MatchChallenge
              .filter({
                challenged_team_id: { $in: memberTeamIds },
                status: "pending",
              })
              .catch(() => []),
          ]);
          setTeamRequests(reqs);
          setMatchChallenges(challenges);
        }
      } catch (e) {
        // public app - user might not be logged in
        setUser(null);
      }
      setLoading(false);
    }
    loadDashboard();
  }, []);

  const StatCard = ({ icon: Icon, label, value, color }) => (
    <Card className="glass border-border/30 hover:border-primary/30 transition-all duration-300">
      <CardContent className="p-4 flex items-center gap-4">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center bg-${color}/10`}
        >
          <Icon className={`w-5 h-5 text-${color}`} />
        </div>
        <div>
          <p className="text-2xl font-display font-bold text-foreground">
            {value}
          </p>
          <p className="text-xs text-muted-foreground">{label}</p>
        </div>
      </CardContent>
    </Card>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-48 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center">
        <div className="w-20 h-20 rounded-2xl bg-primary/10 flex items-center justify-center mb-6">
          <Swords className="w-10 h-10 text-primary" />
        </div>
        <h1 className="text-3xl font-display font-bold text-foreground mb-3">
          Welcome to CrickConnect
        </h1>
        <p className="text-muted-foreground max-w-md mb-8">
          The ultimate cricket networking platform. Discover players, form
          teams, schedule matches, and track your stats.
        </p>
        <div className="flex gap-3">
          <Link to="/login">
            <Button className="bg-primary text-primary-foreground hover:bg-primary/90 rounded-xl">
              Sign In
            </Button>
          </Link>
          <Link to="/discover">
            <Button variant="outline" className="rounded-xl">
              Explore Players
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="gradient-hero rounded-2xl p-6 md:p-8 border border-primary/10">
        <div className="flex flex-col md:flex-row md:items-center gap-4">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-chart-2 flex items-center justify-center text-primary-foreground text-xl font-bold flex-shrink-0">
            {user.full_name?.[0] || "?"}
          </div>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl md:text-3xl font-display font-bold text-foreground">
              Welcome back, {user.full_name || user.email}
            </h1>
            <p className="text-muted-foreground mt-1">
              {profile
                ? `${profile.playing_role} • ${profile.skill_level} • ${profile.city}`
                : "Complete your cricket profile to get started"}
            </p>
          </div>
          <Link to="/profile">
            <Button variant="outline" className="rounded-xl gap-2">
              <UserCircle className="w-4 h-4" />
              {profile ? "Edit Profile" : "Setup Profile"}
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Row */}
      {profile && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <StatCard
            icon={Swords}
            label="Matches"
            value={recentMatches.length}
            color="primary"
          />
          <StatCard
            icon={Shield}
            label="Teams"
            value={teams.length}
            color="chart-2"
          />
          <StatCard
            icon={Trophy}
            label="Wins"
            value="—"
            color="chart-3"
          />
          <StatCard
            icon={Activity}
            label="Availability"
            value={profile.availability_status || "—"}
            color="chart-4"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Column */}
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Matches */}
          <Card className="glass border-border/30">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary" />
                Upcoming Matches
              </CardTitle>
              <Link to="/matches">
                <Button variant="ghost" size="sm" className="gap-1">
                  View All <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {upcomingMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No upcoming matches.{" "}
                  <Link to="/matches" className="text-primary hover:underline">
                    Create one
                  </Link>
                </p>
              ) : (
                <div className="space-y-3">
                  {upcomingMatches.slice(0, 3).map((match) => (
                    <Link
                      key={match.id}
                      to={`/matches/${match.id}`}
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-accent/50 transition-colors"
                    >
                      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                        <Swords className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {match.ground_name}
                        </p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <MapPin className="w-3 h-3" />
                          {match.city}
                          <span className="mx-1">•</span>
                          <Clock className="w-3 h-3" />
                          {match.date} at {match.start_time}
                        </div>
                      </div>
                      <Badge className="bg-primary/10 text-primary border-primary/20 text-xs">
                        {match.custom_overs} ov
                      </Badge>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Need Players Board */}
          <Card className="glass border-border/30">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Users className="w-5 h-5 text-chart-3" />
                Need Players
              </CardTitle>
              <Link to="/need-players">
                <Button variant="ghost" size="sm" className="gap-1">
                  View All <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent>
              {needPosts.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-6">
                  No open requirements right now.
                </p>
              ) : (
                <div className="space-y-3">
                  {needPosts.map((post) => (
                    <Link
                      key={post.id}
                      to="/need-players"
                      className="flex items-center gap-3 p-3 rounded-xl hover:bg-accent/50 transition-colors"
                    >
                      <div className="w-10 h-10 rounded-lg bg-chart-3/10 flex items-center justify-center">
                        <Users className="w-5 h-5 text-chart-3" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-foreground truncate">
                          {post.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {post.city} • {post.date} • {post.overs} overs • Need{" "}
                          {post.players_needed}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Side Column */}
        <div className="space-y-6">
          {/* Notifications */}
          <Card className="glass border-border/30">
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary" />
                Notifications
                {notifications.length > 0 && (
                  <Badge className="ml-auto bg-primary text-primary-foreground text-xs">
                    {notifications.length}
                  </Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {notifications.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No new notifications
                </p>
              ) : (
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className="p-2.5 rounded-lg hover:bg-accent/30 transition-colors"
                    >
                      <p className="text-sm font-medium text-foreground">
                        {n.title}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                        {n.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Team Requests */}
          {teamRequests.length > 0 && (
            <Card className="glass border-border/30 border-l-4 border-l-primary">
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Shield className="w-5 h-5 text-primary" />
                  Team Requests
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {teamRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-accent/20"
                    >
                      <p className="text-sm text-foreground">
                        Player wants to join your team
                      </p>
                      <Link to="/teams">
                        <Button size="sm" className="rounded-lg text-xs">
                          Review
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Match Challenges */}
          {matchChallenges.length > 0 && (
            <Card className="glass border-border/30 border-l-4 border-l-chart-3">
              <CardHeader className="pb-2">
                <CardTitle className="font-display text-lg flex items-center gap-2">
                  <Swords className="w-5 h-5 text-chart-3" />
                  Match Challenges
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {matchChallenges.map((ch) => (
                    <div
                      key={ch.id}
                      className="flex items-center justify-between p-2.5 rounded-lg bg-chart-3/10"
                    >
                      <p className="text-sm text-foreground">
                        Team challenged you to a match
                      </p>
                      <Link to="/matches">
                        <Button size="sm" className="rounded-lg text-xs">
                          Respond
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Activity */}
          <Card className="glass border-border/30">
            <CardHeader className="pb-2">
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Clock className="w-5 h-5 text-muted-foreground" />
                Recent Matches
              </CardTitle>
            </CardHeader>
            <CardContent>
              {recentMatches.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No recent match activity
                </p>
              ) : (
                <div className="space-y-2">
                  {recentMatches.map((match) => (
                    <Link
                      key={match.id}
                      to={`/matches/${match.id}`}
                      className="flex items-center gap-2 p-2 rounded-lg hover:bg-accent/30 transition-colors"
                    >
                      <Badge
                        className={`text-[10px] ${match.status === "live"
                            ? "bg-red-500/10 text-red-500 border-red-500/20"
                            : "bg-muted text-muted-foreground"
                          }`}
                      >
                        {match.status}
                      </Badge>
                      <span className="text-sm text-foreground truncate flex-1">
                        {match.ground_name}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {match.date}
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}