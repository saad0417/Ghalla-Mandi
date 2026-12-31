import { money, name, quantity } from "./format.js";

// The backend explains refusals in English. The ones a person can meet are said in plain words of both languages.
const reasons = [
    [/credit limit exceeded/, (t) => t.problem.creditLimit],
    [/Not enough stock of (.+)! Available: (\S+) (\w+), needed: (\S+)/, (t, [, grain, there, unit, needed]) =>
        t.problem.stock({ grain: name(grain), there: t.amountOf({ quantity: quantity(+there), unit }), needed: t.amountOf({ quantity: quantity(+needed), unit }) })],
    [/has only ([\d.]+) (remaining|unallocated)/, (t, [, left]) => t.problem.tooMuch(money(+left))],
    [/Reverse the payments before/, (t) => t.problem.paidReceipt],
    [/Cancel the repayments of loan/, (t) => t.problem.repaidLoan],
    [/CNIC already exists|cnicNumber already exists/, (t) => t.problem.sameCnic],
    [/already saved/, (t) => t.problem.alreadySaved],
    [/changed by someone else|Only DRAFT|already (CLEARED|BOUNCED)|payment is cancelled|cannot be (cancelled|allocated)|is (CLOSED|CANCELLED)|not posted/, (t) => t.problem.changed],
    [/[Cc]ustomer (does not exist or )?is inactive/, (t) => t.problem.customerOff],
    [/Product does not exist or is inactive|inactive product/, (t) => t.problem.grainOff],
    [/inactive bank|No Bank Found/, (t) => t.problem.bankOff],
    [/used in receipts or loans|product has stock/, (t) => t.problem.grainUsed],
    [/unit of a product with stock/, (t) => t.grain.unitStays],
    [/bank is used/, (t) => t.problem.bankUsed],
    [/user has records/, (t) => t.problem.personUsed],
    [/Product with this unit|productName/, (t) => t.problem.sameGrain],
    [/Bank name with this|bankName, branchCode/, (t) => t.problem.sameBank],
    [/this email already|email already exists/, (t) => t.problem.sameEmail],
    [/Wrong Old Password/, (t) => t.problem.wrongPassword],
    [/only give permissions|Only a SUPER_ADMIN/, (t) => t.problem.ownerOnly],
    [/own guarantor/, (t) => t.problem.ownGuarantor],
    [/images? could not be uploaded|Only JPG|File too large/, (t) => t.problem.picture],
    [/first entry for this account|Opening balance already/, (t) => t.problem.openingLate],
    [/not the owner's email/, (t) => t.signIn.notOwner],
    [/Email is not set up/, (t) => t.signIn.noMail],
    [/Too many/, (t) => t.problem.tooMany]
];

export const problemWords = (t, { status, message = "" }) => {
    if (status === 0) return t.problem.noConnection;

    for (const [pattern, words] of reasons) {
        const match = message.match(pattern);
        if (match) return words(t, match);
    }

    if (status === 403) return t.problem.askOwner;
    if (status === 404) return t.problem.gone;

    return status < 500 && message ? message : t.problem.server;
};
