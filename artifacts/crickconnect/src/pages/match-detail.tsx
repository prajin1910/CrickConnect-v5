import { useParams, Link } from "wouter";
import {
  useGetMatch, getGetMatchQueryKey,
  useAcceptMatchChallenge,
  useRejectMatchChallenge,
  useCancelMatch,
  useGetMyTeams, getGetMyTeamsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowLeft, Calendar, MapPin, Activity } from "lucide-react";

const STATUS_COLORS: Record<string, string> = {
  upcoming: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  live: "bg-green-500/20 text-green-400 border-green-500/30 animate-pulse",
  completed: "bg-muted text-muted-foreground border-border",
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  cancelled: "bg-destructive/20 text-destructive border-destructive/30",
  rejected: "bg-destructive/20 text-destructive border-destructive/30",
};

export default function MatchDetail() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const id = matchId ? parseInt(matchId, 10) : 0;

  const { data: match, isLoading } = useGetMatch(id, {
    query: { enabled: !!id, queryKey: getGetMatchQueryKey(id) },
  });

  const { data: myTeams } = useGetMyTeams({ query: { queryKey: getGetMyTeamsQueryKey() } });

  const isTeamBCaptain = myTeams?.some((t) => t.id === match?.teamBId && t.captainId === user?.id);
  const isTeamACaptain = myTeams?.some((t) => t.id === match?.teamAId && t.captainId === user?.id);

  const accept = useAcceptMatchChallenge();
  const reject = useRejectMatchChallenge();
  const cancel = useCancelMatch();

  const handleAccept = () => {
    accept.mutate(
      { matchId: id },
      {
        onSuccess: () => {
          toast.success("Match challenge accepted!");
          queryClient.invalidateQueries({ queryKey: getGetMatchQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed"),
      },
    );
  };

  const handleReject = () => {
    reject.mutate(
      { matchId: id },
      {
        onSuccess: () => {
          toast.success("Challenge rejected");
          queryClient.invalidateQueries({ queryKey: getGetMatchQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed"),
      },
    );
  };

  const handleCancel = () => {
    cancel.mutate(
      { matchId: id },
      {
        onSuccess: () => {
          toast.success("Match cancelled");
          queryClient.invalidateQueries({ queryKey: getGetMatchQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed"),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="container max-w-4xl p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!match) {
    return <div className="container p-8 text-center text-muted-foreground">Match not found.</div>;
  }

  return (
    <div className="container max-w-4xl p-4 md:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/matches"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <h1 className="text-2xl font-bold">Match #{match.id}</h1>
      </div>

      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col items-center gap-4">
            <Badge className={`text-base px-4 py-1 capitalize ${STATUS_COLORS[match.status] ?? ""}`}>
              {match.status === "live" ? (
                <span className="flex items-center gap-2"><Activity className="h-4 w-4" /> LIVE</span>
              ) : match.status}
            </Badge>

            <div className="flex items-center gap-6 text-center">
              <Link href={`/teams/${match.teamAId}`} className="text-2xl font-black hover:text-primary transition-colors">
                {match.teamAName}
              </Link>
              <span className="text-3xl font-black text-muted-foreground">vs</span>
              <Link href={`/teams/${match.teamBId}`} className="text-2xl font-black hover:text-primary transition-colors">
                {match.teamBName}
              </Link>
            </div>

            <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <div className="flex items-center gap-1.5">
                <Calendar className="h-4 w-4" />
                {match.date}{match.startTime ? ` at ${match.startTime}` : ""}
              </div>
              {(match.groundName || match.city) && (
                <div className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4" />
                  {[match.groundName, match.city].filter(Boolean).join(", ")}
                </div>
              )}
              {match.overs && <span>{match.overs} overs</span>}
              {match.ballType && <span className="capitalize">{match.ballType} ball</span>}
            </div>

            {match.result && (
              <div className="bg-primary/10 border border-primary/20 rounded-lg px-6 py-3 text-center">
                <p className="font-bold text-primary">{match.result}</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {match.innings && (match.innings as any[]).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Innings Summary</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {(match.innings as any[]).map((inn) => (
              <div
                key={inn.id}
                className="flex items-center justify-between p-4 rounded-lg bg-muted/30"
                data-testid={`card-innings-${inn.inningsNumber}`}
              >
                <div>
                  <p className="font-bold">{inn.battingTeamName}</p>
                  <p className="text-sm text-muted-foreground">Innings {inn.inningsNumber}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-black">
                    {inn.totalRuns}/{inn.totalWickets}
                  </p>
                  <p className="text-sm text-muted-foreground">{inn.totalOvers} overs</p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {match.status === "pending" && isTeamBCaptain && (
        <Card className="border-primary/30">
          <CardContent className="p-5">
            <p className="text-center font-medium mb-4">
              <span className="text-primary">{match.teamAName}</span> has challenged your team. Accept or decline?
            </p>
            <div className="flex gap-3">
              <Button
                className="flex-1"
                onClick={handleAccept}
                disabled={accept.isPending}
                data-testid="button-accept-challenge"
              >
                Accept Challenge
              </Button>
              <Button
                variant="destructive"
                className="flex-1"
                onClick={handleReject}
                disabled={reject.isPending}
                data-testid="button-reject-challenge"
              >
                Decline
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {(match.status === "pending" || match.status === "upcoming") && isTeamACaptain && (
        <div className="flex justify-end">
          <Button
            variant="outline"
            className="border-destructive/50 text-destructive hover:bg-destructive/10"
            onClick={handleCancel}
            disabled={cancel.isPending}
            data-testid="button-cancel-match"
          >
            Cancel Match
          </Button>
        </div>
      )}
    </div>
  );
}
