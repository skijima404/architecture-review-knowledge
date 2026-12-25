import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {check} from './check-docs.mjs';

const edgeTypes = new Set('derived_from informed_by fulfills supports challenges references depends_on part_of supersedes proposes_change_to'.split(' '));
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const uniqueEdges = edges => {
  const result=new Map();
  for (const edge of edges) {
    const key=JSON.stringify([edge.source,edge.type,edge.target]);
    const item=result.get(key);
    if (item) item.versions=[...new Set([...item.versions,...edge.versions])];
    else result.set(key,{...edge});
  }
  return [...result.values()];
};
export function snapshot(root) {
  const checked=check(root);
  // Broken targets remain visible during impact analysis. Invalid node IDs cannot enter the graph.
  const nodes=checked.nodes.filter(({d})=>typeof d.id==='string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(d.id)).map(({d,file})=>({
    id:d.id, path:path.relative(root,file).split(path.sep).join('/'), type:d.type, status:d.status,
    sha256:hash(fs.readFileSync(file)),
    assets:Array.isArray(d.assets)?d.assets.filter(p=>typeof p==='string'):[],
    verification_assets:Array.isArray(d.verification_assets)?d.verification_assets.filter(p=>typeof p==='string'):[],
    asset_versions:Object.fromEntries([...new Set([...(Array.isArray(d.assets)?d.assets:[]),...(Array.isArray(d.verification_assets)?d.verification_assets:[])])].filter(p=>typeof p==='string').map(p=>{
      // The checker reports unsafe paths. Do not read beyond the repository or through a symlink on malformed input.
      if (path.isAbsolute(p) || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(p) || p.includes('\\') || p.split('/').some(s=>!s || s==='.' || s==='..')) return [p,null];
      try {
        let current=path.resolve(root);
        for (const segment of p.split('/')) {current=path.join(current,segment);if(fs.lstatSync(current).isSymbolicLink()) return [p,null];}
        return [p,fs.statSync(current).isFile()?hash(fs.readFileSync(current)):null];
      } catch {return [p,null];}
    })),
    relations:Array.isArray(d.relations)?d.relations.filter(e=>e && edgeTypes.has(e.type) && typeof e.target==='string').map(e=>({type:e.type,target:e.target})):[]
  })).sort((a,b)=>a.id.localeCompare(b.id));
  return {schema_version:1, nodes, structural_errors:checked.errors};
}
export function validateBaseline(value) {
  if (!value || value.schema_version!==1 || !Array.isArray(value.nodes) || !Array.isArray(value.structural_errors) || value.structural_errors.length) throw new Error('Baseline must be a structurally valid version-1 snapshot');
  const ids=new Set();
  for (const n of value.nodes) {
    if (!n || typeof n.id!=='string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(n.id) || ids.has(n.id) || typeof n.path!=='string' || n.path.startsWith('/') || n.path.includes('\\') || n.path.split('/').includes('..') || !/^[a-f0-9]{64}$/.test(n.sha256) || typeof n.type!=='string' || typeof n.status!=='string' || !Array.isArray(n.relations)) throw new Error('Malformed or duplicate baseline node');
    for (const key of ['assets','verification_assets']) if (key in n && (!Array.isArray(n[key]) || n[key].some(p=>typeof p!=='string' || !p || p.startsWith('/') || p.includes('\\') || p.split('/').some(s=>!s || s==='.' || s==='..') || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(p)))) throw new Error('Malformed baseline file list');
    if ('asset_versions' in n && (!n.asset_versions || typeof n.asset_versions!=='object' || Array.isArray(n.asset_versions) || Object.values(n.asset_versions).some(h=>h!==null && (typeof h!=='string'|| !/^[a-f0-9]{64}$/.test(h))))) throw new Error('Malformed baseline file versions');
    ids.add(n.id);
    for (const e of n.relations) if (!e || !edgeTypes.has(e.type) || typeof e.target!=='string') throw new Error('Malformed baseline edge');
  }
  for (const n of value.nodes) for (const e of n.relations) if (!ids.has(e.target)) throw new Error('Baseline has a missing target');
}

// Propagation means "inspect this candidate", never inheritance of truth or approval.
function nextSteps(edge) {
  const {source,target,type}=edge;
  const step=(from,to,direction,expand=true)=>({from,to,type,direction,expand,versions:edge.versions});
  if (['references','supersedes'].includes(type)) return [step(source,target,'forward',false),step(target,source,'reverse',false)];
  if (['supports','challenges','fulfills','part_of'].includes(type)) return [step(source,target,'forward'),step(target,source,'reverse')];
  return [step(target,source,'reverse')]; // derived_from, informed_by, proposes_change_to, depends_on
}
export function impact(current, {baseline=null, ids=[]}={}) {
  if (baseline) validateBaseline(baseline);
  const old=new Map((baseline?.nodes??[]).map(n=>[n.id,n])), now=new Map(current.nodes.map(n=>[n.id,n]));
  const changes=[];
  if (baseline) for (const id of [...new Set([...old.keys(),...now.keys()])].sort()) {
    const before=old.get(id),after=now.get(id);
    if (!before) changes.push({id,change:'added'});
    else if (!after) changes.push({id,change:'deleted'});
    else if (before.sha256===after.sha256 && before.path===after.path && JSON.stringify(before.asset_versions??{})!==JSON.stringify(after.asset_versions??{})) changes.push({id,change:'asset_changed'});
    else if (before.sha256!==after.sha256 || before.path!==after.path || JSON.stringify(before.relations)!==JSON.stringify(after.relations)) changes.push({id,change:before.path!==after.path?'moved_or_changed':'changed'});
  }
  const selected=[...new Set(ids)];
  for (const id of selected) if (!now.has(id)&&!old.has(id)) throw new Error(`Unknown node ID: ${id}`);
  const seeds=[...new Set([...changes.map(c=>c.id),...selected])].sort();
  const edges=uniqueEdges([[old,'baseline'],[now,'current']].flatMap(([nodes,version])=>[...nodes.values()].flatMap(n=>n.relations.map(e=>({source:n.id,type:e.type,target:e.target,versions:[version]})))));
  const adj=new Map();
  for (const e of edges) for (const step of nextSteps(e)) {if (!adj.has(step.from)) adj.set(step.from,[]);adj.get(step.from).push(step);}
  const candidates=[];
  for (const origin of seeds) {
    const queue=[{id:origin,route:[]}], expanded=new Set([origin]), found=new Map();
    for (let i=0;i<queue.length;i++) {
      const item=queue[i];
      for (const step of adj.get(item.id)??[]) {
        if (step.to===origin) continue;
        const route=[...item.route,step];
        const candidate={origin,id:step.to,path:now.get(step.to)?.path??old.get(step.to)?.path??null,presence:now.has(step.to)?'current':'deleted',distance:route.length,kind:step.expand?'review_candidate':'context_only',assets:now.get(step.to)?.assets??old.get(step.to)?.assets??[],verification_assets:now.get(step.to)?.verification_assets??old.get(step.to)?.verification_assets??[],route};
        const previous=found.get(step.to);
        // A context-only encounter must not suppress a later semantic propagation path.
        if (!previous || (previous.kind==='context_only'&&step.expand)) found.set(step.to,candidate);
        if (step.expand&&!expanded.has(step.to)) {expanded.add(step.to);queue.push({id:step.to,route});}
      }
    }
    candidates.push(...[...found.values()].sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id)));
  }
  return {schema_version:1, interpretation:'Review candidates only; no automatic revisions, truth inheritance, or adoption changes.',changes,selected,seeds,candidates,structural_errors:current.structural_errors,coverage:{managed_nodes:current.nodes.length,baseline_nodes:baseline?.nodes.length??null,scope:'Declared managed-node relations and registered asset/verification files. Unlinked prose and unregistered assets, indexes, contracts, and code require additional inspection.'}};
}
function cli(args) {
  const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
  if (args[0]==='snapshot' && args.length===1) {
    const value=snapshot(root);
    if(value.structural_errors.length) {console.error(value.structural_errors.join('\n'));return 1;}
    console.log(JSON.stringify(value,null,2));return 0;
  }
  if (args[0]!=='impact') throw new Error('Usage: graph.mjs snapshot | impact [--baseline FILE] [--id NODE_ID ...]');
  let baseline=null; const ids=[];
  for (let i=1;i<args.length;i++) {
    if(args[i]==='--baseline' && args[i+1] && !baseline) baseline=JSON.parse(fs.readFileSync(args[++i],'utf8'));
    else if(args[i]==='--id' && args[i+1]) ids.push(args[++i]);
    else throw new Error(`Invalid argument: ${args[i]}`);
  }
  if(!baseline&&!ids.length) throw new Error('impact requires --baseline or --id');
  const value=impact(snapshot(root),{baseline,ids});console.log(JSON.stringify(value,null,2));
  return value.structural_errors.length?1:0;
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  try {process.exitCode=cli(process.argv.slice(2));} catch(e) {console.error(e.message);process.exitCode=2;}
}
