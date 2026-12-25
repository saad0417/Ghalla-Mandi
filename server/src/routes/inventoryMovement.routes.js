import { Router } from "express";
import { createMovement } from "../controllers/inventoryMovement.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'

const router = Router()

router.route("/create-movement").post(checkPermission("MOVEMENT_MANAGE"), createMovement)

export default router