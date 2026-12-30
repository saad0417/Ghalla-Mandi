import multer from "multer";
import crypto from "crypto";
import fs from "fs/promises";
import { ApiError } from "../utils/ApiError.js";

const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, "./public/temp");
    },

    filename: function (req, file, cb) {
        const uniqueName = `${crypto.randomUUID()}-${file.originalname}`;
        cb(null, uniqueName);
    }
});

export const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
    fileFilter: (req, file, cb) => {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) return cb(null, true);
        cb(new ApiError(400, "Only JPG, PNG and WEBP images are allowed!"));
    }
});

// Deletes the temporary files when the request ends, even if it failed. Use it after upload.
export const removeTempFiles = (req, res, next) => {
    res.on("close", () => {
        for (const file of Object.values(req.files || {}).flat()) {
            fs.unlink(file.path).catch(() => {});
        }
    });

    next();
};
