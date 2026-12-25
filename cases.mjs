const scope='fictional-department-quarter-A';
const row=(cells,total,overrides={})=>({scope,cells,total,...overrides});
const cells=['A','B','C','D'].map(id=>({id,min:0,max:9,protected:id==='A'}));
const base={scope,cells,historyComplete:true};
const scenario=(name,history,proposed,reason,extra={})=>({name,input:{...base,history,proposed,...extra},reason});
export const cases=[
 scenario('Complement exposes a protected cell',[row(['A','B','C'],12)],row(['B','C'],8),'NEW_EXACT_DETERMINATION'),
 scenario('Same proposed aggregate without prior release',[],row(['B','C'],8),'BOUNDED_MODEL_ONLY'),
 scenario('Combined reports still leave alternatives',[row(['A','B','C'],12)],row(['B'],4),'BOUNDED_MODEL_ONLY'),
 scenario('Already determined before release',[row(['A'],4)],row(['B','C'],8),'ALREADY_DETERMINED'),
 scenario('Conflicting totals',[row(['B','C'],8)],row(['B','C'],9),'INCONSISTENT_CONSTRAINTS'),
 scenario('Incomplete history',[],row(['B','C'],8),'INCOMPLETE_HISTORY_OR_SCOPE',{historyComplete:false}),
 scenario('Wrong population',[],row(['B','C'],8,{scope:'other'}),'SCOPE_MISMATCH'),
 scenario('Duplicate member',[],row(['B','B'],8),'INVALID_CONSTRAINT'),
 scenario('Finite bounds can determine a cell',[],row(['A','B'],0),'NEW_EXACT_DETERMINATION'),
 scenario('Unbounded cost is refused',[],row(['B','C'],8),'SEARCH_BOUND_EXCEEDED',{cells:cells.map(c=>({...c,max:500}))}),
 scenario('Two previous overlap reports',[row(['A','B'],7),row(['B','C'],8)],row(['A','C'],9),'NEW_EXACT_DETERMINATION')
];
