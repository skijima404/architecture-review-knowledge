import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {stringify} from 'yaml';
export const edge=(type,target)=>({type,target});
export function createDeliveryFixture(t) {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'delivery-fixture-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const docs=new Map();
 const write=(p,s)=>{const file=path.join(root,p);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,s);};
 const locations={product_vision:'traceability',intent:'traceability/intents',feature_proposal:'traceability/feature-proposals',enabler_proposal:'traceability/enabler-proposals',implementation_spec:'traceability/implementation-specs',development_spec:'traceability/development-specs',value_stream:'traceability/value-streams',document:'docs'};
 const put=(id,type,changes={})=>{
  const p=`${locations[type]}/${id}.md`;
  const d={id,type,status:'review',created_by:'agent:test',content_language:'en',relations:[],...changes};
  docs.set(id,{p,d});write(p,`---\n${stringify(d)}---\n# ${id}\nFixture content only.\n`);return p;
 };
 const update=(id,changes)=>{const {d}=docs.get(id);return put(id,d.type,{...d,...changes});};
 const register=()=>write('traceability/intent-registry.md',[...docs.values()].filter(({d})=>d.type==='intent').map(({p,d})=>`[${d.id}](${path.posix.relative('traceability',p)})`).join('\n'));
 write('traceability.config.json',JSON.stringify({mode:'project'}));
 put('product-vision','product_vision');
 put('in-one','intent',{intent_id:'intent-001',relations:[edge('supports','product-vision')]});
 put('ep-one','enabler_proposal',{intent_id:'intent-001',relations:[edge('fulfills','in-one')]});
 put('fp-one','feature_proposal',{intent_id:'intent-001',relations:[edge('fulfills','in-one'),edge('depends_on','ep-one')]});
 write('skills/sample/SKILL.md','# Fixture-only workflow');
 write('tests/acceptance.md','# Fixture-only acceptance procedure');
 put('is-one','implementation_spec',{intent_id:'intent-001',assets:['skills/sample/SKILL.md'],verification_assets:['tests/acceptance.md'],relations:[edge('fulfills','in-one'),edge('fulfills','fp-one'),edge('depends_on','ep-one')]});
 register();return {root,write,put,update,register,docs};
}
