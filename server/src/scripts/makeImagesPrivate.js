// Makes the CNIC and cheque images that were uploaded as public private.
// Shows what it would do:  npm run images:private
// Really does it:          npm run images:private -- --apply
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";
import connectDB from "../db/index.js";
import { Customer } from "../models/customer.model.js";
import { parseImageUrl } from "../utils/cloudinary.js";

const apply = process.argv.includes("--apply");

const makePrivate = async (url) => {
    const { publicId, resourceType } = parseImageUrl(url);

    try {
        await cloudinary.uploader.rename(publicId, publicId, {
            resource_type: resourceType,
            type: "upload",
            to_type: "authenticated",
            invalidate: true
        });
    } catch (error) {
        // An earlier run may have stopped after moving the image, before saving its new url
        await cloudinary.api.resource(publicId, { resource_type: resourceType, type: "authenticated" })
            .catch(() => { throw error; });
    }

    return url.replace("/upload/", "/authenticated/");
};

const run = async () => {
    await connectDB();

    let found = 0;
    let failed = 0;

    for await (const customer of Customer.find().lean()) {
        const images = [
            ["cnicFrontImage", customer.cnicFrontImage],
            ["cnicBackImage", customer.cnicBackImage],
            ...(customer.securityChecks || []).map((check, i) => [`securityChecks.${i}.securityChequeImage`, check.securityChequeImage])
        ].filter(([, url]) => parseImageUrl(url)?.type === "upload");

        for (const [field, url] of images) {
            found++;
            console.log(customer.customerCode, field);

            if (!apply) continue;

            try {
                // The old url is part of the filter, so a newer image is never overwritten
                await Customer.updateOne({ _id: customer._id, [field]: url }, { $set: { [field]: await makePrivate(url) } });
            } catch (error) {
                failed++;
                console.error("  failed:", error?.error?.message || error?.message || error);
            }
        }
    }

    console.log(`${found} public images found, ${apply ? found - failed : 0} made private, ${failed} failed.`);
    if (!apply && found) console.log("Nothing was changed. Add -- --apply to make them private.");
    if (failed) process.exitCode = 1;
};

run()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
