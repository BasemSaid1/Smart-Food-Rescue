import { Router } from "express";
import { authentication } from "../../Middlewares/authentication.middleware";
import impactService from "./impact.service";

const router = Router();

// الأرقام متاحة لأي حساب مسجل (متبرع، جمعية، أدمن)
router.use(authentication());

router.get("/summary", impactService.summary);

export default router;
