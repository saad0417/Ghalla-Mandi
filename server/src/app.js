import express from 'express'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import compression from 'compression'
import { errorHandler } from './middlewares/error.middleware.js';
import { requestLogger } from './middlewares/logger.middleware.js';
import { ipLimiter, reportLimiter, userLimiter, writeLimiter } from './middlewares/rateLimit.middleware.js';
import { checkBody } from './middlewares/checkBody.middleware.js';
import { ApiError } from './utils/ApiError.js';

const app = express()

// Number of proxies in front of the server in production, so the login limit sees the real address
app.set("trust proxy", Number(process.env.TRUST_PROXY) || 0)
app.set("etag", false) // not useful, because responses are never stored

const localOrigins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000"
];

const allowedOrigins = [
    process.env.CORS_ORIGIN,
    ...(process.env.NODE_ENV === "production" ? [] : localOrigins)
].filter(Boolean);

if (process.env.NODE_ENV !== "test") app.use(requestLogger)

app.use(helmet()) // security headers

// Responses hold private data, so browsers must not keep a copy
app.use((req, res, next) => {
    res.set("Cache-Control", "no-store")
    next()
})

app.use(cors({
    origin: function (origin, callback) {
        // allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin)) return callback(null, true);
        return callback(new ApiError(403, "Not allowed by CORS"));
    },
    credentials: true,
    maxAge: 24 * 60 * 60, // the browser asks for permission once a day, not before every request
}))

app.use(ipLimiter)
app.use(compression())
app.use(express.json({limit: "16kb"})) // to accept json...
app.use(express.urlencoded({extended: true, limit: "16kb"})) 
app.use(cookieParser())

app.use(checkBody)

// Routes goes here...
// Import Routes
import healthCheckRouter from './routes/healthcheck.routes.js';
import bankRouter from './routes/bank.routes.js'
import productRouter from './routes/product.routes.js'
import userRouter from './routes/user.routes.js'
import authRouter from './routes/auth.routes.js'
import { verifyJWT } from './middlewares/auth.middleware.js';
import customerRouter from './routes/customer.routes.js'
import accountRouter from './routes/account.routes.js'
import journalEntryRouter from './routes/journalEntry.routes.js'
import inventoryMovementRouter from './routes/inventoryMovement.routes.js'
import ledgerEntryRouter from './routes/ledgerEntry.routes.js'
import paymentRouter from './routes/payment.routes.js'
import loanRouter from './routes/loan.routes.js'
import reportRouter from './routes/report.routes.js'
import activityRouter from './routes/activity.routes.js'
import { recordActivity } from './middlewares/activity.middleware.js';


app.use("/api/v1/healthcheck", healthCheckRouter)
app.use("/api/v1/auth", authRouter)

app.use(verifyJWT, userLimiter, writeLimiter, recordActivity)


// Routes Decleration
app.use("/api/v1/bank", bankRouter)
app.use("/api/v1/product", productRouter)
app.use("/api/v1/user", userRouter)
app.use("/api/v1/cust", customerRouter)
app.use("/api/v1/account", accountRouter)
app.use("/api/v1/journal", journalEntryRouter)
app.use("/api/v1/inv", inventoryMovementRouter)
app.use("/api/v1/ledger", ledgerEntryRouter)
app.use("/api/v1/payment", paymentRouter)
app.use("/api/v1/loan", loanRouter)
app.use("/api/v1/report", reportLimiter, reportRouter)
app.use("/api/v1/activity", activityRouter)

// a wrong URL reaches here because no route matched
app.use((req, res, next) => {
    next(new ApiError(404, `Route not found: ${req.method} ${req.path}`))
})

// error handler must be LAST, after every route, it shows errors in JSON format instaed on tradional HTML format.
app.use(errorHandler);

export { app }