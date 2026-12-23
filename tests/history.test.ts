import {expect, test} from 'vitest';
import {createHistory, TraceSession} from '../src/index.ts';

function setup(limit: number, capacity = 20000) {
  const history = createHistory({limit, capacity});
  const session = new TraceSession('run');
  const target = {targetId:'t',name:'data',path:'$',threadId:'a'};
  session.subscribe(target, event => history.append(event, 5));
  return {session, history, target};
}
test('retained reads are checkpoints with historical counts after eviction and recreation', () => {
  const {session:s,history:h,target:t} = setup(3);
  s.emit({...t,op:'snapshot'},()=>({diff:{value:[2,1]}}));
  s.emit({...t,op:'swap'},()=>({diff:{value:[1,2]}}));
  s.emit({...t,op:'read',threadId:'b'});
  s.emit({...t,op:'delete'},()=>({diff:{deleted:true}}));
  s.emit({...t,op:'write'},()=>({diff:{value:null}}));
  expect(h.frames.map(f=>f.value)).toEqual([[1,2],undefined,null]);
  expect(h.frames[0]?.counts).toMatchObject({read:1, swap:1, write:0});
  expect(h.dropped).toBe(2);
  expect(h.counts.write).toBe(1);
});
test('byte overflow is explicit and aggregate-only mode retains no frames', () => {
  for (const limit of [0,10]) {
    const {session:s,history:h,target:t} = setup(limit,10);
    s.emit({...t,op:'read'});
    s.emit({...t,op:'compare'});
    s.emit({...t,op:'write'},()=>({error:{code:'BAD'}}));
    expect(h.frames).toHaveLength(0);
    expect(h.dropped).toBe(limit ? 3 : 0);
    expect(h.counts).toMatchObject({read:1,write:0,compare:1,failed:1});
  }
});
test('binary search probes do not create writes or infer comparisons', () => {
  const {session, history, target} = setup(8);
  session.emit({...target, op:'snapshot'}, () => ({diff:{value:[1,3,5,7,9]}}));
  for (const mid of [2,3,4]) {
    session.emit({...target, op:'read', path:'$[' + mid + ']'});
    session.emit({...target, op:'compare'});
  }
  expect(history.frames.at(-1)?.value).toEqual([1,3,5,7,9]);
  expect(history.counts).toMatchObject({read:3, compare:3, write:0, swap:0});
});
