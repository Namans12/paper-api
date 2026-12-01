import 'fake-indexeddb/auto';
import fs from 'node:fs';
import jpeg from 'jpeg-js';
import { describe, it, expect } from 'vitest';
import { openStore } from '../store/db';
import { readSheet } from '../reader/read';
import { classify } from '../domain/reconcile';
import type { Reading, RowDecision } from '../domain/types';
import { runSample } from './SampleRunner';

// Load sample.json once for all tests
const sampleJson = JSON.parse(fs.readFileSync('public/sample/sample.json', 'utf8'));
const sampleSheet = sampleJson.sheet;

// Test 1: Reader accuracy on the bundled JPEG
describe('sample sheet reader accuracy', () => {
  it('readSheet returns the expected readings for all 6 rows', () => {
    const jpegBuf = fs.readFileSync('public/sample/fixture-sample-sheet.jpg');
    const { data, width, height } = jpeg.decode(jpegBuf, { useTArray: true, formatAsRGBA: true });
    const rgba = { width, height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
    const result = readSheet(rgba);
    expect(result.ok, result.ok ? '' : `read failed: ${(result as { reason: string }).reason}`).toBe(true);
    if (!result.ok) return;

    const expectedRaw: string[] = sampleJson.expectedReadings;
    const expected: Reading[] = expectedRaw.map((s) => {
      if (s === 'blank') return { kind: 'blank' };
      if (s === 'double') {
        // double is represented as "double" in expectedReadings; we just check kind
        return { kind: 'double', statuses: [] as any };
      }
      const [, status] = s.split(':');
      return { kind: 'mark', status: status as Reading extends { kind: 'mark' } ? Reading['status'] : never };
    });

    for (let i = 0; i < 6; i++) {
      const actual = result.rows[i].reading;
      if (expected[i].kind === 'double') {
        expect(actual.kind, `row ${i} kind`).toBe('double');
      } else {
        expect(actual, `row ${i}`).toEqual(expected[i]);
      }
    }
  });
});

// Test 2: Setup sequence produces correct row classifications
describe('sample sheet row classifications', () => {
  it('classify produces the right class for each row after the setup sequence', async () => {
    // Decode the JPEG to get readings (same as Test 1)
    const jpegBuf = fs.readFileSync('public/sample/fixture-sample-sheet.jpg');
    const { data, width, height } = jpeg.decode(jpegBuf, { useTArray: true, formatAsRGBA: true });
    const rgba = { width, height, data: new Uint8ClampedArray(data.buffer, data.byteOffset, data.length) };
    const result = readSheet(rgba);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const readings: Reading[] = result.rows.map((r) => r.reading);

    // Set up the store as the sample sequence would
    const store = await openStore(crypto.randomUUID());
    try {
      await store.reset();
      await store.insertSheet(sampleSheet);
      await store.setBinStatus('bin-4', 'unavailable');
      const prep = await store.prepareReview(sampleSheet.id, readings);
      expect(prep.kind).toBe('review');
      if (prep.kind !== 'review') return;

      const expectedClasses = [
        'agreement',       // bin-1: mark:ready, desk:ready
        'clean-edit',      // bin-2: mark:needs-inspection, desk:ready, rev unchanged
        'clean-edit',      // bin-3: mark:ready, desk:needs-inspection, rev unchanged
        'conflict',        // bin-4: mark:needs-inspection, desk:unavailable, desk changed
        'no-observation',  // bin-5: blank
        'needs-reading',   // bin-6: double
      ];

      for (let i = 0; i < prep.rows.length; i++) {
        const cls = classify(prep.rows[i].input);
        expect(cls, `row ${i} (${prep.rows[i].binId})`).toBe(expectedClasses[i]);
      }
    } finally {
      store.close();
    }
  });
});

// Test 3: runSample guard rejects a non-sample store
describe('runSample guard', () => {
  it('throws when called with a non-sample store and leaves the store unmodified', async () => {
    const store = await openStore(crypto.randomUUID());
    try {
      await expect(runSample(store, () => {})).rejects.toThrow(
        'runSample must only be called with the sample store',
      );
      // Store must still have the seed bins — nothing modified
      const bins = await store.listBins();
      expect(bins).toHaveLength(6);
      expect(bins.map((b) => b.id)).toEqual(['bin-1', 'bin-2', 'bin-3', 'bin-4', 'bin-5', 'bin-6']);
      for (const bin of bins) {
        expect(bin.rev).toBe(1);
        expect(bin.source).toBe('seed');
      }
    } finally {
      store.close();
    }
  });
});

// Test 4: cross-store isolation (Property 1)
// Property 1: cross-store isolation
describe('cross-store isolation', () => {
  it('writes on storeA leave storeB byte-for-byte unchanged', async () => {
    // Step 1: open two independent stores
    const storeA = await openStore(crypto.randomUUID());
    const storeB = await openStore(crypto.randomUUID());

    try {
      // Step 2: make mutations on storeB
      await storeB.issueSheet();
      await storeB.setBinStatus('bin-1', 'unavailable');

      // Step 3: snapshot storeB before any storeA activity
      const snapshotBins = await storeB.listBins();
      const snapshotSheets = await storeB.listSheets();

      // Step 4: run the full sample sequence on storeA
      await storeA.reset();
      await storeA.insertSheet(sampleSheet);
      await storeA.setBinStatus('bin-4', 'unavailable');

      // Build readings from sample.json expectedReadings (same logic as Tests 1 & 2)
      const expectedRaw: string[] = sampleJson.expectedReadings;
      const readings: Reading[] = expectedRaw.map((s) => {
        if (s === 'blank') return { kind: 'blank' };
        if (s === 'double') return { kind: 'double', statuses: [] as any };
        if (s === 'uncertain') return { kind: 'uncertain' };
        const [, status] = s.split(':');
        return { kind: 'mark', status: status as Reading extends { kind: 'mark' } ? Reading['status'] : never };
      });

      const prep = await storeA.prepareReview(sampleSheet.id, readings);
      expect(prep.kind).toBe('review');
      if (prep.kind !== 'review') return;

      // Build the confirm request with per-row decisions as specified
      const decisions: Record<string, RowDecision> = {
        'bin-1': {},                       // agreement — no choice needed
        'bin-2': { choice: 'accept-paper' }, // clean-edit
        'bin-3': { choice: 'accept-paper' }, // clean-edit
        'bin-4': { choice: 'keep-desk' },    // conflict
        'bin-5': {},                         // no-observation — no choice needed
        'bin-6': { choice: 'defer' },        // needs-reading — defer
      };

      const confirmResult = await storeA.confirm({
        sheetId: sampleSheet.id,
        rows: prep.rows.map((r) => ({
          binId: r.binId,
          deskRevSeen: r.input.deskRev,
          observed: r.input.reading,
          decision: decisions[r.binId] ?? {},
        })),
      });

      // Assert the confirm succeeded before checking isolation
      expect(confirmResult.kind, `confirm failed: ${JSON.stringify(confirmResult)}`).toBe('committed');

      // Step 5: re-fetch storeB state
      const afterBins = await storeB.listBins();
      const afterSheets = await storeB.listSheets();

      // Step 6: assert storeB is unchanged
      expect(afterBins).toEqual(snapshotBins);
      expect(afterSheets).toEqual(snapshotSheets);
    } finally {
      storeA.close();
      storeB.close();
    }
  });
});
