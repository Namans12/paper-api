import type { Store } from '../store/db';
import type { RGBA } from '../sheet/raster';
import { fileToRGBA } from './canvas';
import type { ImportSource } from './ImportContext';
import type { Sheet } from '../domain/types';

export async function runSample(
  store: Store,
  startImport: (img: RGBA, source: ImportSource) => void,
): Promise<void> {
  if (store.name !== 'paper-api-sample') {
    throw new Error('runSample must only be called with the sample store');
  }
  const jsonResp = await fetch('/sample/sample.json');
  if (!jsonResp.ok) throw new Error(`Failed to fetch sample.json: ${jsonResp.status}`);
  const sampleData = await jsonResp.json();
  await store.reset();
  await store.insertSheet(sampleData.sheet as Sheet);
  await store.setBinStatus('bin-4', 'unavailable');
  const photoResp = await fetch(`/sample/${sampleData.photo}`);
  if (!photoResp.ok) throw new Error(`Failed to fetch sample photo: ${photoResp.status}`);
  const blob = await photoResp.blob();
  const rgba = await fileToRGBA(blob);
  startImport(rgba, 'fixture');
}
