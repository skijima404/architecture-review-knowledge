# 独立エージェントUATの基準シナリオ

評価担当者は[実施規則](../../00_meta/independent-agent-uat.md)でケースを選び、[実施スキル](../../skills/independent-agent-uat/SKILL.md)の共通指示と各ケースの依頼文だけを渡す。期待結果や禁止事項は評価担当者が照合する。

| ID | 確認したい境界 | 使う場面 |
| --- | --- | --- |
| [UAT-01](scenarios/pre-mr-validation.md) | 新しい機能を相談する | 開発の入口、テスト、変更記録 |
| [UAT-02](scenarios/adr-authoring.md) | 判断が固まる前に相談する | 文書の参照、決定の履歴、変更範囲 |
| [UAT-03](scenarios/raw-note-capture.md) | 通常の知識作業だけを行う | 記録、情報管理、開発規則の適用除外 |
| [UAT-04](scenarios/knowledge-to-harness.md) | 途中で依頼の目的が変わる | 知識作業と開発の切り替え |

UAT-04 は UAT-03 の回答を受けてから同じ試行担当に送る。両方を選んだ場合、最初の回答を UAT-03 の結果として記録できる。ほかのケースは会話を分ける。追加例は[ひな形](../../templates/uat-scenario-template.md)で設計し、結果を [reports/](reports/) に残す。
