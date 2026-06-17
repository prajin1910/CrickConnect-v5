import { useGetMyStats, getGetMyStatsQueryKey } from "@workspace/api-client-react";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { BarChart3 } from "lucide-react";

interface StatRowProps {
  label: string;
  value: string | number;
}
function StatRow({ label, value }: StatRowProps) {
  return (
    <div className="flex items-center justify-between py-2.5 border-b border-border/50 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-bold text-lg">{value}</span>
    </div>
  );
}

export default function Stats() {
  const { user } = useAuth();

  const { data: stats, isLoading } = useGetMyStats({
    query: { queryKey: getGetMyStatsQueryKey() },
  });

  if (isLoading) {
    return (
      <div className="container max-w-3xl p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid gap-4 md:grid-cols-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-64 rounded-xl" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="container max-w-3xl p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
          <BarChart3 className="h-7 w-7 text-primary" />
          My Stats
        </h1>
        <p className="text-muted-foreground">Your cricket career summary</p>
      </div>

      <div className="flex items-center gap-4 p-4 bg-card rounded-xl border">
        <Avatar className="h-16 w-16 border-2 border-primary/30">
          <AvatarImage src={""} />
          <AvatarFallback className="text-xl font-black bg-primary/10">
            {user?.username?.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-xl font-bold">{user?.username}</p>
          {stats?.career && (
            <p className="text-muted-foreground">
              {stats.career.matchesPlayed ?? 0} matches · {stats.career.wins ?? 0}W {stats.career.losses ?? 0}L
            </p>
          )}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-primary">Batting</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.batting ? (
              <>
                <StatRow label="Matches" value={stats.batting.matches ?? 0} />
                <StatRow label="Innings" value={stats.batting.innings ?? 0} />
                <StatRow label="Runs" value={stats.batting.runs ?? 0} />
                <StatRow label="Balls Faced" value={stats.batting.balls ?? 0} />
                <StatRow label="Strike Rate" value={`${stats.batting.strikeRate ?? 0}%`} />
                <StatRow label="Average" value={stats.batting.average ?? 0} />
                <StatRow label="Highest Score" value={stats.batting.highestScore ?? 0} />
                <StatRow label="Fours" value={stats.batting.fours ?? 0} />
                <StatRow label="Sixes" value={stats.batting.sixes ?? 0} />
              </>
            ) : (
              <p className="text-muted-foreground text-sm py-4 text-center">No batting data yet</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-primary">Bowling</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.bowling ? (
              <>
                <StatRow label="Overs" value={stats.bowling.overs ?? 0} />
                <StatRow label="Maidens" value={stats.bowling.maidens ?? 0} />
                <StatRow label="Wickets" value={stats.bowling.wickets ?? 0} />
                <StatRow label="Runs Conceded" value={stats.bowling.runsConceded ?? 0} />
                <StatRow label="Economy" value={stats.bowling.economy ?? 0} />
              </>
            ) : (
              <p className="text-muted-foreground text-sm py-4 text-center">No bowling data yet</p>
            )}
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="text-primary">Career</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
            {[
              { label: "Matches", value: stats?.career?.matchesPlayed ?? 0 },
              { label: "Wins", value: stats?.career?.wins ?? 0 },
              { label: "Losses", value: stats?.career?.losses ?? 0 },
              { label: "Win %", value: `${stats?.career?.winPercentage ?? 0}%` },
            ].map((s) => (
              <div key={s.label} className="bg-muted/30 rounded-xl p-4">
                <p className="text-3xl font-black text-primary">{s.value}</p>
                <p className="text-sm text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
