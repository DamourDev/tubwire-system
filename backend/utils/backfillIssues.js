/**
 * Issue backfill (dry-run by default)
 *
 * Fills fields introduced after the first issues were created:
 *   targetDepth, trackingId, upvoteCount, isAnonymous, notes[].kind
 *
 * Usage:
 *   node utils/backfillIssues.js            # dry run: prints what would change, writes nothing
 *   node utils/backfillIssues.js --apply    # performs the updates
 *
 * Works on raw collections (no Mongoose models) so a dry run cannot trigger index builds.
 */

import path from 'path';
import { pathToFileURL } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const apply = process.argv.includes('--apply');

const classifyNote = (text = '') => {
  if (/^Issue reported/i.test(text)) return 'system';
  if (/^Status changed from/i.test(text)) return 'system';
  if (/^Citizen rejected solution and re-escalated/i.test(text)) return 'escalation';
  return 'comment';
};

const pad = (n) => String(n).padStart(4, '0');

async function main() {
  await mongoose.connect(process.env.MONGO_URI);
  const db = mongoose.connection.db;
  console.log(`Database: ${mongoose.connection.name}`);
  console.log(apply ? 'Mode: APPLY (writing changes)\n' : 'Mode: DRY RUN (no writes; pass --apply to write)\n');

  const issues = db.collection('issues');
  const counters = db.collection('counters');

  const docs = await issues.find({}).sort({ createdAt: 1 }).toArray();

  // Next sequence per year, starting from the stored counter (read-only here).
  const nextSeq = {};
  const seqFor = async (year) => {
    if (nextSeq[year] === undefined) {
      const counter = await counters.findOne({ _id: `tracking-${year}` });
      nextSeq[year] = (counter?.seq ?? 0) + 1;
    }
    return nextSeq[year]++;
  };

  const usedTracking = new Set(docs.map((d) => d.trackingId).filter(Boolean));
  let changed = 0;
  const finalSeq = {};

  for (const doc of docs) {
    const set = {};

    if (doc.targetDepth === undefined || doc.targetDepth === null) {
      if (typeof doc.targetJurisdictionLevel === 'string' && doc.targetJurisdictionLevel) {
        set.targetDepth = doc.targetJurisdictionLevel.split('-').length;
      }
    }

    if (!doc.trackingId) {
      const year = new Date(doc.createdAt ?? Date.now()).getFullYear();
      let id;
      do {
        const seq = await seqFor(year);
        finalSeq[year] = seq;
        id = `TBW-${year}-${pad(seq)}`;
      } while (usedTracking.has(id));
      usedTracking.add(id);
      set.trackingId = id;
    }

    if (doc.upvoteCount === undefined) set.upvoteCount = Array.isArray(doc.upvotes) ? doc.upvotes.length : 0;
    if (doc.isAnonymous === undefined) set.isAnonymous = false;

    (doc.notes || []).forEach((note, i) => {
      if (!note.kind) set[`notes.${i}.kind`] = classifyNote(note.textNote);
    });

    if (Object.keys(set).length === 0) continue;
    changed++;
    console.log(`Issue ${doc._id}${doc.trackingId ? ` (${doc.trackingId})` : ''}:`);
    for (const [key, value] of Object.entries(set)) console.log(`   set ${key} = ${JSON.stringify(value)}`);

    if (apply) await issues.updateOne({ _id: doc._id }, { $set: set });
  }

  if (apply) {
    for (const [year, seq] of Object.entries(finalSeq)) {
      await counters.updateOne({ _id: `tracking-${year}` }, { $max: { seq } }, { upsert: true });
    }
  }

  console.log(`\n${docs.length} issue(s) scanned; ${changed} ${apply ? 'updated' : 'would be updated'}.`);
  await mongoose.disconnect();
}

if (Boolean(process.argv[1]) && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().catch(async (err) => {
    console.error('Backfill failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}
