import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn,spawnSync} from 'node:child_process';
import {createInterface} from 'node:readline';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {audit,bindRules} from '../audit.mjs';
import {cases} from '../cases.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
process.chdir(root);
const bin=(name)=>path.join(root,'node_modules',name==='knolo'?'@knolo/cli/bin/knolo.mjs':'@knolo/box/bin/knolo-box.mjs');
const run=(name,...args)=>{
 const result=spawnSync(process.execPath,[bin(name),...args],{encoding:'utf8',timeout:30_000});
 if(result.error||result.status!==0) throw new Error(result.error?.message||result.stderr||result.stdout);
 return result.stdout.trim();
};
const write=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rules=[['historyscope','01-history.md'],['possibilityscan','02-possibility.md'],['holdgate','03-hold.md'],['evidenceboundary','04-evidence.md']].map(([query,file])=>({query,file,body:fs.readFileSync(path.join('rules',file),'utf8').trim()}));
const work=path.join(root,'build');
fs.mkdirSync(work,{recursive:true});
fs.mkdirSync('evidence',{recursive:true});
const config={grokHome:root,output:work,agentId:'reviewer',agents:['reviewer'],autoRebuild:false,scopes:{files:{roots:[path.join(root,'rules')]},skills:{roots:[]},memory:{roots:[]},transcripts:{roots:[]}}};
write('box.config.json',config);
run('box','build','--config','box.config.json');
const pin=read('build/pins.json').scopes.files;
const image='build/files.v5';
assert.equal(hash(image),pin.sha256);
const exportDir=path.join(work,'export');
const exportResult=JSON.parse(run('box','export','--config','box.config.json','--out',exportDir,'--license','Apache-2.0'));
assert.equal(exportResult.ok,true);
assert.deepEqual(exportResult.findings,[]);
assert.deepEqual(exportResult.overrides,[]);
fs.copyFileSync(path.join(exportDir,'files.v5'),'evidence/files.v5');
fs.copyFileSync('build/policy.json','evidence/policy.json');
const pack='evidence/files.v5';
assert.equal(hash(pack),pin.sha256);
write('evidence/pin.json',{sha256:pin.sha256,stateRoot:pin.stateRoot});
const proc=spawn(process.execPath,['node_modules/@knolo/mcp/bin/knolo-mcp.mjs','--config',path.join(work,'knolo-mcp.json')],{stdio:['pipe','pipe','inherit']});
const pending=new Map();let id=0;
const rl=createInterface({input:proc.stdout});
rl.on('line',line=>{
 const msg=JSON.parse(line);const p=pending.get(msg.id);if(p){clearTimeout(p.timer);pending.delete(msg.id);if(msg.error)p.reject(new Error(JSON.stringify(msg.error)));else p.resolve(msg.result);}
});
proc.on('exit',()=>{for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('MCP exited'));}pending.clear();});
function request(method,params){
 const n=++id;
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{pending.delete(n);reject(new Error('MCP timeout'));},15000);
  pending.set(n,{resolve,reject,timer});
  proc.stdin.write(JSON.stringify({jsonrpc:'2.0',id:n,method,params})+'\n');
 });
}
const retrieved=[], proofs=[];
try{
 const init=await request('initialize',{protocolVersion:'2025-03-26',capabilities:{},clientInfo:{name:'disclosure-ledger',version:'1.0.0'}});
 assert.equal(init.serverInfo.name,'knolo');
 proc.stdin.write(JSON.stringify({jsonrpc:'2.0',method:'notifications/initialized'})+'\n');
 for(const rule of rules){
  const result=await request('tools/call',{name:'knolo_search',arguments:{query:rule.query,limit:4}});
  assert.ok(!result.isError);
  const {hits,receipts}=result.structuredContent;
  assert.equal(hits.length,1);assert.equal(receipts.length,1);
  const hit=hits[0];assert.equal(hit.stateRoot,pin.stateRoot);assert.equal(hit.match,'all');
  assert.equal(hit.receiptId,receipts[0].receiptId);
  assert.equal(hit.excerpt.split('\n\n').slice(1).join('\n\n').trim(),rule.body);
  const bundle='evidence/'+rule.query+'.receipt.json';
  run('knolo','receipt','export',hit.receiptId,'--config','build/knolo-mcp.json','--out',bundle,'--redact');
  const verify=JSON.parse(run('knolo','receipt','verify',bundle,'--pack',pack));
  const cite=JSON.parse(run('knolo','receipt','cite',bundle,'--pack',pack));
  assert.equal(verify.ok,true);assert.equal(verify.receiptId,hit.receiptId);
  assert.equal(verify.stateRoot,pin.stateRoot);assert.equal(verify.byteSha256,pin.sha256);
  assert.equal(cite.bundleSha256,'sha256-'+hash(bundle));
  assert.equal(cite.pack.stateRoot,pin.stateRoot);assert.equal(cite.pack.byteSha256,pin.sha256);
  const record=read(bundle).receipt;
  assert.equal(record.query,rule.query);
  assert.equal(record.returned.length,1);
  assert.equal(record.returned[0].objectId,hit.objectId);
  retrieved.push({query:rule.query,text:hit.excerpt,receiptId:hit.receiptId});
  proofs.push({query:rule.query,objectId:hit.objectId,excerpt:hit.excerpt,verify,cite});
 }
}finally{proc.stdin.end();proc.kill();rl.close();}
assert.ok(bindRules(retrieved,rules));
const results=cases.map(c=>({name:c.name,...audit(c.input)}));
results.forEach((r,i)=>assert.equal(r.reason,cases[i].reason));
const tampered=read('evidence/historyscope.receipt.json');
tampered.receipt.queryResult.resultRoot='sha256-'+'0'.repeat(64);
write('build/tampered.json',tampered);
assert.throws(()=>run('knolo','receipt','verify','build/tampered.json','--pack',pack));
assert.throws(()=>run('knolo','receipt','cite','build/tampered.json','--pack',pack));
assert.throws(()=>bindRules([{...retrieved[0],text:retrieved[1].text},...retrieved.slice(1)],rules));
write('evidence/verification.json',{pin:{sha256:pin.sha256,stateRoot:pin.stateRoot},exportFindings:0,proofs,negativeControls:{tamperedReceiptRejected:true,tamperedCitationRejected:true,swappedRuleRejected:true},results});
console.log(JSON.stringify({ok:true,rules:proofs.length,scenarios:results.length,negativeControls:3,sha256:pin.sha256,stateRoot:pin.stateRoot},null,2));
