import { useParams, Link, useLocation } from "wouter";
import {
  useGetTeam, getGetTeamQueryKey,
  useGetMyTeams, getGetMyTeamsQueryKey,
  useSendJoinRequest,
  useLeaveTeam,
  useListTeamRequests, getListTeamRequestsQueryKey,
  useAcceptTeamRequest, useRejectTeamRequest,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { ArrowLeft, Crown, MapPin, Users, UserPlus, LogOut, Check, X } from "lucide-react";

export default function TeamDetail() {
  const { teamId } = useParams();
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const id = teamId ? parseInt(teamId, 10) : 0;

  const { data: team, isLoading } = useGetTeam(id, {
    query: { enabled: !!id, queryKey: getGetTeamQueryKey(id) },
  });

  const { data: myTeams } = useGetMyTeams({
    query: { queryKey: getGetMyTeamsQueryKey() },
  });

  const isCaptain = team?.captainId === user?.id;
  const isMember = myTeams?.some((t) => t.id === id);

  const { data: requests } = useListTeamRequests(id, {
    query: { enabled: isCaptain, queryKey: getListTeamRequestsQueryKey(id) },
  });

  const joinRequest = useSendJoinRequest();
  const leaveTeam = useLeaveTeam();
  const acceptRequest = useAcceptTeamRequest();
  const rejectRequest = useRejectTeamRequest();

  const handleJoin = () => {
    joinRequest.mutate(
      { teamId: id },
      {
        onSuccess: () => {
          toast.success("Join request sent!");
          queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to send request"),
      },
    );
  };

  const handleLeave = () => {
    leaveTeam.mutate(
      { teamId: id },
      {
        onSuccess: () => {
          toast.success("Left team");
          queryClient.invalidateQueries({ queryKey: getGetMyTeamsQueryKey() });
          setLocation("/teams");
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to leave team"),
      },
    );
  };

  const handleAccept = (requestId: number) => {
    acceptRequest.mutate(
      { teamId: id, requestId },
      {
        onSuccess: () => {
          toast.success("Request accepted");
          queryClient.invalidateQueries({ queryKey: getListTeamRequestsQueryKey(id) });
          queryClient.invalidateQueries({ queryKey: getGetTeamQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed"),
      },
    );
  };

  const handleReject = (requestId: number) => {
    rejectRequest.mutate(
      { teamId: id, requestId },
      {
        onSuccess: () => {
          toast.success("Request rejected");
          queryClient.invalidateQueries({ queryKey: getListTeamRequestsQueryKey(id) });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed"),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="container max-w-4xl p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-64" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }

  if (!team) {
    return <div className="container p-8 text-center text-muted-foreground">Team not found.</div>;
  }

  return (
    <div className="container max-w-4xl p-4 md:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/teams"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">{team.name}</h1>
          {(team.city || team.area) && (
            <div className="flex items-center text-muted-foreground mt-1">
              <MapPin className="h-4 w-4 mr-1" />
              {[team.city, team.area].filter(Boolean).join(", ")}
            </div>
          )}
        </div>
        <div className="flex gap-2">
          {!isMember && (
            <Button onClick={handleJoin} disabled={joinRequest.isPending} data-testid="button-join-team">
              <UserPlus className="h-4 w-4 mr-2" />
              Join Team
            </Button>
          )}
          {isMember && !isCaptain && (
            <Button variant="destructive" onClick={handleLeave} disabled={leaveTeam.isPending} data-testid="button-leave-team">
              <LogOut className="h-4 w-4 mr-2" />
              Leave
            </Button>
          )}
        </div>
      </div>

      {team.description && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-muted-foreground">{team.description}</p>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Members ({team.members?.length ?? 0})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            {team.members?.map((member) => (
              <div
                key={member.userId}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/30"
                data-testid={`card-member-${member.userId}`}
              >
                <Avatar className="h-10 w-10">
                  <AvatarImage src={member.profileImage ?? ""} />
                  <AvatarFallback>{(member.username ?? "??").substring(0, 2).toUpperCase()}</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{member.username}</span>
                    {member.isCaptain && (
                      <Crown className="h-4 w-4 text-primary shrink-0" />
                    )}
                  </div>
                  {member.role && (
                    <Badge variant="outline" className="text-xs capitalize mt-0.5">
                      {member.role.replace("-", " ")}
                    </Badge>
                  )}
                </div>
                <Button variant="ghost" size="sm" asChild>
                  <Link href={`/players/${member.userId}`}>Profile</Link>
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {isCaptain && requests && requests.length > 0 && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="text-primary">Pending Join Requests ({requests.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/20"
                data-testid={`card-request-${req.id}`}
              >
                <div className="flex items-center gap-3">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={req.profileImage ?? ""} />
                    <AvatarFallback>{(req.username ?? "??").substring(0, 2).toUpperCase()}</AvatarFallback>
                  </Avatar>
                  <span className="font-medium">{req.username}</span>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={() => handleAccept(req.id)}
                    disabled={acceptRequest.isPending}
                    data-testid={`button-accept-request-${req.id}`}
                  >
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleReject(req.id)}
                    disabled={rejectRequest.isPending}
                    data-testid={`button-reject-request-${req.id}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
