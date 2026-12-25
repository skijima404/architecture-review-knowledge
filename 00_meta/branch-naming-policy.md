# 作業ブランチの命名規則

新規ブランチは `<種別>/<作成者>/<対象>` の形式にする。[EA ADR-0014](https://gitlab.com/jaldx/jaldx_public/developer-hub/rhdh-prd/techdocs/jaldx-review-baseline/architecture/ea-architecture-assets/-/blob/main/knowledge/decisions/adr-0014-branch-naming.md)を開発作業向けに調整した。

| 種別 | 主な目的 |
| --- | --- |
| `add` | 資産の新規追加 |
| `update` | 既存資産の内容変更 |
| `remove` | 削除 |
| `fix` | 誤記などの軽微な修正 |
| `move` | 移動、改名 |
| `refactor` | 目的を保ったまま実装や作業手順を再構成する場合に使う、このリポジトリ独自の拡張 |

作成者には `glab api --hostname gitlab.com user --jq '.username'` で取得したGitLabユーザー名を使う。取得できなければ `git config user.name` を使い、どちらでも判断できない場合は本人に確認する。

対象は拡張子を除いたファイル名、文書ID、または複数資産のまとまりを表す短い英語名にする。作成者と対象は英小文字と数字で書き、それ以外の連続した文字はハイフン一つに置き換え、両端のハイフンを除く。例は `refactor/alex/engineering-traceability`。

目的ごとにブランチを分け、既存の名前は維持する。プルリクエストで `main` に取り込み、マージ済みブランチは所有者の許可を得て削除する。
