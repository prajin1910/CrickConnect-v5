import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  needPlayerPostsTable,
  needPlayerApplicationsTable,
  teamsTable,
  teamMembersTable,
  profilesTable,
} from "@workspace/db";
import { eq, and, ilike, count } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";
import { createNotification } from "../lib/notifications";

const router: IRouter = Router();

function formatPost(
  post: typeof needPlayerPostsTable.$inferSelect,
  teamName?: string | null,
  captainName?: string | null,
  applicantsCount?: number,
) {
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
    teamName: teamName ?? null,
    captainId: post.captainId,
    captainName: captainName ?? null,
    status: post.status,
    applicantsCount: applicantsCount ?? 0,
    createdAt: post.createdAt,
  };
}

// GET /need-players
router.get(
  "/need-players",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const {
      city,
      area,
      page = "1",
      limit = "20",
    } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [eq(needPlayerPostsTable.status, "open")];
    if (city)
      conditions.push(ilike(needPlayerPostsTable.city, `%${city}%`));
    if (area)
      conditions.push(ilike(needPlayerPostsTable.area, `%${area}%`));

    const where = and(...conditions);

    const posts = await db
      .select()
      .from(needPlayerPostsTable)
      .where(where)
      .orderBy(needPlayerPostsTable.createdAt)
      .limit(limitNum)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(needPlayerPostsTable)
      .where(where);
    const total = Number(countResult[0]?.count ?? 0);

    const result = await Promise.all(
      posts.map(async (post) => {
        const [team] = await db
          .select({ name: teamsTable.name })
          .from(teamsTable)
          .where(eq(teamsTable.id, post.teamId));
        const [captain] = await db
          .select({ username: usersTable.username })
          .from(usersTable)
          .where(eq(usersTable.id, post.captainId));
        const appCount = await db
          .select({ count: count() })
          .from(needPlayerApplicationsTable)
          .where(eq(needPlayerApplicationsTable.postId, post.id));
        return formatPost(
          post,
          team?.name,
          captain?.username,
          Number(appCount[0]?.count ?? 0),
        );
      }),
    );

    res.json({ posts: result, total, page: pageNum, limit: limitNum });
  },
);

// POST /need-players
router.post(
  "/need-players",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const {
      title,
      playersNeeded,
      date,
      time,
      city,
      area,
      overs,
      description,
      teamId,
    } = req.body;

    if (!title || !playersNeeded || !date || !time || !teamId) {
      res.status(400).json({ error: "Missing required fields" });
      return;
    }

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can create posts" });
      return;
    }

    const [post] = await db
      .insert(needPlayerPostsTable)
      .values({
        title,
        playersNeeded,
        matchDate: date,
        matchTime: time,
        city,
        area,
        overs,
        description,
        teamId,
        captainId: userId,
      })
      .returning();

    const [captain] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    res.status(201).json(formatPost(post, team.name, captain?.username, 0));
  },
);

// GET /need-players/:postId
router.get(
  "/need-players/:postId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }

    const [team] = await db
      .select({ name: teamsTable.name })
      .from(teamsTable)
      .where(eq(teamsTable.id, post.teamId));
    const [captain] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, post.captainId));
    const appCount = await db
      .select({ count: count() })
      .from(needPlayerApplicationsTable)
      .where(eq(needPlayerApplicationsTable.postId, postId));

    res.json(
      formatPost(
        post,
        team?.name,
        captain?.username,
        Number(appCount[0]?.count ?? 0),
      ),
    );
  },
);

// DELETE /need-players/:postId
router.delete(
  "/need-players/:postId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    if (post.captainId !== userId) {
      res.status(403).json({ error: "Only captain can delete posts" });
      return;
    }

    await db
      .delete(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    res.json({ message: "Post deleted" });
  },
);

// POST /need-players/:postId/apply
router.post(
  "/need-players/:postId/apply",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    if (post.status !== "open") {
      res.status(400).json({ error: "Post is closed" });
      return;
    }

    const [existing] = await db
      .select()
      .from(needPlayerApplicationsTable)
      .where(
        and(
          eq(needPlayerApplicationsTable.postId, postId),
          eq(needPlayerApplicationsTable.userId, userId),
        ),
      );
    if (existing) {
      res.status(400).json({ error: "Already applied" });
      return;
    }

    await db
      .insert(needPlayerApplicationsTable)
      .values({ postId, userId });

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));
    await createNotification({
      userId: post.captainId,
      title: "New Player Application",
      message: `${user.username} applied to your post: ${post.title}`,
      type: "need_player_application",
      referenceId: postId,
    });

    res.status(201).json({ message: "Application submitted" });
  },
);

// GET /need-players/:postId/applications
router.get(
  "/need-players/:postId/applications",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post) {
      res.status(404).json({ error: "Post not found" });
      return;
    }
    if (post.captainId !== userId) {
      res.status(403).json({ error: "Only captain can view applications" });
      return;
    }

    const apps = await db
      .select()
      .from(needPlayerApplicationsTable)
      .innerJoin(
        usersTable,
        eq(usersTable.id, needPlayerApplicationsTable.userId),
      )
      .leftJoin(
        profilesTable,
        eq(profilesTable.userId, needPlayerApplicationsTable.userId),
      )
      .where(eq(needPlayerApplicationsTable.postId, postId));

    res.json(
      apps.map((a) => ({
        id: a.need_player_applications.id,
        postId: a.need_player_applications.postId,
        userId: a.users.id,
        username: a.users.username,
        profileImage: a.profiles?.profileImage ?? null,
        role: a.profiles?.role ?? null,
        skillLevel: a.profiles?.skillLevel ?? null,
        status: a.need_player_applications.status,
        createdAt: a.need_player_applications.createdAt,
      })),
    );
  },
);

// POST /need-players/:postId/applications/:applicationId/accept
router.post(
  "/need-players/:postId/applications/:applicationId/accept",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );
    const applicationId = parseInt(
      Array.isArray(req.params.applicationId)
        ? req.params.applicationId[0]
        : req.params.applicationId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post || post.captainId !== userId) {
      res.status(403).json({ error: "Not authorized" });
      return;
    }

    const [app] = await db
      .select()
      .from(needPlayerApplicationsTable)
      .where(eq(needPlayerApplicationsTable.id, applicationId));
    if (!app) {
      res.status(404).json({ error: "Application not found" });
      return;
    }

    await db
      .update(needPlayerApplicationsTable)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(eq(needPlayerApplicationsTable.id, applicationId));

    await createNotification({
      userId: app.userId,
      title: "Application Accepted",
      message: `Your application for "${post.title}" was accepted`,
      type: "application_accepted",
      referenceId: postId,
    });

    res.json({ message: "Application accepted" });
  },
);

// POST /need-players/:postId/applications/:applicationId/reject
router.post(
  "/need-players/:postId/applications/:applicationId/reject",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const postId = parseInt(
      Array.isArray(req.params.postId)
        ? req.params.postId[0]
        : req.params.postId,
      10,
    );
    const applicationId = parseInt(
      Array.isArray(req.params.applicationId)
        ? req.params.applicationId[0]
        : req.params.applicationId,
      10,
    );

    const [post] = await db
      .select()
      .from(needPlayerPostsTable)
      .where(eq(needPlayerPostsTable.id, postId));
    if (!post || post.captainId !== userId) {
      res.status(403).json({ error: "Not authorized" });
      return;
    }

    const [app] = await db
      .select()
      .from(needPlayerApplicationsTable)
      .where(eq(needPlayerApplicationsTable.id, applicationId));
    if (!app) {
      res.status(404).json({ error: "Application not found" });
      return;
    }

    await db
      .update(needPlayerApplicationsTable)
      .set({ status: "rejected", updatedAt: new Date() })
      .where(eq(needPlayerApplicationsTable.id, applicationId));

    await createNotification({
      userId: app.userId,
      title: "Application Rejected",
      message: `Your application for "${post.title}" was not accepted`,
      type: "application_rejected",
      referenceId: postId,
    });

    res.json({ message: "Application rejected" });
  },
);

export default router;
