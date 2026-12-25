---
id: cp-independent-agent-uat
type: capability_proposal
intent_id: intent-001
status: review
created_by: agent:codex
content_language: ja
relations:
  - type: fulfills
    target: intent-001
  - type: supports
    target: vs-harness-development
---
# 初見のエージェントで開発手順の使いやすさを確認する

- `req-01`（`vs-harness-development#step-02`）　変更の影響から実施要否を判定し、既存の経路と変更固有の失敗を検証できる。
- `req-02`（`vs-harness-development#step-03`）　開発履歴や期待する回答を渡さず、依頼から選んだ規則、成果物、不要な変更の回避を観察できる。
- `req-03`（`cp-harness-development#req-03`）　未確認や不合格を見逃さず、修正前後の結果を追跡できる。独立試行と人の採用判断を分ける。
- `req-04`（`vs-harness-development#step-03`）　製品の機能差に応じ、サブエージェントまたは独立した新規チャットで試行できる。会話の継続、安全な読み取り、履歴の分離を確認できない場合は未確認とする。
