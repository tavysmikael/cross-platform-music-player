import test from 'node:test';
import assert from 'node:assert/strict';
import { legacyMediaNames } from '../src/storage/mediaNames.ts';

test('native storage can still look up both historical names', () => {
 assert.deepEqual(legacyMediaNames('local:a'), ['local_003a_a', 'local%3Aa']);
 assert.deepEqual(legacyMediaNames('demo-original'), ['demo-original']);
});

test('native storage does not probe oversized legacy names or directory aliases', () => {
 const episode = `rss:https://example.org/${'long-query-fragment'.repeat(20)}:episode-123`;
 assert.deepEqual(legacyMediaNames(episode), []);
 assert.deepEqual(legacyMediaNames('.'), []);
 assert.deepEqual(legacyMediaNames('..'), []);
 assert.deepEqual(legacyMediaNames(''), []);
});
