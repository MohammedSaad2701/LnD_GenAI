import {Router} from "express";
import {listPlans,getPlan,createPlan,updatePlan,deletePlan} from "../controllers/plans.js";
import { generateDraft, preparePlan, previewPlan, saveAiPlan, validateConfirmation } from "../controllers/ai-plans.js";
const router=Router();
router.post("/preview", preparePlan, generateDraft, previewPlan);
router.post("/confirm", validateConfirmation, preparePlan, saveAiPlan);
router.post("/generate", preparePlan, generateDraft, saveAiPlan);
router.route("/").get(listPlans).post(createPlan);
router.route("/:id").get(getPlan)
.patch(updatePlan)
.delete(deletePlan);
export default router;
