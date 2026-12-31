import { ipKeyGenerator, rateLimit } from "express-rate-limit";
import { ApiError } from "../utils/ApiError.js";

const MINUTE = 60 * 1000;

const createLimiter = (message, options) => rateLimit({
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res, next) => next(new ApiError(429, message)),
    ...options
});

const byUser = (req) => String(req.user._id);

// Everyone together from one internet address, for example a whole office
export const ipLimiter = createLimiter("Too many requests! Try again after a minute.", {
    windowMs: MINUTE,
    limit: 1000
});

// One logged in user
export const userLimiter = createLimiter("Too many requests! Try again after a minute.", {
    windowMs: MINUTE,
    limit: 300,
    keyGenerator: byUser
});

// Saving, changing and deleting. Nobody does this twice a second by hand.
export const writeLimiter = createLimiter("Too many changes! Try again after a minute.", {
    windowMs: MINUTE,
    limit: 120,
    keyGenerator: byUser,
    skip: (req) => req.method === "GET"
});

// Reports add up every receipt, so they are the slowest requests
export const reportLimiter = createLimiter("Too many reports! Try again after a minute.", {
    windowMs: MINUTE,
    limit: 100,
    keyGenerator: byUser
});

// Only wrong logins are counted. One person's mistakes do not block others in the same office...
const accountLoginLimiter = createLimiter("Too many login attempts! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => `${ipKeyGenerator(req.ip)} ${String(req.body.email).trim().toLowerCase()}`
});

// ...but one address cannot try many emails either
const ipLoginLimiter = createLimiter("Too many login attempts! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 50,
    skipSuccessfulRequests: true
});

export const loginLimiter = [ipLoginLimiter, accountLoginLimiter];

export const refreshLimiter = createLimiter("Too many requests! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 100
});

// Only failed tries are counted
export const passwordLimiter = createLimiter("Too many wrong passwords! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: byUser
});

// For people who forgot their password. One address cannot try many links or emails...
export const forgotLimiter = createLimiter("Too many requests! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 20
});

// ...and nobody can fill the inbox of somebody else
export const forgotEmailLimiter = createLimiter("Too many requests! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 3,
    keyGenerator: (req) => String(req.body.email).trim().toLowerCase()
});

export const uploadLimiter = createLimiter("Too many uploads! Try again after 15 minutes.", {
    windowMs: 15 * MINUTE,
    limit: 60,
    keyGenerator: byUser
});
