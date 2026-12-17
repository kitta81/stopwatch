# スキル: リリース手順

ストップウォッチ のリリース手順書。方針は [AGENTS.md](../../AGENTS.md) の「リリース方針」を参照。

## 仕組み

- バージョンと CHANGELOG は release-please が管理する。手動で `package.json` のバージョンを変えたり、タグを打ったりしない
- コミットメッセージの種別プレフィックス（`feat:` / `fix:` 等）から、release-please が次のバージョンと変更履歴を組み立てる
  - 設定: `release-please-config.json` / 状態: `.release-please-manifest.json`
- release-please のワークフロー（`.github/workflows/release-please.yml`）は、既定の `GITHUB_TOKEN` で動作する（2026-12-17 の pem 廃止移行に準拠）。専用 GitHub App・PEM・リポジトリシークレットは使わない
  - そのためリリースPRでは CI が自動で起動しない。リリース自動マージ側が空コミットを1回だけ push して CI を起動し、次回実行で条件確認してマージする（空コミットを重ねない）
  - リポジトリ設定「Allow GitHub Actions to create and approve pull requests」（Settings → Actions → General → Workflow permissions）が有効でないとリリースPRを作成できない

## リリースPRが出たら

リリースPRのタイトルは `chore(main): release stopwatch X.Y.Z` の形式。

- [ ] 変更履歴（CHANGELOG の差分）が、実際にマージされた feat/fix と一致しているか確認する
- [ ] バージョンの上がり方が妥当か確認する（feat があればマイナー、fix のみならパッチ）
- [ ] CI が全て成功していることを確認する（未起動なら空コミットで起動されるのを待つ）
- [ ] CI が全て成功し、未resolveのGeminiスレッドがなければ、承認なしでマージする。条件を満たさないものはマージせず止まって報告する

## マージ後

- [ ] GitHub Release が公開されたことを確認する（タグは `stopwatch-vX.Y.Z` 形式、ドラフトでないこと）
- [ ] GitHub Pages へのデプロイが成功し、本番サイトに反映されたことを確認する

## トラブルシューティング

- リリースPRに CI が付いていない場合: `GITHUB_TOKEN` で作られた PR は仕様上ワークフローが自動起動しない。リリース自動マージの空コミット push で起動するのが通常経路で、手動で close / reopen したり空コミットを重ねたりしない
- release-please のワークフロー自体が失敗する場合: Actions のログを確認する。リリースPRが作れない場合は Workflow permissions の「Allow GitHub Actions to create and approve pull requests」が有効か確認する
