import {
  pgTable,
  serial,
  text,
  integer,
  timestamp,
  pgEnum,
  date,
  boolean,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";
import { teamsTable } from "./teams";

export const matchStatusEnum = pgEnum("match_status", [
  "pending",
  "upcoming",
  "live",
  "completed",
  "cancelled",
  "rejected",
]);

export const ballTypeEnum = pgEnum("ball_type", ["leather", "tennis", "rubber"]);

export const matchesTable = pgTable("matches", {
  id: serial("id").primaryKey(),
  teamAId: integer("team_a_id")
    .notNull()
    .references(() => teamsTable.id),
  teamBId: integer("team_b_id")
    .notNull()
    .references(() => teamsTable.id),
  groundName: text("ground_name"),
  area: text("area"),
  city: text("city"),
  matchDate: date("match_date").notNull(),
  startTime: text("start_time"),
  estimatedEndTime: text("estimated_end_time"),
  overs: integer("overs"),
  ballType: ballTypeEnum("ball_type"),
  description: text("description"),
  status: matchStatusEnum("status").notNull().default("pending"),
  result: text("result"),
  scorerCode: text("scorer_code"),
  scorerCodeExpiry: timestamp("scorer_code_expiry"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const inningsTable = pgTable("innings", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id")
    .notNull()
    .references(() => matchesTable.id, { onDelete: "cascade" }),
  battingTeamId: integer("batting_team_id")
    .notNull()
    .references(() => teamsTable.id),
  inningsNumber: integer("innings_number").notNull(),
  totalRuns: integer("total_runs").notNull().default(0),
  totalWickets: integer("total_wickets").notNull().default(0),
  totalBalls: integer("total_balls").notNull().default(0),
  extras: integer("extras").notNull().default(0),
  isCompleted: boolean("is_completed").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ballEventsTable = pgTable("ball_events", {
  id: serial("id").primaryKey(),
  inningsId: integer("innings_id")
    .notNull()
    .references(() => inningsTable.id, { onDelete: "cascade" }),
  batterId: integer("batter_id").references(() => usersTable.id),
  bowlerId: integer("bowler_id").references(() => usersTable.id),
  runs: integer("runs").notNull().default(0),
  isWicket: boolean("is_wicket").notNull().default(false),
  isNoBall: boolean("is_no_ball").notNull().default(false),
  isWide: boolean("is_wide").notNull().default(false),
  isBye: boolean("is_bye").notNull().default(false),
  isLegBye: boolean("is_leg_bye").notNull().default(false),
  isFour: boolean("is_four").notNull().default(false),
  isSix: boolean("is_six").notNull().default(false),
  overNumber: integer("over_number").notNull(),
  ballNumber: integer("ball_number").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Match = typeof matchesTable.$inferSelect;
export type Innings = typeof inningsTable.$inferSelect;
