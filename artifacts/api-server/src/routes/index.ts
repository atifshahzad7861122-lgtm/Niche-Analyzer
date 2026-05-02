import { Router, type IRouter } from "express";
import healthRouter from "./health";
import nicheRouter from "./niche";

const router: IRouter = Router();

router.use(healthRouter);
router.use(nicheRouter);

export default router;
