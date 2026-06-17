import { Router, type IRouter } from "express";
import bcrypt from "bcrypt";
import {
  db,
  usersTable,
  otpVerificationsTable,
  profilesTable,
  battingStatsTable,
  bowlingStatsTable,
  careerStatsTable,
} from "@workspace/db";
import { eq, and, gt } from "drizzle-orm";
import {
  generateToken,
  verifyToken,
  authMiddleware,
  type AuthenticatedRequest,
} from "../middlewares/auth";

const router: IRouter = Router();

function generateOtp(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

router.post("/auth/register", async (req, res): Promise<void> => {
  const { username, email, password } = req.body;
  if (!username || !email || !password) {
    res.status(400).json({ error: "username, email and password are required" });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const [existing] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));
  if (existing) {
    res.status(400).json({ error: "Email already registered" });
    return;
  }

  const [existingUsername] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.username, username));
  if (existingUsername) {
    res.status(400).json({ error: "Username already taken" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db
    .insert(usersTable)
    .values({ username, email: email.toLowerCase(), passwordHash })
    .returning();

  // Create profile
  await db.insert(profilesTable).values({ userId: user.id });
  // Create stats records
  await db.insert(battingStatsTable).values({ userId: user.id });
  await db.insert(bowlingStatsTable).values({ userId: user.id });
  await db.insert(careerStatsTable).values({ userId: user.id });

  // Generate OTP
  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await db
    .delete(otpVerificationsTable)
    .where(eq(otpVerificationsTable.email, email.toLowerCase()));
  await db
    .insert(otpVerificationsTable)
    .values({ email: email.toLowerCase(), otp, expiresAt });

  req.log.info({ userId: user.id, otp }, "OTP generated for new user");

  const token = generateToken(user.id);
  res.status(201).json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
    },
  });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: "email and password are required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));

  if (!user) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = generateToken(user.id);

  const [profile] = await db
    .select()
    .from(profilesTable)
    .where(eq(profilesTable.userId, user.id));

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      profile: profile
        ? {
            id: profile.id,
            userId: profile.userId,
            username: user.username,
            bio: profile.bio,
            city: profile.city,
            area: profile.area,
            profileImage: profile.profileImage,
            role: profile.role,
            battingStyle: profile.battingStyle,
            bowlingStyle: profile.bowlingStyle,
            skillLevel: profile.skillLevel,
            availabilityStatus: profile.availabilityStatus,
          }
        : null,
    },
  });
});

router.post("/auth/logout", async (_req, res): Promise<void> => {
  res.json({ message: "Logged out successfully" });
});

router.post("/auth/verify-email", async (req, res): Promise<void> => {
  const { email, otp } = req.body;
  if (!email || !otp) {
    res.status(400).json({ error: "email and otp are required" });
    return;
  }

  const [record] = await db
    .select()
    .from(otpVerificationsTable)
    .where(
      and(
        eq(otpVerificationsTable.email, email.toLowerCase()),
        eq(otpVerificationsTable.otp, otp),
        gt(otpVerificationsTable.expiresAt, new Date()),
      ),
    );

  if (!record) {
    res.status(400).json({ error: "Invalid or expired OTP" });
    return;
  }

  await db
    .update(usersTable)
    .set({ isVerified: true })
    .where(eq(usersTable.email, email.toLowerCase()));

  await db
    .delete(otpVerificationsTable)
    .where(eq(otpVerificationsTable.email, email.toLowerCase()));

  res.json({ message: "Email verified successfully" });
});

router.post("/auth/resend-otp", async (req, res): Promise<void> => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: "email is required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  if (user.isVerified) {
    res.status(400).json({ error: "Email already verified" });
    return;
  }

  const otp = generateOtp();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
  await db
    .delete(otpVerificationsTable)
    .where(eq(otpVerificationsTable.email, email.toLowerCase()));
  await db
    .insert(otpVerificationsTable)
    .values({ email: email.toLowerCase(), otp, expiresAt });

  req.log.info({ userId: user.id, otp }, "OTP resent");

  res.json({ message: "OTP sent to your email" });
});

router.post("/auth/forgot-password", async (req, res): Promise<void> => {
  const { email } = req.body;
  if (!email) {
    res.status(400).json({ error: "email is required" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, email.toLowerCase()));

  if (user) {
    const token = generateToken(user.id) + "-reset";
    const expiry = new Date(Date.now() + 60 * 60 * 1000);
    await db
      .update(usersTable)
      .set({ resetPasswordToken: token, resetPasswordExpiry: expiry })
      .where(eq(usersTable.id, user.id));

    req.log.info({ userId: user.id, token }, "Password reset token generated");
  }

  res.json({ message: "If that email exists, a reset link has been sent" });
});

router.post("/auth/reset-password", async (req, res): Promise<void> => {
  const { token, password } = req.body;
  if (!token || !password) {
    res.status(400).json({ error: "token and password are required" });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: "Password must be at least 6 characters" });
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(
      and(
        eq(usersTable.resetPasswordToken, token),
        gt(usersTable.resetPasswordExpiry, new Date()),
      ),
    );

  if (!user) {
    res.status(400).json({ error: "Invalid or expired reset token" });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await db
    .update(usersTable)
    .set({
      passwordHash,
      resetPasswordToken: null,
      resetPasswordExpiry: null,
    })
    .where(eq(usersTable.id, user.id));

  res.json({ message: "Password reset successfully" });
});

router.get(
  "/auth/me",
  authMiddleware as any,
  async (req: AuthenticatedRequest, res): Promise<void> => {
    const userId = req.userId!;

    const [user] = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.id, userId));

    const [profile] = await db
      .select()
      .from(profilesTable)
      .where(eq(profilesTable.userId, userId));

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      id: user.id,
      username: user.username,
      email: user.email,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      profile: profile
        ? {
            id: profile.id,
            userId: profile.userId,
            username: user.username,
            bio: profile.bio,
            city: profile.city,
            area: profile.area,
            profileImage: profile.profileImage,
            role: profile.role,
            battingStyle: profile.battingStyle,
            bowlingStyle: profile.bowlingStyle,
            skillLevel: profile.skillLevel,
            availabilityStatus: profile.availabilityStatus,
          }
        : null,
    });
  },
);

export default router;
