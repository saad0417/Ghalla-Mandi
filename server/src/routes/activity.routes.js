import Router from "express";
import { getAllActivities } from "../controllers/activity.controller.js";
import { checkPermission } from "../middlewares/auth.middleware.js";

const router = Router()

router.route("/get-all-activities").get(checkPermission("ACTIVITY_VIEW"), getAllActivities)

export default router
