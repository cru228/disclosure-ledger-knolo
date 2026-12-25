export const MAX_WORLDS = 250_000;
const reject = reason => ({decision:'HOLD', reason});
const integer = n => Number.isSafeInteger(n) && n >= 0;
export function audit(input) {
  if (!input || input.historyComplete !== true || typeof input.scope !== 'string' || !input.scope.trim())
    return reject('INCOMPLETE_HISTORY_OR_SCOPE');
  const {cells, history, proposed, scope} = input;
  if (!Array.isArray(cells) || cells.length < 1 || cells.length > 8 || !Array.isArray(history) || history.length > 100)
    return reject('INVALID_MODEL');
  const ids = cells.map(c=>c?.id);
  if (new Set(ids).size !== ids.length || cells.some(c=>!c || typeof c.id !== 'string' || !c.id ||
    !integer(c.min) || !integer(c.max) || c.max < c.min || c.max > 1_000_000 || typeof c.protected !== 'boolean') ||
    !cells.some(c=>c.protected)) return reject('INVALID_MODEL');
  let worlds = 1;
  for (const c of cells) {
    worlds *= c.max-c.min+1;
    if (worlds > MAX_WORLDS) return reject('SEARCH_BOUND_EXCEEDED');
  }
  const constraints = [...history, proposed];
  if (constraints.some(r=>!r || r.scope!==scope)) return reject('SCOPE_MISMATCH');
  if (constraints.some(r=>!Array.isArray(r.cells) || r.cells.length === 0 || new Set(r.cells).size!==r.cells.length ||
    r.cells.some(id=>!ids.includes(id)) || !integer(r.total))) return reject('INVALID_CONSTRAINT');
  const compiled = constraints.map(r=>({indexes:r.cells.map(id=>ids.indexOf(id)),total:r.total}));
  const protectedIndexes = cells.flatMap((c,i)=>c.protected?[i]:[]);
  const before = protectedIndexes.map(()=>new Set()), after = protectedIndexes.map(()=>new Set());
  let beforeWorlds = 0, afterWorlds = 0;
  const values = new Array(cells.length);
  const matches = r => r.indexes.reduce((s,i)=>s+values[i],0)===r.total;
  function visit(i) {
    if(i<cells.length) {
      for(let v=cells[i].min;v<=cells[i].max;v++){values[i]=v; visit(i+1);}
      return;
    }
    if(!compiled.slice(0,-1).every(matches)) return;
    beforeWorlds++;
    protectedIndexes.forEach((j,k)=>before[k].add(values[j]));
    if(!matches(compiled.at(-1))) return;
    afterWorlds++;
    protectedIndexes.forEach((j,k)=>after[k].add(values[j]));
  }
  visit(0);
  const counts = protectedIndexes.map((j,k)=>({id:ids[j],before:before[k].size,after:after[k].size}));
  const summary={beforeWorlds,afterWorlds,counts};
  if(!beforeWorlds || !afterWorlds) return {...reject('INCONSISTENT_CONSTRAINTS'),...summary};
  if(counts.some(c=>c.before===1)) return {...reject('ALREADY_DETERMINED'),...summary};
  if(counts.some(c=>c.after===1)) return {...reject('NEW_EXACT_DETERMINATION'),...summary};
  return {decision:'NO_EXACT_DETERMINATION_DETECTED',reason:'BOUNDED_MODEL_ONLY',...summary};
}
export function bindRules(retrieved, expected) {
  if (!Array.isArray(retrieved) || retrieved.length !== expected.length) throw new Error('RULE_COVERAGE');
  const used=new Set();
  for(const rule of expected) {
    const matches=retrieved.filter(r=>r.query===rule.query && r.text.includes(rule.body));
    if(matches.length!==1 || !matches[0].receiptId || used.has(matches[0].receiptId)) throw new Error('RULE_BINDING');
    used.add(matches[0].receiptId);
  }
  return true;
}
