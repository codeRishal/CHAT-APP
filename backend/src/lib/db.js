import mongoose from "mongoose";

export function connectDB() {
  return mongoose.connect(process.env.MONGODB_URL, { serverSelectionTimeoutMS: 10000 });
}
