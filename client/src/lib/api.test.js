import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { onSignedOut, request } from "./api.js";

const answer = (status, body) => new Response(typeof body === "string" ? body : JSON.stringify(body), { status });

let calls, signedOut, reply;

beforeEach(() => {
    calls = [];
    signedOut = 0;
    onSignedOut(() => signedOut++);
    globalThis.fetch = async (url, options) => {
        const path = url.replace("/api/v1", "");
        calls.push(path);
        return reply(path, options);
    };
});

const count = (path) => calls.filter((call) => call === path).length;

test("returns the data and sends JSON with cookies", async () => {
    let sent;
    reply = (path, options) => { sent = options; return answer(200, { data: { id: 1 } }); };

    assert.deepEqual(await request("/product", { method: "POST", body: { name: "Wheat" } }), { id: 1 });
    assert.equal(sent.body, '{"name":"Wheat"}');
    assert.equal(sent.credentials, "include");
});

test("pictures are sent as a form, and extra headers are kept", async () => {
    let sent;
    reply = (path, options) => { sent = options; return answer(201, { data: 1 }); };
    const form = new FormData();

    await request("/cust/create-customer", { method: "POST", body: form, headers: { "Idempotency-Key": "k" } });
    assert.equal(sent.body, form);
    assert.deepEqual(sent.headers, { "Idempotency-Key": "k" }); // the browser writes the content type itself
});

test("many expired requests renew the sign-in once and are repeated", async () => {
    let renewed = false;
    reply = async (path) => {
        if (path === "/auth/refresh-token") {
            await new Promise((resolve) => setTimeout(resolve, 5));
            renewed = true;
            return answer(200, { data: {} });
        }
        return renewed ? answer(200, { data: path }) : answer(401, { message: "Token expired!" });
    };

    assert.deepEqual(await Promise.all([request("/a"), request("/b"), request("/c")]), ["/a", "/b", "/c"]);
    assert.equal(count("/auth/refresh-token"), 1);
    assert.equal(signedOut, 0);
});

test("if another tab already renewed the sign-in, the request is repeated and works", async () => {
    reply = (path) => {
        if (path === "/auth/refresh-token") return answer(401, { message: "Refresh token is used or expired!" });
        return count("/a") === 1 ? answer(401, {}) : answer(200, { data: "ok" });
    };

    assert.equal(await request("/a"), "ok");
    assert.equal(signedOut, 0);
});

test("reports signed out when the renewal does not help", async () => {
    reply = () => answer(401, { message: "Please log in again!" });

    await assert.rejects(request("/a"), { status: 401 });
    assert.equal(signedOut, 1);
    assert.equal(count("/a"), 2);
});

test("a wrong password does not renew the sign-in", async () => {
    reply = () => answer(401, { message: "Email or password is incorrect!" });

    await assert.rejects(request("/auth/login", { method: "POST", body: {} }), { status: 401 });
    assert.deepEqual(calls, ["/auth/login"]);
    assert.equal(signedOut, 0);
});

test("no connection has status 0", async () => {
    reply = () => { throw new TypeError("Failed to fetch"); };

    await assert.rejects(request("/a"), { status: 0 });
});

test("a web page instead of data keeps its status", async () => {
    reply = () => answer(502, "<html>Bad gateway</html>");

    await assert.rejects(request("/a"), { status: 502 });
});
