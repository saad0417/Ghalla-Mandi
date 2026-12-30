import { rateLimit } from "express-rate-limit";
import { ApiError } from "../utils/ApiError.js";

// After 10 wrong logins from one address, block it for 15 minutes. Correct logins are not counted.
export const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(429, "Too many login attempts! Try again after 15 minutes."))
});
