---
id: is-independent-agent-uat
type: implementation_spec
intent_id: intent-001
status: review
created_by: agent:codex
content_language: ja
relations:
  - type: fulfills
    target: intent-001
  - type: fulfills
    target: cp-independent-agent-uat
assets:
  - 00_meta/portable-development.md
  - 00_meta/harness-development.md
  - 00_meta/independent-agent-uat.md
  - skills/develop-harness/SKILL.md
  - skills/independent-agent-uat/SKILL.md
  - CONTRIBUTING.md
  - templates/implementation-spec-template.md
  - templates/uat-scenario-template.md
  - templates/uat-report-template.md
verification_assets:
  - tests/uat/reports/20261225-portable-development.md
  - tests/uat/reports/20261225-independent-agent-uat.md
  - tests/uat/README.md
  - tests/uat/scenarios/pre-mr-validation.md
  - tests/uat/scenarios/adr-authoring.md
  - tests/uat/scenarios/raw-note-capture.md
  - tests/uat/scenarios/knowledge-to-harness.md
---
# 独立した試行をハーネス開発の完了条件にする

既存の開発目的を共有し、評価方法を個別に検証できるよう提案と仕様を分ける。従来は初参加の手順に試行を勧めていた。今後は対象変更の完了判断に結果を使う。

| 要件 | 実現方法 | 検証 |
| --- | --- | --- |
| cp-independent-agent-uat#req-01 | 開発規則と実装仕様のひな形から選定規則に案内 | 開発・文書作成・途中の切り替えと変更固有の例を照合 |
| cp-independent-agent-uat#req-02 | 試行担当には依頼と安全上の制約だけを伝える | UAT-01〜04で実際の参照先と変更候補を記録 |
| cp-independent-agent-uat#req-03 | 実施スキルで判定と再試行を管理し、報告を仕様に登録 | 独立実行できない場合に完了扱いしないことを確認 |
| cp-independent-agent-uat#req-04 | 新規チャットの代替手順と共有権限の事前確認 | UAT-03・04と、継続不可・隔離不可の追加例 |

運用上の完了条件として評価担当者が判定する。構造検証はファイルと関係の整合性を確認し、実際の独立性や合否は判定しない。試行が成立しない場合は条件を見直し、別の新しい担当で同じ依頼からやり直す。

[導入時の試行報告](../../../tests/uat/reports/20261225-independent-agent-uat.md)では、基準の4件と独立実行できない場合の追加例が合格した。人による受け入れと採用は未実施。

[環境別の試行報告](../../../tests/uat/reports/20261225-portable-development.md)に req-04 の確認範囲を記録した。Windows・Kiro実機での動作は未確認。
