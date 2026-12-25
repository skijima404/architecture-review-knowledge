import fs from 'node:fs';
import path from 'node:path';

export const proposalTypes = ['capability_proposal', 'feature_proposal', 'enabler_proposal'];

const start = '<!-- generated:intents -->';
const end = '<!-- /generated:intents -->';

function purpose(file) {
  const body = fs.readFileSync(file, 'utf8').replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/, '');
  const title = body.replace(/<!--[\s\S]*?-->/g, '').trimStart().split(/\r?\n/, 1)[0];
  const value = /^#[ \t]+(.+)$/.exec(title)?.[1].trim();
  if (!value || /^(Intent|Replace with the change purpose|変更の目的を記入)$/i.test(value)) {
    throw new Error(`${file}: start the Intent body with a descriptive # purpose heading`);
  }
  // Render plain text, including Markdown punctuation, in one table cell.
  return value.replace(/[&<>|\\[\]*_`~]/g, c => `&#${c.charCodeAt(0)};`);
}

export function generatedRegistry(file, text, nodes) {
  if (!text.includes(start) && !text.includes(end)) return null;
  const lines = text.split(/\r?\n/);
  const first = lines.indexOf(start), last = lines.indexOf(end);
  if (first < 0 || last <= first || text.split(start).length !== 2 || text.split(end).length !== 2) {
    throw new Error('Invalid generated Intent Registry boundaries');
  }
  const rows = nodes.filter(n => n.d.type === 'intent')
    .sort((a,b) => a.d.intent_id.localeCompare(b.d.intent_id, 'en', {numeric:true}))
    .map(({d, file: target}) => {
      const link = path.relative(path.dirname(file), target).split(path.sep)
        .map(segment => encodeURIComponent(segment).replaceAll('(', '%28').replaceAll(')', '%29')).join('/');
      return `| ${d.intent_id} | ${purpose(target)} | [${d.id}](${link}) | ${d.status} |`;
    });
  const from = text.indexOf(start) + start.length;
  const newline = text.startsWith('\r\n', from) ? '\r\n' : '\n';
  const table = ['| 開発目的ID | 目的 | 文書 | 状態 |', '| --- | --- | --- | --- |', ...rows];
  return text.slice(0, from) + newline + table.join(newline) + newline + text.slice(text.indexOf(end));
}

// Older projects with a single index retain their original placement rules.
export function registryGroups(root, nodes, errors, engineering) {
  const base = path.join(root, 'traceability');
  const legacy = path.join(base, 'intent-registry.md');
  const tracks = engineering ? ['engineering'] : ['product', 'engineering'];
  if (engineering && fs.existsSync(path.join(base, 'product')))
    errors.push('The engineering profile only accepts the Engineering track');
  const intents = nodes.filter(n => n.d.type === 'intent');
  if (!engineering && !tracks.some(track => fs.existsSync(path.join(base, track)))) {
    if (nodes.some(({d}) => d.type === 'capability_proposal'))
      errors.push('capability_proposal requires Product or Engineering track placement');
    if (nodes.some(({d}) => d.type === 'process_design'))
      errors.push('process_design requires Product or Engineering track placement');
    return [{file: legacy, intents}];
  }
  if (fs.existsSync(legacy)) errors.push('Mixed Registry layouts. Complete the Product / Engineering migration.');
  const groups = new Map(tracks.map(track => [track, {
    file: path.join(base, track, 'intent-registry.md'), intents: []
  }]));
  const folders = new Map([
    ['intent', 'intents'], ['process_design', 'process-designs'], ['implementation_spec', 'implementation-specs'],
    ...proposalTypes.map(type => [type, 'proposals'])
  ]);
  const owners = new Map();
  for (const node of intents) {
    const [track] = path.relative(base, node.file).split(path.sep);
    groups.get(track)?.intents.push(node);
    owners.set(node.d.intent_id, track);
  }
  for (const {file, d} of nodes) {
    const [track, folder, ...rest] = path.relative(base, file).split(path.sep);
    const fail = reason => errors.push(`${path.relative(root,file)}: ${reason}`);
    if (!folders.has(d.type)) {
      if (groups.has(track)) fail('Only Intents, capability Proposals, Process Designs and Implementation Specs belong in a track');
      continue;
    }
    if (!groups.has(track) || folder !== folders.get(d.type) || !rest.length) {
      fail(`Expected traceability/{product,engineering}/${folders.get(d.type)}/`);
    } else if (owners.get(d.intent_id) !== track) {
      fail('Record must share its Intent track');
    } else if ((d.type === 'feature_proposal' && track !== 'product') ||
               (d.type === 'enabler_proposal' && track !== 'engineering')) {
      fail('Feature Proposals belong in Product and Enabler Proposals in Engineering');
    }
  }
  return [...groups.values()];
}
