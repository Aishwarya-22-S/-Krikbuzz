import mongoose from 'mongoose';

let usingMongo = false;

export function isMongoConnected() {
  return usingMongo && mongoose.connection.readyState === 1;
}

export async function connectDatabase() {
  const mongoUri = process.env.MONGODB_URI?.trim();

  if (!mongoUri) {
    console.log('[DB] MONGODB_URI not set — using persistent local JSON store (./data/krikbuzz-store.json).');
    usingMongo = false;
    return { mode: 'file', connected: true };
  }

  try {
    mongoose.set('strictQuery', true);
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });
    usingMongo = true;
    console.log('[DB] Connected to MongoDB via Mongoose.');
    return { mode: 'mongodb', connected: true };
  } catch (err) {
    console.warn(`[DB] MongoDB connection failed (${err.message}). Falling back to persistent local JSON store.`);
    usingMongo = false;
    return { mode: 'file', connected: true, fallbackReason: err.message };
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  usingMongo = false;
}
