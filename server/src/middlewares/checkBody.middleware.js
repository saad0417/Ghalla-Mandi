import { ApiError } from "../utils/ApiError.js";

const hasOperator = (value) =>
    value !== null && typeof value === "object" &&
    Object.entries(value).some(([key, child]) => key.startsWith("$") || hasOperator(child));

// Keys like $gt are MongoDB commands, no normal request has them
export const checkBody = (req, res, next) => {

    // A request without a body gives an empty object instead of undefined
    req.body ??= {};

    if (typeof req.body !== "object" || Array.isArray(req.body)) throw new ApiError(400, "The request body must be an object!");
    if (hasOperator(req.body)) throw new ApiError(400, "Invalid field name in the request!");

    next();
};
