import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Swords,
  MapPin,
  Clock,
  Calendar,
  ArrowLeft,
  Play,
  Users,
  Target,
  TrendingUp,
  Shield,
} from "lucide-react";

export default function MatchDetail() {
  const { matchId } = useParams();
  const [match, setMatch] = useState(null);
  const [user, setUser] = useState(null);
  const [teamA, setTeamA] = useState(null);
  const [teamB, setTeamB] = useState(null);
  const [innings, setInnings] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [battingStats, setBattingStats] = useState([]);
  const [bowlingStats, setBowlingStats] = useState([]);
  const [userMap, setUserMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [hasConfirmed, setHasConfirmed] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);

        const matchData = await base44.entities.Match.get(matchId);
        setMatch(matchData);

        const [tA, tB, inns, parts] = await Promise.all([
          base44.entities.Team.get(matchData.team_a_id).catch(() => null),
          base44.entities.Team.get(matchData.team_b_id).catch(() => null),
          base44.entities.Innings
            .filter({ match_id: matchId }, "innings_number", 10)
            .catch(() => []),
          base44.entities.MatchParticipant
            .filter({ match_id: matchId })
            .catch(() => []),
        ]);

        setTeamA(tA);
        setTeamB(tB);
        setInnings(inns);
        setParticipants(parts);

        if (matchData.status === "completed" && inns.length > 0) {
          const inningIds = inns.map((i) => i.id);
          const [batStats, bowlStats] = await Promise.all([
            base44.entities.BattingStats
              .filter({ match_id: matchId })
              .catch(() => []),
            base44.entities.BowlingStats
              .filter({ match_id: matchId })
              .catch(() => []),
          ]);
          setBattingStats(batStats);
          setBowlingStats(bowlStats);

          // Fetch user names for stats display
          const allUserIds = [
            ...new Set([
              ...batStats.map(s => s.user_id),
              ...bowlStats.map(s => s.user_id),
            ].filter(Boolean))
          ];
          if (allUserIds.length > 0) {
            const allUsers = await base44.entities.User.list("-created_date", 1000).catch(() => []);
            const uMap = {};
            allUsers.forEach(u => (uMap[u.id] = u));
            setUserMap(uMap);
          }
        } else {
          // Even for non-completed matches, fetch users for participant display
          const allUsers = await base44.entities.User.list("-created_date", 1000).catch(() => []);
          const uMap = {};
          allUsers.forEach(u => (uMap[u.id] = u));
          setUserMap(uMap);
        }

        // Check if current user already confirmed participation
        if (currentUser && parts.some(p => p.user_id === currentUser.id)) {
          setHasConfirmed(true);
        }
      } catch (e) {
        console.error("Failed to load match", e);
      }
      setLoading(false);
    }
    load();
  }, [matchId]);

  const getStatusColor = (status) => {
    const map = {
      upcoming: "bg-chart-2/10 text-chart-2 border-chart-2/20",
      live: "bg-red-500/10 text-red-400 border-red-500/20 animate-pulse",
      completed: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
      cancelled: "bg-muted text-muted-foreground",
    };
    return map[status] || "";
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6">
        <Skeleton className="h-12 w-32" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="text-center py-16">
        <Swords className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
        <p className="text-muted-foreground">Match not found</p>
        <Link to="/matches">
          <Button variant="outline" className="mt-4 rounded-xl">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to Matches
          </Button>
        </Link>
      </div>
    );
  }

  const InningsSummary = ({ inn }) => {
    const team = inn.batting_team_id === match.team_a_id ? teamA : teamB;
    return (
      <div className="flex items-center justify-between p-3 rounded-xl bg-accent/20">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-primary" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {team?.team_name || "Team"} — Innings {inn.innings_number}
            </p>
            <p className="text-xs text-muted-foreground">
              {inn.status === "in_progress"
                ? `${inn.total_runs}/${inn.total_wickets} (${inn.total_overs} ov)`
                : inn.status === "completed"
                ? `${inn.total_runs}/${inn.total_wickets} in ${inn.total_overs} overs`
                : "Yet to start"}
            </p>
          </div>
        </div>
        <Badge
          className={
            inn.status === "in_progress"
              ? "bg-red-500/10 text-red-400 animate-pulse"
              : "bg-muted text-muted-foreground"
          }
        >
          {inn.status}
        </Badge>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Link
        to="/matches"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Matches
      </Link>

      {/* Match Header */}
      <Card className="glass border-border/30 overflow-hidden">
        <div className="gradient-hero p-6 text-center">
          <Badge className={`mb-3 ${getStatusColor(match.status)}`}>
            {match.status}
          </Badge>
          <div className="flex items-center justify-center gap-6">
            <div>
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-chart-2 to-primary flex items-center justify-center mx-auto mb-2">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <p className="font-display font-bold text-xl text-foreground">
                {teamA?.team_name || "Team A"}
              </p>
            </div>
            <div className="text-center">
              <p className="font-display font-bold text-3xl text-foreground">
                VS
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {match.custom_overs} overs • {match.ball_type}
              </p>
            </div>
            <div>
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-chart-3 to-chart-4 flex items-center justify-center mx-auto mb-2">
                <Shield className="w-8 h-8 text-white" />
              </div>
              <p className="font-display font-bold text-xl text-foreground">
                {teamB?.team_name || "Team B"}
              </p>
            </div>
          </div>
        </div>
        <CardContent className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <MapPin className="w-4 h-4" />
            {match.ground_name}, {match.city}
            {match.area ? `, ${match.area}` : ""}
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {match.date}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="w-4 h-4" />
              {match.start_time}
              {match.estimated_end_time && ` — ${match.estimated_end_time}`}
            </span>
          </div>
          {match.description && (
            <p className="text-sm text-muted-foreground">
              {match.description}
            </p>
          )}
          <div className="flex gap-2 pt-2">
            {match.status === "live" && (
              <Link to={`/matches/${matchId}/score`}>
                <Button className="rounded-xl gap-2">
                  <Play className="w-4 h-4" /> Live Scoring
                </Button>
              </Link>
            )}
            {match.status === "upcoming" && user && (
              <Button
                variant={hasConfirmed ? "ghost" : "outline"}
                className="rounded-xl"
                disabled={confirming || hasConfirmed}
                onClick={async () => {
                  setConfirming(true);
                  try {
                    await base44.entities.MatchParticipant.create({
                      match_id: matchId,
                      user_id: user.id,
                      team_id: "",
                    });
                    setHasConfirmed(true);
                    setParticipants(prev => [...prev, { match_id: matchId, user_id: user.id }]);
                    toast({ title: "Confirmed!", description: "You've confirmed your participation." });
                  } catch (e) {
                    toast({ title: "Error", description: "Failed to confirm.", variant: "destructive" });
                  }
                  setConfirming(false);
                }}
              >
                <Users className="w-4 h-4 mr-2" />
                {hasConfirmed ? "Participation Confirmed ✓" : confirming ? "Confirming..." : "Confirm Participation"}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Innings */}
      {innings.length > 0 && (
        <Card className="glass border-border/30">
          <CardHeader>
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Swords className="w-5 h-5 text-primary" />
              Innings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {innings.map((inn) => (
              <InningsSummary key={inn.id} inn={inn} />
            ))}
          </CardContent>
        </Card>
      )}

      {/* Completed Match Stats */}
      {match.status === "completed" && battingStats.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="glass border-border/30">
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-chart-2" />
                Batting
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {battingStats.map((stat) => (
                  <div
                    key={stat.id}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-accent/30"
                  >
                    <span className="text-sm text-foreground">
                      {userMap[stat.user_id]?.full_name || userMap[stat.user_id]?.email || "Player"}
                    </span>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-foreground font-semibold">
                        {stat.runs}
                        {stat.is_not_out ? "*" : ""}
                      </span>
                      <span className="text-muted-foreground">
                        {stat.balls_faced}b
                      </span>
                      <span className="text-muted-foreground">
                        4s: {stat.fours}
                      </span>
                      <span className="text-muted-foreground">
                        6s: {stat.sixes}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="glass border-border/30">
            <CardHeader>
              <CardTitle className="font-display text-lg flex items-center gap-2">
                <Target className="w-5 h-5 text-chart-3" />
                Bowling
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {bowlingStats.map((stat) => (
                  <div
                    key={stat.id}
                    className="flex items-center justify-between p-2.5 rounded-lg hover:bg-accent/30"
                  >
                    <span className="text-sm text-foreground">
                      {userMap[stat.user_id]?.full_name || userMap[stat.user_id]?.email || "Player"}
                    </span>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="text-muted-foreground">
                        {stat.overs_bowled} ov
                      </span>
                      <span className="text-muted-foreground">
                        M: {stat.maidens}
                      </span>
                      <span className="text-foreground font-semibold">
                        {stat.wickets}w
                      </span>
                      <span className="text-muted-foreground">
                        {stat.runs_conceded} runs
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}