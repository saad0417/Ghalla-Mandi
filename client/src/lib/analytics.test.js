import assert from "node:assert/strict";
import { test } from "node:test";
import { hidePrivate } from "./analytics.js";

test("nothing private is sent with a page view", () => {
    const sent = (path) => hidePrivate({ type: "pageview", url: `https://shop.test${path}` });

    assert.deepEqual(sent("/new-password#0123abcd"), { type: "pageview", url: "https://shop.test/new-password" });
    assert.equal(sent("/customers?search=35202-1234567-1#x").url, "https://shop.test/customers");
    assert.equal(sent("/loans/6b36733dadfd5dbf13f2f6c5/settle?a=1").url, "https://shop.test/loans/id/settle");
    assert.equal(sent("/").url, "https://shop.test/");
});
