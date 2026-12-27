import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    clientId: { type: String, required: true },
    username: { type: String, required: true },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
    },
    actualRuns: { type: Number, default: null },
    points: { type: Number, default: 0 },
    result: {
      type: String,
      enum: ['pending', 'exact', 'closest', 'miss'],
      default: 'pending',
    },
    locked: { type: Boolean, default: false },
    createdAt: { type: Date, default: Date.now },
    settledAt: { type: Date, default: null },
  },
  { timestamps: false }
);

predictionSchema.index({ matchId: 1, innings: 1, over: 1, clientId: 1 }, { unique: true });

export const Prediction =
  mongoose.models.Prediction || mongoose.model('Prediction', predictionSchema);
