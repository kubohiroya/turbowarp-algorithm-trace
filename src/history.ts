import type {TraceEvent} from './contract.js';

const empty = () => ({read: 0, write: 0, insert: 0, delete: 0, swap: 0, compare: 0, failed: 0});
export type Counts = ReturnType<typeof empty>;
export interface Frame {
  event: TraceEvent;
  counts: Counts;
  value: unknown;
  elapsed: number;
  bytes: number;
}

// The producer supplies a frozen post-image for every committed mutation.
// Reads share that immutable image. Each surviving frame is independently seekable.
export function createHistory({limit = 1000, capacity = 2097152} = {}) {
  if (!Number.isSafeInteger(limit) || limit < 0 || !Number.isSafeInteger(capacity) || capacity < 0) {
    throw new RangeError('Expected non-negative history limits');
  }
  const frames: Frame[] = [];
  const counts = empty();
  let bytes = 0;
  let value: unknown;
  let imageBytes = 0;
  let dropped = 0;
  return {
    frames, counts,
    get dropped() { return dropped; },
    get bytes() { return bytes; },
    append(event: TraceEvent, elapsed: number) {
      if (event.error || event.op === 'error') counts.failed++;
      else if (Object.hasOwn(counts, event.op)) counts[event.op as keyof Counts]++;
      if (!limit || !capacity) return;
      const diff = event.diff as {value?: unknown; deleted?: boolean} | undefined;
      const change = !event.error && ['snapshot','write','insert','delete','swap'].includes(event.op);
      if (change) {
        value = diff?.deleted ? undefined : diff?.value;
        imageBytes = value === undefined ? 0 : 3 * JSON.stringify(value).length;
        if (imageBytes > capacity) value = undefined;
      }
      // Conservative UTF-8 budget, including the image inherited by a read.
      const size = 192 + 3 * JSON.stringify(event).length + (change ? 0 : imageBytes);
      while (frames.length && (frames.length >= limit || bytes + size > capacity)) {
        bytes -= frames.shift()!.bytes;
        dropped++;
      }
      if (size > capacity) {
        dropped++;
        return;
      }
      frames.push({event, counts: {...counts}, elapsed, value, bytes: size});
      bytes += size;
    }
  };
}
