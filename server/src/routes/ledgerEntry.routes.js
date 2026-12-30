import { Router } from "express";
import { getCustomerLedger } from "../controllers/LedgerEntry.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'

const router = Router()

router.route("/get-customer-ledger/:customerId").get(checkPermission("REPORT_VIEW"), getCustomerLedger)

export default router
