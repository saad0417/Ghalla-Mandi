import { User } from "../models/user.model.js";
import { ApiError } from "../utils/ApiError.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { readToken } from "../utils/session.js";

// this middleware requires the user to be logged in.
export const verifyJWT = asyncHandler(async (req, _, next) => {

    // The token comes from the cookie, or from the header if there is no cookie
    const token = req.cookies?.accessToken || req.header("Authorization")?.replace("Bearer ", "")

    if(!token)
    {
        throw new ApiError(401, "Unauthorized Request!")
    }

    const {_id, sessionId} = readToken(token, process.env.ACCESS_TOKEN_SECRET)

    // The session is removed on logout or when the password changes, so an old token stops working at once
    const user = sessionId && await User.findOne({_id, "sessions._id": sessionId}).select("-password")

    if(!user)
    {
        throw new ApiError(401, "Please log in again!")
    }

    if(!user.isActive)
    {
        throw new ApiError(401, "This account is deactivated!")
    }

    // here we have access of 'req' so we are creating new object as req.user by refering it to user.
    req.user = user
    req.sessionId = sessionId
    next()
})

export const checkPermission = (requiredPermission) => asyncHandler(async (req, res, next) => {

    if (!req.user) 
    {
        throw new ApiError(401, "Unauthorized Request!");
    }

    // SUPER_ADMIN has full access
    if (req.user.role === "SUPER_ADMIN") 
    {
        return next();
    }

    // Check whether user has the required permission
    if (!req.user.permissions.includes(requiredPermission)) 
    {
        throw new ApiError(403, "You don't have permission to perform this action!");
    }

    next();
});