import { db, notificationsTable } from "@workspace/db";

export async function createNotification(params: {
  userId: number;
  title: string;
  message: string;
  type?: string;
  referenceId?: number;
}): Promise<void> {
  await db.insert(notificationsTable).values({
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    referenceId: params.referenceId,
  });
}
