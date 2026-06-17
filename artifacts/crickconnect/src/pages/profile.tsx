import { useForm, Controller } from "react-hook-form";
import { useGetMe, getGetMeQueryKey, useUpdateProfile } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { UserCircle } from "lucide-react";

interface ProfileForm {
  bio: string;
  city: string;
  area: string;
  role: string;
  battingStyle: string;
  bowlingStyle: string;
  skillLevel: string;
  availabilityStatus: string;
}

export default function Profile() {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();

  const { data: me, isLoading } = useGetMe({
    query: { enabled: !!user, queryKey: getGetMeQueryKey() },
  });

  const profile = me?.profile;

  const { register, handleSubmit, control, formState: { isDirty } } = useForm<ProfileForm>({
    values: {
      bio: profile?.bio ?? "",
      city: profile?.city ?? "",
      area: profile?.area ?? "",
      role: profile?.role ?? "",
      battingStyle: profile?.battingStyle ?? "",
      bowlingStyle: profile?.bowlingStyle ?? "",
      skillLevel: profile?.skillLevel ?? "",
      availabilityStatus: profile?.availabilityStatus ?? "available",
    },
  });

  const updateProfile = useUpdateProfile();

  const onSubmit = (values: ProfileForm) => {
    updateProfile.mutate(
      {
        data: {
          bio: values.bio || undefined,
          city: values.city || undefined,
          area: values.area || undefined,
          role: values.role as any || undefined,
          battingStyle: values.battingStyle as any || undefined,
          bowlingStyle: values.bowlingStyle as any || undefined,
          skillLevel: values.skillLevel as any || undefined,
          availabilityStatus: values.availabilityStatus as any || undefined,
        },
      },
      {
        onSuccess: (data) => {
          toast.success("Profile updated!");
          queryClient.invalidateQueries({ queryKey: getGetMeQueryKey() });
        },
        onError: (err: any) => toast.error(err?.response?.data?.error ?? "Failed to update profile"),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="container max-w-2xl p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="container max-w-2xl p-4 md:p-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Edit Profile</h1>
        <p className="text-muted-foreground">Manage how other players see you</p>
      </div>

      <div className="flex items-center gap-4 p-4 bg-card rounded-xl border">
        <Avatar className="h-20 w-20 border-2 border-primary/30">
          <AvatarImage src={profile?.profileImage ?? ""} />
          <AvatarFallback className="text-2xl font-black bg-primary/10">
            {user?.username?.substring(0, 2).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-2xl font-bold">{user?.username}</p>
          <p className="text-muted-foreground">{user?.email}</p>
        </div>
      </div>

      <Card>
        <CardHeader><CardTitle>Player Information</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <div className="space-y-2">
              <Label>Bio</Label>
              <Textarea
                data-testid="input-bio"
                placeholder="Tell the community about yourself..."
                rows={3}
                {...register("bio")}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>City</Label>
                <Input data-testid="input-city" placeholder="Karachi" {...register("city")} />
              </div>
              <div className="space-y-2">
                <Label>Area</Label>
                <Input data-testid="input-area" placeholder="DHA Phase 5" {...register("area")} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Role</Label>
                <Controller
                  name="role"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-role">
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="batsman">Batsman</SelectItem>
                        <SelectItem value="bowler">Bowler</SelectItem>
                        <SelectItem value="all-rounder">All-Rounder</SelectItem>
                        <SelectItem value="wicketkeeper">Wicketkeeper</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label>Skill Level</Label>
                <Controller
                  name="skillLevel"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-skill-level">
                        <SelectValue placeholder="Select level" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="beginner">Beginner</SelectItem>
                        <SelectItem value="intermediate">Intermediate</SelectItem>
                        <SelectItem value="advanced">Advanced</SelectItem>
                        <SelectItem value="professional">Professional</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Batting Style</Label>
                <Controller
                  name="battingStyle"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-batting-style">
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="right-hand">Right Hand</SelectItem>
                        <SelectItem value="left-hand">Left Hand</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-2">
                <Label>Bowling Style</Label>
                <Controller
                  name="bowlingStyle"
                  control={control}
                  render={({ field }) => (
                    <Select onValueChange={field.onChange} value={field.value}>
                      <SelectTrigger data-testid="select-bowling-style">
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="fast">Fast</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="spin">Spin</SelectItem>
                        <SelectItem value="off-spin">Off Spin</SelectItem>
                        <SelectItem value="leg-spin">Leg Spin</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Availability</Label>
              <Controller
                name="availabilityStatus"
                control={control}
                render={({ field }) => (
                  <Select onValueChange={field.onChange} value={field.value}>
                    <SelectTrigger data-testid="select-availability">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="available">Available</SelectItem>
                      <SelectItem value="busy">Busy</SelectItem>
                      <SelectItem value="looking-for-match">Looking for Match</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <Button
              type="submit"
              className="w-full"
              disabled={updateProfile.isPending}
              data-testid="button-save-profile"
            >
              {updateProfile.isPending ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
