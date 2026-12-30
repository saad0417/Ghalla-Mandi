import { createHash, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user.model.js";
import { ApiError } from "./ApiError.js";

// One session is one logged in device. Removing it from the user logs that device out at once.
const MAX_SESSIONS = 5;

const REFRESH_PATH = "/api/v1/auth";

const hash = (token) => createHash("sha256").update(token).digest("hex");

const cookieOptions = {
    httpOnly: true,
    secure: true,
    sameSite: "lax" // other websites cannot use the login of our user
};

const createTokens = (userId, sessionId) => {

    const accessToken = jwt.sign({ _id: userId, sessionId }, process.env.ACCESS_TOKEN_SECRET, {
        expiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN
    });

    // jwtid makes every refresh token different
    const refreshToken = jwt.sign({ _id: userId, sessionId }, process.env.REFRESH_TOKEN_SECRET, {
        expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN,
        jwtid: randomUUID()
    });

    return { accessToken, refreshToken };
};

// Throws a 401 if the token is wrong or expired
export const readToken = (token, secret) => {
    try {
        return jwt.verify(token, secret, { algorithms: ["HS256"] });
    } catch (error) {
        throw new ApiError(401, error.name === "TokenExpiredError" ? "Token expired!" : "Invalid token!");
    }
};

export const createSession = async (userId) => {

    const sessionId = new mongoose.Types.ObjectId();
    const tokens = createTokens(userId, sessionId);

    const user = await User.findOneAndUpdate(
        { _id: userId, isActive: true },
        {
            $set: { lastLoginAt: new Date() },
            // Only a hash is saved, so nobody can log in with a copy of the database
            $push: {
                sessions: {
                    $each: [{ _id: sessionId, tokenHash: hash(tokens.refreshToken), renewedAt: new Date() }],
                    $slice: -MAX_SESSIONS
                }
            }
        },
        { returnDocument: "after" }
    ).select("-password");

    if (!user) throw new ApiError(403, "This account is deactivated!");

    return { user, ...tokens };
};

// Gives new tokens for a refresh token. Every refresh token works only once.
export const renewSession = async (oldToken) => {

    const { _id, sessionId } = readToken(oldToken, process.env.REFRESH_TOKEN_SECRET);

    if (!sessionId) throw new ApiError(401, "Please log in again!");

    const tokens = createTokens(_id, sessionId);

    const { matchedCount } = await User.updateOne(
        { _id, isActive: true, sessions: { $elemMatch: { _id: sessionId, tokenHash: hash(oldToken) } } },
        { $set: { "sessions.$.tokenHash": hash(tokens.refreshToken), "sessions.$.renewedAt": new Date() } }
    );

    if (matchedCount === 0) {
        // An old token used again means it may be stolen, so that device is logged out.
        // Two browser tabs can send the same token together, so the first 30 seconds are allowed.
        await User.updateOne({ _id }, { $pull: { sessions: { _id: sessionId, renewedAt: { $lt: new Date(Date.now() - 30000) } } } });

        throw new ApiError(401, "Refresh token is used or expired!");
    }

    return tokens;
};

export const setAuthCookies = (res, { accessToken, refreshToken }) => {

    const expires = (token) => new Date(jwt.decode(token).exp * 1000);

    return res
        .cookie("accessToken", accessToken, { ...cookieOptions, expires: expires(accessToken) })
        .cookie("refreshToken", refreshToken, { ...cookieOptions, expires: expires(refreshToken), path: REFRESH_PATH });
};

export const clearAuthCookies = (res) =>
    res
        .clearCookie("accessToken", cookieOptions)
        .clearCookie("refreshToken", { ...cookieOptions, path: REFRESH_PATH });
