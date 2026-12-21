import mongoose from 'mongoose';

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    innings: { type: Number, required: true, min: 1, max: 2 },
    over: { type: Number, required: true, min: 1 }, // 1-indexed cricket over number
    ballInOver: { type: Number, required: true, min: 1 }, // 1..6 legal count (or current ball position for extras)
    legal: { type: Boolean, required: true },
    battingTeam: { type: String, required: true },
    bowlingTeam: { type: String, required: true },
    striker: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runsOffBat: { type: Number, default: 0 },
    extras: {
      type: { type: String, enum: ['none', 'wide', 'noball', 'bye', 'legbye'], default: 'none' },
      runs: { type: Number, default: 0 },
    },
    totalRuns: { type: Number, required: true }, // runsOffBat + extras.runs
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: '' },
    dismissedPlayer: { type: String, default: '' },
    label: { type: String, required: true }, // "0", "1", "2", "4", "6", "W", "WD", "NB", "LB", "B"
    eventText: { type: String, default: '' },
    commentary: { type: String, default: '' },
    snapshot: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { timestamps: true }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, innings: 1, over: 1 });

export const Ball = mongoose.model('Ball', ballSchema);
