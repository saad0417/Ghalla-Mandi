import express from "express"
import dotenv from 'dotenv'
import mongoose from 'mongoose'
import connectDB from "./db/index.js"
import {app} from './app.js'

dotenv.config({path: './.env'})

// this part checks if all required environment variables are present, if not then it will throw an error.
const required = ["MONGODB_URI", "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET", "ACCESS_TOKEN_EXPIRES_IN", "REFRESH_TOKEN_EXPIRES_IN", "CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];

if (process.env.NODE_ENV === "production") {
  required.push("CORS_ORIGIN");
}

const missing = required.filter(k => !process.env[k]);
if (missing.length) {
  throw new Error(`Missing env variables: ${missing.join(", ")}`);
}


connectDB()
.then(() => {
    const port = process.env.PORT || 4000

    // For example the port is already used by another program
    const server = app.listen(port, (error) => {
        if (error) {
            console.error("Server could not start!", error.message);
            process.exit(1);
        }

        console.log(`⚙️  Server is running at port : ${port}`);
    })

    server.keepAliveTimeout = 120 * 1000 // longer than the hosting's own, or it answers 502 now and then

    // On a restart, finish the running requests first, so no payment stops in the middle
    const stop = () => {
        server.close(async () => {
            await mongoose.disconnect();
            process.exit(0);
        })
        server.closeIdleConnections()
    }

    process.once("SIGTERM", stop)
    process.once("SIGINT", stop)
})
.catch((error) => {
    console.error("MongoDB connection failed!!", error);
})
