// Adds the missing ledger rows of receipts that were posted before the ledger existed.
// Balances are not changed, because posting already updated them.
// Shows what it would do:  npm run ledger:backfill
// Really does it:          npm run ledger:backfill -- --apply
import mongoose from "mongoose";
import connectDB from "../db/index.js";
import { InventoryMovement } from "../models/inventoryMovement.model.js";
import { LedgerEntry } from "../models/LedgerEntry.model.js";
import { findBalanceMismatches } from "../utils/findBalanceMismatches.js";

const apply = process.argv.includes("--apply");

const addMissingRow = (movementId) => mongoose.connection.transaction(async (session) => {

    // Read again inside the transaction, someone may have cancelled it in the meantime
    const movement = await InventoryMovement.findOne({ _id: movementId, status: "POSTED" }).session(session);
    const exists = await LedgerEntry.exists({ sourceType: "INVENTORY_MOVEMENT", sourceId: movementId }).session(session);

    if (!movement || exists) return;

    // Saving the receipt makes a cancellation at the same moment wait for this
    movement.markModified("status");
    await movement.save({ session });

    const isOutward = movement.movementType === "OUTWARD";

    await LedgerEntry.create([{
        customer: movement.customer,
        date: movement.date,
        entryType: isOutward ? "CROP_SALE" : "CROP_PURCHASE",
        narration: "Receipt " + movement.receiptNumber,
        debit: isOutward ? movement.netAmount : 0,
        credit: isOutward ? 0 : movement.netAmount,
        sourceType: "INVENTORY_MOVEMENT",
        sourceId: movement._id,
        createdBy: movement.updatedBy || movement.createdBy
    }], { session });
});

const run = async () => {
    await connectDB();

    let missing = 0;

    // Receipts with zero net amount never have a ledger row
    for await (const movement of InventoryMovement.find({ status: "POSTED", netAmount: { $gt: 0 } }).sort({ date: 1 })) {
        if (await LedgerEntry.exists({ sourceType: "INVENTORY_MOVEMENT", sourceId: movement._id })) continue;

        missing++;
        console.log(movement.receiptNumber, movement.movementType, movement.netAmount);

        if (apply) await addMissingRow(movement._id);
    }

    console.log(`${missing} receipts without a ledger row${apply ? ", all added." : "."}`);
    if (!apply && missing) console.log("Nothing was changed. Add -- --apply to add them.");

    const mismatches = await findBalanceMismatches();

    if (mismatches.length) console.table(mismatches.map(({ _id, ...row }) => row));
    console.log(`${mismatches.length} customers whose balance does not match the ledger${apply ? "" : " right now"}.`);
};

run()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
