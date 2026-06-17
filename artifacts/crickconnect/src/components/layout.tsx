import { Link, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/hooks/use-auth";
import { LogOut, User, Bell, Home as HomeIcon, Users, Trophy, Activity, Target } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useGetUnreadNotificationCount, getGetUnreadNotificationCountQueryKey } from "@workspace/api-client-react";

export function Navbar() {
  const { user, logout } = useAuth();
  const [location] = useLocation();

  const { data: unreadData } = useGetUnreadNotificationCount({
    query: {
      enabled: !!user,
      queryKey: getGetUnreadNotificationCountQueryKey(),
      refetchInterval: 30000,
    }
  });

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 max-w-screen-2xl items-center">
        <div className="mr-4 hidden md:flex">
          <Link href="/" className="mr-6 flex items-center space-x-2">
            <span className="hidden font-bold sm:inline-block text-primary">CrickConnect</span>
          </Link>
          {user && (
            <nav className="flex items-center space-x-6 text-sm font-medium">
              <Link href="/dashboard" className={`transition-colors hover:text-foreground/80 ${location === "/dashboard" ? "text-foreground" : "text-foreground/60"}`}>Dashboard</Link>
              <Link href="/players" className={`transition-colors hover:text-foreground/80 ${location.startsWith("/players") ? "text-foreground" : "text-foreground/60"}`}>Players</Link>
              <Link href="/teams" className={`transition-colors hover:text-foreground/80 ${location.startsWith("/teams") ? "text-foreground" : "text-foreground/60"}`}>Teams</Link>
              <Link href="/need-players" className={`transition-colors hover:text-foreground/80 ${location.startsWith("/need-players") ? "text-foreground" : "text-foreground/60"}`}>Need Players</Link>
              <Link href="/matches" className={`transition-colors hover:text-foreground/80 ${location.startsWith("/matches") ? "text-foreground" : "text-foreground/60"}`}>Matches</Link>
              <Link href="/leaderboards" className={`transition-colors hover:text-foreground/80 ${location.startsWith("/leaderboards") ? "text-foreground" : "text-foreground/60"}`}>Leaderboards</Link>
            </nav>
          )}
        </div>
        
        {user && (
          <div className="flex md:hidden flex-1 items-center justify-between">
            <Link href="/" className="font-bold text-primary">CrickConnect</Link>
          </div>
        )}

        <div className="flex flex-1 items-center justify-end space-x-2">
          <nav className="flex items-center space-x-2">
            <ThemeToggle />
            {user ? (
              <>
                <Link href="/notifications">
                  <Button variant="ghost" size="icon" className="relative" data-testid="nav-notifications">
                    <Bell className="h-5 w-5" />
                    {!!unreadData?.count && unreadData.count > 0 && (
                      <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
                        {unreadData.count}
                      </span>
                    )}
                  </Button>
                </Link>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="rounded-full">
                      <User className="h-5 w-5" />
                      <span className="sr-only">Toggle user menu</span>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <div className="flex items-center justify-start gap-2 p-2">
                      <div className="flex flex-col space-y-1 leading-none">
                        {user.username && <p className="font-medium">{user.username}</p>}
                        {user.email && <p className="w-[200px] truncate text-sm text-muted-foreground">{user.email}</p>}
                      </div>
                    </div>
                    <DropdownMenuItem asChild>
                      <Link href="/profile" className="cursor-pointer">Profile</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem asChild>
                      <Link href="/stats" className="cursor-pointer">My Stats</Link>
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => logout()} className="text-destructive focus:text-destructive cursor-pointer">
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Log out</span>
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login">
                  <Button variant="ghost">Login</Button>
                </Link>
                <Link href="/register">
                  <Button>Register</Button>
                </Link>
              </div>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const { user } = useAuth();
  const [location] = useLocation();

  if (!user) return null;

  return (
    <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 border-t border-border/40 bg-background/95 backdrop-blur pb-safe">
      <nav className="flex justify-around items-center p-2">
        <Link href="/dashboard" className={`flex flex-col items-center p-2 ${location === "/dashboard" ? "text-primary" : "text-muted-foreground"}`}>
          <HomeIcon className="h-5 w-5" />
          <span className="text-[10px] mt-1">Home</span>
        </Link>
        <Link href="/players" className={`flex flex-col items-center p-2 ${location.startsWith("/players") ? "text-primary" : "text-muted-foreground"}`}>
          <User className="h-5 w-5" />
          <span className="text-[10px] mt-1">Players</span>
        </Link>
        <Link href="/teams" className={`flex flex-col items-center p-2 ${location.startsWith("/teams") ? "text-primary" : "text-muted-foreground"}`}>
          <Users className="h-5 w-5" />
          <span className="text-[10px] mt-1">Teams</span>
        </Link>
        <Link href="/matches" className={`flex flex-col items-center p-2 ${location.startsWith("/matches") ? "text-primary" : "text-muted-foreground"}`}>
          <Activity className="h-5 w-5" />
          <span className="text-[10px] mt-1">Matches</span>
        </Link>
        <Link href="/notifications" className={`flex flex-col items-center p-2 ${location.startsWith("/notifications") ? "text-primary" : "text-muted-foreground"}`}>
          <Bell className="h-5 w-5" />
          <span className="text-[10px] mt-1">Alerts</span>
        </Link>
      </nav>
    </div>
  );
}
