# Working with the architecture review graph

- For knowledge questions, search frontmatter IDs in `success_criteria/`, `symptom/`, and `root_cause/`. These directories contain the graph facts. Follow the relationship fields relevant to the question and cite the node files used.
- For node edits, use the [node specification](docs/backcasting-map-spec.md) and the matching [template](templates/). Keep existing IDs stable. Read the node type from `type`. Check that edited links resolve to node IDs and that paired causal fields agree at both ends.
- Write new repository guidance and content in English by default. Preserve source wording when editing existing records.
- For optional Miro conversion or MCP implementation work, use the [integration workflow](miro-to-markdown/docs/WORKFLOW.md).
