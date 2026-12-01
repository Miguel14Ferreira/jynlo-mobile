'use strict';
/** Sort a standings list by a field (tap again to reverse). Empty values always go last; ties keep the official order. */
const ASC_FIRST=new Set(['position','name','bestFinish']);
function sortRowsBy(rows,sort,get){
 const indexed=rows.map((row,index)=>({row,index}));
 if(!sort||(sort.key==='position'&&sort.dir==='asc'))return indexed.map(x=>x.row);
 const sign=sort.dir==='asc'?1:-1;
 return indexed.sort((a,b)=>{
  const va=get(a.row,sort.key),vb=get(b.row,sort.key);
  const ea=va==null||va==='',eb=vb==null||vb==='';
  if(ea||eb)return ea===eb?a.index-b.index:ea?1:-1;
  const c=typeof va==='string'||typeof vb==='string'?String(va).localeCompare(String(vb),'pt'):va-vb;
  return c!==0?sign*c:a.index-b.index;
 }).map(x=>x.row);
}
function nextSort(current,key){
 if(current&&current.key===key)return {key,dir:current.dir==='asc'?'desc':'asc'};
 return {key,dir:ASC_FIRST.has(key)?'asc':'desc'};
}
function winRate(wins,games){return games?Math.round((wins||0)/games*100):0;}
module.exports={sortRowsBy,nextSort,winRate};
