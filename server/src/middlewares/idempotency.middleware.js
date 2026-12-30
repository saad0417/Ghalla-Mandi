import { Payment } from "../models/payment.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

// The frontend sends a new random Idempotency-Key for every form it opens. If the same form is sent
// twice (double click or slow internet), the money is saved only once.
// Two at the same moment are stopped by the unique index on Payment.requestId.
export const preventDuplicate = asyncHandler(async (req, res, next) => {

    const key = req.get("Idempotency-Key");

    if (key === undefined) return next();

    if (!/^[\w-]{16,64}$/.test(key)) throw new ApiError(400, "Invalid Idempotency-Key!");

    if (await Payment.exists({ requestId: key })) throw new ApiError(409, "This was already saved!");

    req.requestId = key;
    next();
});
