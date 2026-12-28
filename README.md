# ストップウォッチ

![coverage](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2Fkitta81%2Fstopwatch%2Fmetrics%2Fmetrics%2Fbadge.json)

ラップ記録付きのストップウォッチ。スタート／ストップ（一時停止）／再開／リセットと、ラップタイム・スプリットの表示ができる。計測はブラウザ内だけで行われ、設定（表示桁・ラップの並び順・目標ラップ数）だけがブラウザの localStorage に保存される。計測状態は保存されず、再読み込みでリセットされる。バックエンドはない。

公開先: https://kitta81.github.io/stopwatch/

## 開発ルール

開発の進め方・規約は [AGENTS.md](AGENTS.md) にまとめています。作業前に必ず目を通してください。タスク別の手順書は [docs/skills/](docs/skills/) にあります。機能仕様は [docs/spec.md](docs/spec.md)、設計は [docs/design.md](docs/design.md) が正です。

## 開発

最初に依存関係をインストールしてください。

- `npm ci` — 依存関係のインストール（初回のみ）
- `npm run dev` — 開発サーバー
- `npm run typecheck` — 型チェック（tsc）
- `npm test` — テスト（Vitest + React Testing Library）
- `npm run test:coverage` — カバレッジ付きテスト
- `npm run build` — ビルド（`dist/` に出力）
- `npm run test:e2e` — E2Eテスト（Playwright、要ブラウザ）

## 機能

- スタート／ストップ（一時停止）／再開／リセット。計測状態（待機中・計測中・一時停止中）を表示
- 経過時間は分:秒.百分秒表示（1時間以上は時も表示）。表示桁は0.01秒／0.001秒から選べる
- ラップ記録: ラップタイム（区間）とスプリット（累計）を一覧表示し、最速・最遅にバッジを付ける。並び順は新しい順／古い順から選べる
- 設定だけを localStorage に保存し、再訪時に復元される。計測状態は保存しない
- 日本語UI、OS連動ダークモード、PWA（ホーム画面に追加可能）

## リリース

- バージョン管理と変更履歴（CHANGELOG）の生成には release-please を使用する（既定の `GITHUB_TOKEN` 方式）
- コミットメッセージの先頭に `feat:`（新機能）、`fix:`（修正）などの種別を付けると、バージョン番号と変更履歴に反映される

## CI/CD

- PR 作成時：GitHub Actions（CI）が型チェック・Lint・カバレッジ付きテスト・ビルド・E2Eテストを実行し、カバレッジレポートをアーティファクトに保存
- README 上部のバッジで最新のカバレッジ（lines）を表示（metrics ブランチの `metrics/badge.json` から自動更新。色は 90%以上で緑、80%以上で黄、それ以下で赤）
- PR 作成時：プレビュー環境が自動で用意され、確認用URLがPRにコメントされる
- main へのマージ時：GitHub Pages（gh-pages ブランチ）へ自動デプロイ
