import { useState } from "react";
import { Link } from "wouter";
import { useListTeams, useSendJoinRequest, useGetMyTeams } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MapPin, Users, Plus } from "lucide-react";
import { toast } from "sonner";

export default function Teams() {
  const [search, setSearch] = useState("");

  const { data: myTeams } = useGetMyTeams();

  const { data: teamsData, isLoading } = useListTeams({ search: search || undefined, limit: 20 });

  const joinRequest = useSendJoinRequest();

  const handleJoin = (teamId: number) => {
    joinRequest.mutate({ teamId }, {
      onSuccess: () => toast.success("Join request sent successfully!"),
      onError: () => toast.error("Failed to send join request"),
    });
  };

  return (
    <div className="container max-w-screen-2xl p-4 md:p-8 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Teams</h1>
          <p className="text-muted-foreground">Discover and join cricket teams</p>
        </div>
        <Button asChild>
          <Link href="/teams/new">
            <Plus className="h-4 w-4 mr-2" />
            Create Team
          </Link>
        </Button>
      </div>

      {myTeams && myTeams.length > 0 && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">My Teams</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {myTeams.map((team) => (
              <Card key={team.id} className="bg-primary/5 border-primary/20">
                <CardContent className="p-6">
                  <div className="flex items-center gap-4">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={team.logo ?? ""} />
                      <AvatarFallback>{team.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-bold">{team.name}</h3>
                      {team.city && (
                        <div className="text-sm text-muted-foreground flex items-center">
                          <MapPin className="h-3 w-3 mr-1" />
                          {team.city}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button asChild className="w-full mt-4" variant="secondary">
                    <Link href={`/teams/${team.id}`}>View Team</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-semibold">All Teams</h2>
          <Input
            placeholder="Search teams..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xs"
            data-testid="input-search"
          />
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-muted-foreground">Loading teams...</div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {teamsData?.teams?.map((team) => (
              <Card key={team.id} data-testid={`card-team-${team.id}`}>
                <CardContent className="p-6 flex flex-col h-full">
                  <div className="flex items-center gap-4 mb-4">
                    <Avatar className="h-16 w-16 border">
                      <AvatarImage src={team.logo ?? ""} />
                      <AvatarFallback>{team.name.substring(0, 2).toUpperCase()}</AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-bold text-lg leading-tight">{team.name}</h3>
                      {team.city && (
                        <div className="text-sm text-muted-foreground flex items-center mt-1">
                          <MapPin className="h-3 w-3 mr-1" />
                          {team.city}
                        </div>
                      )}
                      <div className="text-sm text-muted-foreground flex items-center mt-1">
                        <Users className="h-3 w-3 mr-1" />
                        {team.memberCount} members
                      </div>
                    </div>
                  </div>
                  <div className="mt-auto space-y-2 pt-4 border-t">
                    <Button asChild className="w-full" variant="outline">
                      <Link href={`/teams/${team.id}`}>View Details</Link>
                    </Button>
                    <Button
                      className="w-full"
                      onClick={() => handleJoin(team.id)}
                      disabled={joinRequest.isPending}
                      data-testid={`button-join-${team.id}`}
                    >
                      Send Join Request
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            {teamsData?.teams?.length === 0 && (
              <div className="col-span-full py-12 text-center text-muted-foreground">
                No teams found.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
