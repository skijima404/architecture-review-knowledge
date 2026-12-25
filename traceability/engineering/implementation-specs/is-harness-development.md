---
id: is-harness-development
type: implementation_spec
status: review
created_by: agent:codex
content_language: ja
intent_id: intent-001
assets:
  - 00_meta/portable-development.md
  - README.md
  - AGENTS.md
  - 00_meta/harness-development.md
  - 00_meta/branch-naming-policy.md
  - CONTRIBUTING.md
  - docs/traceability/README.md
  - 00_meta/traceability-model.md
  - skills/develop-harness/SKILL.md
  - traceability/README.md
  - traceability.config.json
  - scripts/check-knowledge.mjs
  - package.json
  - package-lock.json
  - scripts/traceability/README.md
  - scripts/traceability/check-docs.mjs
  - scripts/traceability/graph.mjs
  - scripts/traceability/impact.mjs
  - scripts/traceability/registry.mjs
  - scripts/traceability/update-registry.mjs
  - templates/capability-proposal-template.md
  - templates/implementation-spec-template.md
  - templates/intent-template.md
  - templates/process-design-template.md
  - templates/value-stream-template.md
verification_assets:
  - tests/uat/reports/20261225-portable-development.md
  - tests/traceability/portability.test.mjs
  - tests/traceability/engineering.test.mjs
  - tests/contribution/harness.md
  - scripts/validate_repository.py
  - tests/helpers/delivery-fixture.mjs
  - tests/traceability/check-docs.test.mjs
  - tests/traceability/delivery-model.test.mjs
  - tests/traceability/graph.test.mjs
  - tests/traceability/registry.test.mjs
  - tests/traceability/tracks.test.mjs
relations:
  - type: fulfills
    target: intent-001
  - type: fulfills
    target: cp-harness-development
---
# ハーネス開発の手順と検証を整備する

| 要件 | 実現方法 | 検証 |
| --- | --- | --- |
| `cp-harness-development#req-01` | READMEから依頼例に案内し、AGENTS.mdから仕組みの変更時だけハーネス開発規則に誘導する | [受け入れシナリオ](../../../tests/contribution/harness.md)の1、2、6 |
| `cp-harness-development#req-02` | 開発記録だけを探索し、索引を生成する。ファイルから影響を調べられるようにする | `npm test`、シナリオ3、4、Pythonの知識検証 |
| `cp-harness-development#req-03` | スキルの手順に復旧とレビューへの引き継ぎを含める | シナリオ2〜4、独立したエージェントによる試行 |
| `cp-harness-development#req-04` | 影響分析の入出力を正規化し、共通検証でPython 3を選択する。リンク作成権限がない端末ではテストだけ属性を模擬する | portability.test.mjs、delivery-model.test.mjs、環境別の実機確認 |

## 既存の仕組みとの関係

従来の索引には知識のライフサイクルを定める3文書がある。ID、配置、検証方法を維持する。上流テンプレートの探索処理をそのまま使うと知識資料に互換性のないメタデータを要求するため、探索範囲を分ける。両者の仕様が共通化した場合に限り、分離の要否を再検討する。

復旧時は影響のあるファイルを戻し、索引を再生成する。Pythonの知識検証は独立して実行できるようにする。独立したエージェントの試行を受け、影響分析の要約表示と既存提案の再利用例を追加した。人による使いやすさの確認と採用判断は未完了。

## 決定事項の適用範囲

新規ブランチには EA ADR-0014 を参考に、独自に `refactor` を加えた規則を使う（シナリオ5）。このリポジトリの ADR-0001 は置き換え済み。ADR-0002 と ADR-0004 は `schemas/failure-model/node-spec.md` の因果関係のキー、ADR-0003 は解析処理と取り込み処理の責任分担に関わる。

開発記録の関係を理由に知識側のキーを書き換えない。`engineering.test.mjs` と知識検証ツールで分離を確認する。GraphDBへの取り込み処理は導入しない。

[環境別の試行報告](../../../tests/uat/reports/20261225-portable-development.md)に req-04 の確認範囲を記録した。Windows・Kiro実機での動作は未確認。
