import {
  pgTable,
  serial,
  integer,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const battingStatsTable = pgTable("batting_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" })
    .unique(),
  matches: integer("matches").notNull().default(0),
  innings: integer("innings").notNull().default(0),
  runs: integer("runs").notNull().default(0),
  balls: integer("balls").notNull().default(0),
  fours: integer("fours").notNull().default(0),
  sixes: integer("sixes").notNull().default(0),
  highestScore: integer("highest_score").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const bowlingStatsTable = pgTable("bowling_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" })
    .unique(),
  overs: real("overs").notNull().default(0),
  maidens: integer("maidens").notNull().default(0),
  wickets: integer("wickets").notNull().default(0),
  runsConceded: integer("runs_conceded").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const careerStatsTable = pgTable("career_stats", {
  id: serial("id").primaryKey(),
  userId: integer("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" })
    .unique(),
  matchesPlayed: integer("matches_played").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type BattingStats = typeof battingStatsTable.$inferSelect;
export type BowlingStats = typeof bowlingStatsTable.$inferSelect;
export type CareerStats = typeof careerStatsTable.$inferSelect;
