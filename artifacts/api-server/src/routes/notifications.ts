import { Router, type IRouter } from "express";
import { db, notificationsTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import {
  verifiedAuthMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

// GET /notifications/unread-count
router.get(
  "/notifications/unread-count",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;

    const result = await db
      .select({ count: count() })
      .from(notificationsTable)
      .where(
        and(
          eq(notificationsTable.userId, userId),
          eq(notificationsTable.isRead, false),
        ),
      );

    res.json({ count: Number(result[0]?.count ?? 0) });
  },
);

// GET /notifications/mark-all-read
router.post(
  "/notifications/mark-all-read",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;

    await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(eq(notificationsTable.userId, userId));

    res.json({ message: "All notifications marked as read" });
  },
);

// GET /notifications
router.get(
  "/notifications",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const {
      unreadOnly,
      page = "1",
      limit = "30",
    } = req.query as Record<string, string>;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));
    const offset = (pageNum - 1) * limitNum;

    const conditions: any[] = [eq(notificationsTable.userId, userId)];
    if (unreadOnly === "true") {
      conditions.push(eq(notificationsTable.isRead, false));
    }

    const where = and(...conditions);

    const notifications = await db
      .select()
      .from(notificationsTable)
      .where(where)
      .orderBy(notificationsTable.createdAt)
      .limit(limitNum)
      .offset(offset);

    const countResult = await db
      .select({ count: count() })
      .from(notificationsTable)
      .where(where);

    const total = Number(countResult[0]?.count ?? 0);

    res.json({
      notifications: notifications.map((n) => ({
        id: n.id,
        userId: n.userId,
        title: n.title,
        message: n.message,
        type: n.type,
        referenceId: n.referenceId,
        isRead: n.isRead,
        createdAt: n.createdAt,
      })),
      total,
      page: pageNum,
      limit: limitNum,
    });
  },
);

// POST /notifications/:notificationId/read
router.post(
  "/notifications/:notificationId/read",
  verifiedAuthMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;
    const notificationId = parseInt(
      Array.isArray(req.params.notificationId)
        ? req.params.notificationId[0]
        : req.params.notificationId,
      10,
    );

    await db
      .update(notificationsTable)
      .set({ isRead: true })
      .where(
        and(
          eq(notificationsTable.id, notificationId),
          eq(notificationsTable.userId, userId),
        ),
      );

    res.json({ message: "Notification marked as read" });
  },
);

export default router;
