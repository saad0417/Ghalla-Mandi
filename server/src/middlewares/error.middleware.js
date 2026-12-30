import multer from "multer";
import mongoose from "mongoose";
import { ApiError } from "../utils/ApiError.js";

const { ValidationError, CastError, DocumentNotFoundError, VersionError } = mongoose.Error;

// Turns errors of the libraries into a clear message with the right status
const toApiError = (err) => {

  if (err instanceof ApiError) return err;

  if (err instanceof ValidationError) {
    return new ApiError(400, Object.values(err.errors).map(({ message }) => message).join(" "));
  }

  if (err instanceof CastError || err instanceof multer.MulterError) {
    return new ApiError(400, err.message);
  }

  if (err instanceof DocumentNotFoundError || err instanceof VersionError) {
    return new ApiError(409, "This record was changed by someone else! Reload and try again.");
  }

  if (err?.code === 11000 && err.keyValue?.requestId) {
    return new ApiError(409, "This was already saved!");
  }

  if (err?.code === 11000) {
    return new ApiError(409, `${Object.keys(err.keyValue || {}).join(", ")} already exists!`);
  }

  return new ApiError(err?.statusCode || 500, err?.message || "Internal server error");
};

const errorHandler = (err, req, res, next) => {
  const error = toApiError(err);
  const isServerError = error.statusCode >= 500;

  if (isServerError) console.error(err);

  // In production do not show internal details of unexpected errors
  const hideMessage = isServerError && !(err instanceof ApiError) && process.env.NODE_ENV === "production";

  return res.status(error.statusCode).json({
    success: false,
    message: hideMessage ? "Internal server error" : error.message,
    errors: error.errors,
    ...(process.env.NODE_ENV === "development" && { stack: err?.stack }),
  });
};

export { errorHandler };
