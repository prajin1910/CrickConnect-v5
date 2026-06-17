import { useListNotifications, useMarkAllNotificationsRead, useMarkNotificationRead, getGetUnreadNotificationCountQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Bell, Check, BellOff } from "lucide-react";

function timeAgo(dateStr: string) {
  const now = Date.now();
  const diff = now - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const TYPE_ICONS: Record<string, string> = {
  team_request: "🏏",
  request_accepted: "✅",
  request_rejected: "❌",
  match_challenge: "⚔️",
  match_accepted: "✅",
  match_rejected: "❌",
  need_player_application: "👤",
  application_accepted: "✅",
  application_rejected: "❌",
};

export default function Notifications() {
  const queryClient = useQueryClient();

  const { data, isLoading } = useListNotifications({ limit: 50 } as any);

  const markAll = useMarkAllNotificationsRead();
  const markOne = useMarkNotificationRead();

  const handleMarkAll = () => {
    markAll.mutate(undefined, {
      onSuccess: () => {
        toast.success("All notifications marked as read");
        queryClient.invalidateQueries();
      },
      onError: () => toast.error("Failed to mark notifications"),
    });
  };

  const handleMarkOne = (notificationId: number) => {
    markOne.mutate(
      { notificationId },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetUnreadNotificationCountQueryKey() });
          queryClient.invalidateQueries();
        },
      },
    );
  };

  const unreadCount = data?.notifications?.filter((n) => !n.isRead).length ?? 0;

  return (
    <div className="container max-w-2xl p-4 md:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Bell className="h-7 w-7 text-primary" />
            Notifications
            {unreadCount > 0 && (
              <Badge className="bg-primary text-primary-foreground">{unreadCount}</Badge>
            )}
          </h1>
          <p className="text-muted-foreground">Your activity updates</p>
        </div>
        {unreadCount > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAll}
            disabled={markAll.isPending}
            data-testid="button-mark-all-read"
          >
            <Check className="h-4 w-4 mr-2" />
            Mark All Read
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
        </div>
      ) : (
        <Card>
          <CardContent className="p-0">
            {data?.notifications?.length === 0 ? (
              <div className="py-16 text-center text-muted-foreground">
                <BellOff className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>No notifications yet</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {data?.notifications?.map((notif) => (
                  <div
                    key={notif.id}
                    className={`flex items-start gap-4 p-4 transition-colors hover:bg-muted/20 cursor-pointer ${
                      !notif.isRead ? "bg-primary/5 border-l-2 border-l-primary" : ""
                    }`}
                    onClick={() => !notif.isRead && handleMarkOne(notif.id)}
                    data-testid={`card-notification-${notif.id}`}
                  >
                    <span className="text-2xl shrink-0 mt-0.5">
                      {TYPE_ICONS[notif.type ?? ""] ?? "🔔"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className={`font-semibold ${!notif.isRead ? "text-foreground" : "text-muted-foreground"}`}>
                          {notif.title}
                        </p>
                        <span className="text-xs text-muted-foreground shrink-0">
                          {timeAgo(notif.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{notif.message}</p>
                    </div>
                    {!notif.isRead && (
                      <div className="h-2.5 w-2.5 rounded-full bg-primary shrink-0 mt-1.5" />
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
