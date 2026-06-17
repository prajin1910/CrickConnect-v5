import { useState } from "react";
import { Link } from "wouter";
import { useListMatches, getListMatchesQueryKey } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Calendar, MapPin, Plus, Swords } from "lucide-react";

const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "upcoming", label: "Upcoming" },
  { value: "live", label: "Live" },
  { value: "completed", label: "Completed" },
  { value: "pending", label: "Pending" },
];

const STATUS_COLORS: Record<string, string> = {
  upcoming: "bg-blue-500/20 text-blue-400 border-blue-500/30",
  live: "bg-green-500/20 text-green-400 border-green-500/30",
  completed: "bg-muted text-muted-foreground border-border",
  pending: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  cancelled: "bg-destructive/20 text-destructive border-destructive/30",
  rejected: "bg-destructive/20 text-destructive border-destructive/30",
};

export default function Matches() {
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);

  const { data, isLoading } = useListMatches(
    { status: status || undefined, page, limit: 20 } as any,
    { query: { queryKey: getListMatchesQueryKey({ status: status || undefined, page, limit: 20 } as any) } },
  );

  return (
    <div className="container max-w-screen-xl p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Matches</h1>
          <p className="text-muted-foreground">Challenge teams and track results</p>
        </div>
        <Button asChild data-testid="button-new-match">
          <Link href="/matches/new">
            <Plus className="h-4 w-4 mr-2" />
            Challenge a Team
          </Link>
        </Button>
      </div>

      <Tabs value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
        <TabsList className="flex-wrap h-auto">
          {STATUS_OPTIONS.map((s) => (
            <TabsTrigger key={s.value} value={s.value} data-testid={`tab-${s.value || "all"}`}>
              {s.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-32 w-full rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="space-y-4">
            {data?.matches?.map((match) => (
              <Card
                key={match.id}
                className="hover:border-primary/50 transition-colors"
                data-testid={`card-match-${match.id}`}
              >
                <CardContent className="p-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-xl">{match.teamAName}</span>
                        <span className="text-muted-foreground font-medium">vs</span>
                        <span className="font-bold text-xl">{match.teamBName}</span>
                        <Badge className={`capitalize ${STATUS_COLORS[match.status] ?? ""}`}>
                          {match.status === "live" ? "LIVE" : match.status}
                        </Badge>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="h-3.5 w-3.5" />
                          {match.date}
                        </div>
                        {match.groundName && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5" />
                            {match.groundName}
                          </div>
                        )}
                        {match.overs && (
                          <span>{match.overs} overs</span>
                        )}
                      </div>

                      {match.result && (
                        <p className="text-sm font-medium text-primary">{match.result}</p>
                      )}
                    </div>

                    <Button asChild variant="outline" size="sm" className="shrink-0" data-testid={`button-view-match-${match.id}`}>
                      <Link href={`/matches/${match.id}`}>View Match</Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}

            {data?.matches?.length === 0 && (
              <div className="py-16 text-center text-muted-foreground">
                <Swords className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p className="font-medium">No matches found</p>
                <p className="text-sm mt-1">Challenge a team to get started</p>
              </div>
            )}
          </div>

          {data && data.total > page * 20 && (
            <div className="flex justify-center">
              <Button variant="outline" onClick={() => setPage((p) => p + 1)} data-testid="button-load-more">
                Load More
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
