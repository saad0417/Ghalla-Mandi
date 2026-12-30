import { Router } from "express";
import { getCustomerBalances,
         getOutstandingReceipts,
         getOutstandingLoans,
         getProfitReport,
         getDailySummary,
         getOverview,
         getStockSummary,
         getBalanceMismatches } from "../controllers/report.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'

const router = Router()

router.route("/get-customer-balances").get(checkPermission("REPORT_VIEW"), getCustomerBalances)
router.route("/get-outstanding-receipts").get(checkPermission("REPORT_VIEW"), getOutstandingReceipts)
router.route("/get-outstanding-loans").get(checkPermission("REPORT_VIEW"), getOutstandingLoans)
router.route("/get-profit-report").get(checkPermission("REPORT_VIEW"), getProfitReport)
router.route("/get-daily-summary").get(checkPermission("REPORT_VIEW"), getDailySummary)
router.route("/get-overview").get(checkPermission("REPORT_VIEW"), getOverview)
router.route("/get-stock-summary").get(checkPermission("REPORT_VIEW"), getStockSummary)
router.route("/get-balance-mismatches").get(checkPermission("REPORT_VIEW"), getBalanceMismatches)

export default router
