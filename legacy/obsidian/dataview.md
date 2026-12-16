# Causal links missing their inverse

Open this note in Obsidian with Dataview JavaScript enabled. Each row identifies a missing target or the field that should link back to the source.

```dataviewjs
const pages = dv.pages('"knowledge/curated/failure-model/success-criteria" or "knowledge/curated/failure-model/symptoms" or "knowledge/curated/failure-model/root-causes"');
const nodes = new Map(Array.from(pages, page => [page.id, page]));
const pairs = [
  ["triggers", "triggered_by"],
  ["threatens", "threatened_by"],
  ["leads_to", "leads_from"],
];

function linkedIds(page, field) {
  return Array.from(page[field] ?? [], link => {
    const path = link.path ?? String(link).replace(/^\[\[|\]\]$/g, "");
    return path.split("/").pop().replace(/\.md$/, "");
  });
}

const rows = [];
for (const page of nodes.values()) {
  for (const [forward, reverse] of pairs) {
    for (const [field, inverse] of [[forward, reverse], [reverse, forward]]) {
      for (const id of linkedIds(page, field)) {
        const target = nodes.get(id);
        if (!target) {
          rows.push([page.id, field, id, "Missing target"]);
        } else if (!linkedIds(target, inverse).includes(page.id)) {
          rows.push([page.id, field, id, `Missing ${inverse}`]);
        }
      }
    }
  }
}
dv.table(["Source", "Field", "Target", "Issue"], rows);
```
