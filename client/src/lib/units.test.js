import assert from "node:assert/strict";
import { test } from "node:test";
import { convertRate, unitsFor } from "./units.js";

test("a rate follows its unit", () => {
    assert.equal(convertRate(4000, "MAUND", "KG"), 100);
    assert.equal(convertRate(3955, "MAUND", "KG"), 98.875);
    assert.equal(convertRate(3900, "MAUND", "BAG_50KG"), 4875);
    assert.equal(convertRate(100, "KG", "TON"), 100000);
});

test("pieces are only counted in pieces", () => {
    assert.deepEqual(unitsFor("PIECE"), ["PIECE"]);
    assert.ok(!unitsFor("KG").includes("PIECE"));
    assert.equal(unitsFor("KG").length, 7);
});
