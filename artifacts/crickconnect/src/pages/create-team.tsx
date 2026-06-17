import { useForm } from "react-hook-form";
import { useLocation } from "wouter";
import { useCreateTeam, getGetMyTeamsQueryKey, getListTeamsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { ArrowLeft } from "lucide-react";
import { Link } from "wouter";

interface CreateTeamForm {
  name: string;
  description: string;
  city: string;
  area: string;
}

export default function CreateTeam() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { register, handleSubmit, formState: { errors } } = useForm<CreateTeamForm>();
  const createTeam = useCreateTeam();

  const onSubmit = (values: CreateTeamForm) => {
    createTeam.mutate(
      { data: { name: values.name, description: values.description || undefined, city: values.city || undefined, area: values.area || undefined } },
      {
        onSuccess: (team) => {
          toast.success("Team created successfully!");
          queryClient.invalidateQueries({ queryKey: getGetMyTeamsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListTeamsQueryKey() });
          setLocation(`/teams/${team.id}`);
        },
        onError: (err: any) => {
          toast.error(err?.response?.data?.error ?? "Failed to create team");
        },
      },
    );
  };

  return (
    <div className="container max-w-2xl p-4 md:p-8 space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/teams"><ArrowLeft className="h-5 w-5" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Create Team</h1>
          <p className="text-muted-foreground">Build your squad</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Team Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="name">Team Name <span className="text-destructive">*</span></Label>
              <Input
                id="name"
                data-testid="input-team-name"
                placeholder="e.g. Karachi Thunders"
                {...register("name", { required: "Team name is required" })}
              />
              {errors.name && <p className="text-sm text-destructive">{errors.name.message}</p>}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                data-testid="input-team-description"
                placeholder="Tell players about your team..."
                rows={3}
                {...register("description")}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="city">City</Label>
                <Input
                  id="city"
                  data-testid="input-team-city"
                  placeholder="e.g. Karachi"
                  {...register("city")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="area">Area</Label>
                <Input
                  id="area"
                  data-testid="input-team-area"
                  placeholder="e.g. DHA Phase 5"
                  {...register("area")}
                />
              </div>
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={createTeam.isPending}
              data-testid="button-create-team"
            >
              {createTeam.isPending ? "Creating..." : "Create Team"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
