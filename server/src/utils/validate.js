import { ApiError } from "./ApiError.js";

export const isText = (value) => typeof value === "string" && value.trim() !== "";

export const getPageAndLimit = (query) => {

    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 10);

    if (!Number.isSafeInteger(page) || page < 1 || page > 1000000 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
        throw new ApiError(400, "Invalid page or limit!");
    }

    return { page, limit, skip: (page - 1) * limit };
};
