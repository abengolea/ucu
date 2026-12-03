'use strict';
const claims=window.UCU_CLAIMS;
const files=window.UCU_DOWNLOADS;
const $=id=>document.getElementById(id);
function node(tag,value,css){const e=document.createElement(tag);if(value!=null)e.textContent=value;if(css)e.className=css;return e}
function date(s){if(!s)return 'Sin fecha informada';const [y,m,d]=s.slice(0,10).split('-');return [d,m,y].join('/')}
const labels={'Solucionado':'Solucionado según el autor','Rechazado':'Solución rechazada','Sin cierre del autor':'Sin cierre informado'};
const role={autor:'Autor del reclamo',representante:'Perfil representante de Sudasist',tercero:'Tercero'};
const normal=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function barChart(){
 const byYear=new Map();for(const c of claims){const y=Number(c.published.slice(0,4));byYear.set(y,(byYear.get(y)||0)+1)}
 const years=Array.from(byYear.keys());const peak=Math.max(...byYear.values());
 for(let year=Math.min(...years);year<=Math.max(...years);year++){const n=byYear.get(year)||0;const col=node('div',null,'barcol'+(n===peak?' peak':''));col.setAttribute('aria-label',year+': '+n+' fichas');const bar=node('span',null,'bar');bar.style.height=Math.max(2,95*n/peak)+'px';col.append(node('b',n),bar,node('small',year));$('bars').append(col)}
}
function quote(id,quoted){const c=claims.find(x=>x.local===id);if(![c.title,c.body,...c.comments.map(x=>x.body)].some(x=>x.includes(quoted)))throw Error('Revisar cita '+id);return '«'+quoted+'»'}
function findings(){
 const examples=[
 ['Sin cerrar el reclamo, no hay baja','En 28 fichas, Sudasist dijo que la baja no quedaba firme si el usuario no marcaba el caso como resuelto en el portal. Lo dijo el perfil de la empresa.',1,'la baja no ha sido efectiva y la misma se ha cancelado ya que no la aceptó.'],
 ['Si no cerrás, el débito sigue y sube','En 36 fichas, el mismo perfil advirtió que el cargo continuaría con aumento si no aceptaban la solución. Una de esas fichas también está entre las 28.',null,null],
 ['Casi nadie recuperó la plata','De 58 menciones de reintegro, solo cuatro autores dijeron que les devolvieron dinero. En tres, lo hizo el banco o la tarjeta, no Sudasist.',250,'Si solucionaron me hicieron el reintegro de lo que me descontaron']
 ];
 for(const info of examples){let [title,summary,id,excerpt]=info;if(!id){for(const c of claims.filter(c=>c.warning)){for(const msg of c.comments){const m=msg.body.match(/de no aceptarla,? el servicio se seguir[aá] cobrando con el aumento correspondiente/i);if(m){id=c.local;excerpt=m[0];break}}if(id)break}}
 const el=node('article',null,'finding');el.append(node('h3',title),node('p',summary));if(id){el.append(node('blockquote',quote(id,excerpt)));const button=node('button','Leer ficha UCU '+id);button.onclick=()=>openClaim(id);el.append(button)}$('patterns').append(el)}
}
function options(id,all,values,format=s=>s){const el=$(id);el.add(new Option(all,''));for(const v of values)el.add(new Option(format(v),v))}
const unique=v=>Array.from(new Set(v)).sort((a,b)=>a.localeCompare(b,'es'));
function initFilters(){options('year','Todos los años',unique(claims.map(c=>c.published.slice(0,4))).reverse());options('tag','Todos los temas',unique(claims.flatMap(c=>c.tags)));options('result','Todos los resultados',Object.keys(labels),key=>labels[key]);options('indicator','Todos los indicadores',unique(claims.flatMap(c=>c.indicators)))}
const hay=claims.map(c=>normal([c.title,c.body,...c.comments.map(x=>x.body)].join(' ')));
let page=1;const pageSize=10;
const selectIds=['year','tag','result','indicator'];
function details(c){
 const box=node('div',null,'inside');
 box.append(node('p','Publicación '+date(c.published)+' · Última modificación '+date(c.modified),'facts'),node('p','Tema principal: '+c.primary+' · Temas: '+c.tags.join(' · '),'facts'),node('p','Estado del portal: '+c.portal_status,'facts'));
 if(c.indicators.length)box.append(node('p','Indicadores: '+c.indicators.join(' · '),'facts'));
 if(c.refund && !/^sin menci/i.test(c.refund))box.append(node('p','Reintegro: '+c.refund,'facts'));
 box.append(node('h4','Relato'),node('p',c.body));
 if(c.comments.length){const notes=node('details');notes.append(node('summary','Comentarios públicos ('+c.comments.length+')'));for(const m of c.comments){const card=node('div',null,'comment');card.append(node('strong',[role[m.role]||m.role,m.verified?'Cuenta con marca de verificación':'',m.label,m.date].filter(Boolean).join(' · ')),node('p',m.body));notes.append(card)}box.append(notes)}
 const a=node('a',c.url_kind==='Ficha individual'?'Ver ficha original en tuQuejaSuma ':'Ver listado de origen en tuQuejaSuma ');a.href=c.url;a.target='_blank';a.rel='noopener noreferrer';box.append(a);if(c.url_kind!=='Ficha individual')box.append(node('p','El enlace individual contiene un posible identificador personal.','facts'));return box
}
function matched(){const query=normal($('q').value.trim()),year=$('year').value,tag=$('tag').value,result=$('result').value,ind=$('indicator').value;return claims.filter((c,i)=>(!query||(/^\d+$/.test(query)?String(c.local)===query:hay[i].includes(query)))&&(!year||c.published.startsWith(year))&&(!tag||c.tags.includes(tag))&&(!result||c.result===result)&&(!ind||c.indicators.includes(ind)))}
function render(){const arr=matched();const max=Math.max(1,Math.ceil(arr.length/pageSize));page=Math.max(1,Math.min(max,page));$('claims').replaceChildren();$('count').textContent=arr.length+' '+(arr.length===1?'ficha':'fichas')+' de '+claims.length;
 for(const c of arr.slice((page-1)*pageSize,page*pageSize)){const d=node('details',null,'claim');d.id='ficha-'+c.local;const s=node('summary');s.append(node('span','UCU '+c.local+' · '+c.published.slice(0,4),'id'),node('h3',c.title),node('span',labels[c.result],'status'));d.append(s);d.addEventListener('toggle',()=>{if(d.open&&d.children.length===1)d.append(details(c))});$('claims').append(d)}
 if(!arr.length)$('claims').append(node('p','No encontramos fichas con estos filtros.','empty'));$('prev').disabled=page===1;$('next').disabled=page===max;$('pageLabel').textContent='Página '+page+' de '+max;$('pagination').hidden=arr.length===0
}
function clear(){for(const id of ['q',...selectIds])$(id).value='';page=1}
function openClaim(id){clear();$('q').value=id;render();const d=$('ficha-'+id);d.open=true;d.scrollIntoView({block:'start'});d.querySelector('summary').focus({preventScroll:true})}
function downloadFile(f){try{const raw=atob(f.base64),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:f.mime}));const a=node('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);$('downloadStatus').textContent='Descarga iniciada: '+f.name}catch{ $('downloadStatus').textContent='No se pudo iniciar la descarga. Intentá nuevamente.'}}
function downloads(){for(const group of ['Informe jurídico','Anexo de evidencia','Base de reclamos','Control de extracción']){const found=files.filter(f=>f.group===group);if(!found.length)continue;const row=node('div',null,'file');row.append(node('strong',group));const formats=node('div',null,'formats');for(const f of found){let a;if(f.base64){a=node('button',f.ext);a.onclick=()=>downloadFile(f)}else{a=node('a',f.ext);a.href='/inv/sudasist/downloads/'+encodeURIComponent(f.name);a.target='_blank';a.rel='noopener noreferrer';if(group==='Informe jurídico'&&f.ext==='PDF'){$('heroReport').href=a.href;$('heroReport').target='_blank';$('heroReport').rel='noopener noreferrer'}}a.setAttribute('aria-label','Descargar '+group+' en '+f.ext);formats.append(a)}row.append(formats);$('downloads').append(row)}}
function annualTable(){
 for(let y=2019;y<=2026;y++){const group=claims.filter(c=>c.published.startsWith(String(y)));const row=node('tr');const heading=node('th',y);heading.scope='row';row.append(heading);for(const n of [group.length,group.filter(c=>c.initial_closure).length,group.filter(c=>c.warning).length,group.filter(c=>c.warning||c.initial_closure).length,group.filter(c=>c.refund?.startsWith('Reintegro informado por el autor')).length])row.append(node('td',n));$('annual').append(row)}
}
barChart();findings();annualTable();initFilters();render();downloads();
$('filters').onsubmit=e=>e.preventDefault();$('q').oninput=()=>{page=1;render()};for(const id of selectIds)$(id).onchange=()=>{page=1;render()};$('clear').onclick=()=>{clear();render()};for(const [id,step] of [['prev',-1],['next',1]])$(id).onclick=()=>{page+=step;render();$('count').scrollIntoView({block:'center'})};
