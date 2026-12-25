# 開発記録の規則

[ビジョン](../traceability/product-vision.md)と共通の価値の流れ（Value Stream）から、誰のどの作業を改善するかを確認する。[知識管理の基盤](../docs/traceability/registry.md)や知識の出典管理とは分ける。通常の知識編集や誤記修正には新しい開発記録は不要。

| 変更内容 | 再利用・更新する文書 | 新規作成の目安 |
| --- | --- | --- |
| 実現したい状態 | 開発目的（Intent） | 独立した継続的な目的に固有の成功条件がある |
| 動作や受け入れ条件 | 機能提案（Proposal） | 機能を個別に受け入れる必要がある |
| 実装、リファクタリング、テスト | 実装仕様（Spec） | 実装と検証の範囲を独立して定められる |
| 詳細な引き継ぎや復旧 | 作業設計（Process Design、任意） | 複数の要件をまたぐ操作を順に確認する必要がある |

## ファイルと関係の記録

[ひな形](../templates/)を該当する場所に複製し、仮の値を置き換える。文書の言語は `content_language` に指定する。IDには英小文字、数字、ハイフンを使い、拡張子を除いたファイル名と一致させる。全体で一意にし、後から変更しない。

開発目的には索引と既存ファイルを確認して次の未使用の `intent-NNN` を割り当てる。開発目的の `id` と `intent_id` に同じ値を入れ、関連文書も同じ `intent_id` を使う。最初の大見出しには目的を短い平文で記す。

- `traceability/value-streams/` と `traceability/engineering/intents/` の文書から `supports` で `product-vision` を参照する。作業の流れが開発目的に影響した場合は、目的から `informed_by` でその流れを参照する。
- 以下の保存先は `traceability/engineering/` を起点とする。`proposals/` の提案から `fulfills` で開発目的を、該当する場合は `supports` で価値の流れを参照する。`step-01` と観察可能な要件 `req-01` などを対応付ける。メタデータには文書IDのみ、本文には `文書ID#ローカルID` を使う。
- 任意の `process-designs/` では `fulfills` で開発目的を、`informed_by` で同じ目的の提案を参照する。
- `implementation-specs/` では `fulfills` で開発目的と同じ目的に属する提案を一つ以上参照する。各要件に設計、検証方法、未対応事項を対応付ける。実在するファイルのリポジトリ相対パスを `assets` と `verification_assets` に記す。作業設計を使った場合は `informed_by` で参照する。必須の前提には `depends_on`、参考情報には `references` を使う。

## レビュー

新しい文書は `draft` または `review` で保存し、`created_by` に記録者を示す。保存済みの対象ファイルについて、人が明示的にレビューを完了した場合にのみ `adopted` にできる。`adopted_by` に本人の識別子、`adopted_at` にタイムゾーン付き日時を記す。テスト成功や別ファイルの承認から採用を推定しない。

意味が変わったらレビューに戻し、採用情報を外す。置き換えた旧文書は `superseded` とし、新文書から `supersedes` で参照する。利用を終了した文書は `archived` にする。関連文書は個別に確認する。

## テンプレートとの関係

[検証ツール](../scripts/traceability/README.md)は `intent-driven-repo-template` の `6c480ed` を基にしている。`engineering` 設定で探索範囲を `traceability/` に限定し、開発用の索引を一つだけ使う。上流の更新を取り込む際も、この設定と境界テストを維持する。互換性テストでは上流の標準モードを利用できる。
