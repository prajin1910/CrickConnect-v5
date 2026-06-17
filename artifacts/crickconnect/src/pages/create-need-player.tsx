import { useForm, Controller } from "react-hook-form";
import { useLocation, Link } from "wouter";
import {
  useCreateNeedPlayerPost,
  useGetMyTeams, getGetMyTeamsQueryKey,
  getListNeedPlayerPostsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

interface NeedPlayerForm {
  title: string;
  playersNeeded: number;
  date: string;
  time: string;
  city: string;
  area: string;
  overs: number;
  description: string;
  teamId: string;
}

export default function CreateNeedPlayer() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: myTeams } = useGetMyTeams({ query: { queryKey: getGetMyTeamsQueryKey() } });
  const captainTeams = myTeams?.filter((t) => t.captainId === user?.id) ?? [];

  const { register, handleSubmit, control, formState: { errors } } = useForm<NeedPlayerForm>();
  const createPost = useCreateNeedPlayerPost();

  const onSubmit = (values: NeedPlayerForm) => {
    createPost.mutate(
      {
        data: {
          title: values.title,
          playersNeeded: Number(values.playersNeeded),
          date: values.date,
          time: values.time,
          city: values.city || undefined,
          area: values.area || undefined,
          overs: values.overs ? Number(values.overs) : undefined,
          description: values.description || undefined,
          teamId: parseInt(values.teamId, 10),
        },
      },
      {
        onSuccess: () => {
          toast.success("Post created!");
          queryClient.invalidateQueries({ queryKey: getListNeedPlayerPostsQueryKey() });
          setLocation("/need-players");
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to create post"),
      },
    );
  };

  return (
    <div className="container max-w-2xl p-4 md:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/need-players"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Post Player Need</h1>
          <p className="text-muted-foreground">Find players for your match</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Match Details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <Label>Team <span className="text-destructive">*</span></Label>
              <Controller
                name="teamId"
                control={control}
                rules={{ required: "Team is required" }}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger data-testid="select-team">
                      <SelectValue placeholder="Select your team" />
                    </SelectTrigger>
                    <SelectContent>
                      {captainTeams.map((t) => (
                        <SelectItem key={t.id} value={String(t.id)}>{t.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.teamId && <p className="text-sm text-destructive">{errors.teamId.message}</p>}
            </div>

            <div className="space-y-2">
              <Label>Title <span className="text-destructive">*</span></Label>
              <Input
                data-testid="input-title"
                placeholder="e.g. Need 2 players for Sunday match"
                {...register("title", { required: "Title is required" })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Players Needed <span className="text-destructive">*</span></Label>
                <Input
                  type="number"
                  min={1}
                  max={11}
                  data-testid="input-players-needed"
                  placeholder="e.g. 2"
                  {...register("playersNeeded", { required: "Required", min: 1, max: 11 })}
                />
              </div>
              <div className="space-y-2">
                <Label>Overs</Label>
                <Input
                  type="number"
                  min={1}
                  data-testid="input-overs"
                  placeholder="e.g. 20"
                  {...register("overs")}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Date <span className="text-destructive">*</span></Label>
                <Input
                  type="date"
                  data-testid="input-date"
                  {...register("date", { required: "Date is required" })}
                />
              </div>
              <div className="space-y-2">
                <Label>Time <span className="text-destructive">*</span></Label>
                <Input
                  type="time"
                  data-testid="input-time"
                  {...register("time", { required: "Time is required" })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>City</Label>
                <Input data-testid="input-city" placeholder="Karachi" {...register("city")} />
              </div>
              <div className="space-y-2">
                <Label>Area</Label>
                <Input data-testid="input-area" placeholder="Clifton" {...register("area")} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                data-testid="input-description"
                placeholder="Additional info about the match..."
                rows={3}
                {...register("description")}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createPost.isPending}
              data-testid="button-submit"
            >
              {createPost.isPending ? "Posting..." : "Post Need"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
