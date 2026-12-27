import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    ballInOver: { type: Number, required: true },
    displayOver: { type: String, required: true },
    batsman: { type: String, required: true },
    nonStriker: { type: String, default: '' },
    bowler: { type: String, required: true },
    runs: { type: Number, default: 0 },
    extraRuns: { type: Number, default: 0 },
    totalRuns: { type: Number, default: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball', 'bye', 'legbye'],
      default: 'none',
    },
    isLegal: { type: Boolean, default: true },
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: '' },
    dismissedPlayer: { type: String, default: '' },
    outcomeLabel: { type: String, required: true },
    scoreAfter: {
      runs: { type: Number, default: 0 },
      wickets: { type: Number, default: 0 },
      overs: { type: String, default: '0.0' },
      legalBalls: { type: Number, default: 0 },
      runRate: { type: Number, default: 0 },
    },
    commentary: { type: String, default: '' },
    commentarySource: {
      type: String,
      enum: ['gemini', 'fallback', 'pending'],
      default: 'fallback',
    },
    timestamp: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });

export const Ball = mongoose.models.Ball || mongoose.model('Ball', ballSchema);
