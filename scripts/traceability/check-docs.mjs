import {generatedRegistry, registryGroups, proposalTypes} from './registry.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDocument } from 'yaml';

const types = new Set('source analysis proposal decision intent process_design implementation_spec development_spec value_stream product_vision requirement design document principle glossary'.split(' ').concat(proposalTypes));
const relations = new Set('derived_from informed_by fulfills supports challenges references depends_on part_of supersedes proposes_change_to'.split(' '));
const deliveryTypes = [...proposalTypes,'process_design','implementation_spec','development_spec'];
const statuses = new Set('draft review adopted superseded archived'.split(' '));
const map = x => x !== null && typeof x === 'object' && !Array.isArray(x);
function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e =>
    e.isSymbolicLink() ? [] : e.isDirectory() ? walk(path.join(dir,e.name)) : e.name.endsWith('.md') ? [path.join(dir,e.name)] : []);
}
export function checkNodes(root) {
  const errors = [], nodes = [], ids = new Map();
  let mode = 'project', engineering = false;
  const config = path.join(root, 'traceability.config.json');
  if (fs.existsSync(config)) {
    try {
      const value = JSON.parse(fs.readFileSync(config, 'utf8'));
      if (!map(value) || !['template', 'project'].includes(value.mode)) throw new Error('mode must be template or project');
      mode = value.mode;
      if ('profile' in value && (value.profile !== 'engineering' || mode !== 'project'))
        throw new Error('Only the engineering profile in project mode is supported');
      engineering = value.profile === 'engineering';
    } catch (e) { errors.push(`traceability.config.json: ${e.message}`); }
  }
  const report = (file, message) => errors.push(`${path.relative(root,file)}: ${message}`);
  for (const area of engineering ? ['traceability'] : ['traceability','knowledge','requirements','design','docs']) {
    for (const file of walk(path.join(root,area))) {
      if (['README.md','intent-registry.md'].includes(path.basename(file))) continue;
      const text = fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
      const match = /^---\n([\s\S]*?)\n---(?:\n|$)/.exec(text);
      if (!match) { report(file,'Missing or unclosed frontmatter'); continue; }
      let d;
      try {
        const doc = parseDocument(match[1], {uniqueKeys:true});
        if (doc.errors.length) throw new Error(doc.errors.map(e=>e.message).join('; '));
        d = doc.toJS({maxAliasCount:50});
        if (!map(d)) throw new Error('Metadata must be a mapping');
      } catch(e) {report(file,`YAML parse error: ${e.message}`); continue;}
      const bad = msg=>report(file,msg);
      const atVisionPath = path.resolve(file) === path.resolve(root,'traceability/product-vision.md');
      const isVisionScaffold = atVisionPath && d.id==='product-vision' && d.type==='product_vision' && d.template===true;
      if ('template' in d && !isVisionScaffold) bad('template: true is reserved for the canonical Product Vision scaffold');
      if (isVisionScaffold && mode!=='template') bad('Complete the Product Vision and remove template: true in project mode');
      if (d.type==='product_vision' && (!atVisionPath || d.id!=='product-vision')) bad('Product Vision must use id product-vision at traceability/product-vision.md');
      for (const key of ['id','type','status','created_by','content_language']) if (typeof d[key]!=='string' || !d[key].trim()) bad(`${key} must be a nonempty string`);
      if (typeof d.id==='string') {
        if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id)) bad('id must use lowercase kebab-case');
        if (d.id!==path.basename(file,'.md')) bad('id must match filename stem');
        if (!isVisionScaffold) { if (ids.has(d.id)) bad(`Duplicate id: ${d.id}`); else ids.set(d.id,{d,file}); }
      }
      if (!types.has(d.type)) bad(`Unknown type: ${d.type}`);
      if (!statuses.has(d.status)) bad(`Unknown status: ${d.status}`);
      if (typeof d.created_by!=='string' || !/^(human|agent):[^\s<>]+$/.test(d.created_by)) bad('created_by must be human:<identifier> or agent:<identifier>');
      if (!['en','ja'].includes(d.content_language)) bad('content_language must be en or ja');
      if (!Array.isArray(d.relations)) bad('relations must be an array');
      else for (const edge of d.relations) {
        if (!map(edge) || !relations.has(edge.type) || typeof edge.target!=='string' || !edge.target.trim()) bad('Invalid Relation type or target');
      }
      if (['intent',...deliveryTypes].includes(d.type) && (typeof d.intent_id!=='string' || !/^intent-\d{3,}$/.test(d.intent_id))) bad('intent_id must use intent-### format');
      if (d.type==='development_spec' && !['superseded','archived'].includes(d.status)) bad('development_spec is legacy history only');
      if (d.type==='implementation_spec') for (const key of ['assets','verification_assets']) {
        if (!Array.isArray(d[key]) || !d[key].length) {bad(`${key} must be a nonempty array`);continue;}
        for (const p of d[key]) {
          if (typeof p!=='string' || !p || path.isAbsolute(p) || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(p) || p.includes('\\') || p.split('/').some(s=>!s || s==='.' || s==='..') || /[*?\[\]{}]/.test(p)) {bad(`${key} requires a normalized repository-relative file path: ${p}`);continue;}
          if (['superseded','archived'].includes(d.status)) continue;
          const target=path.resolve(root,p);
          try {
            let current=path.resolve(root),symbolic=false;
            for (const segment of p.split('/')) {current=path.join(current,segment); if (fs.lstatSync(current).isSymbolicLink()) {symbolic=true;break;}}
            if (symbolic) {bad(`${key} cannot use symbolic links: ${p}`);continue;}
            if (!fs.statSync(target).isFile()) bad(`${key} requires an existing file: ${p}`);
          } catch {bad(`${key} requires an existing file: ${p}`);}
        }
      }
      if (d.status==='adopted') {
        if (typeof d.adopted_by!=='string' || !/^human:[^\s<>]+$/.test(d.adopted_by)) bad('adopted_by requires a human identifier');
        if (typeof d.adopted_at!=='string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(d.adopted_at) || !Number.isFinite(Date.parse(d.adopted_at))) bad('adopted_at requires a timezone-qualified timestamp');
      } else if ('adopted_by' in d || 'adopted_at' in d) bad('Adoption metadata is only valid for adopted status');
      if (!isVisionScaffold) nodes.push({d,file});
    }
  }
  if (!nodes.length && mode !== 'template') report(path.join(root,'traceability'),'No managed nodes found');
  const intentKeys = new Set();
  for (const {d,file} of nodes) {
    if (Array.isArray(d.relations)) for (const edge of d.relations) if (map(edge) && typeof edge.target==='string' && !ids.has(edge.target)) report(file,`Missing target ID: ${edge.target}`);
    if (d.type==='value_stream') {
      const linked=Array.isArray(d.relations) && d.relations.some(e=>map(e) && e.type==='supports' && ids.get(e.target)?.d.type==='product_vision');
      if (!linked) report(file,'Value Stream must support an actual Product Vision');
    }
    if (d.type==='intent') {
      const vision = ids.get('product-vision');
      const visionLink = Array.isArray(d.relations) && d.relations.some(e=>map(e) && e.type==='supports' && e.target==='product-vision');
      if (vision?.d.type!=='product_vision' || !visionLink) report(file,'Intent must support an actual Product Vision before defining a change purpose');
      if (intentKeys.has(d.intent_id)) report(file,`Duplicate intent_id: ${d.intent_id}`);
      intentKeys.add(d.intent_id);
    }
    if (deliveryTypes.includes(d.type)) {
      const linked = Array.isArray(d.relations) && d.relations.some(e=>map(e) && e.type==='fulfills' && ids.get(e.target)?.d.type==='intent' && ids.get(e.target)?.d.intent_id===d.intent_id);
      if (!linked) report(file,'Proposal/Spec/Process Design requires a fulfills edge to an Intent with the same intent_id');
      if (d.type === 'process_design') {
        const scenario = Array.isArray(d.relations) && d.relations.some(edge => {
          if (!map(edge) || edge.type !== 'informed_by') return false;
          const proposal = ids.get(edge.target)?.d;
          return proposalTypes.includes(proposal?.type) && proposal.intent_id === d.intent_id;
        });
        if (!scenario) report(file, 'Process Design requires informed_by to a Proposal with the same intent_id');
      }
      if (d.type==='implementation_spec') {
        const proposalLink=Array.isArray(d.relations) && d.relations.some(e=>map(e) && e.type==='fulfills' && proposalTypes.includes(ids.get(e.target)?.d.type) && ids.get(e.target)?.d.intent_id===d.intent_id);
        if (!proposalLink) report(file,'Implementation Spec requires a fulfills edge to a Proposal with the same intent_id');
      }
    }
  }
  for (const kind of ['derived_from', 'supersedes', 'depends_on']) {
    const visiting = new Set(), visited = new Set();
    function visit(id, chain) {
      if (visiting.has(id)) { report(ids.get(id).file, `Circular ${kind}: ${[...chain,id].join(' -> ')}`); return; }
      if (visited.has(id)) return;
      visiting.add(id);
      const item = ids.get(id);
      if (Array.isArray(item?.d.relations)) for (const edge of item.d.relations) {
        if (map(edge) && edge.type === kind && ids.has(edge.target)) visit(edge.target,[...chain,id]);
      }
      visiting.delete(id); visited.add(id);
    }
    for (const id of ids.keys()) visit(id,[]);
  }
  return {errors, count:nodes.length, nodes, engineering};
}

export function check(root) {
  const {errors, nodes, engineering} = checkNodes(root);
  const report = (file, message) => errors.push(`${path.relative(root,file)}: ${message}`);
  const groups = registryGroups(root, nodes, errors, engineering);
  const validNodes = !errors.length;
  for (const {file: registry, intents} of groups) {
    if (!fs.existsSync(registry)) { report(registry,'Missing Registry'); continue; }
    if (fs.lstatSync(path.dirname(registry)).isSymbolicLink() || !fs.lstatSync(registry).isFile()) { report(registry,'Expected regular Registry file'); continue; }
    const text=fs.readFileSync(registry,'utf8');
    if (validNodes) {
      try {
        const expected = generatedRegistry(registry, text, intents);
        if (expected !== null && expected !== text) report(registry,'Stale Registry. Run npm run registry');
      } catch (error) { report(registry,error.message); }
    }
    const targets=[];
    for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      let link=match[1];
      if (/^(https?:|mailto:|#)/.test(link)) continue;
      try {link=decodeURIComponent(link.split('#')[0]);} catch {report(registry,'Invalid link encoding');continue;}
      const target=path.resolve(path.dirname(registry),link);
      if (!target.startsWith(path.resolve(root)+path.sep)) {report(registry,`Link outside repository: ${link}`);continue;}
      if (!fs.existsSync(target) || !fs.statSync(target).isFile()) report(registry,`Missing link target: ${link}`);
      targets.push(target);
    }
    for (const {d,file} of intents) if (!targets.includes(path.resolve(file))) report(registry,`Unregistered ${d.type}: ${path.relative(root,file)}`);
  }
  return {errors, count:nodes.length, nodes};
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if (process.argv.length>2) {console.error('Arguments are not accepted; the entire repository is checked.');process.exitCode=2;}
  else {
    const result=check(path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'));
    if(result.errors.length) {console.error(result.errors.join('\n'));process.exitCode=1;}
    else console.log(`PASS: ${result.count} managed documents checked for metadata, relations, and Registry.`);
  }
}
