import { useState } from "react";
import { Link } from "wouter";
import { useListPlayers } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { MapPin, User as UserIcon } from "lucide-react";

export default function Players() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [city, setCity] = useState("");

  const { data, isLoading } = useListPlayers({
    page,
    limit: 20,
    search: search || undefined,
    city: city || undefined,
    role: role !== "all" ? (role as "batsman" | "bowler" | "all-rounder" | "wicketkeeper") : undefined,
  });

  return (
    <div className="container max-w-screen-2xl p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Players Directory</h1>
        <p className="text-muted-foreground">Find and connect with cricketers</p>
      </div>

      <div className="flex flex-col sm:flex-row gap-4">
        <Input
          placeholder="Search by username..."
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          className="max-w-xs"
          data-testid="input-search"
        />
        <Input
          placeholder="Filter by city..."
          value={city}
          onChange={(e) => { setCity(e.target.value); setPage(1); }}
          className="max-w-xs"
          data-testid="input-city"
        />
        <Select value={role} onValueChange={(v) => { setRole(v); setPage(1); }}>
          <SelectTrigger className="max-w-[180px]" data-testid="select-role">
            <SelectValue placeholder="All Roles" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Roles</SelectItem>
            <SelectItem value="batsman">Batsman</SelectItem>
            <SelectItem value="bowler">Bowler</SelectItem>
            <SelectItem value="all-rounder">All-Rounder</SelectItem>
            <SelectItem value="wicketkeeper">Wicketkeeper</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[...Array(8)].map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6 flex flex-col items-center space-y-4">
                <Skeleton className="h-20 w-20 rounded-full" />
                <Skeleton className="h-6 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data?.players?.map((player) => (
              <Card
                key={player.userId}
                className="overflow-hidden hover:border-primary/50 transition-colors"
                data-testid={`card-player-${player.userId}`}
              >
                <CardContent className="p-6 flex flex-col items-center text-center space-y-4">
                  <Avatar className="h-20 w-20 border-2 border-primary/20">
                    <AvatarImage src={player.profileImage ?? ""} />
                    <AvatarFallback className="bg-primary/10 text-xl font-bold">
                      {player.username.substring(0, 2).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>

                  <div className="space-y-1">
                    <h3 className="font-bold text-lg">{player.username}</h3>
                    {player.city && (
                      <div className="flex items-center justify-center text-sm text-muted-foreground">
                        <MapPin className="h-3 w-3 mr-1" />
                        {player.city}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 justify-center">
                    {player.role && (
                      <Badge variant="secondary" className="capitalize">
                        {player.role.replace("-", " ")}
                      </Badge>
                    )}
                    {player.skillLevel && (
                      <Badge variant="outline" className="capitalize">
                        {player.skillLevel}
                      </Badge>
                    )}
                  </div>

                  <Button asChild className="w-full" data-testid={`button-view-player-${player.userId}`}>
                    <Link href={`/players/${player.userId}`}>View Profile</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}

            {data?.players?.length === 0 && (
              <div className="col-span-full py-12 text-center text-muted-foreground">
                <UserIcon className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>No players found matching your criteria.</p>
              </div>
            )}
          </div>

          {data && data.total > page * 20 && (
            <div className="flex justify-center mt-8">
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
