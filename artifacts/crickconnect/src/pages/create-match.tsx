import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useLocation, Link } from "wouter";
import {
  useCreateMatchChallenge,
  useGetMyTeams,
  useListTeams,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";

interface MatchForm {
  teamAId: string;
  teamBId: string;
  date: string;
  startTime: string;
  overs: string;
  groundName: string;
  city: string;
  area: string;
  ballType: string;
}

export default function CreateMatch() {
  const [, setLocation] = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [teamBSearch, setTeamBSearch] = useState("");

  const { data: myTeams } = useGetMyTeams();
  const captainTeams = myTeams?.filter((t) => t.captainId === user?.id) ?? [];

  const { data: teamsData } = useListTeams({ search: teamBSearch || undefined, limit: 30 });

  const { register, handleSubmit, control, formState: { errors } } = useForm<MatchForm>();
  const createMatch = useCreateMatchChallenge();

  const onSubmit = (values: MatchForm) => {
    createMatch.mutate(
      {
        data: {
          teamAId: parseInt(values.teamAId, 10),
          teamBId: parseInt(values.teamBId, 10),
          date: values.date,
          startTime: values.startTime,
          overs: parseInt(values.overs, 10),
          groundName: values.groundName,
          city: values.city || undefined,
          area: values.area || undefined,
          ballType: (values.ballType as "leather" | "tennis" | "rubber") || undefined,
        },
      },
      {
        onSuccess: (match) => {
          toast.success("Challenge sent!");
          queryClient.invalidateQueries();
          setLocation(`/matches/${match.id}`);
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to send challenge"),
      },
    );
  };

  return (
    <div className="container max-w-2xl p-4 md:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/matches"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Challenge a Team</h1>
          <p className="text-muted-foreground">Send a match challenge</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Match Details</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Your Team <span className="text-destructive">*</span></Label>
                <Controller
                  name="teamAId"
                  control={control}
                  rules={{ required: "Required" }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-team-a">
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
                {errors.teamAId && <p className="text-sm text-destructive">{errors.teamAId.message}</p>}
              </div>

              <div className="space-y-2">
                <Label>Opponent Team <span className="text-destructive">*</span></Label>
                <Controller
                  name="teamBId"
                  control={control}
                  rules={{ required: "Required" }}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-team-b">
                        <SelectValue placeholder="Select opponent" />
                      </SelectTrigger>
                      <SelectContent>
                        <div className="p-2">
                          <Input
                            placeholder="Search teams..."
                            value={teamBSearch}
                            onChange={(e) => setTeamBSearch(e.target.value)}
                            className="h-8"
                          />
                        </div>
                        {teamsData?.teams?.map((t) => (
                          <SelectItem key={t.id} value={String(t.id)}>
                            {t.name}{t.city ? ` — ${t.city}` : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {errors.teamBId && <p className="text-sm text-destructive">{errors.teamBId.message}</p>}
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
                {errors.date && <p className="text-sm text-destructive">{errors.date.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Start Time</Label>
                <Input type="time" data-testid="input-start-time" {...register("startTime")} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Overs <span className="text-destructive">*</span></Label>
                <Input
                  type="number"
                  min={1}
                  max={50}
                  data-testid="input-overs"
                  placeholder="20"
                  {...register("overs", { required: "Required", min: 1 })}
                />
              </div>
              <div className="space-y-2">
                <Label>Ball Type</Label>
                <Controller
                  name="ballType"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-ball-type">
                        <SelectValue placeholder="Select ball type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="leather">Leather</SelectItem>
                        <SelectItem value="tennis">Tennis</SelectItem>
                        <SelectItem value="rubber">Rubber</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Ground Name</Label>
              <Input data-testid="input-ground" placeholder="e.g. KMC Ground" {...register("groundName")} />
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

            <Button
              type="submit"
              className="w-full"
              disabled={createMatch.isPending}
              data-testid="button-submit"
            >
              {createMatch.isPending ? "Sending Challenge..." : "Send Challenge"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
