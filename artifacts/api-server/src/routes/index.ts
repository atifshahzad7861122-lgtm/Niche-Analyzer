import { Router, type IRouter } from "express";
import healthRouter from "./health";
import nicheRouter from "./niche";
import channelRouter from "./channel";
import keywordRouter from "./keyword";
import toolsRouter from "./tools";
import videoRouter from "./video";
import trendsRouter from "./trends";
import outliersRouter from "./outliers";
import trendingNichesRouter from "./trending-niches";

const router: IRouter = Router();

router.use(healthRouter);
router.use(nicheRouter);
router.use(channelRouter);
router.use(keywordRouter);
router.use(toolsRouter);
router.use(videoRouter);
router.use(trendsRouter);
router.use(outliersRouter);
router.use(trendingNichesRouter);

export default router;
