import mongoose from 'mongoose';

const leaderboardSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    clientId: { type: String, required: true },
    username: { type: String, required: true },
    totalPoints: { type: Number, default: 0 },
    correctPredictions: { type: Number, default: 0 },
    closestPredictions: { type: Number, default: 0 },
    totalPredictions: { type: Number, default: 0 },
    updatedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

leaderboardSchema.index({ matchId: 1, clientId: 1 }, { unique: true });

export const Leaderboard =
  mongoose.models.Leaderboard || mongoose.model('Leaderboard', leaderboardSchema);
