import { Router, type IRouter } from "express";
import healthRouter from "./health";
import nicheRouter from "./niche";
import channelRouter from "./channel";

const router: IRouter = Router();

router.use(healthRouter);
router.use(nicheRouter);
router.use(channelRouter);

export default router;
