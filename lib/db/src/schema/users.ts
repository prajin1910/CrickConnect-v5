import {
  pgTable,
  serial,
  text,
  boolean,
  timestamp,
  pgEnum,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const roleEnum = pgEnum("player_role", [
  "batsman",
  "bowler",
  "all-rounder",
  "wicketkeeper",
]);

export const battingStyleEnum = pgEnum("batting_style", [
  "right-hand",
  "left-hand",
]);

export const bowlingStyleEnum = pgEnum("bowling_style", [
  "fast",
  "medium",
  "spin",
  "off-spin",
  "leg-spin",
]);

export const skillLevelEnum = pgEnum("skill_level", [
  "beginner",
  "intermediate",
  "advanced",
  "professional",
]);

export const availabilityEnum = pgEnum("availability_status", [
  "available",
  "busy",
  "looking-for-match",
]);

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isVerified: boolean("is_verified").notNull().default(false),
  resetPasswordToken: text("reset_password_token"),
  resetPasswordExpiry: timestamp("reset_password_expiry"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const otpVerificationsTable = pgTable("otp_verifications", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  otp: text("otp").notNull(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const profilesTable = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: serial("user_id")
    .notNull()
    .references(() => usersTable.id, { onDelete: "cascade" })
    .unique(),
  bio: text("bio"),
  city: text("city"),
  area: text("area"),
  profileImage: text("profile_image"),
  role: roleEnum("role"),
  battingStyle: battingStyleEnum("batting_style"),
  bowlingStyle: bowlingStyleEnum("bowling_style"),
  skillLevel: skillLevelEnum("skill_level"),
  availabilityStatus: availabilityEnum("availability_status")
    .notNull()
    .default("available"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
export type Profile = typeof profilesTable.$inferSelect;
