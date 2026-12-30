import assert from "node:assert/strict";
import { test } from "node:test";
import en from "./en.js";
import ur from "./ur.js";

const entries = (words, before = "") => Object.entries(words).flatMap(([key, value]) =>
    typeof value === "object" ? entries(value, `${before}${key}.`) : [[before + key, value]]);

test("both languages have the same words, and none is empty", () => {
    assert.deepEqual(entries(ur).map(([key]) => key), entries(en).map(([key]) => key));
    for (const [key, value] of [...entries(en), ...entries(ur)]) assert.ok(value, key);
});
