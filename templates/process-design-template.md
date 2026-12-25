---
id: replace-with-stable-id
type: process_design
intent_id: intent-001
status: draft
created_by: agent:replace-with-recorder
content_language: ja
relations:
  - type: fulfills
    target: replace-with-intent-node-id
  - type: informed_by
    target: replace-with-proposal-node-id
---
# 利用者が行う作業を記入

## 目的と完了条件

<!-- 価値を受け取る人、きっかけ、観察可能な終了状態、関連する価値の流れの手順を示す。他の提案も使う場合は informed_by を追加する。 -->

## 担当者と開始条件

<!-- 誰が何を閲覧・判断・変更できるか。入力、初期状態、権限、前提知識、参加者への依頼文を記す。 -->

## 基本の流れ

| 手順ID | 担当 | 操作・判断 | 確認できる応答と引き継ぎ | 提案IDと要件ID |
| --- | --- | --- | --- | --- |

## 別の進め方と復旧

| 手順ID | 分岐元 | 条件 | 担当と操作 | 期待する結果 | 復帰先・終了点 |
| --- | --- | --- | --- | --- | --- |

<!-- 利用者が実行できる手順を書く。両方の表で手順IDを一意にし、維持する。結果に関わる操作項目やメッセージ、対話を示し、無関係な分岐は省く。 -->

## 受け入れ条件と未決事項

<!-- 重要な手順、許容できない結果、曖昧な点、利用者による確認事項を示す。不足する要件は機能提案に戻し、実行結果は tests/ に残す。 -->
