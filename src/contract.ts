// Structural types only. Producers need no recorder, catalog, UI or runtime import.
export interface DataTarget {
  readonly targetId: string;
  readonly cloneId?: string;
  readonly name: string;
}

export interface CatalogLink {
  readonly id: string;
  readonly version: string;
  readonly operationId: string;
  readonly invocationId: string;
}

export type DataOperation = 'snapshot' | 'read' | 'write' | 'insert' | 'delete' | 'swap';

export interface Context {
  readonly targetId: string;
  readonly cloneId?: string;
  readonly threadId: string;
  readonly blockId?: string;
  readonly catalog?: CatalogLink;
}

export type DataHeader = Context & DataTarget & {
  readonly op: DataOperation;
  readonly path: string;
};

export type TraceHeader = DataHeader
  | (Context & {
      readonly op: 'compare' | 'mark' | 'step';
      readonly name?: string;
      readonly path?: string;
    })
  | (Context & {
      readonly op: 'enter' | 'return' | 'error';
      readonly callId: string;
      readonly parentCallId?: string;
      readonly functionName: string;
    });

export interface TraceDetail {
  readonly beforeRevision?: string;
  readonly afterRevision?: string;
  /** JSON value owned by the producer. Event recipients get a detached copy. */
  readonly diff?: unknown;
  readonly error?: { readonly code: string; readonly message?: string };
}

export type TraceEvent = TraceHeader & TraceDetail & {
  readonly version: 1;
  readonly runId: string;
  readonly sequence: number;
};

// Deliberately narrower than a full session. Suitable for dependency injection.
export interface DataTraceSink {
  hasSubscribers(target: DataTarget): boolean;
  emit(header: DataHeader, detail: () => TraceDetail): void;
}
