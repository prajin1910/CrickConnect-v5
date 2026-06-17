import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  profilesTable,
  battingStatsTable,
  bowlingStatsTable,
  careerStatsTable,
} from "@workspace/db";
import { eq, ilike, and, sql } from "drizzle-orm";
import {
  authMiddleware,
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

function buildPlayerProfile(
  user: typeof usersTable.$inferSelect,
  profile: typeof profilesTable.$inferSelect,
  batting?: typeof battingStatsTable.$inferSelect,
  bowling?: typeof bowlingStatsTable.$inferSelect,
  career?: typeof careerStatsTable.$inferSelect,
) {
  const strikeRate =
    batting && batting.balls > 0
      ? parseFloat(((batting.runs / batting.balls) * 100).toFixed(2))
      : 0;
  const average =
    career && career.matchesPlayed > 0
      ? parseFloat((batting ? batting.runs / Math.max(career.matchesPlayed, 1) : 0).toFixed(2))
      : 0;
  const economy =
    bowling && bowling.overs > 0
      ? parseFloat((bowling.runsConceded / bowling.overs).toFixed(2))
      : 0;
  const winPct =
    career && career.matchesPlayed > 0
      ? parseFloat(((career.wins / career.matchesPlayed) * 100).toFixed(2))
      : 0;

  return {
    id: profile.id,
    userId: user.id,
    username: user.username,
    bio: profile.bio,
    city: profile.city,
    area: profile.area,
    profileImage: profile.profileImage,
    role: profile.role,
    battingStyle: profile.battingStyle,
    bowlingStyle: profile.bowlingStyle,
    skillLevel: profile.skillLevel,
    availabilityStatus: profile.availabilityStatus,
    battingStats: batting
      ? {
          matches: batting.matches,
          innings: batting.innings,
          runs: batting.runs,
          balls: batting.balls,
          fours: batting.fours,
          sixes: batting.sixes,
          highestScore: batting.highestScore,
          strikeRate,
          average,
        }
      : undefined,
    bowlingStats: bowling
      ? {
          overs: bowling.overs,
          maidens: bowling.maidens,
          wickets: bowling.wickets,
          runsConceded: bowling.runsConceded,
          economy,
        }
      : undefined,
    careerStats: career
      ? {
          matchesPlayed: career.matchesPlayed,
          wins: career.wins,
          losses: career.losses,
          winPercentage: winPct,
        }
      : undefined,
  };
}

// GET /users - list/search players
router.get("/users", async (req, res): Promise<void> => {
  const {
    search,
    city,
    area,
    role,
    battingStyle,
    bowlingStyle,
    skillLevel,
    availabilityStatus,
    page = "1",
    limit = "20",
  } = req.query as Record<string, string>;

  const pageNum = Math.max(1, parseInt(page, 10));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
  const offset = (pageNum - 1) * limitNum;

  const conditions: ReturnType<typeof eq>[] = [];

  if (search) {
    conditions.push(ilike(usersTable.username, `%${search}%`) as any);
  }
  if (city) {
    conditions.push(ilike(profilesTable.city, `%${city}%`) as any);
  }
  if (area) {
    conditions.push(ilike(profilesTable.area, `%${area}%`) as any);
  }
  if (role) {
    conditions.push(sql`${profilesTable.role}::text = ${role}` as any);
  }
  if (battingStyle) {
    conditions.push(sql`${profilesTable.battingStyle}::text = ${battingStyle}` as any);
  }
  if (bowlingStyle) {
    conditions.push(sql`${profilesTable.bowlingStyle}::text = ${bowlingStyle}` as any);
  }
  if (skillLevel) {
    conditions.push(sql`${profilesTable.skillLevel}::text = ${skillLevel}` as any);
  }
  if (availabilityStatus) {
    conditions.push(
      sql`${profilesTable.availabilityStatus}::text = ${availabilityStatus}` as any,
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select()
    .from(usersTable)
    .innerJoin(profilesTable, eq(profilesTable.userId, usersTable.id))
    .where(whereClause)
    .limit(limitNum)
    .offset(offset);

  const countResult = await db
    .select({ count: sql<number>`count(*)` })
    .from(usersTable)
    .innerJoin(profilesTable, eq(profilesTable.userId, usersTable.id))
    .where(whereClause);

  const total = Number(countResult[0]?.count ?? 0);

  const players = rows.map((r) => buildPlayerProfile(r.users, r.profiles));

  res.json({ players, total, page: pageNum, limit: limitNum });
});

// GET /users/me - get current authenticated user
router.get(
  "/users/me",
  authMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const [row] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));
    if (!row) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json({
      id: row.id,
      username: row.username,
      email: row.email,
      isVerified: row.isVerified,
      createdAt: row.createdAt,
    });
  },
);

// GET /users/profile - update own profile (PATCH)
router.patch(
  "/users/profile",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const {
      bio,
      city,
      area,
      profileImage,
      role,
      battingStyle,
      bowlingStyle,
      skillLevel,
      availabilityStatus,
    } = req.body;

    const updateData: Record<string, unknown> = { updatedAt: new Date() };
    if (bio !== undefined) updateData.bio = bio;
    if (city !== undefined) updateData.city = city;
    if (area !== undefined) updateData.area = area;
    if (profileImage !== undefined) updateData.profileImage = profileImage;
    if (role !== undefined) updateData.role = role;
    if (battingStyle !== undefined) updateData.battingStyle = battingStyle;
    if (bowlingStyle !== undefined) updateData.bowlingStyle = bowlingStyle;
    if (skillLevel !== undefined) updateData.skillLevel = skillLevel;
    if (availabilityStatus !== undefined)
      updateData.availabilityStatus = availabilityStatus;

    const [profile] = await db
      .update(profilesTable)
      .set(updateData as any)
      .where(eq(profilesTable.userId, userId))
      .returning();

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    res.json(buildPlayerProfile(user, profile));
  },
);

// GET /users/:userId - get player profile
router.get("/users/:userId", async (req, res): Promise<void> => {
  const raw = Array.isArray(req.params.userId)
    ? req.params.userId[0]
    : req.params.userId;
  const userId = parseInt(raw, 10);
  if (isNaN(userId)) {
    res.status(400).json({ error: "Invalid user ID" });
    return;
  }

  const [row] = await db
    .select()
    .from(usersTable)
    .innerJoin(profilesTable, eq(profilesTable.userId, usersTable.id))
    .where(eq(usersTable.id, userId));

  if (!row) {
    res.status(404).json({ error: "Player not found" });
    return;
  }

  const [batting] = await db
    .select()
    .from(battingStatsTable)
    .where(eq(battingStatsTable.userId, userId));
  const [bowling] = await db
    .select()
    .from(bowlingStatsTable)
    .where(eq(bowlingStatsTable.userId, userId));
  const [career] = await db
    .select()
    .from(careerStatsTable)
    .where(eq(careerStatsTable.userId, userId));

  res.json(
    buildPlayerProfile(row.users, row.profiles, batting, bowling, career),
  );
});

export { buildPlayerProfile };
export default router;
