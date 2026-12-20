import test from 'node:test';import assert from 'node:assert/strict';
import {parseFeed,validateFeedUrl} from '../src/podcasts/rss.ts';
const xml='<rss><channel><title>Histórias</title><item><guid>1</guid><title>Primeiro</title><enclosure url="https://example.com/a.mp3" type="audio/mpeg"/></item></channel></rss>';
test('RSS episodes remain distinct and no download permission is inferred',()=>{const feed=parseFeed(xml,'https://example.com/feed');assert.equal(feed.title,'Histórias');assert.equal(feed.episodes[0]?.kind,'podcast');assert.equal(feed.episodes[0]?.downloadable,false);});
test('entities and insecure feeds rejected',()=>{assert.throws(()=>parseFeed('<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]>'+xml,'x'));assert.throws(()=>validateFeedUrl('http://example.com/feed'));assert.throws(()=>validateFeedUrl('https://user:pass@example.com/feed'));});
