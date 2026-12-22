# TurboWarp Algorithm Trace

[Plus Epic #245](https://github.com/kubohiroya/turbowarp-plus-packages/issues/245) /
[観測契約 #246](https://github.com/kubohiroya/turbowarp-plus-packages/issues/246)

複数の拡張から同一実行の操作を受け取り、対象ごとの購読者へ同期配信する。型だけを使う場合は `./contract` を参照する。実行時依存はない。

## 検証

Node.js 22.18以降で実行する。テストはTypeScriptソースを直接読み込む。

```sh
npm ci --ignore-scripts
npm run build
npm test
```

## 接続例

```js
import {getTraceHub} from './dist/index.js';

const runtime = {}; // 実際にはホストから渡された同じruntimeオブジェクトを使う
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

ホストが実行開始時に一度だけ `start` し、同じセッションを各拡張の `DataTraceSink` として渡す。購読は観測対象の操作より前に設定する。`cloneId` 省略時は原本だけ、`name` 省略時はその対象の全データと関数呼び出しを受け取る。停止後は再登録する。

[設計と制限](ADR.md)・[複数スレッドの配信例](fixtures/interleaved.json)
