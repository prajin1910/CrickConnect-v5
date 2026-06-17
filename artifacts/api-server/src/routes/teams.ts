import { Router, type IRouter } from "express";
import {
  db,
  usersTable,
  teamsTable,
  teamMembersTable,
  teamRequestsTable,
  profilesTable,
} from "@workspace/db";
import { eq, and, sql, ilike, count } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";
import { createNotification } from "../lib/notifications";

const router: IRouter = Router();

async function getTeamMemberCount(teamId: number): Promise<number> {
  const result = await db
    .select({ count: count() })
    .from(teamMembersTable)
    .where(eq(teamMembersTable.teamId, teamId));
  return Number(result[0]?.count ?? 0);
}

function formatTeam(
  team: typeof teamsTable.$inferSelect,
  memberCount: number,
  captainName?: string | null,
) {
  return {
    id: team.id,
    name: team.name,
    logo: team.logo,
    description: team.description,
    city: team.city,
    area: team.area,
    captainId: team.captainId,
    captainName: captainName ?? null,
    memberCount,
    createdAt: team.createdAt,
  };
}

// GET /teams/my-teams
router.get(
  "/teams/my-teams",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;

    const memberships = await db
      .select({ teamId: teamMembersTable.teamId })
      .from(teamMembersTable)
      .where(eq(teamMembersTable.userId, userId));

    const teamIds = memberships.map((m) => m.teamId);
    if (teamIds.length === 0) {
      res.json([]);
      return;
    }

    const teams = await db
      .select()
      .from(teamsTable)
      .where(sql`${teamsTable.id} = ANY(${teamIds})`);

    const result = await Promise.all(
      teams.map(async (team) => {
        const memberCount = await getTeamMemberCount(team.id);
        const [captain] = await db
          .select({ username: usersTable.username })
          .from(usersTable)
          .where(eq(usersTable.id, team.captainId));
        return formatTeam(team, memberCount, captain?.username);
      }),
    );

    res.json(result);
  },
);

// GET /teams
router.get(
  "/teams",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const { search, city, page = "1", limit = "20" } = req.query as Record<string, string>;
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [];
    if (search) conditions.push(ilike(teamsTable.name, `%${search}%`));
    if (city) conditions.push(ilike(teamsTable.city, `%${city}%`));

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const teams = await db
      .select()
      .from(teamsTable)
      .where(where)
      .limit(limitNum)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(teamsTable)
      .where(where);
    const total = Number(countResult[0]?.count ?? 0);

    const teamsWithInfo = await Promise.all(
      teams.map(async (team) => {
        const memberCount = await getTeamMemberCount(team.id);
        const [captain] = await db
          .select({ username: usersTable.username })
          .from(usersTable)
          .where(eq(usersTable.id, team.captainId));
        return formatTeam(team, memberCount, captain?.username);
      }),
    );

    res.json({ teams: teamsWithInfo, total, page: pageNum, limit: limitNum });
  },
);

// POST /teams
router.post(
  "/teams",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const { name, logo, description, city, area } = req.body;

    if (!name) {
      res.status(400).json({ error: "Team name is required" });
      return;
    }

    const [team] = await db
      .insert(teamsTable)
      .values({ name, logo, description, city, area, captainId: userId })
      .returning();

    await db.insert(teamMembersTable).values({ teamId: team.id, userId });

    const memberCount = await getTeamMemberCount(team.id);
    const [captain] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    res.status(201).json(formatTeam(team, memberCount, captain?.username));
  },
);

// GET /teams/:teamId
router.get(
  "/teams/:teamId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );
    if (isNaN(teamId)) {
      res.status(400).json({ error: "Invalid team ID" });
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

    const members = await db
      .select()
      .from(teamMembersTable)
      .innerJoin(usersTable, eq(usersTable.id, teamMembersTable.userId))
      .leftJoin(profilesTable, eq(profilesTable.userId, teamMembersTable.userId))
      .where(eq(teamMembersTable.teamId, teamId));

    const memberList = members.map((m) => ({
      userId: m.users.id,
      username: m.users.username,
      profileImage: m.profiles?.profileImage ?? null,
      role: m.profiles?.role ?? null,
      isCaptain: m.users.id === team.captainId,
      joinedAt: m.team_members.joinedAt,
    }));

    res.json({
      id: team.id,
      name: team.name,
      logo: team.logo,
      description: team.description,
      city: team.city,
      area: team.area,
      captainId: team.captainId,
      members: memberList,
      createdAt: team.createdAt,
    });
  },
);

// PATCH /teams/:teamId
router.patch(
  "/teams/:teamId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can update the team" });
      return;
    }

    const { name, logo, description, city, area } = req.body;
    const updateData: any = { updatedAt: new Date() };
    if (name !== undefined) updateData.name = name;
    if (logo !== undefined) updateData.logo = logo;
    if (description !== undefined) updateData.description = description;
    if (city !== undefined) updateData.city = city;
    if (area !== undefined) updateData.area = area;

    const [updated] = await db
      .update(teamsTable)
      .set(updateData)
      .where(eq(teamsTable.id, teamId))
      .returning();

    const memberCount = await getTeamMemberCount(teamId);
    const [captain] = await db
      .select({ username: usersTable.username })
      .from(usersTable)
      .where(eq(usersTable.id, updated.captainId));

    res.json(formatTeam(updated, memberCount, captain?.username));
  },
);

// DELETE /teams/:teamId
router.delete(
  "/teams/:teamId",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can delete the team" });
      return;
    }

    await db.delete(teamsTable).where(eq(teamsTable.id, teamId));
    res.json({ message: "Team deleted successfully" });
  },
);

// POST /teams/:teamId/join-request
router.post(
  "/teams/:teamId/join-request",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }

    const [existingMember] = await db
      .select()
      .from(teamMembersTable)
      .where(
        and(
          eq(teamMembersTable.teamId, teamId),
          eq(teamMembersTable.userId, userId),
        ),
      );
    if (existingMember) {
      res.status(400).json({ error: "Already a member of this team" });
      return;
    }

    const [existingRequest] = await db
      .select()
      .from(teamRequestsTable)
      .where(
        and(
          eq(teamRequestsTable.teamId, teamId),
          eq(teamRequestsTable.userId, userId),
          eq(teamRequestsTable.status, "pending"),
        ),
      );
    if (existingRequest) {
      res.status(400).json({ error: "Join request already pending" });
      return;
    }

    await db.insert(teamRequestsTable).values({ teamId, userId });

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));
    await createNotification({
      userId: team.captainId,
      title: "New Join Request",
      message: `${user.username} wants to join ${team.name}`,
      type: "team_request",
      referenceId: teamId,
    });

    res.status(201).json({ message: "Join request sent" });
  },
);

// POST /teams/:teamId/leave
router.post(
  "/teams/:teamId/leave",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId === userId) {
      res
        .status(400)
        .json({ error: "Captain must transfer captaincy before leaving" });
      return;
    }

    await db
      .delete(teamMembersTable)
      .where(
        and(
          eq(teamMembersTable.teamId, teamId),
          eq(teamMembersTable.userId, userId),
        ),
      );

    res.json({ message: "Left team successfully" });
  },
);

// POST /teams/:teamId/remove-member
router.post(
  "/teams/:teamId/remove-member",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );
    const { userId: targetUserId } = req.body;

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can remove members" });
      return;
    }
    if (targetUserId === userId) {
      res.status(400).json({ error: "Cannot remove yourself" });
      return;
    }

    await db
      .delete(teamMembersTable)
      .where(
        and(
          eq(teamMembersTable.teamId, teamId),
          eq(teamMembersTable.userId, targetUserId),
        ),
      );

    res.json({ message: "Member removed" });
  },
);

// POST /teams/:teamId/transfer-captaincy
router.post(
  "/teams/:teamId/transfer-captaincy",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );
    const { userId: newCaptainId } = req.body;

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can transfer captaincy" });
      return;
    }

    await db
      .update(teamsTable)
      .set({ captainId: newCaptainId })
      .where(eq(teamsTable.id, teamId));

    const [newCaptain] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, newCaptainId));
    await createNotification({
      userId: newCaptainId,
      title: "You are now captain",
      message: `You have been made captain of ${team.name}`,
      type: "team_request",
      referenceId: teamId,
    });

    res.json({ message: `Captaincy transferred to ${newCaptain?.username}` });
  },
);

// GET /teams/:teamId/requests
router.get(
  "/teams/:teamId/requests",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team) {
      res.status(404).json({ error: "Team not found" });
      return;
    }
    if (team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can view requests" });
      return;
    }

    const requests = await db
      .select()
      .from(teamRequestsTable)
      .innerJoin(usersTable, eq(usersTable.id, teamRequestsTable.userId))
      .leftJoin(
        profilesTable,
        eq(profilesTable.userId, teamRequestsTable.userId),
      )
      .where(
        and(
          eq(teamRequestsTable.teamId, teamId),
          eq(teamRequestsTable.status, "pending"),
        ),
      );

    res.json(
      requests.map((r) => ({
        id: r.team_requests.id,
        teamId: r.team_requests.teamId,
        userId: r.users.id,
        username: r.users.username,
        profileImage: r.profiles?.profileImage ?? null,
        status: r.team_requests.status,
        createdAt: r.team_requests.createdAt,
      })),
    );
  },
);

// POST /teams/:teamId/requests/:requestId/accept
router.post(
  "/teams/:teamId/requests/:requestId/accept",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );
    const requestId = parseInt(
      Array.isArray(req.params.requestId)
        ? req.params.requestId[0]
        : req.params.requestId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team || team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can accept requests" });
      return;
    }

    const [request] = await db
      .select()
      .from(teamRequestsTable)
      .where(eq(teamRequestsTable.id, requestId));
    if (!request) {
      res.status(404).json({ error: "Request not found" });
      return;
    }

    await db
      .update(teamRequestsTable)
      .set({ status: "accepted", updatedAt: new Date() })
      .where(eq(teamRequestsTable.id, requestId));

    await db
      .insert(teamMembersTable)
      .values({ teamId, userId: request.userId })
      .onConflictDoNothing();

    await createNotification({
      userId: request.userId,
      title: "Join Request Accepted",
      message: `You are now a member of ${team.name}`,
      type: "request_accepted",
      referenceId: teamId,
    });

    res.json({ message: "Request accepted" });
  },
);

// POST /teams/:teamId/requests/:requestId/reject
router.post(
  "/teams/:teamId/requests/:requestId/reject",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const teamId = parseInt(
      Array.isArray(req.params.teamId)
        ? req.params.teamId[0]
        : req.params.teamId,
      10,
    );
    const requestId = parseInt(
      Array.isArray(req.params.requestId)
        ? req.params.requestId[0]
        : req.params.requestId,
      10,
    );

    const [team] = await db
      .select()
      .from(teamsTable)
      .where(eq(teamsTable.id, teamId));
    if (!team || team.captainId !== userId) {
      res.status(403).json({ error: "Only captain can reject requests" });
      return;
    }

    const [request] = await db
      .select()
      .from(teamRequestsTable)
      .where(eq(teamRequestsTable.id, requestId));
    if (!request) {
      res.status(404).json({ error: "Request not found" });
      return;
    }

    await db
      .update(teamRequestsTable)
      .set({ status: "rejected", updatedAt: new Date() })
      .where(eq(teamRequestsTable.id, requestId));

    await createNotification({
      userId: request.userId,
      title: "Join Request Rejected",
      message: `Your request to join ${team.name} was declined`,
      type: "request_rejected",
      referenceId: teamId,
    });

    res.json({ message: "Request rejected" });
  },
);

export default router;
