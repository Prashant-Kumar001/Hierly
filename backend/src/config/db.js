import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDB = async () => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.MONGODB_URI, { autoIndex: !env.isProd || process.env.AUTO_INDEX === 'true' });
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
};
