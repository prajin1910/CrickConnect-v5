import { useParams, Link } from "wouter";
import { useGetPlayer, getGetPlayerQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, MapPin } from "lucide-react";

const AVAILABILITY_COLORS: Record<string, string> = {
  available: "bg-green-500/20 text-green-400 border-green-500/30",
  busy: "bg-red-500/20 text-red-400 border-red-500/30",
  "looking-for-match": "bg-blue-500/20 text-blue-400 border-blue-500/30",
};

interface StatRowProps { label: string; value: string | number }
function StatRow({ label, value }: StatRowProps) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/50 last:border-0">
      <span className="text-muted-foreground text-sm">{label}</span>
      <span className="font-bold">{value}</span>
    </div>
  );
}

export default function PlayerProfile() {
  const { userId } = useParams();
  const id = userId ? parseInt(userId, 10) : 0;

  const { data: player, isLoading } = useGetPlayer(id, {
    query: { enabled: !!id, queryKey: getGetPlayerQueryKey(id) },
  });

  if (isLoading) {
    return (
      <div className="container max-w-4xl p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!player) {
    return <div className="container p-8 text-center text-muted-foreground">Player not found.</div>;
  }

  const availLabel = player.availabilityStatus?.replace("-", " ") ?? "available";

  return (
    <div className="container max-w-4xl p-4 md:p-8 space-y-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href="/players"><ArrowLeft className="h-4 w-4 mr-2" />Back to Players</Link>
      </Button>

      {/* Hero */}
      <Card>
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            <Avatar className="h-24 w-24 border-2 border-primary/30 shrink-0">
              <AvatarImage src={player.profileImage ?? ""} />
              <AvatarFallback className="text-3xl font-black bg-primary/10">
                {player.username.substring(0, 2).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="flex-1 text-center sm:text-left space-y-3">
              <div>
                <h1 className="text-3xl font-black">{player.username}</h1>
                {(player.city || player.area) && (
                  <p className="text-muted-foreground flex items-center justify-center sm:justify-start gap-1 mt-1">
                    <MapPin className="h-4 w-4" />
                    {[player.city, player.area].filter(Boolean).join(", ")}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap gap-2 justify-center sm:justify-start">
                {player.role && (
                  <Badge variant="secondary" className="capitalize text-sm">
                    {player.role.replace("-", " ")}
                  </Badge>
                )}
                {player.skillLevel && (
                  <Badge variant="outline" className="capitalize text-sm">{player.skillLevel}</Badge>
                )}
                {player.availabilityStatus && (
                  <Badge className={`capitalize text-sm ${AVAILABILITY_COLORS[player.availabilityStatus] ?? ""}`}>
                    {availLabel}
                  </Badge>
                )}
              </div>

              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                {player.battingStyle && <span>Bats: <span className="text-foreground capitalize">{player.battingStyle.replace("-", " ")}</span></span>}
                {player.bowlingStyle && <span>Bowls: <span className="text-foreground capitalize">{player.bowlingStyle.replace("-", " ")}</span></span>}
              </div>

              {player.bio && <p className="text-muted-foreground">{player.bio}</p>}
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-primary">Batting</CardTitle></CardHeader>
          <CardContent>
            {player.battingStats ? (
              <>
                <StatRow label="Matches" value={player.battingStats.matches ?? 0} />
                <StatRow label="Innings" value={player.battingStats.innings ?? 0} />
                <StatRow label="Runs" value={player.battingStats.runs ?? 0} />
                <StatRow label="Highest Score" value={player.battingStats.highestScore ?? 0} />
                <StatRow label="Average" value={player.battingStats.average ?? 0} />
                <StatRow label="Strike Rate" value={`${player.battingStats.strikeRate ?? 0}%`} />
                <StatRow label="Fours" value={player.battingStats.fours ?? 0} />
                <StatRow label="Sixes" value={player.battingStats.sixes ?? 0} />
              </>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-4">No batting data</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-primary">Bowling</CardTitle></CardHeader>
          <CardContent>
            {player.bowlingStats ? (
              <>
                <StatRow label="Overs" value={player.bowlingStats.overs ?? 0} />
                <StatRow label="Wickets" value={player.bowlingStats.wickets ?? 0} />
                <StatRow label="Maidens" value={player.bowlingStats.maidens ?? 0} />
                <StatRow label="Runs Conceded" value={player.bowlingStats.runsConceded ?? 0} />
                <StatRow label="Economy" value={player.bowlingStats.economy ?? 0} />
              </>
            ) : (
              <p className="text-muted-foreground text-sm text-center py-4">No bowling data</p>
            )}
          </CardContent>
        </Card>

        {player.careerStats && (
          <Card className="md:col-span-2">
            <CardHeader><CardTitle className="text-primary">Career</CardTitle></CardHeader>
            <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
              {[
                { label: "Matches", value: player.careerStats.matchesPlayed ?? 0 },
                { label: "Wins", value: player.careerStats.wins ?? 0 },
                { label: "Losses", value: player.careerStats.losses ?? 0 },
                { label: "Win %", value: `${player.careerStats.winPercentage ?? 0}%` },
              ].map((s) => (
                <div key={s.label} className="bg-muted/30 rounded-xl p-4">
                  <p className="text-3xl font-black text-primary">{s.value}</p>
                  <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
