import Router from "express";
import { changeCurrentPassword,
         forgotPassword,
         getCurrentUser,
         getLinkEmail,
         loginUser, 
         logoutUser, 
         refreshAccessToken,
         setForgottenPassword
        } from "../controllers/user.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { forgotEmailLimiter, forgotLimiter, loginLimiter, passwordLimiter, refreshLimiter } from "../middlewares/rateLimit.middleware.js";

const router = Router()

router.route("/login").post(loginLimiter, loginUser)
router.route("/logout").post(verifyJWT, logoutUser)
router.route("/refresh-token").post(refreshLimiter, refreshAccessToken)
router.route("/change-password").patch(verifyJWT, passwordLimiter, changeCurrentPassword)
router.route("/forgot-password").post(forgotLimiter, forgotEmailLimiter, forgotPassword)
router.route("/link-email").post(forgotLimiter, getLinkEmail)
router.route("/new-password").post(forgotLimiter, setForgottenPassword)
router.route("/get-current-user").get(verifyJWT, getCurrentUser)

export default router