import mongoose from 'mongoose';

const matchSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: '' },
    venue: { type: String, default: 'Mumbai' },
    format: { type: String, default: 'T20' },
    oversPerInnings: { type: Number, default: 20 },
    teamA: {
      code: { type: String, required: true },
      name: { type: String, required: true },
      players: { type: [String], default: [] },
    },
    teamB: {
      code: { type: String, required: true },
      name: { type: String, required: true },
      players: { type: [String], default: [] },
    },
    status: { type: String, enum: ['live', 'upcoming', 'completed'], default: 'live' },
    startTimeText: { type: String, default: '' },
    currentInnings: { type: Number, default: 1 },
    lastSeq: { type: Number, default: 0 },
    target: { type: Number, default: null },
    resultText: { type: String, default: '' },
    scoreboard: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        battingTeam: 'IND',
        bowlingTeam: 'AUS',
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: 0,
        target: null,
        requiredRuns: null,
        ballsRemaining: null,
        lastSix: [],
      },
    },
    cycleCount: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const Match = mongoose.model('Match', matchSchema);
