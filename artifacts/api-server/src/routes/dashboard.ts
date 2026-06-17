import { Router, type IRouter } from "express";
import {
  db,
  teamsTable,
  teamMembersTable,
  teamRequestsTable,
  matchesTable,
  needPlayerPostsTable,
  notificationsTable,
  battingStatsTable,
  bowlingStatsTable,
  careerStatsTable,
  usersTable,
  profilesTable,
} from "@workspace/db";
import { eq, and, sql, count } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

async function getUserTeamIds(userId: number): Promise<number[]> {
  const memberships = await db
    .select({ teamId: teamMembersTable.teamId })
    .from(teamMembersTable)
    .where(eq(teamMembersTable.userId, userId));
  return memberships.map((m) => m.teamId);
}

// GET /dashboard/summary
router.get(
  "/dashboard/summary",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamIds = await getUserTeamIds(userId);

    // Unread notifications count
    const [unreadResult] = await db
      .select({ count: count() })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.isRead, false),
        ),
      );
    const notificationsUnread = Number(unreadResult?.count ?? 0);

    // Teams count
    const teamsCount = teamIds.length;

    // Upcoming matches count
    let upcomingMatchesCount = 0;
    let pendingMatchChallenges: any[] = [];
    let recentMatches: any[] = [];

    if (teamIds.length > 0) {
      const [upcomingResult] = await db
        .select({ count: count() })
        .from(matchesTable)
        .where(
          and(
            eq(matchesTable.status, "upcoming"),
            sql`(${matchesTable.teamAId} = ANY(${teamIds}) OR ${matchesTable.teamBId} = ANY(${teamIds}))`,
          ),
        );
      upcomingMatchesCount = Number(upcomingResult?.count ?? 0);

      // Pending match challenges (team B is one of user's teams)
      const captainTeamIds = (
        await db
          .select({ id: teamsTable.id })
          .from(teamsTable)
          .where(eq(teamsTable.captainId, userId))
      ).map((t) => t.id);

      if (captainTeamIds.length > 0) {
        const challenges = await db
          .select()
          .from(matchesTable)
          .where(
            and(
              eq(matchesTable.status, "pending"),
              sql`${matchesTable.teamBId} = ANY(${captainTeamIds})`,
            ),
          )
          .limit(5);

        pendingMatchChallenges = await Promise.all(
          challenges.map(async (m) => {
            const [tA] = await db
              .select({ name: teamsTable.name, logo: teamsTable.logo })
              .from(teamsTable)
              .where(eq(teamsTable.id, m.teamAId));
            const [tB] = await db
              .select({ name: teamsTable.name, logo: teamsTable.logo })
              .from(teamsTable)
              .where(eq(teamsTable.id, m.teamBId));
            return {
              id: m.id,
              teamAId: m.teamAId,
              teamAName: tA?.name ?? "TBD",
              teamALogo: tA?.logo ?? null,
              teamBId: m.teamBId,
              teamBName: tB?.name ?? "TBD",
              teamBLogo: tB?.logo ?? null,
              groundName: m.groundName,
              area: m.area,
              city: m.city,
              date: m.matchDate,
              startTime: m.startTime,
              overs: m.overs,
              status: m.status,
              result: m.result,
              createdAt: m.createdAt,
            };
          }),
        );
      }

      // Recent completed matches
      const recent = await db
        .select()
        .from(matchesTable)
        .where(
          and(
            eq(matchesTable.status, "completed"),
            sql`(${matchesTable.teamAId} = ANY(${teamIds}) OR ${matchesTable.teamBId} = ANY(${teamIds}))`,
          ),
        )
        .orderBy(sql`${matchesTable.createdAt} DESC`)
        .limit(3);

      recentMatches = await Promise.all(
        recent.map(async (m) => {
          const [tA] = await db
            .select({ name: teamsTable.name, logo: teamsTable.logo })
            .from(teamsTable)
            .where(eq(teamsTable.id, m.teamAId));
          const [tB] = await db
            .select({ name: teamsTable.name, logo: teamsTable.logo })
            .from(teamsTable)
            .where(eq(teamsTable.id, m.teamBId));
          return {
            id: m.id,
            teamAId: m.teamAId,
            teamAName: tA?.name ?? "TBD",
            teamALogo: tA?.logo ?? null,
            teamBId: m.teamBId,
            teamBName: tB?.name ?? "TBD",
            teamBLogo: tB?.logo ?? null,
            groundName: m.groundName,
            area: m.area,
            city: m.city,
            date: m.matchDate,
            startTime: m.startTime,
            overs: m.overs,
            status: m.status,
            result: m.result,
            createdAt: m.createdAt,
          };
        }),
      );
    }

    // Need players posts
    const needPlayerPostRows = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.status, "open"))
      .orderBy(sql`${needPlayerPostsTable.createdAt} DESC`)
      .limit(5);

    const needPlayerPosts = await Promise.all(
      needPlayerPostRows.map(async (post) => {
        const [team] = await db
          .select({ name: teamsTable.name })
          .from(teamsTable)
          .where(eq(teamsTable.id, post.teamId));
        const [captain] = await db
          .select({ username: usersTable.username })
          .from(usersTable)
          .where(eq(usersTable.id, post.captainId));
        return {
          id: post.id,
          title: post.title,
          playersNeeded: post.playersNeeded,
          date: post.matchDate,
          time: post.matchTime,
          city: post.city,
          area: post.area,
          overs: post.overs,
          description: post.description,
          teamId: post.teamId,
          teamName: team?.name ?? null,
          captainId: post.captainId,
          captainName: captain?.username ?? null,
          status: post.status,
          applicantsCount: 0,
          createdAt: post.createdAt,
        };
      }),
    );

    // Pending team requests for captain's teams
    const captainTeams = await db
      .select({ id: teamsTable.id })
      .from(teamsTable)
      .where(eq(teamsTable.captainId, userId));
    const captainTeamIds = captainTeams.map((t) => t.id);

    let pendingTeamRequests: any[] = [];
    if (captainTeamIds.length > 0) {
      const requests = await db
        .select()
        .from(teamRequestsTable)
        .innerJoin(usersTable, eq(usersTable.id, teamRequestsTable.userId))
        .leftJoin(profilesTable, eq(profilesTable.userId, teamRequestsTable.userId))
        .where(
          and(
            eq(teamRequestsTable.status, "pending"),
            sql`${teamRequestsTable.teamId} = ANY(${captainTeamIds})`,
          ),
        )
        .limit(5);

      pendingTeamRequests = requests.map((r) => ({
        id: r.team_requests.id,
        teamId: r.team_requests.teamId,
        userId: r.users.id,
        username: r.users.username,
        profileImage: r.profiles?.profileImage ?? null,
        status: r.team_requests.status,
        createdAt: r.team_requests.createdAt,
      }));
    }

    // Top batsmen (leaderboard preview)
    const topBatsmen = await db
      .select({
        userId: usersTable.id,
        username: usersTable.username,
        profileImage: profilesTable.profileImage,
        city: profilesTable.city,
        runs: battingStatsTable.runs,
        balls: battingStatsTable.balls,
        innings: battingStatsTable.innings,
        highestScore: battingStatsTable.highestScore,
        matchesPlayed: careerStatsTable.matchesPlayed,
      })
      .from(battingStatsTable)
      .innerJoin(usersTable, eq(usersTable.id, battingStatsTable.userId))
      .leftJoin(profilesTable, eq(profilesTable.userId, battingStatsTable.userId))
      .leftJoin(careerStatsTable, eq(careerStatsTable.userId, battingStatsTable.userId))
      .orderBy(sql`${battingStatsTable.runs} DESC`)
      .limit(5);

    res.json({
      upcomingMatchesCount,
      teamsCount,
      notificationsUnread,
      needPlayerPosts,
      pendingTeamRequests,
      pendingMatchChallenges,
      recentMatches,
      topBatsmen: topBatsmen.map((r) => ({
        userId: r.userId,
        username: r.username,
        profileImage: r.profileImage ?? null,
        city: r.city ?? null,
        runs: r.runs,
        average:
          r.matchesPlayed && r.matchesPlayed > 0
            ? parseFloat((r.runs / r.matchesPlayed).toFixed(2))
            : 0,
        strikeRate:
          r.balls > 0
            ? parseFloat(((r.runs / r.balls) * 100).toFixed(2))
            : 0,
        innings: r.innings,
        highestScore: r.highestScore,
      })),
    });
  },
);

export default router;
