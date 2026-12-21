import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true }, // matchId
  seq: { type: Number, default: 0 },
});

export const Counter = mongoose.model('Counter', counterSchema);

export async function nextBallSeq(matchId) {
  const doc = await Counter.findOneAndUpdate(
    { _id: matchId },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );
  return doc.seq;
}

export async function resetBallSeq(matchId, value = 0) {
  await Counter.findOneAndUpdate({ _id: matchId }, { $set: { seq: value } }, { upsert: true });
}
