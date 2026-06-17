import { useState } from "react";
import { Link } from "wouter";
import {
  useListNeedPlayerPosts,
  useApplyForNeedPlayer,
  useGetMyTeams,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Calendar, Clock, MapPin, Users, Plus } from "lucide-react";

export default function NeedPlayers() {
  const [city, setCity] = useState("");
  const [page, setPage] = useState(1);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data, isLoading } = useListNeedPlayerPosts({
    page,
    limit: 20,
    city: city || undefined,
  } as any);

  const { data: myTeams } = useGetMyTeams();
  const isCaptain = myTeams?.some((t) => t.captainId === user?.id);

  const apply = useApplyForNeedPlayer();

  const handleApply = (postId: number) => {
    apply.mutate(
      { postId },
      {
        onSuccess: () => {
          toast.success("Application submitted!");
          queryClient.invalidateQueries();
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to apply"),
      },
    );
  };

  return (
    <div className="container max-w-screen-xl p-4 md:p-8 space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Need Players</h1>
          <p className="text-muted-foreground">Teams looking for players for upcoming matches</p>
        </div>
        {isCaptain && (
          <Button asChild data-testid="button-create-post">
            <Link href="/need-players/new">
              <Plus className="h-4 w-4 mr-2" />
              Post Need
            </Link>
          </Button>
        )}
      </div>

      <div className="flex gap-4">
        <Input
          placeholder="Filter by city..."
          value={city}
          onChange={(e) => { setCity(e.target.value); setPage(1); }}
          className="max-w-xs"
          data-testid="input-filter-city"
        />
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-52 w-full rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data?.posts?.map((post) => (
              <Card
                key={post.id}
                className="hover:border-primary/50 transition-colors"
                data-testid={`card-post-${post.id}`}
              >
                <CardContent className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-lg leading-tight">{post.title}</h3>
                      <p className="text-sm text-primary font-medium">{post.teamName}</p>
                    </div>
                    <Badge className="shrink-0 bg-primary/20 text-primary border-primary/30">
                      {post.playersNeeded} needed
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-sm text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span>{post.date}</span>
                      {post.time && (
                        <>
                          <Clock className="h-4 w-4 ml-2" />
                          <span>{post.time}</span>
                        </>
                      )}
                    </div>
                    {(post.city || post.area) && (
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        <span>{[post.city, post.area].filter(Boolean).join(", ")}</span>
                      </div>
                    )}
                    {post.overs && (
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4" />
                        <span>{post.overs} overs</span>
                      </div>
                    )}
                  </div>

                  {post.description && (
                    <p className="text-sm text-muted-foreground line-clamp-2">{post.description}</p>
                  )}

                  <Button
                    className="w-full"
                    onClick={() => handleApply(post.id)}
                    disabled={apply.isPending}
                    data-testid={`button-apply-${post.id}`}
                  >
                    Apply to Play
                  </Button>
                </CardContent>
              </Card>
            ))}

            {data?.posts?.length === 0 && (
              <div className="col-span-full py-16 text-center text-muted-foreground">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p className="font-medium">No open posts found</p>
                <p className="text-sm mt-1">Check back later or post your own need</p>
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
