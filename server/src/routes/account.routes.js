import { Router } from "express";
import { createAccount,
         addOpeningBalance,
         getAllAccounts,
         getAccountById,
         updateAccount } from "../controllers/account.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'

const router = Router()

router.route("/create-account").post(checkPermission("ACCOUNT_MANAGE"), createAccount)
router.route("/add-opening-balance/:accountId").post(checkPermission("ACCOUNT_MANAGE"), addOpeningBalance)
router.route("/get-all-accounts").get(checkPermission("ACCOUNT_VIEW"), getAllAccounts)
router.route("/get-account-by-id/:accountId").get(checkPermission("ACCOUNT_VIEW"), getAccountById)
router.route("/update-account/:accountId").patch(checkPermission("ACCOUNT_MANAGE"), updateAccount)

export default router
