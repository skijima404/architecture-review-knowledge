---
id: cp-harness-development
type: capability_proposal
status: review
created_by: agent:codex
content_language: ja
intent_id: intent-001
relations:
  - type: fulfills
    target: intent-001
  - type: supports
    target: vs-harness-development
---
# ハーネスの変更手順を案内する

- `req-01`（`vs-harness-development#step-01`）　READMEから、メモの追加とツールの変更を区別し、スキル名を知らなくても作業例にたどり着ける。
- `req-02`（`vs-harness-development#step-02`）　登録ファイルから実装仕様と検証方法を特定できる。参照切れや古い開発索引を検出し、知識資料を開発記録の探索対象から外す。
- `req-03`（`vs-harness-development#step-03`）　成功例、失敗例、復旧方法を示す。未検証の動作を明らかにし、採用の判断は保存済みファイルをレビューする人に委ねる。
- `req-04`（`vs-harness-development#step-02`）　WindowsとmacOSで製品固有のスキル登録や管理者権限に依存せず、共通の検証とファイルからの影響調査を実行できる。検証失敗を成功として扱わない。
