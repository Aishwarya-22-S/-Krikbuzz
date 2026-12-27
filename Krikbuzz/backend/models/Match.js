import mongoose from 'mongoose';

const playerBattingSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    role: { type: String, default: 'Batsman' },
    runs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissal: { type: String, default: '' },
    hasBatted: { type: Boolean, default: false },
  },
  { _id: false }
);

const playerBowlingSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    overs: { type: Number, default: 0 },
    balls: { type: Number, default: 0 },
    maidens: { type: Number, default: 0 },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    currentOverRuns: { type: Number, default: 0 },
  },
  { _id: false }
);

const overSummarySchema = new mongoose.Schema(
  {
    innings: { type: Number, required: true },
    over: { type: Number, required: true },
    bowler: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    totalRunsAfter: { type: Number, default: 0 },
    totalWicketsAfter: { type: Number, default: 0 },
    outcomes: { type: [String], default: [] },
  },
  { _id: false }
);

const inningsSchema = new mongoose.Schema(
  {
    inningsNumber: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    battingCode: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    bowlingCode: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    extras: {
      wides: { type: Number, default: 0 },
      noBalls: { type: Number, default: 0 },
      byes: { type: Number, default: 0 },
      legByes: { type: Number, default: 0 },
      total: { type: Number, default: 0 },
    },
    battingOrder: { type: [String], default: [] },
    bowlingOrder: { type: [String], default: [] },
    strikerIndex: { type: Number, default: 0 },
    nonStrikerIndex: { type: Number, default: 1 },
    nextBatsmanIndex: { type: Number, default: 2 },
    bowlerIndex: { type: Number, default: 0 },
    battingStats: { type: [playerBattingSchema], default: [] },
    bowlingStats: { type: [playerBowlingSchema], default: [] },
    fallOfWickets: {
      type: [
        {
          wicket: Number,
          runs: Number,
          overs: String,
          player: String,
        },
      ],
      default: [],
    },
    currentOverBalls: { type: [String], default: [] },
    overSummaries: { type: [overSummarySchema], default: [] },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, index: true },
    title: { type: String, required: true },
    series: { type: String, default: 'Krikbuzz Premier Series 2026' },
    format: { type: String, default: 'T20' },
    venue: { type: String, default: 'Eden Gardens, Kolkata' },
    toss: { type: String, default: '' },
    status: {
      type: String,
      enum: ['live', 'innings_break', 'completed', 'paused'],
      default: 'live',
    },
    totalOvers: { type: Number, default: 20 },
    teams: {
      home: { name: String, code: String, color: String },
      away: { name: String, code: String, color: String },
    },
    currentInningsIndex: { type: Number, default: 0 },
    target: { type: Number, default: null },
    resultText: { type: String, default: '' },
    lastSeq: { type: Number, default: 0 },
    innings: { type: [inningsSchema], default: [] },
    simulator: {
      running: { type: Boolean, default: true },
      paused: { type: Boolean, default: false },
      intervalMs: { type: Number, default: 3000 },
      lastBallAt: { type: Date, default: null },
    },
    aiSummary: {
      inningsNumber: { type: Number, default: null },
      summary: { type: String, default: '' },
      highlights: { type: [String], default: [] },
      generatedAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

export const Match = mongoose.models.Match || mongoose.model('Match', matchSchema);
