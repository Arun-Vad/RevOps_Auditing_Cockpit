import { Router, type IRouter } from "express";
import healthRouter from "./health";
import reconRouter from "./recon";

const router: IRouter = Router();

router.use(healthRouter);
router.use(reconRouter);

export default router;
