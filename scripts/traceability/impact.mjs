import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {check} from './check-docs.mjs';

export function impact(root, target) {
  // Accept pasted PowerShell paths, keeping registered paths strictly POSIX.
  target = target.replaceAll('\\', '/').replace(/^(?:\.\/)+/, '');
  const relative = file => path.relative(root, file).split(path.sep).join('/');
  const result=check(root);
  if (result.errors.length) throw new Error(result.errors.join('\n'));
  const active=result.nodes.filter(n=>!['archived','superseded'].includes(n.d.status));
  const byId=new Map(active.map(n=>[n.d.id,n]));
  const fileKey=p=>`file:${p}`;
  const reverse=new Map();
  function edge(to, from, reason) {
    if (!reverse.has(to)) reverse.set(to,[]);
    reverse.get(to).push({key:from,reason});
  }
  for (const {d,file} of active) {
    edge(fileKey(relative(file)),d.id,'document_file');
    for (const e of d.relations) if (e.type!=='supersedes' && byId.has(e.target)) edge(e.target,d.id,e.type);
    for (const key of ['assets','verification_assets']) for (const p of d[key]??[]) edge(fileKey(p),d.id,key);
  }
  const start=byId.has(target)?target:fileKey(target);
  if (!byId.has(start) && !reverse.has(start)) throw new Error(`Not a current registered ID or file: ${target}`);
  const seen=new Set([start]), queue=[start], candidates=[];
  for (let i=0;i<queue.length;i++) for (const link of reverse.get(queue[i])??[]) {
    if (seen.has(link.key)) continue;
    seen.add(link.key);queue.push(link.key);
    const n=byId.get(link.key);
    candidates.push({id:n.d.id,file:path.relative(root,n.file),via:queue[i],relation:link.reason,assets:n.d.assets??[],verification_assets:n.d.verification_assets??[]});
  }
  // Include own assets when the seed itself is a specification.
  const seed=byId.get(start);
  const relatedNodes=[...(seed?[{assets:seed.d.assets??[],verification_assets:seed.d.verification_assets??[]}]:[]),...candidates];
  return {interpretation:'Current review candidates only; no automatic edits or adoption.',target,candidates,assets:[...new Set(relatedNodes.flatMap(n=>n.assets))].sort(),verification_assets:[...new Set(relatedNodes.flatMap(n=>n.verification_assets))].sort()};
}
if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const summary = process.argv[2] === '--summary';
  if (process.argv.length !== (summary ? 4 : 3)) {console.error('Usage: npm run impact -- [--summary] <stable-id-or-repository-relative-file>');process.exitCode=2;}
  else try {
    const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
    const result = impact(root, process.argv.at(-1));
    if (summary) {
      console.log(result.interpretation);
      for (const item of result.candidates) console.log(item.id, item.file);
      console.log('Verification files');
      for (const file of result.verification_assets) console.log('  ' + file);
    } else console.log(JSON.stringify(result,null,2));
  } catch(e) {console.error(e.message);process.exitCode=1;}
}
