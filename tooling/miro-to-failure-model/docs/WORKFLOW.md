# Miro adapter development

Use the [node contract](../../../schemas/failure-model/node-spec.md), [board rules](../../../schemas/failure-model/miro-board-rules.md), and [mapping rules](../../../schemas/failure-model/miro-mapping-spec.md) for conversion. Preserve stable IDs when matching existing nodes and allocate IDs for new nodes only.

For changes to observable behavior, update the relevant [export](specs/miro-export.feature), [generation](specs/markdown-generation.feature), or [diff and apply](specs/diff-and-apply.feature) scenarios. Obtain human approval of the scenarios before implementing the behavior. Run `python -m pytest` from the adapter directory.

Follow the [repository operating rules](../../../AGENTS.md) for lifecycle and policy changes.
