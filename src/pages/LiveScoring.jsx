import React, { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  ArrowLeft,
  Play,
  Pause,
  Trophy,
} from "lucide-react";

const BALL_EVENTS = [
  { type: "0", label: "0", runs: 0, color: "bg-muted hover:bg-muted/80" },
  { type: "1", label: "1", runs: 1, color: "bg-chart-2/20 hover:bg-chart-2/40 text-chart-2" },
  { type: "2", label: "2", runs: 2, color: "bg-chart-2/20 hover:bg-chart-2/40 text-chart-2" },
  { type: "3", label: "3", runs: 3, color: "bg-chart-2/30 hover:bg-chart-2/50 text-chart-2" },
  { type: "4", label: "4", runs: 4, color: "bg-emerald-500/20 hover:bg-emerald-500/40 text-emerald-400" },
  { type: "6", label: "6", runs: 6, color: "bg-emerald-500/30 hover:bg-emerald-500/50 text-emerald-400" },
  { type: "wicket", label: "W", runs: 0, color: "bg-red-500/20 hover:bg-red-500/40 text-red-400" },
  { type: "no_ball", label: "NB", runs: 1, color: "bg-amber-500/20 hover:bg-amber-500/40 text-amber-400" },
  { type: "wide", label: "WD", runs: 1, color: "bg-amber-500/20 hover:bg-amber-500/40 text-amber-400" },
  { type: "bye", label: "B", runs: 0, color: "bg-muted hover:bg-muted/80" },
  { type: "leg_bye", label: "LB", runs: 0, color: "bg-muted hover:bg-muted/80" },
];

export default function LiveScoring() {
  const { matchId } = useParams();
  const [user, setUser] = useState(null);
  const [match, setMatch] = useState(null);
  const [teamA, setTeamA] = useState(null);
  const [teamB, setTeamB] = useState(null);
  const [currentInnings, setCurrentInnings] = useState(null);
  const [ballEvents, setBallEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scoring, setScoring] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const currentUser = await base44.auth.me();
        setUser(currentUser);

        const matchData = await base44.entities.Match.get(matchId);
        setMatch(matchData);

        const [tA, tB] = await Promise.all([
          base44.entities.Team.get(matchData.team_a_id).catch(() => null),
          base44.entities.Team.get(matchData.team_b_id).catch(() => null),
        ]);
        setTeamA(tA);
        setTeamB(tB);

        // Load current innings
        const inns = await base44.entities.Innings
          .filter({ match_id: matchId, status: "in_progress" }, "-innings_number", 1)
          .then((r) => r[0] || null)
          .catch(() => null);

        if (inns) {
          setCurrentInnings(inns);
          const events = await base44.entities.BallEvent
            .filter({ innings_id: inns.id }, "ball_number", 200)
            .catch(() => []);
          setBallEvents(events);
        }
      } catch (e) {
        console.error("Failed to load scoring", e);
      }
      setLoading(false);
    }
    load();
  }, [matchId]);

  // Subscribe to innings updates
  useEffect(() => {
    if (!matchId) return;
    const unsub = base44.entities.Innings.subscribe((event) => {
      if (
        event.data.match_id === matchId &&
        event.data.status === "in_progress"
      ) {
        setCurrentInnings(event.data);
      }
    });
    return unsub;
  }, [matchId]);

  // Subscribe to ball events
  useEffect(() => {
    if (!currentInnings) return;
    const unsub = base44.entities.BallEvent.subscribe((event) => {
      if (event.data.innings_id === currentInnings.id) {
        setBallEvents((prev) => [...prev, event.data]);
      }
    });
    return unsub;
  }, [currentInnings?.id]);

  const startMatch = async () => {
    try {
      await base44.entities.Match.update(matchId, { status: "live" });
      setMatch((prev) => ({ ...prev, status: "live" }));
      toast({ title: "Match started!" });
    } catch (e) {
      toast({ title: "Error", description: "Failed to start match.", variant: "destructive" });
    }
  };

  const createInnings = async (battingTeamId, bowlingTeamId, number) => {
    try {
      const inn = await base44.entities.Innings.create({
        match_id: matchId,
        batting_team_id: battingTeamId,
        bowling_team_id: bowlingTeamId,
        innings_number: number,
        status: "in_progress",
        total_runs: 0,
        total_wickets: 0,
        total_overs: 0,
        current_over: 0,
        current_ball: 0,
      });
      setCurrentInnings(inn);
      setBallEvents([]);
      toast({ title: `Innings ${number} started!` });
    } catch (e) {
      toast({ title: "Error", description: "Failed to create innings.", variant: "destructive" });
    }
  };

  const recordBall = async (eventType) => {
    if (!currentInnings || scoring) return;
    setScoring(true);
    try {
      const eventDef = BALL_EVENTS.find((e) => e.type === eventType);
      const runs = eventDef?.runs || 0;
      const isExtra = ["no_ball", "wide", "bye", "leg_bye"].includes(eventType);
      const isWicket = eventType === "wicket";
      const isLegalDelivery = !["no_ball", "wide"].includes(eventType);

      let currentBall = currentInnings.current_ball || 0;
      let currentOver = currentInnings.current_over || 0;
      let newTotalRuns = currentInnings.total_runs + runs;
      let newTotalWickets = currentInnings.total_wickets + (isWicket ? 1 : 0);

      // Only legal deliveries advance the ball count
      if (isLegalDelivery) {
        currentBall += 1;
      }

      // Over complete when 6 legal deliveries bowled
      let overCompleted = false;
      if (currentBall >= 6) {
        currentOver += 1;
        currentBall = 0;
        overCompleted = true;
      }

      // Calculate total overs in cricket format (e.g., 2.3 = 2 overs and 3 balls)
      const newTotalOvers = currentOver + (currentBall / 10);

      const ballEvent = await base44.entities.BallEvent.create({
        innings_id: currentInnings.id,
        over_number: currentOver - (overCompleted ? 1 : 0),
        ball_number: isLegalDelivery ? (overCompleted ? 6 : currentBall) : currentInnings.current_ball,
        runs,
        event_type: eventType,
        batsman_id: currentInnings.striker_id || user.id,
        bowler_id: currentInnings.current_bowler_id || user.id,
        striker_id: currentInnings.striker_id || user.id,
        non_striker_id: currentInnings.non_striker_id || user.id,
        is_extra: isExtra,
        wicket_type: isWicket ? "bowled" : undefined,
        description: eventDef?.label,
      });

      setBallEvents((prev) => [...prev, ballEvent]);

      // Build the innings update object
      const inningsUpdate = {
        total_runs: newTotalRuns,
        total_wickets: newTotalWickets,
        total_overs: newTotalOvers,
        current_over: currentOver,
        current_ball: currentBall,
      };

      // Auto rotate strike on odd runs (for non-extras) or at end of over
      const shouldRotateStrike =
        (!isExtra && runs % 2 === 1) || overCompleted;
      if (
        shouldRotateStrike &&
        currentInnings.striker_id &&
        currentInnings.non_striker_id
      ) {
        inningsUpdate.striker_id = currentInnings.non_striker_id;
        inningsUpdate.non_striker_id = currentInnings.striker_id;
      }

      await base44.entities.Innings.update(currentInnings.id, inningsUpdate);
      setCurrentInnings((prev) => ({ ...prev, ...inningsUpdate }));
    } catch (e) {
      toast({ title: "Error", description: "Failed to record ball.", variant: "destructive" });
    }
    setScoring(false);
  };

  const endInnings = async () => {
    try {
      await base44.entities.Innings.update(currentInnings.id, {
        status: "completed",
      });
      setCurrentInnings((prev) => ({ ...prev, status: "completed" }));
      toast({ title: "Innings completed!" });
    } catch (e) {
      toast({ title: "Error", description: "Failed to end innings.", variant: "destructive" });
    }
  };

  const endMatch = async () => {
    try {
      await base44.entities.Match.update(matchId, { status: "completed" });
      setMatch((prev) => ({ ...prev, status: "completed" }));
      toast({ title: "Match completed!", description: "Statistics will be calculated." });
    } catch (e) {
      toast({ title: "Error", description: "Failed to end match.", variant: "destructive" });
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-32" />
        <Skeleton className="h-48 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="text-center py-16">
        <p className="text-muted-foreground">Match not found</p>
        <Link to="/matches">
          <Button variant="outline" className="mt-4 rounded-xl">
            <ArrowLeft className="w-4 h-4 mr-2" /> Back
          </Button>
        </Link>
      </div>
    );
  }

  const battingTeam = currentInnings
    ? currentInnings.batting_team_id === match.team_a_id
      ? teamA
      : teamB
    : null;

  const bowlingTeam = currentInnings
    ? currentInnings.bowling_team_id === match.team_a_id
      ? teamA
      : teamB
    : null;

  return (
    <div className="space-y-6">
      <Link
        to={`/matches/${matchId}`}
        className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Match
      </Link>

      {/* Match Header */}
      <div className="text-center">
        <Badge
          className={
            match.status === "live"
              ? "bg-red-500/10 text-red-400 border-red-500/20 animate-pulse"
              : "bg-muted text-muted-foreground"
          }
        >
          {match.status}
        </Badge>
        <h1 className="text-2xl font-display font-bold text-foreground mt-2">
          {teamA?.team_name || "Team A"} vs {teamB?.team_name || "Team B"}
        </h1>
      </div>

      {/* Scorer Controls — anyone can score */}
      {user && match.status !== "completed" && (
        <div className="space-y-6">
          {/* Start Match / Generate Code */}
          {match.status === "upcoming" && (
            <Card className="glass border-border/30">
              <CardContent className="p-4">
                <Button
                  onClick={startMatch}
                  className="w-full rounded-xl gap-2 bg-emerald-500/20 text-emerald-400 hover:bg-emerald-500/30"
                >
                  <Play className="w-4 h-4" /> Start Match
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Match Live - Toss & Innings Setup */}
          {match.status === "live" && !currentInnings && (
            <Card className="glass border-border/30">
              <CardHeader>
                <CardTitle className="font-display text-lg">
                  Match Setup
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Toss Winner
                    </label>
                    <Select
                      onValueChange={async (v) => {
                        await base44.entities.Match.update(matchId, {
                          toss_winner_id: v,
                        });
                        setMatch((prev) => ({ ...prev, toss_winner_id: v }));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select team" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={match.team_a_id}>
                          {teamA?.team_name || "Team A"}
                        </SelectItem>
                        <SelectItem value={match.team_b_id}>
                          {teamB?.team_name || "Team B"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Batting First
                    </label>
                    <Select
                      onValueChange={async (v) => {
                        await base44.entities.Match.update(matchId, {
                          batting_first_id: v,
                        });
                        setMatch((prev) => ({ ...prev, batting_first_id: v }));
                      }}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select team" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={match.team_a_id}>
                          {teamA?.team_name || "Team A"}
                        </SelectItem>
                        <SelectItem value={match.team_b_id}>
                          {teamB?.team_name || "Team B"}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  onClick={() => {
                    if (!match.batting_first_id) {
                      toast({
                        title: "Select teams first",
                        variant: "destructive",
                      });
                      return;
                    }
                    const battingFirst = match.batting_first_id;
                    const bowlingFirst =
                      battingFirst === match.team_a_id
                        ? match.team_b_id
                        : match.team_a_id;
                    createInnings(battingFirst, bowlingFirst, 1);
                  }}
                  className="w-full rounded-xl"
                >
                  <Play className="w-4 h-4 mr-2" /> Start 1st Innings
                </Button>
              </CardContent>
            </Card>
          )}

          {/* Live Scoring Interface */}
          {currentInnings && currentInnings.status === "in_progress" && (
            <>
              {/* Scoreboard */}
              <Card className="glass border-border/30">
                <CardContent className="p-4">
                  <div className="text-center mb-4">
                    <Badge className="bg-primary/10 text-primary border-primary/20 mb-2">
                      Innings {currentInnings.innings_number}
                    </Badge>
                    <div className="flex items-center justify-center gap-6">
                      <div className="text-center">
                        <p className="text-xs text-muted-foreground">
                          {battingTeam?.team_name}
                        </p>
                        <p className="text-3xl font-display font-bold text-foreground">
                          {currentInnings.total_runs}/{currentInnings.total_wickets}
                        </p>
                      </div>
                      <div className="text-center">
                        <p className="text-xs text-muted-foreground">Overs</p>
                        <p className="text-xl font-display font-bold text-muted-foreground">
                          {currentInnings.total_overs.toFixed(1)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Last few balls */}
                  {ballEvents.length > 0 && (
                    <div className="flex items-center justify-center gap-1.5 flex-wrap mb-4">
                      <span className="text-xs text-muted-foreground mr-1">
                        This over:
                      </span>
                      {ballEvents.slice(-6).map((ball, i) => {
                        const def = BALL_EVENTS.find(
                          (e) => e.type === ball.event_type
                        );
                        return (
                          <Badge
                            key={i}
                            className={`text-xs w-7 h-7 flex items-center justify-center rounded-full ${ball.event_type === "wicket"
                                ? "bg-red-500/20 text-red-400"
                                : ball.event_type === "4" || ball.event_type === "6"
                                  ? "bg-emerald-500/20 text-emerald-400"
                                  : "bg-muted/50 text-muted-foreground"
                              }`}
                          >
                            {def?.label || ball.event_type}
                          </Badge>
                        );
                      })}
                    </div>
                  )}

                  {/* RR & Projection */}
                  {currentInnings.total_overs > 0 && (
                    <div className="flex justify-center gap-6 text-xs text-muted-foreground">
                      <span>
                        RR:{" "}
                        {(
                          currentInnings.total_runs / currentInnings.total_overs
                        ).toFixed(1)}
                      </span>
                      <span>
                        Proj:{" "}
                        {Math.round(
                          (currentInnings.total_runs /
                            currentInnings.total_overs) *
                          match.custom_overs
                        )}
                      </span>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Ball-by-ball Buttons */}
              <Card className="glass border-border/30">
                <CardContent className="p-4">
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {BALL_EVENTS.map((event) => (
                      <Button
                        key={event.type}
                        onClick={() => recordBall(event.type)}
                        disabled={scoring}
                        className={`h-14 rounded-xl font-display font-bold text-lg transition-all duration-150 active:scale-95 ${event.color}`}
                      >
                        {event.label}
                      </Button>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Innings Controls */}
              <div className="flex gap-3">
                <Button
                  variant="outline"
                  onClick={endInnings}
                  className="flex-1 rounded-xl gap-2"
                >
                  <Pause className="w-4 h-4" /> End Innings
                </Button>
                {currentInnings.innings_number >= 2 && (
                  <Button
                    variant="outline"
                    onClick={endMatch}
                    className="flex-1 rounded-xl gap-2 text-emerald-400"
                  >
                    <Trophy className="w-4 h-4" /> End Match
                  </Button>
                )}
              </div>
            </>
          )}

          {/* Between Innings - Start 2nd Innings */}
          {currentInnings &&
            currentInnings.status === "completed" &&
            currentInnings.innings_number === 1 &&
            match.status === "live" && (
              <Card className="glass border-border/30">
                <CardContent className="p-4 text-center">
                  <p className="text-sm text-muted-foreground mb-3">
                    1st innings completed.{" "}
                    {battingTeam?.team_name}: {currentInnings.total_runs}/
                    {currentInnings.total_wickets}
                  </p>
                  <Button
                    onClick={() => {
                      const battingSecond =
                        currentInnings.batting_team_id === match.team_a_id
                          ? match.team_b_id
                          : match.team_a_id;
                      const bowlingSecond =
                        battingSecond === match.team_a_id
                          ? match.team_b_id
                          : match.team_a_id;
                      createInnings(battingSecond, bowlingSecond, 2);
                    }}
                    className="rounded-xl gap-2"
                  >
                    <Play className="w-4 h-4" /> Start 2nd Innings
                  </Button>
                </CardContent>
              </Card>
            )}
        </div>
      )}

      {/* Match Completed */}
      {match.status === "completed" && (
        <Card className="glass border-border/30">
          <CardContent className="p-6 text-center">
            <Trophy className="w-16 h-16 text-chart-3 mx-auto mb-4" />
            <h2 className="font-display text-xl font-bold text-foreground mb-2">
              Match Completed
            </h2>
            <p className="text-muted-foreground">
              Statistics have been recorded. View the match summary for details.
            </p>
            <Link to={`/matches/${matchId}`}>
              <Button variant="outline" className="mt-4 rounded-xl">
                View Summary
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}
    </div>
  );
}