import { Router } from "express";
import { createPayment,
         getAllPayments,
         getPaymentById,
         allocatePayment,
         cancelPayment,
         updateChequeStatus,
         updateBreakdownImage } from "../controllers/payment.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'
import { preventDuplicate } from "../middlewares/idempotency.middleware.js";
import { uploadLimiter } from "../middlewares/rateLimit.middleware.js";
import { removeTempFiles, upload } from "../middlewares/multer.middleware.js";

const router = Router()

router.route("/create-payment").post(checkPermission("PAYMENT_MANAGE"), preventDuplicate, createPayment)
router.route("/get-all-payments").get(checkPermission("PAYMENT_VIEW"), getAllPayments)
router.route("/get-payment-by-id/:paymentId").get(checkPermission("PAYMENT_VIEW"), getPaymentById)
router.route("/allocate-payment/:paymentId").patch(checkPermission("PAYMENT_MANAGE"), allocatePayment)
router.route("/cancel-payment/:paymentId").patch(checkPermission("PAYMENT_CANCEL"), cancelPayment)
router.route("/update-cheque-status/:paymentId/:breakdownId").patch(checkPermission("PAYMENT_MANAGE"), updateChequeStatus)
router.route("/update-breakdown-image/:paymentId/:breakdownId").patch(
    checkPermission("PAYMENT_MANAGE"),
    uploadLimiter,
    upload.fields([
        { name: "image", maxCount: 1 }
    ]),
    removeTempFiles,
    updateBreakdownImage)

export default router
