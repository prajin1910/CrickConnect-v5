import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  battingStatsTable,
  bowlingStatsTable,
  careerStatsTable,
  profilesTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

async function buildStats(userId: number) {
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));
  if (!user) return null;

  const [profile] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, userId));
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

  const strikeRate =
    batting && batting.balls > 0
      ? parseFloat(((batting.runs / batting.balls) * 100).toFixed(2))
      : 0;
  const average =
    batting && career && career.matchesPlayed > 0
      ? parseFloat((batting.runs / career.matchesPlayed).toFixed(2))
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
    userId: user.id,
    username: user.username,
    profileImage: profile?.profileImage ?? null,
    batting: batting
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
      : { matches: 0, innings: 0, runs: 0, balls: 0, fours: 0, sixes: 0, highestScore: 0, strikeRate: 0, average: 0 },
    bowling: bowling
      ? {
          overs: bowling.overs,
          maidens: bowling.maidens,
          wickets: bowling.wickets,
          runsConceded: bowling.runsConceded,
          economy,
        }
      : { overs: 0, maidens: 0, wickets: 0, runsConceded: 0, economy: 0 },
    career: career
      ? {
          matchesPlayed: career.matchesPlayed,
          wins: career.wins,
          losses: career.losses,
          winPercentage: winPct,
        }
      : { matchesPlayed: 0, wins: 0, losses: 0, winPercentage: 0 },
  };
}

// GET /stats/me
router.get(
  "/stats/me",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const stats = await buildStats(req.userId!);
    if (!stats) {
      res.status(404).json({ error: "User not found" });
      return;
    }
    res.json(stats);
  },
);

// GET /stats/players/:userId
router.get(
  "/stats/players/:userId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = parseInt(
      Array.isArray(req.params.userId)
        ? req.params.userId[0]
        : req.params.userId,
      10,
    );
    if (isNaN(userId)) {
      res.status(400).json({ error: "Invalid user ID" });
      return;
    }

    const stats = await buildStats(userId);
    if (!stats) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    res.json(stats);
  },
);

export default router;
