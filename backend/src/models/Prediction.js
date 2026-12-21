import mongoose from 'mongoose';

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    userName: { type: String, required: true },
    innings: { type: Number, required: true, min: 1, max: 2 },
    over: { type: Number, required: true, min: 1 },
    bucket: { type: String, enum: ['0-5', '6-10', '11+'], required: true },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, default: null },
    status: { type: String, enum: ['pending', 'scored'], default: 'pending' },
    points: { type: Number, default: 0 },
    outcome: { type: String, enum: ['pending', 'exact', 'adjacent', 'miss'], default: 'pending' },
  },
  { timestamps: true }
);

// Enforces strictly ONE prediction per fan per over per innings
predictionSchema.index({ matchId: 1, userId: 1, innings: 1, over: 1 }, { unique: true });

export const Prediction = mongoose.model('Prediction', predictionSchema);
