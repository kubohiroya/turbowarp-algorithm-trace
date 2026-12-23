# TurboWarp-Algorithm-Trace

<img src="assets/block-icon.svg" alt="" width="48" height="48">

[English](README.md) | 日本語

TurboWarpで実行中のアルゴリズムを観察します。スプライトやクローンを選び、値の読み書きや関数呼び出しが起きた順序を追えます。

[APIガイド](https://kubohiroya.github.io/turbowarp-algorithm-trace/ja/) · [設計と制限](ADR.md) · [複数スレッドの例](fixtures/interleaved.json) · [Issue #246](https://github.com/kubohiroya/turbowarp-plus-packages/issues/246)

## 機能

このESMライブラリは操作を同期配信します。型だけを使う場合は `@kubohiroya/turbowarp-algorithm-trace/contract` を参照します。ホストは実行開始時に一度だけ `start` し、同じセッションを各拡張に渡します。`cloneId` を省略すると原本だけ、`name` を省略すると対象の全データと関数呼び出しを受け取れます。

## 動作条件と安全性

開発にはNode.js 24以上が必要です。実行時依存、履歴の保存、ブロック登録、通信はありません。購読者には開示可能なJSON値だけを渡してください。対象を購読していないときは値を取得せず、購読時は複製を凍結して渡します。購読処理は短い同期処理に限定してください。購読者が例外を投げても、他の購読者への配信は続きます。

## 動作確認

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm run pages:build
```

公開後の版指定は `@kubohiroya/turbowarp-algorithm-trace@0.2.0` です。手元のビルドでは次の例をESモジュールとして実行できます。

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

読み出しイベントが連番1で1回届きます。実行をやり直すと古いセッションは停止するので、再度購読を設定します。

## ライセンス

[MPL-2.0](LICENSE)
