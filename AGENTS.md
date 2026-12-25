# リポジトリの運用規則

## リポジトリの対象範囲

このリポジトリでは、アーキテクチャレビューで再利用できる知識のライフサイクルを管理する。失敗モデル（Failure Model）は、その中で管理する承認済み知識の一つである。

知識管理の基準とその根拠は `docs/traceability/` にある。過去のADRは当時の判断を知るために参照し、現行の運用基準としては扱わない。

<a id="task-entry-points"></a>

## 作業別の規則

依頼の目的に応じて、次のように進める。

- **知識を作成・編集・参照する場合**は、以下の知識管理規則に従う。既存のスキルやツールを使うだけなら、ハーネス開発規則の参照も開発記録の作成も不要。
- **作業を支える仕組みを作成・変更する場合**に限り、着手前に[ハーネス開発規則](00_meta/harness-development.md)を読み、従う。対象はスキル、ハーネス、検証ツール、アダプター、エージェントの作業規則、変更追跡の仕組み。
- 一つの依頼に両方が含まれる場合は、仕組みを変更する部分だけに開発規則を適用する。

### 共通の規則

- 新規ブランチは[命名規則](00_meta/branch-naming-policy.md)に従う。既存の名前は維持する。
- リポジトリに継続して残す文書などの成果物は、別途指定がない限り英語で作成する。

### 知識の検索と編集

- 知識を検索する前に、[検索方針](policies/retrieval-policy.md)に従い、本番レビュー（Production）、知識の整理（Curation）、調査（Research）のいずれかを選ぶ。回答には根拠となるIDを示し、選んだ用途に応じて証拠の区分を明記する。
- 失敗モデルの事実を確認するときは、`knowledge/curated/failure-model/{success-criteria,symptoms,root-causes}/` 配下の各ファイルの冒頭メタデータからIDを検索し、関連リンクをたどる。編集時は[ノード仕様](schemas/failure-model/node-spec.md)と[ひな形](schemas/failure-model/templates/)を使う。ノードの種類は `type` で判断し、因果関係のリンクは両端で確認する。

## 主要な参照資料

リポジトリの構造や知識のライフサイクルを変更する前に、以下の資料を読む。

1. `docs/traceability/README.md`
2. `docs/traceability/registry.md`
3. `docs/traceability/enabler-proposals/ep-001-knowledge-lifecycle-and-trust-zones.md`
4. `docs/traceability/value-streams/vs-001-raw-to-curated-knowledge.md`
5. `docs/traceability/implementation-specs/is-001-raw-notes-foundation.md`
6. `policies/retrieval-policy.md`
7. `policies/promotion-policy.md`
8. `policies/information-handling-policy.md`
9. `schemas/raw-note-template.md`
10. `schemas/failure-model/node-spec.md`

## 知識の信頼区分

- `knowledge/raw-notes/` は未検証のメモを置く。本番レビューでの使用は禁止する。
- `knowledge/candidates/` は構造化済みで未承認の知識を置く。本番レビューでの使用は禁止する。
- `knowledge/curated/` は承認済みの知識を置く。本番レビューで標準の参照先にできるのはこの区分だけである。
- `knowledge/sources/` は証拠のメタデータと出典の参照箇所を記録する。根拠の検証に使い、内容をそのままレビューの結論にしない。

リポジトリに収録されているだけで本番レビューに使えると判断しない。必ず `policies/retrieval-policy.md` を適用する。

## 未検証メモ（Raw Note）

- 観察した事実、実務者の推論、仮説、未解決の問いを残す。
- 後から得た証拠によってメモの意味が変わる場合は、元の記述を残し、訂正欄（`Corrections`）に追記する。
- 顧客を特定できる情報、機密情報、個人情報、取り扱いが制限された情報は保存しない。
- `schemas/raw-note-template.md` のひな形を使い、変更しない固定IDを割り当てる。

## 変更時の規則

- ファイルを移動しても固定IDと因果関係を維持する。
- 構造上重要な変更を行うときは、変更の目的や根拠を追跡できるように関連文書を更新する。
- 変更を完了する前に、ID、メタデータ、リンク、検索対象の信頼区分を検証し、関連テストを実行する。
