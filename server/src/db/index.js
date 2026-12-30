import mongoose, { mongo } from "mongoose";
import { DB_NAME } from "../constants.js";


const connectDB = async () => {
    try 
    {
        const connectionInstance = await mongoose.connect(`${process.env.MONGODB_URI}/${DB_NAME}`, {
            minPoolSize: 5 // connections stay open, opening a new one is slow
        });

        console.log(`\nMongoDB Connected !! DB Host: ${connectionInstance.connection.host}`);
    } 
    catch (error) 
    {
        console.log("MongoDB Connection Error!", error);
        process.exit(1);
    }
}

export default connectDB