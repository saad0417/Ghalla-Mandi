import { Router } from "express";
import { createLoan,
         getAllLoans,
         getLoanById,
         settleLoanFromCrop } from "../controllers/loan.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'
import { preventDuplicate } from "../middlewares/idempotency.middleware.js";

const router = Router()

router.route("/create-loan").post(checkPermission("LOAN_MANAGE"), preventDuplicate, createLoan)
router.route("/get-all-loans").get(checkPermission("LOAN_VIEW"), getAllLoans)
router.route("/get-loan-by-id/:loanId").get(checkPermission("LOAN_VIEW"), getLoanById)
router.route("/settle-loan-from-crop/:loanId").post(checkPermission("LOAN_MANAGE"), preventDuplicate, settleLoanFromCrop)

export default router
