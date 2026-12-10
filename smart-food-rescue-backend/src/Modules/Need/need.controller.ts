import { validation } from "../../Middlewares/validation.middleware";
import needService from "./need.service";
import * as validators from "../Need/need.validation";
import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../Middlewares/authentication.middleware";
import { RoleEnum } from "../../Utils/enums/user.enum";

const router = Router();
router.use(authentication(), authorization(RoleEnum.Charity));

router.get("/", needService.getMyNeed);

router.put("/", validation(validators.saveNeedSchema), needService.saveMyNeed);

export default router;
