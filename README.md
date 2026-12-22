# TurboWarp-Algorithm-Trace

<img src="assets/block-icon.svg" alt="" width="48" height="48">

English | [日本語](README.ja.md)

Inspect the operations of a running TurboWarp algorithm. Subscribe to one sprite or clone and follow reads, writes and function calls in the order they occur.

[API guide](https://kubohiroya.github.io/turbowarp-algorithm-trace/) · [Design](ADR.md) · [Example events](fixtures/interleaved.json) · [Issue #246](https://github.com/kubohiroya/turbowarp-plus-packages/issues/246)

## What it does

This ESM library supplies a synchronous event channel and the type-only entry point `@kubohiroya/turbowarp-algorithm-trace/contract`. A host starts one session for each run and injects the same session into each producer. A consumer can observe the whole target or select a named value. An exact clone ID selects a clone. Omitting it selects the original.

## Requirements and safety

Use Node.js 24 or later for development. The library has no runtime dependencies, storage, block registration or network access. Keep callbacks short and synchronous. Only provide JSON data that the observer is allowed to see. With no matching subscription the event payload is never computed. Subscribers receive one frozen copy. A failed callback leaves other observers running.

## Try it locally

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run pages:build
```

After publication the pinned dependency is `@kubohiroya/turbowarp-algorithm-trace@0.1.0`. Run this example from a local build in an ES module.

```js
import {getTraceHub} from './dist/index.js';

const runtime = {};
const hub = getTraceHub(runtime);
const session = hub.start('lesson-1');
const target = {targetId: 'sprite', name: 'scores'};
const off = session.subscribe(target, event => console.log(event));
session.emit({...target, threadId: 'a', op: 'read', path: '$[0]'}, () => ({
  beforeRevision: 'r2', afterRevision: 'r2', diff: {value: 8}
}));
off();
hub.stop();
hub.dispose();
```

The observer receives one read event with sequence 1. Starting a new run invalidates old subscriptions. Register observers again when the project restarts.

## License

[MPL-2.0](LICENSE)
