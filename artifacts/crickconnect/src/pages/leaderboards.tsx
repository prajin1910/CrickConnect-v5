import { useState } from "react";
import {
  useGetBatsmenLeaderboard, getGetBatsmenLeaderboardQueryKey,
  useGetBowlersLeaderboard, getGetBowlersLeaderboardQueryKey,
  useGetAllRoundersLeaderboard, getGetAllRoundersLeaderboardQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { Trophy, MapPin } from "lucide-react";

const RANK_COLORS = ["text-yellow-400", "text-slate-300", "text-amber-600"];

function RankBadge({ rank }: { rank: number }) {
  if (rank <= 3) {
    return <span className={`text-2xl font-black ${RANK_COLORS[rank - 1]}`}>{rank}</span>;
  }
  return <span className="text-lg font-bold text-muted-foreground w-8 text-center">{rank}</span>;
}

export default function Leaderboards() {
  const [city, setCity] = useState("");
  const [activeTab, setActiveTab] = useState("batsmen");

  const params = { city: city || undefined, limit: 30 };

  const { data: batsmen, isLoading: loadingBat } = useGetBatsmenLeaderboard(
    params as any,
    { query: { queryKey: getGetBatsmenLeaderboardQueryKey(params as any) } },
  );
  const { data: bowlers, isLoading: loadingBowl } = useGetBowlersLeaderboard(
    params as any,
    { query: { queryKey: getGetBowlersLeaderboardQueryKey(params as any) } },
  );
  const { data: allRounders, isLoading: loadingAR } = useGetAllRoundersLeaderboard(
    params as any,
    { query: { queryKey: getGetAllRoundersLeaderboardQueryKey(params as any) } },
  );

  return (
    <div className="container max-w-4xl p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Trophy className="h-7 w-7 text-primary" />
            Leaderboards
          </h1>
          <p className="text-muted-foreground">Top performers across your area</p>
        </div>
        <Input
          placeholder="Filter by city..."
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="max-w-xs"
          data-testid="input-filter-city"
        />
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="w-full">
          <TabsTrigger value="batsmen" className="flex-1" data-testid="tab-batsmen">Batsmen</TabsTrigger>
          <TabsTrigger value="bowlers" className="flex-1" data-testid="tab-bowlers">Bowlers</TabsTrigger>
          <TabsTrigger value="allrounders" className="flex-1" data-testid="tab-allrounders">All-Rounders</TabsTrigger>
        </TabsList>

        <TabsContent value="batsmen">
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-muted-foreground grid grid-cols-[3rem_1fr_5rem_5rem_4rem_4rem] gap-2 px-2">
                <span>#</span>
                <span>Player</span>
                <span className="text-right">Runs</span>
                <span className="text-right">Avg</span>
                <span className="text-right">SR</span>
                <span className="text-right">HS</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingBat ? (
                <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : (
                <div className="divide-y divide-border">
                  {batsmen?.map((p, i) => (
                    <div
                      key={p.userId}
                      className="grid grid-cols-[3rem_1fr_5rem_5rem_4rem_4rem] gap-2 items-center px-4 py-3 hover:bg-muted/20 transition-colors"
                      data-testid={`row-batsman-${p.userId}`}
                    >
                      <RankBadge rank={i + 1} />
                      <Link href={`/players/${p.userId}`} className="flex items-center gap-3 hover:text-primary transition-colors min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={p.profileImage ?? ""} />
                          <AvatarFallback>{p.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{p.username}</p>
                          {p.city && <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{p.city}</p>}
                        </div>
                      </Link>
                      <span className="text-right font-bold text-primary">{p.runs}</span>
                      <span className="text-right text-muted-foreground">{p.average?.toFixed(1)}</span>
                      <span className="text-right text-muted-foreground">{p.strikeRate?.toFixed(0)}</span>
                      <span className="text-right text-muted-foreground">{p.highestScore}</span>
                    </div>
                  ))}
                  {batsmen?.length === 0 && (
                    <div className="py-12 text-center text-muted-foreground">No data yet</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bowlers">
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-muted-foreground grid grid-cols-[3rem_1fr_5rem_5rem_4rem] gap-2 px-2">
                <span>#</span>
                <span>Player</span>
                <span className="text-right">Wickets</span>
                <span className="text-right">Economy</span>
                <span className="text-right">Overs</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingBowl ? (
                <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : (
                <div className="divide-y divide-border">
                  {bowlers?.map((p, i) => (
                    <div
                      key={p.userId}
                      className="grid grid-cols-[3rem_1fr_5rem_5rem_4rem] gap-2 items-center px-4 py-3 hover:bg-muted/20 transition-colors"
                      data-testid={`row-bowler-${p.userId}`}
                    >
                      <RankBadge rank={i + 1} />
                      <Link href={`/players/${p.userId}`} className="flex items-center gap-3 hover:text-primary transition-colors min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={p.profileImage ?? ""} />
                          <AvatarFallback>{p.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{p.username}</p>
                          {p.city && <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{p.city}</p>}
                        </div>
                      </Link>
                      <span className="text-right font-bold text-primary">{p.wickets}</span>
                      <span className="text-right text-muted-foreground">{p.economy?.toFixed(2)}</span>
                      <span className="text-right text-muted-foreground">{p.overs}</span>
                    </div>
                  ))}
                  {bowlers?.length === 0 && (
                    <div className="py-12 text-center text-muted-foreground">No data yet</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="allrounders">
          <Card>
            <CardHeader>
              <CardTitle className="text-base text-muted-foreground grid grid-cols-[3rem_1fr_5rem_5rem_5rem] gap-2 px-2">
                <span>#</span>
                <span>Player</span>
                <span className="text-right">Runs</span>
                <span className="text-right">Wickets</span>
                <span className="text-right">Score</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {loadingAR ? (
                <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <Skeleton key={i} className="h-14" />)}</div>
              ) : (
                <div className="divide-y divide-border">
                  {allRounders?.map((p, i) => (
                    <div
                      key={p.userId}
                      className="grid grid-cols-[3rem_1fr_5rem_5rem_5rem] gap-2 items-center px-4 py-3 hover:bg-muted/20 transition-colors"
                      data-testid={`row-allrounder-${p.userId}`}
                    >
                      <RankBadge rank={i + 1} />
                      <Link href={`/players/${p.userId}`} className="flex items-center gap-3 hover:text-primary transition-colors min-w-0">
                        <Avatar className="h-9 w-9 shrink-0">
                          <AvatarImage src={p.profileImage ?? ""} />
                          <AvatarFallback>{p.username.substring(0, 2).toUpperCase()}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="font-semibold truncate">{p.username}</p>
                          {p.city && <p className="text-xs text-muted-foreground flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{p.city}</p>}
                        </div>
                      </Link>
                      <span className="text-right text-muted-foreground">{p.runs}</span>
                      <span className="text-right text-muted-foreground">{p.wickets}</span>
                      <span className="text-right font-bold text-primary">{p.combinedScore}</span>
                    </div>
                  ))}
                  {allRounders?.length === 0 && (
                    <div className="py-12 text-center text-muted-foreground">No data yet</div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
