# 初めての方へ

「誰が何をできるようにしたいか」と「守りたいこと」を一つずつ伝えてください。以下の例はそのままコーディングエージェントに渡せます。専用のコマンドやスキル名を覚える必要はありません。

## 知見を記録する

> この観察内容は公開できます。未検証のメモとして保存して、結果を見せてください。

[メモの追加手順](README.md#add-a-raw-note)に沿って記録し、Windowsでは `py -3 scripts/validate_repository.py`（または `python scripts/validate_repository.py`）、macOSやLinuxでは `python3 scripts/validate_repository.py` で確認します。開発目的の登録、npmの利用、承認済み知識への昇格は不要です。既存の知識を編集するときは[作業別の規則](AGENTS.md#task-entry-points)を参照してください。

## スキルやハーネスを改善する

スキルは繰り返し行う作業の手順書です。ハーネスは、作業を安定して進めるための指示、ツール、検証の仕組みをまとめたものです。

> 新しいスキルに使用例がないとき、警告を出す仕組みを作ってください。警告が出る例と出ない例を見せて、レビュー前に変更内容を説明してください。

これは新機能の依頼例です。開発に着手する前に[ハーネス開発規則](00_meta/harness-development.md)を確認します。[開発スキル](skills/develop-harness/SKILL.md)の手順はエージェントも人も使えます。新規ブランチの名前は[命名規則](00_meta/branch-naming-policy.md)に沿ってエージェントに選んでもらえます。

1. [開発目的の索引](traceability/engineering/intent-registry.md)と[記録例](traceability/README.md)から近い目的を探します。期待する結果と、失敗とみなす例を伝えます。
2. 誤字の修正なら、該当箇所を直して確認します。動作が変わる場合は[記録規則](00_meta/traceability-model.md)に沿って既存の目的を再利用します。テスト用の例は `tests/` に置きます。
3. Node.js 22以上とPython 3を用意し、リポジトリ直下で以下を実行します。ここもエージェントに任せられます。WindowsのPowerShellでは下記の `npm` を `npm.cmd` と読み替えられます。[Windows・Kiroを含む環境別の手順](00_meta/portable-development.md)も参照してください。

```sh
npm ci --ignore-scripts
# 変更前に関連する仕様と検証ファイルを確認
npm run impact -- --summary skills/develop-harness/SKILL.md
# 開発目的の見出しやメタデータを変更したら索引を再生成
npm run registry
# MR前の共通検証。失敗したら該当箇所を直して再実行
npm run check:local
```

上の例では `is-harness-development` とその検証ファイルが見つかります。使用例の警告が既存の執筆チェックの一部なら、`cp-harness-development` に要件を追記し、既存の実装仕様に検査処理とテストを追加します。別のチームが独立して採用・廃止できる検証ツールなら、提案を分けます。どちらも `intent-001` を再利用できます。

新規ファイルは、関連する既存のIDから影響を調べ、登録後にファイル名でも確認します。検証が失敗したら、指摘されたファイルや関係を直してから索引を再生成し、再検証します。新しいスキルのシナリオも試してください。

スキルの新設や使い方の変更では、開発時の会話を知らないエージェントにも手順を試してもらいます。[実施する例の選び方](00_meta/independent-agent-uat.md)と結果の記録は開発担当者に任せられます。

最後に、動作の変更、検証結果、未確認事項、判断が必要な点をまとめてもらいます。採用には、保存済みのファイルを人がレビューする必要があります。
