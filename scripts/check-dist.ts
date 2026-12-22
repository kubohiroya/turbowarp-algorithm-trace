import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import metadata from '../package.json' with {type: 'json'};
import type {DataTraceSink, TraceEvent} from '../src/contract.ts';

for (const entry of Object.values(metadata.exports)) {
  await access(entry.types);
  await access(entry.import);
}
const {getTraceHub}: typeof import('../src/index.ts') = await import(metadata.name);
const contract = await import(metadata.name + '/contract');
assert.deepEqual(Object.keys(contract), []);
const runtime = {};
const hub = getTraceHub(runtime);
const session = hub.start('built');
const sink: DataTraceSink = session;
const target = {name: 'scores', targetId: 'sprite'};
const events: TraceEvent[] = [];
session.subscribe(target, event => events.push(event));
sink.emit({...target, threadId: 'a', op: 'read', path: '$[0]'}, () => ({diff: {value: 8}}));
assert.equal(events.length, 1);
assert.deepEqual(events[0]?.diff, {value: 8});
hub.dispose();
assert.equal(sink.hasSubscribers(target), false);
