// Runs the tests on a temporary MongoDB, never on the database in .env.
// Needs MongoDB installed (mongod), or TEST_MONGODB_URI of a replica set used only for tests.
import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import mongoose from "mongoose";

const freePort = () => new Promise((resolve) => {
    const server = createServer().listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        server.close(() => resolve(port));
    });
});

const startMongo = async () => {
    const folder = await mkdtemp(join(tmpdir(), "ghalla-test-"));
    const port = await freePort();
    const mongod = spawn("mongod", ["--dbpath", folder, "--port", port, "--replSet", "test", "--bind_ip", "127.0.0.1", "--unixSocketPrefix", folder], { stdio: "ignore" });
    const failed = new Promise((_, reject) => mongod.once("error", () => reject(new Error("mongod is not installed! Set TEST_MONGODB_URI instead."))));

    const stop = async () => {
        if (mongod.pid && mongod.exitCode === null) {
            const closed = new Promise((resolve) => mongod.once("exit", resolve));
            mongod.kill();
            await closed;
        }
        await rm(folder, { recursive: true, force: true });
    };

    // Transactions need a replica set, one member is enough
    const start = async () => {
        const client = await new mongoose.mongo.MongoClient(`mongodb://127.0.0.1:${port}/?directConnection=true`).connect();
        const admin = client.db("admin");

        await admin.command({ replSetInitiate: { _id: "test", members: [{ _id: 0, host: `127.0.0.1:${port}` }] } });
        while (!(await admin.command({ hello: 1 })).isWritablePrimary) await new Promise((resolve) => setTimeout(resolve, 100));
        await client.close();
    };

    try {
        await Promise.race([start(), failed]);
    } catch (error) {
        await stop();
        throw error;
    }

    return { uri: `mongodb://127.0.0.1:${port}/?replicaSet=test`, stop };
};

const mongo = process.env.TEST_MONGODB_URI
    ? { uri: process.env.TEST_MONGODB_URI, stop: () => {} }
    : await startMongo();

const tests = spawn(process.execPath, ["--test", "tests/*.test.js"], {
    stdio: "inherit",
    env: { ...process.env, NODE_ENV: "test", TEST_MONGODB_URI: mongo.uri }
});

tests.once("exit", async (code) => {
    await mongo.stop();
    process.exitCode = code ?? 1;
});
