const fs=require('fs');
const acorn=require('/opt/npm-tools/node_modules/acorn');
const src=fs.readFileSync(process.argv[2],'utf8');
const mode=process.argv[3]||'both';           // 'dups' | 'dead' | 'both'
// bloques <script> sin atributos src
const blocks=[];const re=/<script>([\s\S]*?)<\/script>/g;let m;
while((m=re.exec(src))!==null){blocks.push({start:m.index+8,end:m.index+8+m[1].length,code:m[1]});}
const removed={dups:[],dead:[]};
let out=src;
// trabajamos de atrás hacia adelante para no desplazar posiciones
const cuts=[];
blocks.forEach(function(bk,bi){
  let ast;
  try{ast=acorn.parse(bk.code,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true,allowHashBang:true});}
  catch(e){console.error('bloque '+bi+' no se pudo analizar: '+e.message);return;}
  const decls=ast.body.filter(n=>n.type==='FunctionDeclaration'&&n.id);
  const byName={};decls.forEach(d=>{(byName[d.id.name]=byName[d.id.name]||[]).push(d);});
  if(mode!=='dead'){
    Object.keys(byName).forEach(name=>{
      const list=byName[name];
      if(list.length>1){
        list.slice(0,-1).forEach(d=>{cuts.push({s:bk.start+d.start,e:bk.start+d.end,name:name,kind:'dups'});});
      }
    });
  }
});
if(mode!=='dups'){
  // nombres que aparecen una sola vez en todo el HTML (solo su declaración)
  blocks.forEach(function(bk){
    let ast;try{ast=acorn.parse(bk.code,{ecmaVersion:'latest',sourceType:'script',allowReturnOutsideFunction:true});}catch(e){return;}
    const removedDup=new Set(cuts.filter(c=>c.kind==='dups'&&c.s>=bk.start&&c.e<=bk.end).map(c=>c.name));
    ast.body.filter(n=>n.type==='FunctionDeclaration'&&n.id).forEach(function(d){
      const name=d.id.name;
      // después de quitar duplicados, la declaración que queda es la última
      const occ=(src.match(new RegExp('(?<![\\w$.])'+name.replace(/\$/g,'\\$')+'(?![\\w$])','g'))||[]).length;
      const decl=(src.slice(bk.start+d.start,bk.start+d.end).match(new RegExp('(?<![\\w$.])'+name.replace(/\$/g,'\\$')+'(?![\\w$])','g'))||[]).length;
      const earlierDupRemoved=cuts.filter(c=>c.kind==='dups'&&c.name===name&&c.s>=bk.start&&c.e<=bk.end).reduce((a,c)=>a+(src.slice(c.s,c.e).match(new RegExp('(?<![\\w$.])'+name.replace(/\$/g,'\\$')+'(?![\\w$])','g'))||[]).length,0);
      if(occ-earlierDupRemoved-decl===0 && decl===1 && occ-earlierDupRemoved===1){
        cuts.push({s:bk.start+d.start,e:bk.start+d.end,name:name,kind:'dead'});
      }
    });
  });
}
// aplicar recortes de atrás hacia adelante, sin solapes
cuts.sort((a,b)=>b.s-a.s);
let last=Infinity;
for(const c of cuts){
  if(c.e>last)continue;
  out=out.slice(0,c.s)+'/* eliminado: '+c.kind+' '+c.name+' */'+out.slice(c.e);
  last=c.s;
  removed[c.kind].push(c.name);
}
fs.writeFileSync(process.argv[4],out,'utf8');
console.log('duplicados quitados:',removed.dups.length,' muertas quitadas:',removed.dead.length);
console.log('ejemplo duplicados:',[...new Set(removed.dups)].slice(0,12).join(', '));
console.log('ejemplo muertas:',[...new Set(removed.dead)].slice(0,12).join(', '));
