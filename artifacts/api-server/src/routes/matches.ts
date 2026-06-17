import { Router, type IRouter } from "express";
import {
  db,
  matchesTable,
  teamsTable,
  teamMembersTable,
  inningsTable,
  usersTable,
} from "@workspace/db";
import { eq, and, sql, count, or } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";
import { createNotification } from "../lib/notifications";

const router: IRouter = Router();

async function getMatchTeamNames(match: typeof matchesTable.$inferSelect) {
  const [teamA] = await db
    .select({ name: teamsTable.name, logo: teamsTable.logo })
    .from(teamsTable)
    .where(eq(teamsTable.id, match.teamAId));
  const [teamB] = await db
    .select({ name: teamsTable.name, logo: teamsTable.logo })
    .from(teamsTable)
    .where(eq(teamsTable.id, match.teamBId));
  return { teamA, teamB };
}

function formatMatch(
  match: typeof matchesTable.$inferSelect,
  teamAName: string,
  teamBName: string,
  teamALogo?: string | null,
  teamBLogo?: string | null,
) {
  return {
    id: match.id,
    teamAId: match.teamAId,
    teamAName,
    teamALogo: teamALogo ?? null,
    teamBId: match.teamBId,
    teamBName,
    teamBLogo: teamBLogo ?? null,
    groundName: match.groundName,
    area: match.area,
    city: match.city,
    date: match.matchDate,
    startTime: match.startTime,
    estimatedEndTime: match.estimatedEndTime,
    overs: match.overs,
    ballType: match.ballType,
    status: match.status,
    result: match.result,
    createdAt: match.createdAt,
  };
}

async function getUserTeamIds(userId: number): Promise<number[]> {
  const memberships = await db
    .select({ teamId: teamMembersTable.teamId })
    .from(teamMembersTable)
    .where(eq(teamMembersTable.userId, userId));
  return memberships.map((m) => m.teamId);
}

// GET /matches/upcoming
router.get(
  "/matches/upcoming",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamIds = await getUserTeamIds(userId);

    if (teamIds.length === 0) {
      res.json([]);
      return;
    }

    const matches = await db
      .select()
      .from(matchesTable)
      .where(
        and(
          eq(matchesTable.status, "upcoming"),
          sql`(${matchesTable.teamAId} = ANY(${teamIds}) OR ${matchesTable.teamBId} = ANY(${teamIds}))`,
        ),
      )
      .orderBy(matchesTable.matchDate)
      .limit(5);

    const result = await Promise.all(
      matches.map(async (m) => {
        const { teamA, teamB } = await getMatchTeamNames(m);
        return formatMatch(m, teamA?.name ?? "TBD", teamB?.name ?? "TBD", teamA?.logo, teamB?.logo);
      }),
    );
    res.json(result);
  },
);

// GET /matches/recent
router.get(
  "/matches/recent",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamIds = await getUserTeamIds(userId);

    if (teamIds.length === 0) {
      res.json([]);
      return;
    }

    const matches = await db
      .select()
      .from(matchesTable)
      .where(
        and(
          eq(matchesTable.status, "completed"),
          sql`(${matchesTable.teamAId} = ANY(${teamIds}) OR ${matchesTable.teamBId} = ANY(${teamIds}))`,
        ),
      )
      .orderBy(sql`${matchesTable.createdAt} DESC`)
      .limit(5);

    const result = await Promise.all(
      matches.map(async (m) => {
        const { teamA, teamB } = await getMatchTeamNames(m);
        return formatMatch(m, teamA?.name ?? "TBD", teamB?.name ?? "TBD", teamA?.logo, teamB?.logo);
      }),
    );
    res.json(result);
  },
);

// GET /matches/join-scorer
router.post(
  "/matches/join-scorer",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const { code } = req.body;
    if (!code) {
      res.status(400).json({ error: "code is required" });
      return;
    }

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(
        and(
          eq(matchesTable.scorerCode, code),
          sql`${matchesTable.scorerCodeExpiry} > NOW()`,
        ),
      );

    if (!match) {
      res.status(400).json({ error: "Invalid or expired scorer code" });
      return;
    }

    res.json({ message: `Access granted for match #${match.id}` });
  },
);

// GET /matches
router.get(
  "/matches",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const {
      status,
      teamId,
      city,
      page = "1",
      limit = "20",
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [];
    if (status) {
      conditions.push(sql`${matchesTable.status}::text = ${status}`);
    }
    if (teamId) {
      const tid = parseInt(teamId, 10);
      conditions.push(
        or(eq(matchesTable.teamAId, tid), eq(matchesTable.teamBId, tid)),
      );
    }
    if (city) {
      conditions.push(sql`${matchesTable.city} ILIKE ${`%${city}%`}`);
    }

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const matches = await db
      .select()
      .from(matchesTable)
      .where(where)
      .orderBy(sql`${matchesTable.createdAt} DESC`)
      .limit(limitNum)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(matchesTable)
      .where(where);
    const total = Number(countResult[0]?.count ?? 0);

    const result = await Promise.all(
      matches.map(async (m) => {
        const { teamA, teamB } = await getMatchTeamNames(m);
        return formatMatch(m, teamA?.name ?? "TBD", teamB?.name ?? "TBD", teamA?.logo, teamB?.logo);
      }),
    );

    res.json({ matches: result, total, page: pageNum, limit: limitNum });
  },
);

// POST /matches
router.post(
  "/matches",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const {
      teamAId,
      teamBId,
      groundName,
      area,
      city,
      date,
      startTime,
      estimatedEndTime,
      overs,
      ballType,
      description,
    } = req.body;

    if (!teamAId || !teamBId || !date || !overs) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const [teamA] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamAId));
    if (!teamA || teamA.captainId !== userId) {
      res.status(403).json({ error: "You must be captain of team A" });
      return;
    }

    const [teamB] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamBId));
    if (!teamB) {
      res.status(404).json({ error: "Team B not found" });
      return;
    }

    const [match] = await db
      .insert(matchesTable)
      .values({
        teamAId,
        teamBId,
        groundName,
        area,
        city,
        matchDate: date,
        startTime,
        estimatedEndTime,
        overs,
        ballType,
        description,
        status: "pending",
      })
      .returning();

    await createNotification({
      userId: teamB.captainId,
      title: "Match Challenge Received",
      message: `${teamA.name} has challenged your team ${teamB.name} to a match`,
      type: "match_challenge",
      referenceId: match.id,
    });

    const { teamA: tA, teamB: tB } = await getMatchTeamNames(match);
    res
      .status(201)
      .json(formatMatch(match, tA?.name ?? "TBD", tB?.name ?? "TBD", tA?.logo, tB?.logo));
  },
);

// GET /matches/:matchId
router.get(
  "/matches/:matchId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(eq(matchesTable.id, matchId));
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const { teamA, teamB } = await getMatchTeamNames(match);

    const innings = await db
      .select()
      .from(inningsTable)
      .where(eq(inningsTable.matchId, matchId))
      .orderBy(inningsTable.inningsNumber);

    const inningsSummary = await Promise.all(
      innings.map(async (inn) => {
        const [battingTeam] = await db
          .select({ name: teamsTable.name })
          .from(teamsTable)
          .where(eq(teamsTable.id, inn.battingTeamId));
        const balls = inn.totalBalls;
        const completedOvers = Math.floor(balls / 6);
        const remainingBalls = balls % 6;
        return {
          id: inn.id,
          matchId: inn.matchId,
          battingTeamId: inn.battingTeamId,
          battingTeamName: battingTeam?.name ?? "Unknown",
          inningsNumber: inn.inningsNumber,
          totalRuns: inn.totalRuns,
          totalWickets: inn.totalWickets,
          totalOvers: `${completedOvers}.${remainingBalls}`,
          extras: inn.extras,
          isCompleted: inn.isCompleted,
        };
      }),
    );

    res.json({
      id: match.id,
      teamAId: match.teamAId,
      teamAName: teamA?.name ?? "TBD",
      teamBId: match.teamBId,
      teamBName: teamB?.name ?? "TBD",
      groundName: match.groundName,
      area: match.area,
      city: match.city,
      date: match.matchDate,
      startTime: match.startTime,
      overs: match.overs,
      ballType: match.ballType,
      description: match.description,
      status: match.status,
      result: match.result,
      innings: inningsSummary,
      createdAt: match.createdAt,
    });
  },
);

// PATCH /matches/:matchId
router.patch(
  "/matches/:matchId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(eq(matchesTable.id, matchId));
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const [teamA] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamAId));
    if (!teamA || teamA.captainId !== userId) {
      res.status(403).json({ error: "Only team A captain can update match" });
      return;
    }

    const { groundName, area, city, date, startTime, estimatedEndTime, description } =
      req.body;
    const updateData: any = { updatedAt: new Date() };
    if (groundName !== undefined) updateData.groundName = groundName;
    if (area !== undefined) updateData.area = area;
    if (city !== undefined) updateData.city = city;
    if (date !== undefined) updateData.matchDate = date;
    if (startTime !== undefined) updateData.startTime = startTime;
    if (estimatedEndTime !== undefined) updateData.estimatedEndTime = estimatedEndTime;
    if (description !== undefined) updateData.description = description;

    const [updated] = await db
      .update(matchesTable)
      .set(updateData)
      .where(eq(matchesTable.id, matchId))
      .returning();

    const { teamA: tA, teamB: tB } = await getMatchTeamNames(updated);
    res.json(formatMatch(updated, tA?.name ?? "TBD", tB?.name ?? "TBD", tA?.logo, tB?.logo));
  },
);

// POST /matches/:matchId/accept
router.post(
  "/matches/:matchId/accept",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(eq(matchesTable.id, matchId));
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }
    if (match.status !== "pending") {
      res.status(400).json({ error: "Match is not pending" });
      return;
    }

    const [teamB] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamBId));
    if (!teamB || teamB.captainId !== userId) {
      res.status(403).json({ error: "Only team B captain can accept" });
      return;
    }

    await db
      .update(matchesTable)
      .set({ status: "upcoming", updatedAt: new Date() })
      .where(eq(matchesTable.id, matchId));

    const [teamA] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamAId));
    await createNotification({
      userId: teamA!.captainId,
      title: "Match Challenge Accepted",
      message: `${teamB.name} accepted your match challenge`,
      type: "match_accepted",
      referenceId: matchId,
    });

    res.json({ message: "Match challenge accepted" });
  },
);

// POST /matches/:matchId/reject
router.post(
  "/matches/:matchId/reject",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(eq(matchesTable.id, matchId));
    if (!match || match.status !== "pending") {
      res.status(400).json({ error: "Match not found or not pending" });
      return;
    }

    const [teamB] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamBId));
    if (!teamB || teamB.captainId !== userId) {
      res.status(403).json({ error: "Only team B captain can reject" });
      return;
    }

    await db
      .update(matchesTable)
      .set({ status: "rejected", updatedAt: new Date() })
      .where(eq(matchesTable.id, matchId));

    const [teamA] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamAId));
    await createNotification({
      userId: teamA!.captainId,
      title: "Match Challenge Rejected",
      message: `${teamB.name} declined your match challenge`,
      type: "match_rejected",
      referenceId: matchId,
    });

    res.json({ message: "Match challenge rejected" });
  },
);

// POST /matches/:matchId/cancel
router.post(
  "/matches/:matchId/cancel",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const [match] = await db
      .select()
      .from(matchesTable)
      .where(eq(matchesTable.id, matchId));
    if (!match) {
      res.status(404).json({ error: "Match not found" });
      return;
    }

    const [teamA] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, match.teamAId));
    if (!teamA || teamA.captainId !== userId) {
      res.status(403).json({ error: "Only team A captain can cancel" });
      return;
    }

    await db
      .update(matchesTable)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(eq(matchesTable.id, matchId));

    res.json({ message: "Match cancelled" });
  },
);

// POST /matches/:matchId/scorer-code
router.post(
  "/matches/:matchId/scorer-code",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const matchId = parseInt(
      Array.isArray(req.params.matchId)
        ? req.params.matchId[0]
        : req.params.matchId,
      10,
    );

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiry = new Date(Date.now() + 60 * 60 * 1000);

    await db
      .update(matchesTable)
      .set({ scorerCode: code, scorerCodeExpiry: expiry })
      .where(eq(matchesTable.id, matchId));

    res.json({ code, matchId });
  },
);

export default router;
