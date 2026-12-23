import type { DataTarget, DataTraceSink, TraceDetail, TraceEvent, TraceHeader } from './contract.js';
export type * from './contract.js';

export type Selector = Pick<DataTarget, 'targetId'> & Partial<Pick<DataTarget, 'name' | 'cloneId'>>;
type Listener = (event: TraceEvent) => void;

interface Subscription {
  filter: Selector;
  listener: Listener;
}

function matches(filter: Selector, source: Selector): boolean {
  return filter.targetId === source.targetId &&
    filter.cloneId === source.cloneId &&
    (filter.name === undefined || filter.name === source.name);
}

function freezeTree(value: unknown): void {
  if (value !== null && typeof value === 'object') {
    for (const item of Object.values(value)) freezeTree(item);
    Object.freeze(value);
  }
}

export class TraceSession implements DataTraceSink {
  readonly runId: string;
  private readonly listeners = new Set<Subscription>();
  private active = true;
  private sending = false;
  private sequence = 0;

  constructor(runId: string) {
    if (!runId) throw new Error('Trace runId is required');
    this.runId = runId;
  }

  subscribe(filter: Selector, listener: Listener): () => void {
    if (!this.active) throw new Error('Trace session has stopped');
    const entry = {filter: {...filter}, listener};
    this.listeners.add(entry);
    return () => { this.listeners.delete(entry); };
  }

  hasSubscribers(target: DataTarget): boolean {
    if (!this.active || this.sending) return false;
    for (const {filter} of this.listeners) {
      if (matches(filter, target)) return true;
    }
    return false;
  }

  emit(header: TraceHeader, detail: () => TraceDetail = () => ({})): void {
    if (!this.active || this.sending || !this.listeners.size) return;
    const recipients = [...this.listeners].filter(({filter}) => matches(filter, header));
    if (!recipients.length) return;
    this.sending = true;
    try {
      const {beforeRevision, afterRevision, diff, error} = detail();
      // Detach JSON only once and only after routing. Never freeze the producer's objects.
      const event: TraceEvent = JSON.parse(JSON.stringify({
        ...header, beforeRevision, afterRevision, diff, error,
        version: 1, runId: this.runId, sequence: this.sequence + 1
      }));
      freezeTree(event);
      this.sequence++;
      for (const entry of recipients) {
        if (!this.listeners.has(entry)) continue;
        try {
          entry.listener(event);
        } catch {
          // Isolate synchronous observers from one another and the observed script.
        }
      }
    } catch {
      // A failing lazy reader or invalid non-JSON payload cannot interrupt a project.
    } finally {
      this.sending = false;
    }
  }

  stop(): void {
    this.active = false;
    this.listeners.clear();
  }
}

export interface TraceHub {
  start(runId: string): TraceSession;
  stop(): void;
  dispose(): void;
}

const key = Symbol.for('@kubohiroya/turbowarp-algorithm-trace/v1');

// The host injects the same runtime object into each bundle. No global project table.
export function getTraceHub(runtime: object): TraceHub {
  const owner = runtime as { [key]?: TraceHub };
  if (Object.prototype.hasOwnProperty.call(owner, key)) return owner[key]!;
  let current: TraceSession | undefined;
  let disposed = false;
  const stop = () => {
    current?.stop();
    current = undefined;
  };
  const hub: TraceHub = {
    start(runId) {
      if (disposed) throw new Error('Trace hub has been disposed');
      const next = new TraceSession(runId);
      stop();
      current = next;
      return next;
    },
    stop,
    dispose() {
      stop();
      disposed = true;
      if (owner[key] === hub) delete owner[key];
    }
  };
  Object.defineProperty(owner, key, {value: hub, configurable: true});
  return hub;
}
export {createHistory, type Counts, type Frame} from './history.js';
