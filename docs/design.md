# ストップウォッチ 設計書

この文書は、ストップウォッチの設計・構成の「正」である。機能の振る舞いについては [spec.md](spec.md)、開発のルールと手順については [AGENTS.md](../AGENTS.md) と [docs/skills/](skills/) を参照。

## 1. 全体構成

- シングルページアプリケーション（SPA）。ビルド成果物は静的ファイルのみで、GitHub Pages（`/stopwatch/`）から配信される。バックエンドはない
- React + Vite + TypeScript。UIは Mantine。独自CSSは持たない
- 保存するのは設定（表示桁・ラップの並び順・目標ラップ数）のみで、localStorage に置く。計測状態は保存しない。外部サービスとの通信は行わない
- PWA対応（vite-plugin-pwa、自動更新）

| ファイル                     | 主な公開物                                                                                                                                                                                                                                                                | 役割                                                                                                     |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/domain/types.ts`        | `StopwatchStatus` / `Lap` / `StopwatchSettings` 等                                                                                                                                                                                                                        | 型の定義                                                                                                 |
| `src/domain/logic.ts`        | `formatElapsed` / `addLap` / `fastestSlowest` / `averageLapMs` / `medianLapMs` / `averageLapDiffMs` / `lapRangeMs` / `previousLapDiffMs` / `formatLapDiff` / `orderLaps` / `formatLapsText` / `formatLapsCsv` / `formatTotalTimeText` / `removeLap` / `lapGoalProgress` / `normalizeSettings` | 表示整形・ラップ算出・設定正規化の純粋関数                                                               |
| `src/domain/storage.ts`      | `loadSettings` / `saveSettings`                                                                                                                                                                                                                                           | localStorage への設定の保存・読み込みと、壊れたデータの防御                                              |
| `src/hooks/useStopwatch.ts`  | `useStopwatch`                                                                                                                                                                                                                                                            | 計測状態（状態・経過時間・ラップ）と操作                                                                 |
| `src/components/LapList.tsx` | `LapList`                                                                                                                                                                                                                                                                 | ラップ一覧（ラップタイム・前ラップとの差・平均との差・スプリット・累計割合・最速/最遅バッジ・テキスト／CSVコピー） |
| `src/App.tsx`                | `App` コンポーネント                                                                                                                                                                                                                                                      | 組み立て専用。設定の状態と保存の同期                                                                     |
| `src/main.tsx`               | —                                                                                                                                                                                                                                                                         | エントリポイント                                                                                         |

## 2. 計測の仕組み

- 経過時間は「一時停止までの累計（`accumulatedRef`）+ 今回開始からの `performance.now()` 差分」で求める。タイマーの発火回数を数えて積み上げないため、タブの間引き・遅延があってもずれない
- 表示更新は計測中のみ `setInterval`（16ms）で経過時間を state に反映する。停止・リセット・アンマウント時はタイマーを止める
- スタート／ストップ／ラップは、計測中でない・計測中である等の不正な状態では何もしない（ボタンの無効化と二重に守る）
- スペースキーのショートカットは `App` の `useEffect` で `keydown` を購読し、計測中は停止、それ以外は開始（再開）する。入力欄やボタンのフォーカス中・修飾キー併用時・長押し繰り返し・変換中は対象外とし、対象時は `preventDefault` でスクロールを止める
- ラップは `addLap` でイミュータブルに追加する。ラップタイムは前回スプリットとの差で、負にはならないよう下限を置く
- ラップの1件削除は `removeLap`（純粋関数）で行い、スプリットを変えずに番号を振り直してラップタイムを再計算する。`LapList` の各行の削除ボタンから `useStopwatch` の `removeLap` を呼ぶ
- 表示整形は `formatElapsed`: 切り捨て、1時間未満は `MM:SS.cc`（ミリ秒設定では `.mmm`）、1時間以上は `H:MM:SS.cc`。負・非有限値は0として扱う
- 合計時間のコピー用テキストは `formatTotalTimeText`（純粋関数）で作り、`App` が `navigator.clipboard.writeText` でコピーする。コピー済み表示は2秒間維持してから戻す（計測中は経過時間が変わり続けるため、内容一致で判定すると一瞬で消える）。失敗時の扱いはラップのコピーと同じで、経過0ではボタンを無効化する
- ラップのコピー用テキストは `formatLapsText`、CSVは `formatLapsCsv`（見出し行＋カンマ区切り、どちらも純粋関数）で作る。表示中の並び順・表示桁のまま見出し＋各ラップ1行とし、`LapList` が `navigator.clipboard.writeText` でコピーする。コピー済み表示はコピーしたテキストと現在のテキストが一致するときだけ出し、内容が変わると自動で戻る。失敗時は例外を握りつぶして計測を続ける

## 3. 状態と更新

- 設定は React の state で持ち、初期値は localStorage から読み込む。設定が変わるたびに保存する（`useEffect`）
- 計測状態は `useStopwatch` の state / ref で持ち、保存しない。再読み込みで待機中に戻るのが仕様（spec.md「保存仕様」）
- 最速・最遅・平均ラップタイム・ラップタイム中央値・並び順はレンダー時に純粋関数で導出する（派生状態を持たない）。平均は `averageLapMs`（ラップタイムの算術平均、0件では null）で求め、表示・コピーテキストとも `formatElapsed` で整形する。中央値は `medianLapMs`（昇順の中央値、偶数件は中央2値の平均、0件では null）で求め、画面表示のみ `formatElapsed` で整形する（コピーテキストには含めない）。最速・最遅の差は `lapRangeMs`（最遅−最速、1件以下では null、全て同タイムでは0）で求め、画面表示のみ `formatElapsed` で整形する（コピーテキストには含めない）。標準偏差は `lapStdDevMs`（母標準偏差。分散は件数で割り、1件以下では null、全て同タイムでは0）で求め、画面表示のみ `formatElapsed` で整形する（コピーテキスト・CSVには含めない）。前ラップとの差は記録順のラップ配列から `previousLapDiffMs`（1件目・存在しない番号は null）で求め、`formatLapDiff` で符号付き整形する（表示の並び順には依存しない）。最長ラップ割合は `longestLapPercent`（最長ラップタイム÷全ラップ合計×100、0件・合計0では null、1件では100）で求め、`formatCumulativeLapPercent` で小数第1位までの%表示にする（画面表示のみでコピーテキスト・CSVには含めない）。累計割合は `cumulativeLapPercent`（当該スプリット÷最終スプリット×100、最終スプリット0・存在しない番号では null）で求め、`formatCumulativeLapPercent` で小数第1位までの%表示にする（画面表示のみでコピーテキスト・CSVには含めない）。目標進捗は `lapGoalProgress`（目標未設定では null、到達で achieved）で求め、`LapList` が画面表示のみ行う（コピーテキスト・CSVには含めない）。平均との差は `averageLapDiffMs`（当該ラップタイム−平均。平均は `LapList` で1回だけ求めて渡し、ラップごとの再計算を避ける。ラップ1件では0）で求め、同じく `formatLapDiff` で整形する

## 4. 保存

- キーは `stopwatch-settings`、形式は `{ version: 2, settings }`（`SCHEMA_VERSION = 2`）。v1（`lapGoal` なし）は `normalizeSettings` で `lapGoal=0` に寄せて移行して読む
- 計測状態は保存しない
- 読み込みは防御的に行う: 壊れたJSON・未知のバージョン（v1・v2以外）・settings がオブジェクトでない場合は既定値、未知の設定値は `normalizeSettings` で既定値に寄せる
- 保存に失敗しても（容量超過等）計測自体は続けられるよう、例外は握りつぶす

## 5. テスト

- ロジック（表示整形の切り捨て・時間表示・ラップ算出・1件削除・最速/最遅・最速・最遅の差・標準偏差・前ラップとの差・平均との差・累計割合・最長ラップ割合・並び順・コピー用テキスト整形（ラップ・合計時間）・設定の正規化）と保存（往復・壊れたデータ・正規化・保存失敗）は単体テストで検証する
- 計測フックは fake timers と `performance.now` のモックで、開始・一時停止・再開・ラップ・リセット・不正操作の無視を検証する
- 画面は React Testing Library で、初期表示・計測操作・ラップ表示・ラップのコピーと合計時間のコピー（成功・失敗・内容変更での表示復帰）・設定変更と保存・設定復元を検証する
- E2E（Playwright）はタイトル・初期表示と、スタート→ラップ→ストップ→リセットの操作、設定の再読み込み後の復元（計測状態は戻らないこと）を確認する

## 6. テンプレートとしての利用

- このリポジトリは todo-app テンプレート由来の系譜で生成した。生成手順と差し替えチェックリストは [template.md](template.md) を参照
- TypeScript はサイドバイサイド構成（`typescript` の実体は互換パッケージ @typescript/typescript6、TS 7 本体は @typescript/native の alias）。typescript-eslint が TS 7.1 以降の API に対応したら alias を外して通常の typescript@^7 に戻す
