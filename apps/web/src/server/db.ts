import mongoose from 'mongoose';
import { HttpError } from '@/server/http';

// Route bundles and development reloads share the default connection and cold start.
const pool = globalThis as typeof globalThis & { servolendConnecting?: Promise<typeof mongoose> };

export async function connectDB() {
  if (mongoose.connection.readyState === 1) return;
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new HttpError(503, 'Database unavailable');
  try {
    pool.servolendConnecting ??= mongoose.connect(uri, {
      maxPoolSize: 5,
      serverSelectionTimeoutMS: 8000,
    }).finally(() => { delete pool.servolendConnecting; });
    await pool.servolendConnecting;
  } catch {
    throw new HttpError(503, 'Database unavailable');
  }
}
