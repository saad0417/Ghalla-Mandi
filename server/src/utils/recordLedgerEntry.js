import { LedgerEntry } from "../models/LedgerEntry.model.js";
import { roundMoney } from "./prepareMovement.js";

// Saves one ledger row and updates the customer's balance together.
// Must run inside a transaction, so both are saved or neither is.
export const recordLedgerEntry = async (customer, details, session) => {

    const { debit = 0, credit = 0 } = details;

    // Positive balance means the customer owes the Aarti
    customer.currentBalance = roundMoney(customer.currentBalance + debit - credit);
    await customer.save({ session });

    // A receipt with zero net amount does not change the balance
    if (debit === 0 && credit === 0) return null;

    const [entry] = await LedgerEntry.create(
        [{ ...details, customer: customer._id }],
        { session }
    );

    return entry;
};
