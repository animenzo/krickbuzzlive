import mongoose from 'mongoose';

const inningsSummarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    innings: { type: Number, required: true },
    battingTeam: { type: String, required: true },
    scoreText: { type: String, required: true },
    highlights: { type: [String], default: [] },
    summaryText: { type: String, required: true },
  },
  { timestamps: true }
);

inningsSummarySchema.index({ matchId: 1, innings: 1 }, { unique: true });

export const InningsSummary = mongoose.model('InningsSummary', inningsSummarySchema);
