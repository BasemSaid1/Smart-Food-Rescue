import mongoose from "mongoose";
import { env } from "../Config/config.service";

const connectDB = async (): Promise<void> => {
  try {
    const conn = await mongoose.connect(env.MONGO_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`mongoDB connected on : ${conn.connection.host}`);
  } catch (error) {
    console.error(`mongoDB connection error : ${(error as Error).message}`);
    throw error;
  }
};

export default connectDB;
