import Router from "express";
import { changeCurrentPassword,
         getCurrentUser,
         loginUser, 
         logoutUser, 
         refreshAccessToken 
        } from "../controllers/user.controller.js";
import { verifyJWT } from "../middlewares/auth.middleware.js";
import { loginLimiter, passwordLimiter, refreshLimiter } from "../middlewares/rateLimit.middleware.js";

const router = Router()

router.route("/login").post(loginLimiter, loginUser)
router.route("/logout").post(verifyJWT, logoutUser)
router.route("/refresh-token").post(refreshLimiter, refreshAccessToken)
router.route("/change-password").patch(verifyJWT, passwordLimiter, changeCurrentPassword)
router.route("/get-current-user").get(verifyJWT, getCurrentUser)

export default router