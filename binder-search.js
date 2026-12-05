(function(root){
'use strict';
function norm(x){return String(x||'').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
const related=[['alteplase','tpa'],['norepinephrine','noradrenaline','norepi'],['epinephrine','adrenaline'],['capillary refill','crt'],['pe','pulmonary embolism'],['levetiracetam','keppra'],['tranexamic acid','txa'],['ultrasound','pocus'],['opioid agonist therapy','oat'],['bun','blood urea nitrogen'],['acetaminophen','paracetamol'],['edema','oedema'],['hemorrhage','haemorrhage'],['hyperkalemia','hyperkalaemia'],['salbutamol','albuterol']];
const fillers=new Set(['the','of','in','a','an','and','for']);
function terms(q){
 let s=' '+norm(q)+' ',groups=[];
 for(const group of related){
  const ordered=[...group].sort((a,b)=>b.length-a.length);
  for(const a of ordered){
   if(s.includes(' '+a+' ')){
    s=s.replaceAll(' '+a+' ',' ');
    groups.push(group);
    break;
   }
  }
 }
 return [...groups,...s.trim().split(/\s+/).filter(t=>t&&!fillers.has(t)).map(t=>[t])];
}
function contains(text,word){
 if(!text||!word)return false;
 if(word.length<=3||word.includes(' ')||/\d/.test(word))return (' '+text+' ').includes(' '+word+' ');
 return text.includes(word)
}
function keys(p){return p.file||p.pdf||''}
function create(index={}){
 const compiled=new Map();
 function indexEntry(p){
  const key=keys(p);
  if(compiled.has(key))return compiled.get(key);
  const row=index[key]||[];
  const mode=row[0]||'';
  const raw=Array.isArray(row[1])?row[1]:(row[1]?[row[1]]:[]);
  const sections=raw.map((text,i)=>({text,n:norm(text),page:i+1}));
  const data={mode,sections}; compiled.set(key,data);return data;
 }
 function snippet(raw,groups){
  const lower=raw.toLowerCase(); let earliest=-1;
  for(const group of groups)for(const word of group){
   const re=new RegExp(word.length<=3?'\\b'+word+'\\b':word);
   const at=lower.search(re);if(at>=0&&(earliest<0||at<earliest))earliest=at
  }
  if(earliest<0)return '';
  let start=Math.max(0,earliest-50),end=Math.min(raw.length,start+164);
  if(start>0){const space=raw.indexOf(' ',start);if(space>=start&&space<earliest)start=space+1}
  if(end<raw.length){const space=raw.lastIndexOf(' ',end);if(space>earliest)end=space}
  return (start?'…':'')+raw.slice(start,end)+(end<raw.length?'…':'')
 }
 function match(p,query){
  const phrase=norm(query); if(!phrase)return null;
  const wanted=terms(query); if(!wanted.length)return null;
  const label=norm(p.title);
  const metadata=norm([p.title,p.collection,...(p.tags||[]),...(p.categories||[])].join(' '));
  const intro=indexEntry(p);
  const candidates=intro.sections.length?intro.sections:[{text:'',n:'',page:1}];
  let best=null;
  for(const s of candidates){
   const metaHits=wanted.map(g=>g.some(k=>contains(metadata,k)));
   const bodyHits=wanted.map(g=>g.some(k=>contains(s.n,k)));
   if(wanted.some((_,i)=>!metaHits[i]&&!bodyHits[i]))continue;
   const inBody=bodyHits.some(Boolean);
   const score=(contains(label,phrase)?75:0)+(contains(metadata,phrase)?35:0)+(contains(s.n,phrase)?21:0)+metaHits.filter(Boolean).length*9+bodyHits.filter(Boolean).length*4;
   if(!best||score>best.score)best={score,snippet:inBody?snippet(s.text,wanted):'',pdfPage:intro.mode==='pdf'?s.page:null,mode:intro.mode};
  }
  return best
 }
 return {match};
}
root.BinderKeywordSearch={create,norm};
if(typeof module!=='undefined')module.exports=root.BinderKeywordSearch;
})(typeof window==='undefined'?globalThis:window);
