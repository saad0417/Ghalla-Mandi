import assert from "node:assert/strict";
import { test } from "node:test";
import en from "../i18n/en.js";
import ur from "../i18n/ur.js";
import { problemWords } from "./problems.js";

const plain = (text) => text.replace(/[\u2066-\u2069]/g, "").replaceAll("\u00a0", " ");

test("the backend's reasons are written in plain words in both languages", () => {
    const messages = [
        "Customer credit limit exceeded!",
        "Not enough stock of Wheat! Available: 5 MAUND, needed: 20",
        "Receipt RCP-0002 has only 1500 remaining!",
        "Reverse the payments before cancelling this movement!",
        "Cancel the repayments of loan LOAN-0001 first!",
        "A customer with this CNIC already exists!",
        "This was already saved!",
        "This record was changed by someone else! Reload and try again.",
        "Only DRAFT movements can be posted!",
        "This is not the owner's email!"
    ];

    for (const message of messages) {
        const [english, urdu] = [en, ur].map((t) => problemWords(t, { status: 400, message }));
        assert.notEqual(english, message);
        assert.match(urdu, /[\u0600-\u06ff]/, message);
    }

    assert.match(plain(problemWords(en, { status: 400, message: messages[1] })), /Wheat.*5 maund.*20 maund/s);
    assert.match(plain(problemWords(en, { status: 400, message: messages[2] })), /Rs 1,500/);
});

test("other problems", () => {
    assert.equal(problemWords(en, { status: 0 }), en.problem.noConnection);
    assert.equal(problemWords(en, { status: 500, message: "x" }), en.problem.server);
    assert.equal(problemWords(en, { status: 400, message: "Something new" }), "Something new");
    assert.equal(problemWords(en, { status: 400 }), en.problem.server);
});
