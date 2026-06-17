import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  battingStatsTable,
  bowlingStatsTable,
  careerStatsTable,
  profilesTable,
} from "@workspace/db";
import { eq, sql, ilike, and } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

// GET /leaderboards/batsmen
router.get(
  "/leaderboards/batsmen",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const {
      city,
      area,
      sortBy = "runs",
      limit = "20",
    } = req.query as Record<string, string>;
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));

    const conditions: any[] = [];
    if (city) conditions.push(ilike(profilesTable.city, `%${city}%`));
    if (area) conditions.push(ilike(profilesTable.area, `%${area}%`));

    const rows = await db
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
      .where(
        conditions.length > 0
          ? and(...conditions)
          : undefined,
      )
      .orderBy(
        sortBy === "average"
          ? sql`CASE WHEN ${careerStatsTable.matchesPlayed} > 0 THEN ${battingStatsTable.runs}::float / ${careerStatsTable.matchesPlayed} ELSE 0 END DESC`
          : sortBy === "strikeRate"
            ? sql`CASE WHEN ${battingStatsTable.balls} > 0 THEN ${battingStatsTable.runs}::float / ${battingStatsTable.balls} * 100 ELSE 0 END DESC`
            : sql`${battingStatsTable.runs} DESC`,
      )
      .limit(limitNum);

    res.json(
      rows.map((r) => {
        const strikeRate =
          r.balls > 0 ? parseFloat(((r.runs / r.balls) * 100).toFixed(2)) : 0;
        const average =
          r.matchesPlayed && r.matchesPlayed > 0
            ? parseFloat((r.runs / r.matchesPlayed).toFixed(2))
            : 0;
        return {
          userId: r.userId,
          username: r.username,
          profileImage: r.profileImage ?? null,
          city: r.city ?? null,
          runs: r.runs,
          average,
          strikeRate,
          innings: r.innings,
          highestScore: r.highestScore,
        };
      }),
    );
  },
);

// GET /leaderboards/bowlers
router.get(
  "/leaderboards/bowlers",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const {
      city,
      area,
      sortBy = "wickets",
      limit = "20",
    } = req.query as Record<string, string>;
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));

    const conditions: any[] = [];
    if (city) conditions.push(ilike(profilesTable.city, `%${city}%`));
    if (area) conditions.push(ilike(profilesTable.area, `%${area}%`));

    const rows = await db
      .select({
        userId: usersTable.id,
        username: usersTable.username,
        profileImage: profilesTable.profileImage,
        city: profilesTable.city,
        wickets: bowlingStatsTable.wickets,
        overs: bowlingStatsTable.overs,
        runsConceded: bowlingStatsTable.runsConceded,
      })
      .from(bowlingStatsTable)
      .innerJoin(usersTable, eq(usersTable.id, bowlingStatsTable.userId))
      .leftJoin(profilesTable, eq(profilesTable.userId, bowlingStatsTable.userId))
      .where(
        conditions.length > 0 ? and(...conditions) : undefined,
      )
      .orderBy(
        sortBy === "economy"
          ? sql`CASE WHEN ${bowlingStatsTable.overs} > 0 THEN ${bowlingStatsTable.runsConceded}::float / ${bowlingStatsTable.overs} ELSE 999 END ASC`
          : sql`${bowlingStatsTable.wickets} DESC`,
      )
      .limit(limitNum);

    res.json(
      rows.map((r) => ({
        userId: r.userId,
        username: r.username,
        profileImage: r.profileImage ?? null,
        city: r.city ?? null,
        wickets: r.wickets,
        economy:
          r.overs > 0
            ? parseFloat((r.runsConceded / r.overs).toFixed(2))
            : 0,
        overs: r.overs,
      })),
    );
  },
);

// GET /leaderboards/allrounders
router.get(
  "/leaderboards/allrounders",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const { city, area, limit = "20" } = req.query as Record<string, string>;
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));

    const conditions: any[] = [];
    if (city) conditions.push(ilike(profilesTable.city, `%${city}%`));
    if (area) conditions.push(ilike(profilesTable.area, `%${area}%`));

    const rows = await db
      .select({
        userId: usersTable.id,
        username: usersTable.username,
        profileImage: profilesTable.profileImage,
        city: profilesTable.city,
        runs: battingStatsTable.runs,
        wickets: bowlingStatsTable.wickets,
      })
      .from(battingStatsTable)
      .innerJoin(usersTable, eq(usersTable.id, battingStatsTable.userId))
      .innerJoin(bowlingStatsTable, eq(bowlingStatsTable.userId, battingStatsTable.userId))
      .leftJoin(profilesTable, eq(profilesTable.userId, battingStatsTable.userId))
      .where(
        conditions.length > 0 ? and(...conditions) : undefined,
      )
      .orderBy(
        sql`(${battingStatsTable.runs} + ${bowlingStatsTable.wickets} * 20) DESC`,
      )
      .limit(limitNum);

    res.json(
      rows.map((r) => ({
        userId: r.userId,
        username: r.username,
        profileImage: r.profileImage ?? null,
        city: r.city ?? null,
        runs: r.runs,
        wickets: r.wickets,
        combinedScore: r.runs + r.wickets * 20,
      })),
    );
  },
);

export default router;
