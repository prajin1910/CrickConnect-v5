import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  pgEnum,
  date,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { teamsTable } from "./teams";

export const needPlayerStatusEnum = pgEnum("need_player_status", [
  "open",
  "closed",
]);

export const applicationStatusEnum = pgEnum("application_status", [
  "pending",
  "accepted",
  "rejected",
]);

export const needPlayerPostsTable = pgTable("need_player_posts", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  playersNeeded: integer("players_needed").notNull(),
  matchDate: date("match_date").notNull(),
  matchTime: text("match_time").notNull(),
  city: text("city"),
  area: text("area"),
  overs: integer("overs"),
  description: text("description"),
  teamId: integer("team_id")
    .notNull()
    .references(() => teamsTable.id, { onDelete: "cascade" }),
  captainId: integer("captain_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" }),
  status: needPlayerStatusEnum("status").notNull().default("open"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const needPlayerApplicationsTable = pgTable(
  "need_player_applications",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => needPlayerPostsTable.id, { onDelete: "cascade" }),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    status: applicationStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
);

export type NeedPlayerPost = typeof needPlayerPostsTable.$inferSelect;
export type NeedPlayerApplication =
  typeof needPlayerApplicationsTable.$inferSelect;
