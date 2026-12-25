import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit,bindRules} from './audit.mjs';
import {cases} from './cases.mjs';
for(const c of cases) test(c.name,()=>assert.equal(audit(c.input).reason,c.reason));
test('same proposal differs by history',()=>{
 const [a,b]=cases.map(c=>audit(c.input));
 assert.equal(a.counts[0].after,1);
 assert.ok(b.counts[0].after>1);
 assert.equal(a.counts[0].before,10);
});
test('report contains no feasible inferred values',()=>assert.deepEqual(Object.keys(audit(cases[0].input).counts[0]).sort(),['after','before','id']));
test('rule receipt swaps and truncation fail',()=>{
 const e=[{query:'first',body:'full first'},{query:'second',body:'full second'}];
 const r=[{query:'first',text:'full first',receiptId:'1'},{query:'second',text:'full second',receiptId:'2'}];
 assert.ok(bindRules(r,e));
 assert.throws(()=>bindRules([{...r[0],text:r[1].text},r[1]],e));
 assert.throws(()=>bindRules(r.slice(0,1),e));
 assert.throws(()=>bindRules([r[0],{...r[1],receiptId:'1'}],e));
});
test('exhaustive independent closed-form oracle: all pair and complement sums 0..6',()=>{
 const cells=['A','B','C'].map(id=>({id,min:0,max:3,protected:id==='A'}));
 const scope='oracle';
 for(let total=0;total<=9;total++) for(let complement=0;complement<=6;complement++){
  const result=audit({scope,cells,historyComplete:true,history:[{scope,cells:['A','B','C'],total}],proposed:{scope,cells:['B','C'],total:complement}});
  const expected=total-complement;
  const compatible=expected>=0 && expected<=3;
  assert.equal(result.afterWorlds,compatible?Math.min(complement+1,7-complement):0);
  if(compatible) assert.equal(result.counts[0].after,1);
 }
});
test('constraint order and cell order do not change decision',()=>{
 const input=cases.at(-1).input;
 const a=audit(input),b=audit({...input,cells:[...input.cells].reverse(),history:[...input.history].reverse()});
 assert.deepEqual(a,b);
});
