import { Router } from "express";
import { createMovement, 
         getAllMovements, 
         getMovementById, 
         updateMovement,
         postMovement,
         cancelMovement,
         deleteDraftMovement,
         getOutstanding,
         settleFromGrain} from "../controllers/inventoryMovement.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'
import { preventDuplicate } from "../middlewares/idempotency.middleware.js";

const router = Router()

router.route("/create-movement").post(checkPermission("MOVEMENT_MANAGE"), createMovement)
router.route("/get-all-movements").get(checkPermission("MOVEMENT_VIEW"), getAllMovements)
router.route("/get-movement-by-id/:movementId").get(checkPermission("MOVEMENT_VIEW"), getMovementById)
router.route("/update-movement/:movementId").patch(checkPermission("MOVEMENT_MANAGE"), updateMovement)
router.route("/post-movement/:movementId").patch(checkPermission("MOVEMENT_MANAGE"), postMovement)
router.route("/cancel-movement/:movementId").patch(checkPermission("MOVEMENT_CANCEL"), cancelMovement)
router.route("/delete-draft-movement/:movementId").delete(checkPermission("MOVEMENT_MANAGE"), deleteDraftMovement)
router.route("/get-outstanding/:movementId").get(checkPermission("PAYMENT_MANAGE"), getOutstanding)
router.route("/settle-from-grain/:movementId").post(checkPermission("PAYMENT_MANAGE"), preventDuplicate, settleFromGrain)

export default router