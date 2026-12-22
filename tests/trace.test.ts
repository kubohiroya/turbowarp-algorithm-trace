import {test, vi} from 'vitest';
import assert from 'node:assert/strict';
import {getTraceHub, type TraceEvent} from '../src/index.ts';
import fixture from '../fixtures/interleaved.json' with {type: 'json'};

const filter = {targetId: 'sprite', name: 'array'};
const read = {...filter, threadId: 't', op: 'read', path: '$[0]'} as const;

test('selection precedes detail construction and serialization, clone is opt-in', () => {
  const session = getTraceHub({}).start('r');
  const clone = {...read, cloneId: 'copy-1'};
  let built = 0;
  let serialized = 0;
  let received = 0;
  const lazy = () => {
    built++;
    return {diff: {toJSON() { serialized++; return 3; }}};
  };
  session.emit(read, lazy);
  assert.equal(session.hasSubscribers(filter), false);
  const off = session.subscribe(filter, () => received++);
  session.emit(clone, lazy);
  session.emit({...read, targetId:'other'}, lazy);
  session.emit({...read, name:'x'}, lazy);
  assert.equal(session.hasSubscribers(clone), false);
  assert.equal(session.hasSubscribers(filter), true);
  assert.deepEqual([built, serialized, received], [0,0,0]);
  session.emit(read, lazy);
  off(); off();
  session.emit(read, lazy);
  session.subscribe({...filter, cloneId:'copy-1'}, () => received++);
  session.emit(clone, lazy);
  assert.deepEqual([built, serialized, received], [2,2,2]);
});

test('interleaved fixture, one logical push, no duplicated swap or failed commit', () => {
  const stream = getTraceHub({}).start('r1');
  const events: TraceEvent[] = [];
  stream.subscribe({targetId: 'sprite'}, event => events.push(event));
  for (const input of fixture as TraceEvent[]) {
    const {version, runId, sequence, beforeRevision, afterRevision, diff, error, ...header} = input;
    assert.equal(version, 1);
    assert.equal(runId, stream.runId);
    assert.equal(sequence, events.length + 1);
    stream.emit(header, () => ({
      ...(beforeRevision !== undefined && {beforeRevision}),
      ...(afterRevision !== undefined && {afterRevision}),
      ...(error && {error}), diff
    }));
  }
  assert.deepEqual(events, fixture);
  const operations = events.filter(event => event.catalog?.operationId === 'push');
  assert.deepEqual(operations.map(event => event.op), ['read', 'write', 'write']);
  assert.equal(new Set(operations.map(event => event.catalog?.invocationId)).size, 1);
  assert.deepEqual(events.filter(e => 'name' in e && e.name === 'array' && !e.error).map(e=>e.op), ['compare','swap']);
  assert.equal(events.at(-1)?.afterRevision, undefined);
});

test('detached JSON, exception isolation and re-entry protection', () => {
  const stream = getTraceHub({}).start('run');
  const events: TraceEvent[] = [];
  const source = {value:[5]};
  let nested = 0;
  stream.subscribe(filter, event => {
    stream.emit(read, () => { nested++; return {}; });
    (event.diff as typeof source).value[0] = 99;
  });
  stream.subscribe(filter, () => {throw new Error('observer failure');});
  stream.subscribe(filter, event => events.push(event));
  stream.emit(read, () => {throw new Error('reader failure');});
  stream.emit(read, () => ({diff:source}));
  source.value[0] = 42;
  stream.emit(read, () => ({diff:source}));
  assert.equal(nested, 0);
  assert.deepEqual(events.map(e=>[e.sequence,(e.diff as typeof source).value[0]]), [[1,5],[2,42]]);
});

test('multiple bundles, isolation, restart, stale handles and disposal', async () => {
  vi.resetModules();
  const {getTraceHub: otherBundle} = await import('../src/index.ts');
  const runtime = {};
  const hub = getTraceHub(runtime);
  assert.notEqual(getTraceHub, otherBundle);
  assert.equal(otherBundle(runtime), hub);
  assert.notEqual(getTraceHub({}), hub);
  const a = hub.start('a');
  const events: TraceEvent[] = [];
  a.subscribe(filter, event => events.push(event));
  a.emit(read);
  const b = hub.start('b');
  b.subscribe(filter, event => events.push(event));
  a.emit(read);
  b.emit(read);
  hub.stop();
  b.emit(read);
  assert.throws(() => b.subscribe(filter, () => {}), /stopped/);
  const c = hub.start('c');
  c.subscribe(filter, () => hub.dispose());
  c.subscribe(filter, event => events.push(event));
  c.emit(read);
  assert.deepEqual(events.map(e=>[e.runId,e.sequence]), [['a',1],['b',1]]);
  assert.throws(() => hub.start('d'), /disposed/);
  const next = otherBundle(runtime);
  hub.dispose();
  assert.equal(next, getTraceHub(runtime));
  assert.notEqual(next, hub);
});
