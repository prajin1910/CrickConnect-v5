import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import usersRouter from "./users";
import teamsRouter from "./teams";
import needPlayersRouter from "./needplayers";
import matchesRouter from "./matches";
import notificationsRouter from "./notifications";
import statsRouter from "./stats";
import leaderboardsRouter from "./leaderboards";
import dashboardRouter from "./dashboard";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(usersRouter);
router.use(teamsRouter);
router.use(needPlayersRouter);
router.use(matchesRouter);
router.use(notificationsRouter);
router.use(statsRouter);
router.use(leaderboardsRouter);
router.use(dashboardRouter);

export default router;
