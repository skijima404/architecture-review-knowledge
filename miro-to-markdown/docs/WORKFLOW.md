# Integration development

Use the [node specification](../../docs/backcasting-map-spec.md) for the shared Markdown format. Preserve existing node IDs when matching Miro items.

| Change | Relevant contract |
| --- | --- |
| Miro export | [Export scenarios](specs/miro-export.feature) and [mapping](miro-mapping-spec.md) |
| Markdown generation | [Generation scenarios](specs/markdown-generation.feature) |
| Diff and apply | [Diff scenarios](specs/diff-and-apply.feature) |
| Local MCP API | [MCP specification](backcasting-mcp-spec.md), including response links |

When changing observable behavior, update the affected scenarios and agree on ambiguous outcomes before implementation. Run the relevant tests from this directory with `python -m pytest`.
