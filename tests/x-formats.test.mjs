import assert from 'node:assert/strict';
import { test } from 'node:test';
import { availableVideoQualities, videoFormatSelector } from '../server/lib/x-formats.js';

test('offers measured resolutions and source bitrates without guessing pixel heights', () => {
  assert.deepEqual(availableVideoQualities([
    { format_id: '0', tbr: 58.062 },
    { format_id: '1', tbr: 142.65 },
    { format_id: 'sd', height: 480 },
    { format_id: 'audio', tbr: 200, vcodec: 'none' },
  ]), [
    { mergeQuality: 'highest', label: 'Best available', height: 0 },
    { mergeQuality: 'source:sd', label: '480p', height: 480 },
    { mergeQuality: 'source:1', label: 'Source · 143 kbps', height: 0 },
    { mergeQuality: 'source:0', label: 'Source · 58 kbps', height: 0 },
  ]);
  assert.equal(videoFormatSelector('source:1'), '1');
  assert.equal(videoFormatSelector('source:1/2'), 'bv*+ba/b');
});
