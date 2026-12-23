/**
 * Counter Model
 *
 * Atomic named sequences. Used to mint human-readable tracking IDs.
 */

import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 }
});

const Counter = mongoose.model('Counter', counterSchema);

/**
 * Atomically increment a named counter and return the new value.
 */
export const nextSequence = async (name) => {
  const counter = await Counter.findOneAndUpdate(
    { _id: name },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' }
  );
  return counter.seq;
};

export const formatTrackingId = (year, seq) =>
  `TBW-${year}-${String(seq).padStart(4, '0')}`;

/**
 * Generate the next tracking ID, e.g. TBW-2026-0001 (sequence resets each year).
 */
export const nextTrackingId = async (year = new Date().getFullYear()) => {
  const seq = await nextSequence(`tracking-${year}`);
  return formatTrackingId(year, seq);
};

export default Counter;
