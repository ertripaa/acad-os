/* ACAD//OS v1.3 · app.js · lógica de la aplicación (sin GitHub, sin push) */
let DRST='○ DESCONECTADO';
window.AKAD={
 exportText:()=>buildBackupText(),
 importText:t=>importBackupText(t),
 localUpdatedAt:()=>(S&&S.updatedAt)||0,
 isUnlocked:()=>!CFG.enc||!!MPASS,
 setStatus:t=>{DRST=t;const b=document.getElementById('btnDrive');if(b)b.textContent='[ DRIVE: '+t+' ]';const e=document.getElementById('drSt');if(e)e.textContent=t;}
};
if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{});});}

const $=id=>document.getElementById(id);
const DK='acad_os_data',CK='acad_os_cfg';
const TC={Examen:'#FF2A55',Entrega:'#B4FF00',Práctica:'#FFB020',Repaso:'#00E5FF'};
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const addD=n=>{const d=new Date();d.setDate(d.getDate()+n);return ymd(d);};
const fmt=ds=>ds.slice(8)+'/'+ds.slice(5,7);
const due=e=>new Date(`${e.date}T${e.time||'23:59'}`).getTime();
const hrs=e=>(due(e)-Date.now())/36e5;
const col=e=>e.color||TC[e.type]||'#B4FF00';
const isEx=e=>e.type!=='Repaso'&&!e.ok;
const normUrl=u=>{u=String(u).trim();return /^https?:\/\//i.test(u)?u:'https://'+u;};

function seed(){
 return{updatedAt:0,done:{},...seedX(),
 events:[
  {id:uid(),title:'Entrega práctica 2',subject:'Cálculo I',type:'Entrega',date:addD(1),time:'23:59',color:'#B4FF00'},
  {id:uid(),title:'Repaso integrales',subject:'Cálculo I',type:'Repaso',date:addD(2),time:'18:00',color:'#00E5FF'},
  {id:uid(),title:'Parcial 2',subject:'Cálculo I',type:'Examen',date:addD(4),time:'10:00',color:'#FF2A55'},
  {id:uid(),title:'Proyecto final',subject:'Programación',type:'Entrega',date:addD(9),time:'',color:'#B4FF00'},
  {id:uid(),title:'Examen teórico',subject:'Programación',type:'Examen',date:addD(16),time:'09:30',color:'#FF2A55'}],
 subjects:seedSub(),
 tasks:[{id:uid(),text:'Revisar apuntes del tema 4',crit:false},{id:uid(),text:'Subir borrador del informe',crit:false}],
 links:[{n:'MOODLE',u:'https://moodle.org'},{n:'GITHUB',u:'https://github.com'},{n:'CHATGPT',u:'https://chatgpt.com'},{n:'GMAIL',u:'https://mail.google.com'}]};
}

let S,CFG={},lastPct=null,calRef=new Date(),openSim=new Set();
let BOOT_EMPTY=false;
try{S=JSON.parse(localStorage.getItem(DK));}catch(_){}
if(!S||!S.events){S=seed();BOOT_EMPTY=true;}
normS();
function normS(){
 if(!S.notes||!S.habits||!S.hlog||!S.schedule){const SD=seed();['notes','habits','hlog','schedule'].forEach(k=>{if(!S[k])S[k]=SD[k];});}
 S.subjects=(S.subjects||[]).map(upgSub);S.tasks=S.tasks||[];S.links=S.links||[];S.done=S.done||{};
 S.events.forEach(e=>{if(e.type==='Recordatorio')e.type='Repaso';});
 S.habits.forEach(h=>{if(!h.createdAt)h.createdAt='2000-01-01';});S.tc=S.tc||Object.assign({},TC);S.prio=S.prio||'subj';S.mdel=S.mdel||[];S.ct=S.ct||[];S.dt=S.dt||'Examen';
}
try{CFG=JSON.parse(localStorage.getItem(CK))||{};}catch(_){}
calRef.setDate(1);
const cfgOut=()=>{const c=JSON.parse(JSON.stringify(CFG));delete c.token;if(c.enc){if(c.ai)delete c.ai.key;if(c.moodle)delete c.moodle.url;}return c;};
const saveCfg=()=>{localStorage.setItem(CK,JSON.stringify(cfgOut()));bak();};
function persistLocal(){localStorage.setItem(DK,JSON.stringify(S));bak();}
/* Limpieza de huérfanos. OJO: S.mdel NO se poda, son lápidas que impiden reimportar de Moodle lo que el usuario borró. */
function gc(){
 const evIds=new Set(S.events.map(e=>e.id)),taskIds=new Set(S.tasks.map(t=>t.id)),clsIds=new Set(S.schedule.map(c=>c.id)),habIds=new Set(S.habits.map(h=>h.id)),today=ymd(new Date()),old=addD(-3650);
 const done={};Object.entries(S.done||{}).forEach(([k,v])=>{const id=k.slice(2);if(v&&((k.startsWith('e:')&&evIds.has(id))||(k.startsWith('t:')&&taskIds.has(id))))done[k]=true;});
 const hlog={};Object.entries(S.hlog||{}).forEach(([d,m])=>{if(d<old)return;const o={};Object.entries(m||{}).forEach(([h,v])=>{if(v&&habIds.has(h))o[h]=true;});if(Object.keys(o).length)hlog[d]=o;});
 S.done=done;S.hlog=hlog;
}
function save(){S.updatedAt=Date.now();localStorage.setItem(DK,JSON.stringify(S));bak();if(window.AkadDrive)AkadDrive.schedulePush();}
const subj=id=>S.subjects.find(s=>s.id===id);

const modal=h=>{$('modalBox').innerHTML=h;$('modal').classList.replace('hidden','flex');applyLang();};
let LISTEN=null;
const closeModal=()=>{LISTEN=null;editId=null;$('modal').classList.replace('flex','hidden');};
let tT;
function toast(m){const t=$('toast');t.textContent=m;t.classList.remove('hidden');clearTimeout(tT);tT=setTimeout(()=>t.classList.add('hidden'),3200);}

function showTab(t){
 document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
 ['mando','cal','notas','horario'].forEach(k=>$('v-'+k).classList.toggle('hidden',k!==t));
}

function focusItems(){
 const A=S.events.filter(e=>isEx(e)&&hrs(e)>=0&&hrs(e)<48).map(e=>({key:'e:'+e.id,text:`${e.type} · ${e.title}`,sub:e.subject||'—',crit:true}));
 const M=S.tasks.map(t=>({key:'t:'+t.id,id:t.id,text:t.text,sub:'MANUAL',crit:!!t.crit,manual:true}));
 return [...A,...M].map(i=>({...i,done:!!S.done[i.key]})).sort((a,b)=>(a.done-b.done)||(b.crit-a.crit));
}

function renderMando(){
 const cc=h=>h<48?'#FF2A55':h<=120?'#B4FF00':'#00E5FF';
 const R=S.events.filter(e=>isEx(e)&&due(e)>=Date.now()).sort((a,b)=>(b.rec?1:0)-(a.rec?1:0)||due(a)-due(b)).slice(0,3);
 $('radar').innerHTML=R.length?R.map(e=>{const h=hrs(e),c=cc(h);return `<div class="bg-bg p-3 border border-line" style="border-left:4px solid ${c}"><div class="flex justify-between gap-2 text-sm"><span style="color:${c}">■ ${e.rec?'[ RECUP ] ':''}${h<48?'URGENTE':h<=120?'PRÓXIMA':'PLANIFICAR'}</span><span class="text-mute">${h<48?'EN '+Math.max(1,Math.round(h))+' H':'EN '+Math.floor(h/24)+' DÍAS'}</span></div><div class="font-bold mt-1 break-words">${esc(e.title)}</div><div class="text-mute text-sm">${esc(e.subject||'—')} · ${esc(e.type.toUpperCase())} · ${fmt(e.date)}${e.time?' '+e.time:''}</div>${linkBtn(e)}</div>`;}).join(''):'<div class="text-mute">> SIN ENTREGAS NI EXÁMENES PRÓXIMOS</div>';
 const F=focusItems(),dn=F.filter(i=>i.done).length,pct=F.length?Math.round(dn/F.length*100):0,sg=Math.round(pct/10);
 $('progress').innerHTML=`<div class="text-acid font-bold">[${'■'.repeat(sg)}${'□'.repeat(10-sg)}] ${pct}%</div><div class="text-mute text-sm">${dn}/${F.length} COMPLETADAS</div>`;
 if(lastPct!==null){if(lastPct<50&&pct>=50&&pct<100)toast('>> 50% DEL FOCO · SIGUE ASÍ');if(lastPct<100&&pct===100)toast('>> FOCO 100% · SISTEMA AL DÍA');}
 lastPct=pct;
 $('focus').innerHTML=F.length?F.map(i=>`<li class="flex items-start gap-3 p-3 border border-line bg-bg ${i.done?'opacity-60':''}"><button class="btn btn-sm" data-tog="${i.key}">${i.done?'■':'□'}</button><div class="flex-1 min-w-0 break-words ${i.done?'line-through text-mute':''}">${i.crit?'<span class="text-neon font-bold">[ CRÍTICO ]</span> ':''}${esc(i.text)}<div class="text-mute text-sm">${esc(i.sub)}</div></div>${i.manual?`<button class="btn btn-sm btn-x" data-deltask="${i.id}">[ x ]</button>`:''}</li>`).join(''):'<li class="text-mute">> FOCO LIBRE · NADA CRÍTICO HOY</li>';
}

const TL={Examen:'EXAMEN',Entrega:'TAREA / ENTREGA',Práctica:'PRÁCTICA',Repaso:'REPASO'};
const p2=n=>String(n).padStart(2,'0');
const dLeft=e=>{const t=new Date();t.setHours(0,0,0,0);return Math.round((new Date(e.date+'T00:00')-t)/864e5);};
let selDay=ymd(new Date());
let dayDate=null;
const PRE_ACC=[['VERDE LIMA','#B4FF00'],['CIAN NEÓN','#00E5FF'],['ÁMBAR','#F59E0B'],['ROJO TERMINAL','#FF2A55'],['VIOLETA CYBER','#A855F7']];
const SWC=['#B4FF00','#FF2A55','#00E5FF','#FFB020','#B26BFF','#E6E6E6'];
const HOLC={};
function holMap(y){
 if(HOLC[y])return HOLC[y];
 const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mo=Math.floor((h+l-7*m+114)/31),dy=((h+l-7*m+114)%31)+1;
 const E=new Date(y,mo-1,dy),sh=n=>{const x=new Date(E);x.setDate(x.getDate()+n);return ymd(x);},M={};
 [['01-01','Año Nuevo'],['01-06','Reyes'],['01-20','San Sebastián (Patrón de Conil)'],['02-28','Día de Andalucía'],['05-01','Día del Trabajo'],['08-15','Asunción de la Virgen'],['09-08','Ntra. Sra. de las Virtudes (Patrona de Conil)'],['10-12','Fiesta Nacional'],['11-01','Todos los Santos'],['12-06','Día de la Constitución'],['12-08','Inmaculada Concepción'],['12-25','Navidad']].forEach(([md,n])=>{M[y+'-'+md]=n;});
 M[sh(-3)]='Jueves Santo';M[sh(-2)]='Viernes Santo';
 return HOLC[y]=M;
}
const holName=ds=>holMap(+ds.slice(0,4))[ds]||'';
const EN={'CENTRO DE MANDO':'COMMAND CENTER','MANDO':'COMMAND','CALENDARIO & AGENDA':'CALENDAR & AGENDA','AGENDA':'AGENDA','ASIGNATURAS & NOTAS':'SUBJECTS & GRADES','NOTAS':'GRADES','HORARIO':'TIMETABLE','[ >_ NOTAS ]':'[ >_ NOTES ]','[ AJUSTES ]':'[ SETTINGS ]','// AJUSTES':'// SETTINGS','// RADAR DE ENTREGAS':'// DEADLINE RADAR','// FOCO DIARIO':'// DAILY FOCUS','// PRÓXIMOS EVENTOS':'// UPCOMING EVENTS','// ASIGNATURAS & NOTAS':'// SUBJECTS & GRADES','// HORARIO SEMANAL':'// WEEKLY TIMETABLE','[ + AÑADIR ]':'[ + ADD ]','[ + AÑADIR EVENTO ]':'[ + ADD EVENT ]','[ + NUEVO EVENTO ]':'[ + NEW EVENT ]','[ + CLASE ]':'[ + CLASS ]','[ + TEMA ]':'[ + TOPIC ]','[ + CRITERIO ]':'[ + CRITERION ]','[ + NOTA ]':'[ + GRADE ]','[ + APARTADO ]':'[ + ITEM ]','[ SIMULADOR ]':'[ SIMULATOR ]','[ PROGRAMAR HOY EN MÓVIL ]':'[ SCHEDULE TODAY ON PHONE ]','[ AUTO-AVISO CLASES: OFF ]':'[ AUTO-ALERT CLASSES: OFF ]','[ AUTO-AVISO CLASES: ON ]':'[ AUTO-ALERT CLASSES: ON ]','[ ■ HECHO ]':'[ ■ DONE ]','[ HOY ]':'[ TODAY ]','[ REASIGNAR ]':'[ REMAP ]','[ RESTAURAR ]':'[ RESET KEYS ]','[ SYNC AHORA ]':'[ SYNC NOW ]','[ GUARDAR SYNC ]':'[ SAVE SYNC ]','[ GUARDAR CANAL ]':'[ SAVE CHANNEL ]','[ EXPORTAR JSON ]':'[ EXPORT JSON ]','[ TEST PUSH ]':'[ TEST PUSH ]','[ FESTIVO ]':'[ HOLIDAY ]','[ FESTIVOS: ON ]':'[ HOLIDAYS: ON ]','[ FESTIVOS: OFF ]':'[ HOLIDAYS: OFF ]','[ COMPACTO ]':'[ COMPACT ]','[ AMPLIO ]':'[ WIDE ]','> ATAJOS DE TECLADO':'> KEYBINDS','> IDIOMA':'> LANGUAGE','> APARIENCIA':'> APPEARANCE','> NOTIFICACIONES PUSH (ntfy.sh)':'> PUSH NOTIFICATIONS (ntfy.sh)','> SINCRONIZACIÓN (GitHub Gist)':'> SYNC (GitHub Gist)','// FECHA SELECCIONADA':'// SELECTED DATE','// NUEVO EVENTO EN ESTE DÍA':'// NEW EVENT ON THIS DAY','> TÍTULO':'> TITLE','> ASIGNATURA':'> SUBJECT','> TIPO':'> TYPE','> HORA':'> TIME','> AVISO PUSH':'> PUSH ALERT','> COLOR':'> COLOR','LUN':'MON','MAR':'TUE','MIÉ':'WED','JUE':'THU','VIE':'FRI','SÁB':'SAT','DOM':'SUN'};
function applyLang(){
 const en=CFG.lang==='en',w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
 document.documentElement.lang=en?'en':'es';
 let n;
 while(n=w.nextNode()){
  if(/^(SCRIPT|STYLE|TEXTAREA|OPTION)$/.test(n.parentNode.nodeName))continue;
  if(n.__es===undefined)n.__es=n.nodeValue;
  const t=n.__es.trim();
  n.nodeValue=en&&EN[t]?n.__es.replace(t,EN[t]):n.__es;
 }
}
function applyAccent(){document.documentElement.style.setProperty('--accent',CFG.accent||'#B4FF00');}
function applyFs(){document.documentElement.style.setProperty('--fs',({compact:'15px',normal:'16px',wide:'18px'})[CFG.fs||'normal']);}
function renderCal(){
 $('calTitle').textContent=calRef.toLocaleDateString(CFG.lang==='en'?'en-GB':'es-ES',{month:'long',year:'numeric'}).toUpperCase();
 const y=calRef.getFullYear(),m=calRef.getMonth(),today=ymd(new Date()),hol=CFG.hol!==false;
 const by={};S.events.filter(e=>!e.ok).forEach(e=>(by[e.date]=by[e.date]||[]).push(e));
 const off=(new Date(y,m,1).getDay()+6)%7,days=new Date(y,m+1,0).getDate();
 let g=['LUN','MAR','MIÉ','JUE','VIE','SÁB','DOM'].map(d=>`<div class="bg-panel text-mute text-sm text-center py-2">${d}</div>`).join('');
 g+='<div class="bg-bg"></div>'.repeat(off);
 for(let d=1;d<=days;d++){
  const ds=ymd(new Date(y,m,d)),L=(by[ds]||[]).sort((a,b)=>due(a)-due(b)),t=ds===today,hn=hol?holName(ds):'',sl=ds===selDay;
  g+=`<div data-day="${ds}" class="bg-bg min-h-[84px] md:min-h-[108px] min-w-0 overflow-hidden p-1 md:p-1.5 cursor-pointer hover:bg-[#1B2028]" style="${sl?'box-shadow:inset 0 0 0 1px var(--accent)':''}"><div class="text-sm ${hn?'text-ice font-bold':t?'text-acid font-bold':'text-mute'}">${d}</div>${hn?`<div class="truncate text-sm text-ice" title="${esc(hn)}">[ FESTIVO ]</div>`:''}${L.some(e=>e.src==='moodle')?'<div class="hidden md:block truncate text-xs text-mute">[ MOODLE ]</div>':''}${L.slice(0,2).map(e=>`<div class="hidden md:block truncate text-sm px-1 mb-0.5" style="background:${col(e)}33;border-left:3px solid ${col(e)}">${esc(e.title)}</div>`).join('')}<div class="md:hidden flex flex-wrap gap-1">${L.slice(0,4).map(e=>`<span class="inline-block w-2 h-2" style="background:${col(e)}"></span>`).join('')}</div></div>`;
 }
 $('calGrid').innerHTML=g;
 const U=S.events.filter(e=>!e.ok&&due(e)>=Date.now()).sort((a,b)=>due(a)-due(b));
 $('evList').innerHTML=U.length?U.map(evRow).join(''):'<div class="text-mute">> NO HAY EVENTOS PRÓXIMOS</div>';
}
function evRow(e){
 const c=col(e),dd=dLeft(e),cd=dd<=0?'HOY':dd===1?'MAÑANA':`EN ${dd} DÍAS`
 return `<div class="bg-bg border border-line p-3" style="border-left:4px solid ${c}" data-ev="${e.id}"><div class="flex flex-wrap justify-between gap-2 text-sm"><span class="font-bold" style="color:${c}">■ ${esc(TL[e.type]||e.type)} · ${cd}</span><span class="text-mute">${fmt(e.date)}${e.time?' · '+e.time:''}</span></div><div class="font-bold mt-1 break-words">${e.src==='moodle'?'<span class="text-xs text-mute">[ MOODLE ]</span> ':''}${esc(e.title)}</div><div class="text-mute text-sm break-words">${esc(e.subject||'GENERAL')}${e.rec?' · <span class="text-xs font-bold" style="color:#F59E0B">[ RECUP ]</span>':''}</div><div class="flex flex-wrap gap-2 mt-3"><button class="btn btn-sm" data-act="done">[ ■ HECHO ]</button><button class="btn btn-sm btn-x" data-act="delEv">[ x ]</button></div></div>`;
}
function rowAct(e){
 const b=e.target.closest('[data-act]');if(!b)return;
 const ev=S.events.find(x=>x.id===b.closest('[data-ev]').dataset.ev),a=b.dataset.act;if(!ev)return;
 if(a==='done')markDone(ev);
 else if(a==='delEv'){if(!confirm('¿Eliminar evento?'))return;delEvt(ev);}
 save();renderAll();
}
function formVals(id){const f=$(id);if(!f)return null;const o={};f.querySelectorAll('[name]').forEach(el=>{o[el.name]=el.type==='checkbox'?el.checked:el.value;});return o;}
function applyVals(id,o){const f=$(id);if(!f||!o)return;f.querySelectorAll('[name]').forEach(el=>{if(!(el.name in o))return;if(el.type==='checkbox')el.checked=!!o[el.name];else el.value=o[el.name];});}
function openDay(ds,keep){
 dayDate=ds;selDay=ds;renderCal();
 const hn=CFG.hol!==false?holName(ds):'',en=CFG.lang==='en';
 const head=new Date(ds+'T00:00').toLocaleDateString(en?'en-GB':'es-ES',{day:'numeric',month:'short',year:'numeric'}).toUpperCase();
 const L=S.events.filter(e=>e.date===ds).sort((a,b)=>due(a)-due(b));
 const subs='<option value="">GENERAL</option>'+S.subjects.map(s=>`<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
 modal(`<div class="p-5 space-y-5">
 <div class="flex justify-between items-start gap-3"><div class="min-w-0"><div class="text-mute text-sm">// FECHA SELECCIONADA</div><h3 class="font-bold text-acid text-lg break-words">${head}</h3>${hn?`<div class="text-ice text-sm break-words">[ FESTIVO ] ${esc(hn)}</div>`:''}</div><button class="btn btn-sm btn-x" data-close>[ x ]</button></div>
 <div class="space-y-3">${L.length?L.map(e=>`<div class="bg-bg border border-line p-3" style="border-left:4px solid ${col(e)}" data-dev="${e.id}"><div class="flex flex-wrap justify-between gap-2"><span class="font-bold break-words min-w-0">${esc(e.title)}</span><span class="text-mute text-sm">${esc(TL[e.type]||e.type)}${e.time?' · '+e.time:''}</span></div>${e.link?`<div class="text-xs text-mute break-words">↳ VINCULADO A: ${esc((S.events.find(x=>x.id===e.link)||{}).title||'—')}</div>`:''}<div class="flex flex-wrap gap-2 mt-2">${linkBtn(e)}<button class="btn btn-sm" data-dact="edit">[ EDITAR ]</button><button class="btn btn-sm" data-dact="done">[ ■ HECHO ]</button><button class="btn btn-sm btn-x" data-dact="del">[ x ]</button></div></div>`).join(''):'<div class="text-mute">> SIN EVENTOS ESTE DÍA</div>'}</div>
 <form id="dayF" class="border-t border-line pt-4 space-y-3">
  <div class="font-bold text-acid">${editId?'// EDITAR EVENTO':'// NUEVO EVENTO EN ESTE DÍA'}</div>
  <label class="block"><span class="text-mute text-sm">> TÍTULO</span><input class="inp" name="title" required placeholder="Examen tema 2"></label>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
   <label class="block"><span class="text-mute text-sm">> ASIGNATURA</span><select class="inp" name="subject" id="dayS">${subs}</select></label>
   <label class="block"><span class="text-mute text-sm">> TIPO</span><select class="inp" name="type" id="dayT">${typeOpts(S.dt||'Examen')}</select></label>
   <label class="block"><span class="text-mute text-sm">> FECHA</span><input class="inp" type="date" name="date" value="${ds}"></label><label class="block"><span class="text-mute text-sm">> HORA</span><input class="inp" type="time" name="time"></label>
  </div>
  <div class="flex flex-wrap gap-2 items-center"><span class="text-mute text-sm">> COLOR</span>${SWC.map(c=>`<button type="button" class="sw" data-sw="${c}" style="background:${c}"></button>`).join('')}<input type="hidden" id="dayC" name="color" value="${colorFor('',S.dt||'Examen')}"><button type="button" class="btn btn-sm" data-cp="day"><span class="cpchip inline-block w-3 h-3" style="background:${colorFor('',S.dt||'Examen')}"></span>[ COLOR ]</button></div>
  <div class="flex flex-wrap gap-2 items-end"><input class="inp" id="ntName" placeholder="> nuevo tipo de actividad" style="flex:1 1 10rem"><button type="button" class="btn btn-sm" data-nt="1">[ + TIPO ]</button></div><div class="flex flex-wrap gap-3 items-end"><label class="flex items-center gap-2 text-sm"><input type="checkbox" name="rec">[ RECUPERACIÓN ]</label><label class="block flex-1 min-w-[12rem]"><span class="text-mute text-sm">> VINCULAR A</span><select class="inp" name="link"><option value="">— ninguno —</option>${S.events.filter(x=>!x.ok&&!x.rec&&x.type!=='Repaso').map(x=>`<option value="${x.id}">${esc(x.subject||'GENERAL')} · ${esc(x.title)} · ${fmt(x.date)}</option>`).join('')}</select></label></div><div class="flex justify-end gap-2">${editId?'<button type="button" class="btn btn-sm" data-dact="cancel">[ CANCELAR ]</button>':''}<button class="btn btn-pri" type="submit">${editId?'[ GUARDAR CAMBIOS ]':'[ + AÑADIR EVENTO ]'}</button></div>
 </form></div>`);
 $('dayS').onchange=$('dayT').onchange=()=>{$('dayC').value=colorFor($('dayS').value,$('dayT').value);paintCP();};
 if(keep){applyVals('dayF',keep);paintCP();}
 $('dayF').onsubmit=x=>{x.preventDefault();const f=new FormData($('dayF'));
  const d={title:f.get('title').trim(),subject:f.get('subject'),type:f.get('type'),date:f.get('date')||ds,time:f.get('time')||'',color:f.get('color'),rec:!!f.get('rec'),link:f.get('link')||''};if(editId){const ex=S.events.find(x=>x.id===editId);if(ex)Object.assign(ex,d);editId=null;}else S.events.push(Object.assign({id:uid(),ok:false},d));
  save();toast('> EVENTO GUARDADO');renderAll();openDay(d.date);
 };
}
let MDST='○ SIN SINCRONIZAR';
function mdState(t){MDST=t;const el=$('mdSt');if(el)el.textContent=t;}
function typC(t){const x=(S.ct||[]).find(y=>y.n===t);return (S.tc&&S.tc[t])||TC[t]||(x&&x.c)||'#B4FF00';}
function colorFor(sub,type){const sj=S.subjects.find(x=>x.name===sub),a=sj&&sj.color,b=typC(type);return S.prio==='type'?b:(a||b);}
function delEvt(ev){if(ev.uid){S.mdel=S.mdel||[];S.mdel.push(ev.uid);}S.events=S.events.filter(x=>x!==ev);gc();}
function readMap(){const ks=[...document.querySelectorAll('[data-mdk]')],ss=[...document.querySelectorAll('[data-mds]')];return ks.map((el,i)=>({k:el.value.trim(),s:ss[i]?ss[i].value:''}));}
const PRIVTOK=/[?&](authtoken|token)=/i;
async function fetchIcs(url,allowProxy=true){
 const get=async u=>{const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),6000);try{const r=await fetch(u,{signal:ctl.signal});if(!r.ok)throw new Error('HTTP '+r.status);const t=await r.text();if(!/BEGIN:VCALENDAR/.test(t))throw new Error('ICS no válido');return t;}finally{clearTimeout(tm);}};
 let err=new Error('red');
 try{return await get(url);}catch(x){err=x;}
 if(!allowProxy)throw err;
 const own=(CFG.moodle&&CFG.moodle.proxy)||'';if(own){try{return await get(own+encodeURIComponent(url));}catch(x){err=x;}}
 if(PRIVTOK.test(url)&&!confirm('Esta URL contiene un token privado de Moodle. Para leerla sin CORS se enviará a un proxy público de terceros (corsproxy.io, codetabs o allorigins). ¿Continuar?'))throw new Error('cancelado por el usuario');
 const e=encodeURIComponent(url),prox=[`https://corsproxy.io/?url=${e}`,`https://api.codetabs.com/v1/proxy?quest=${e}`,`https://api.allorigins.win/raw?url=${e}`];
 for(const u of prox){try{return await get(u);}catch(x){err=x;}}
 throw err;
}
function icsDate(v){
 const m=v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?/);
 if(!m)return null;
 if(!m[4])return{date:`${m[1]}-${m[2]}-${m[3]}`,time:''};
 const d=m[7]?new Date(Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0))):new Date(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+(m[6]||0));
 return{date:ymd(d),time:p2(d.getHours())+':'+p2(d.getMinutes())};
}
const WDM={SU:0,MO:1,TU:2,WE:3,TH:4,FR:5,SA:6};
const mondayOf=d=>{const x=new Date(d);x.setHours(0,0,0,0);x.setDate(x.getDate()-((x.getDay()+6)%7));return x;};
function rrDays(rule,start){
 // Fechas YYYY-MM-DD de una RRULE sencilla, hasta 120 días vista. Otras frecuencias: sólo la fecha de inicio.
 const R={};String(rule).split(';').forEach(p=>{const i=p.indexOf('=');if(i>0)R[p.slice(0,i).trim().toUpperCase()]=p.slice(i+1).trim().toUpperCase();});
 if(R.FREQ!=='DAILY'&&R.FREQ!=='WEEKLY')return [start];
 const step=Math.max(1,parseInt(R.INTERVAL,10)||1),count=parseInt(R.COUNT,10)||0,until=R.UNTIL?((icsDate(R.UNTIL)||{}).date||''):'',hz=addD(120);
 const by=(R.BYDAY||'').split(',').map(x=>WDM[x.trim().slice(-2)]).filter(x=>x!==undefined);
 const s0=new Date(start+'T00:00'),m0=mondayOf(s0),out=[];let n=0;
 for(let i=0;i<12000;i++){
  const d=new Date(s0);d.setDate(s0.getDate()+i);const ds=ymd(d);
  if(ds>hz||(until&&ds>until))break;
  const hit=R.FREQ==='DAILY'?(i%step===0):((Math.round((mondayOf(d)-m0)/6048e5)%step===0)&&(by.length?by.includes(d.getDay()):d.getDay()===s0.getDay()));
  if(!hit)continue;
  if(count&&n>=count)break;
  n++;out.push(ds);
 }
 return out;
}
function parseIcs(txt){
 const body=txt.replace(/\r?\n[ \t]/g,''),out=[],re=/BEGIN:VEVENT([\s\S]*?)END:VEVENT/g,lim=ymd(new Date(Date.now()-6048e5));
 let m;
 while((m=re.exec(body))){
  const f={};
  m[1].split(/\r?\n/).forEach(l=>{const i=l.indexOf(':');if(i<0)return;const k=l.slice(0,i).split(';')[0].toUpperCase();if(!(k in f))f[k]=l.slice(i+1);});
  const st=f.DTSTART?icsDate(f.DTSTART):null;
  if(!f.UID||!st)continue;
  const days=f.RRULE?rrDays(f.RRULE,st.date):[st.date];
  const title=String(f.SUMMARY||'Evento').replace(/\\([,;])/g,'$1').replace(/\\n/gi,' ').replace(/^(Vencimiento|Fecha límite|Due)\s+(de\s+|del\s+)?/i,'').replace(/\s+(ha vencido|vence|is due)$/i,'').trim();
  const cat=String(f.CATEGORIES||'').replace(/\\([,;])/g,'$1').split(',')[0].trim();
  const ev={uid:f.UID.trim(),title:title||'Evento',cat,type:/examen|parcial|exam/i.test(title)?'Examen':/pr[aá]ctica|laboratorio|\blab\b/i.test(title)?'Práctica':/repaso/i.test(title)?'Repaso':'Entrega',date:st.date,time:st.time,url:linkOf(f)};
  days.forEach(dt=>{if(dt<lim)return;out.push({...ev,date:dt,uid:f.RRULE?ev.uid+'#'+dt:ev.uid,time:st.time});});
 }
 return out;
}
function matchSubj(it){
 const hay=(it.title+' '+it.cat).toLowerCase(),h=((CFG.moodle&&CFG.moodle.map)||[]).find(x=>x.k&&hay.includes(x.k.toLowerCase()));
 if(h)return h.s;
 const sj=S.subjects.find(x=>x.name.toLowerCase()===it.cat.toLowerCase());
 return sj?sj.name:(it.cat||'GENERAL');
}
async function importIcs(txt,manual){
 if(!/BEGIN:VCALENDAR/.test(txt))throw new Error('ICS no válido');
 const items=parseIcs(txt);let add=0,upd=0;S.mdel=S.mdel||[];
 items.forEach(it=>{
  if(S.mdel.includes(it.uid))return;
  const ex=S.events.find(e=>e.uid===it.uid);
  if(ex){if(it.url)ex.url=it.url;if(!ex.ok&&(ex.date!==it.date||ex.time!==it.time)){ex.date=it.date;ex.time=it.time;upd++;}return;}
  const sb=matchSubj(it);
  S.events.push({id:uid(),uid:it.uid,src:'moodle',url:it.url||'',title:it.title,subject:sb,type:it.type,date:it.date,time:it.time,color:colorFor(sb,it.type),rem:1440,ok:false});
  add++;
 });
 save();renderAll();
 mdState('● OK · '+add+' NUEVOS · '+upd+' ACTUALIZADOS');
 if(manual)toast('> MOODLE: '+add+' NUEVOS');
 return add;
}
function pasteIcs(){
 const t=(($('mdPaste')&&$('mdPaste').value)||'').trim();
 if(!t)return toast('> PEGA PRIMERO EL CONTENIDO .ICS');
 importIcs(t,true).catch(()=>{mdState('✖ CONTENIDO NO VÁLIDO');toast('> EL TEXTO NO ES UN .ICS VÁLIDO');});
}
async function syncMoodle(manual){
 const url=CFG.moodle&&CFG.moodle.url;
 if(!url){if(manual)toast('> PEGA PRIMERO LA URL .ICS');return;}
 mdState('◌ SINCRONIZANDO...');
 try{await importIcs(await fetchIcs(url,manual||!PRIVTOK.test(url)),manual);}
 catch(err){mdState('✖ ERROR DE RED · USA SUBIR ARCHIVO .ICS');if(manual)toast('> ERROR DE RED · PRUEBA CON EL ARCHIVO .ICS');}
}
document.addEventListener('change',e=>{
 if(e.target.id!=='mdFile')return;
 const f=e.target.files&&e.target.files[0];if(!f)return;
 const r=new FileReader();
 r.onload=()=>{importIcs(String(r.result),true).catch(()=>{mdState('✖ ARCHIVO NO VÁLIDO');toast('> EL ARCHIVO NO ES UN .ICS VÁLIDO');});};
 r.onerror=()=>{mdState('✖ ARCHIVO NO LEÍDO');toast('> NO SE PUDO LEER EL ARCHIVO');};
 r.readAsText(f);e.target.value='';
});
const PAL12=['#B4FF00','#00E5FF','#F59E0B','#FF2A55','#A855F7','#FF00AA','#39FF14','#FFFF00','#FF6B00','#00FFFF','#7CFC00','#E6E6E6'];
let CPK=null;
function cpCur(k){
 if(k==='acc')return CFG.accent||'#B4FF00';
 if(k==='day')return ($('dayC')&&$('dayC').value)||'#B4FF00';
 const i=k.indexOf(':'),t=k.slice(0,i),id=k.slice(i+1);
 if(t==='subj'){const sj=subj(id);return (sj&&sj.color)||'#B4FF00';}
 return typC(id);
}
function cpSet(k,c){
 if(k==='acc'){CFG.accent=c;applyAccent();saveCfg();return;}
 if(k==='day'){if($('dayC'))$('dayC').value=c;return;}
 const i=k.indexOf(':'),t=k.slice(0,i),id=k.slice(i+1);
 if(t==='subj'){const sj=subj(id);if(sj){sj.color=c;save();renderAll();}return;}
 S.tc=S.tc||{};S.tc[id]=c;save();renderAll();
}
function paintCP(){document.querySelectorAll('[data-cp] .cpchip').forEach(ch=>{ch.style.background=cpCur(ch.parentNode.dataset.cp);});}
function hideCP(){const b=$('cpBox');if(b)b.remove();CPK=null;}
let CPH={h:0,s:0,v:0},cpRaf=0,CPQ=null;
function hsvHex(h,s,v){const c=v*s,x=c*(1-Math.abs((h/60)%2-1)),m=v-c,k=Math.floor(h/60)%6,t=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][k];return '#'+t.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();}
function hexHsv(hex){const v=hex.replace('#',''),r=parseInt(v.slice(0,2),16)/255,g=parseInt(v.slice(2,4),16)/255,b=parseInt(v.slice(4,6),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=60*(((g-b)/d)%6);else if(mx===g)h=60*((b-r)/d+2);else h=60*((r-g)/d+4);}return{h:h<0?h+360:h,s:mx?d/mx:0,v:mx};}
function paintHSV(c,f){
 const p=$('cpPrev');if(p)p.style.background=c;
 const sv=$('cpSV');if(sv)sv.style.background=`linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,transparent),hsl(${CPH.h},100%,50%)`;
 const kn=$('cpKn');if(kn){kn.style.left=(CPH.s*100)+'%';kn.style.top=((1-CPH.v)*100)+'%';}
 const hk=$('cpHk');if(hk)hk.style.left=(CPH.h/360*100)+'%';
 if(f.hex&&$('cpHex'))$('cpHex').value=c;
 if(f.rgb){const v=c.replace('#',''),rr={R:parseInt(v.slice(0,2),16),G:parseInt(v.slice(2,4),16),B:parseInt(v.slice(4,6),16)};['R','G','B'].forEach(n=>{const x=document.querySelector(`[data-cpr="${n}"]`);if(x)x.value=rr[n];});}
}
function cpApply(c,f={hex:true,rgb:true}){
 if(!CPK)return;
 if(!f.drag)CPH=hexHsv(c);
 cpSet(CPK,c);paintHSV(c,f);paintCP();
}
function cpDrag(){const c=hsvHex(CPH.h,CPH.s,CPH.v);paintHSV(c,{hex:true,rgb:true});CPQ=c;if(!cpRaf)cpRaf=requestAnimationFrame(()=>{cpRaf=0;if(CPQ)cpApply(CPQ,{hex:true,rgb:true,drag:true});});}
function cpBind(){
 const sv=$('cpSV'),hu=$('cpHue');if(!sv||!hu)return;
 const mk=(el,f)=>{el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);f(e);el.onpointermove=f;};el.onpointerup=el.onpointercancel=()=>{el.onpointermove=null;};};
 mk(sv,e=>{const r=sv.getBoundingClientRect();CPH.s=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width));CPH.v=1-Math.min(1,Math.max(0,(e.clientY-r.top)/r.height));cpDrag();});
 mk(hu,e=>{const r=hu.getBoundingClientRect();CPH.h=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))*360;cpDrag();});
}
function cpHTML(c){
 return `<div class="flex justify-between items-center mb-3"><span class="font-bold text-acid text-sm">// COLOR</span><button class="btn btn-sm btn-x" data-cpx>[ x ]</button></div><div class="grid grid-cols-6 gap-1 mb-3">${PAL12.map(p=>`<button class="sw" data-cpc="${p}" style="background:${p}"></button>`).join('')}</div><div id="cpSV" class="relative h-36 mb-3 border border-line cursor-crosshair touch-none"><div id="cpKn" class="absolute w-3 h-3 -ml-1.5 -mt-1.5 pointer-events-none" style="border:2px solid #fff;box-shadow:0 0 0 1px #050505"></div></div><div id="cpHue" class="relative h-4 mb-3 border border-line cursor-pointer touch-none" style="background:linear-gradient(to right,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00)"><div id="cpHk" class="absolute top-0 w-1 h-full pointer-events-none" style="background:#fff;box-shadow:0 0 0 1px #050505;margin-left:-2px"></div></div><div id="cpPrev" class="h-8 mb-3 border border-line"></div><label class="block mb-2"><span class="text-mute text-sm">> HEX</span><input class="inp" id="cpHex" maxlength="7" spellcheck="false"></label><div class="grid grid-cols-3 gap-2">${['R','G','B'].map(n=>`<label class="block"><span class="text-mute text-sm">> ${n}</span><input class="inp" type="number" min="0" max="255" data-cpr="${n}"></label>`).join('')}</div>`;
}
function openCP(el,k){
 hideCP();CPK=k;CPH=hexHsv(cpCur(k));
 const b=document.createElement('div');b.id='cpBox';
 b.className='fixed z-[70] w-72 max-w-[92vw] bg-panel p-3';b.style.border='1px solid #2E3440';
 b.innerHTML=cpHTML(cpCur(k));
 document.body.appendChild(b);
 cpBind();paintHSV(cpCur(k),{hex:true,rgb:true});
 const r=el.getBoundingClientRect();
 b.style.left=Math.max(8,Math.min(r.left,innerWidth-296))+'px';
 b.style.top=Math.max(8,Math.min(r.bottom+6,innerHeight-520))+'px';
}
document.addEventListener('click',e=>{
 const cp=e.target.closest('[data-cp]');
 if(cp){openCP(cp,cp.dataset.cp);return;}
 const pc=e.target.closest('[data-cpc]');if(pc){cpApply(pc.dataset.cpc);return;}
 if(e.target.closest('[data-cpx]')){hideCP();return;}
 if(CPK&&!e.target.closest('#cpBox'))hideCP();
});
document.addEventListener('input',e=>{
 if(!CPK)return;
 if(e.target.id==='cpHex'){const v=e.target.value.trim();if(/^#[0-9a-f]{6}$/i.test(v))cpApply(v.toUpperCase(),{hex:false,rgb:true});return;}
 if(e.target.dataset&&e.target.dataset.cpr){const g=n=>Math.max(0,Math.min(255,parseInt(document.querySelector(`[data-cpr="${n}"]`).value)||0));cpApply('#'+[g('R'),g('G'),g('B')].map(x=>x.toString(16).padStart(2,'0')).join('').toUpperCase(),{hex:true,rgb:false});}
});
function openAjustes(){
 const M=CFG.moodle||{url:'',auto:false,map:[]},acc=CFG.accent||'#B4FF00',fs=CFG.fs||'normal',en=CFG.lang==='en';
 const box=(t,b,c='')=>`<div class="border border-line bg-bg p-4 space-y-3 ${c}"><div class="font-bold text-acid">${t}</div>${b}</div>`;
 const appB=box('> APARIENCIA',`<div class="flex flex-wrap gap-2 items-center">${PRE_ACC.map(([n,c])=>`<button class="sw" data-aj="accent" data-v="${c}" title="${n}" style="background:${c}"></button>`).join('')}<button class="btn btn-sm" data-cp="acc"><span class="cpchip inline-block w-3 h-3" style="background:${acc}"></span>[ LIBRE ]</button></div><div class="flex flex-wrap gap-2">${[['compact','COMPACTO'],['normal','NORMAL'],['wide','AMPLIO']].map(([v,l])=>`<button class="btn btn-sm ${fs===v?'btn-pri':''}" data-aj="fs" data-v="${v}">[ ${l} ]</button>`).join('')}</div><div><button class="btn btn-sm ${CFG.hol===false?'':'btn-pri'}" data-aj="hol">[ FESTIVOS: ${CFG.hol===false?'OFF':'ON'} ]</button></div>`);
 const langB=box('> IDIOMA',`<div class="flex gap-2"><button class="btn btn-sm ${en?'':'btn-pri'}" data-aj="lang" data-v="es">[ ES ]</button><button class="btn btn-sm ${en?'btn-pri':''}" data-aj="lang" data-v="en">[ EN ]</button></div>`);
 const tcB=box('> REGLAS DE COLOR Y TIPOS DE EVENTO',typeList().map(t=>`<div class="flex flex-wrap items-center justify-between gap-2 text-sm"><span class="min-w-0 break-words">${esc(t.l)}</span><span class="flex gap-2 items-center"><button class="btn btn-sm" data-cp="tc:${esc(t.k)}"><span class="cpchip inline-block w-3 h-3" style="background:${t.c}"></span>[ COLOR ]</button><button class="btn btn-sm ${S.dt===t.k?'btn-pri':''}" data-aj="ct-def" data-v="${esc(t.k)}">[ DEFECTO ]</button></span></div>`).join('')+`<button class="btn btn-sm" data-aj="prio">[ PRIORIDAD: ${S.prio==='type'?'COLOR DE TIPO':'COLOR DE ASIGNATURA'} ]</button>`);
 const scB=box('> COLOR DE ASIGNATURAS',S.subjects.length?S.subjects.map(sj=>`<div class="flex flex-wrap items-center justify-between gap-2 text-sm"><span class="min-w-0 break-words">${esc(sj.name)}</span><span><button class="btn btn-sm" data-cp="subj:${sj.id}"><span class="cpchip inline-block w-3 h-3" style="background:${sj.color||'#B4FF00'}"></span>[ COLOR ]</button></span></div>`).join(''):'<div class="text-mute text-sm">> SIN ASIGNATURAS</div>');
 const keysB=box('> ATAJOS DE TECLADO',Object.keys(DEFK).map(a=>`<div class="flex items-center justify-between gap-2 text-sm"><span class="min-w-0 break-words">${LBL[a]}</span><span class="flex items-center gap-2 shrink-0"><span class="font-bold text-acid">[ ${KEYS[a]?kl(KEYS[a]):'—'} ]</span><button class="btn btn-sm" data-rb="${a}">${LISTEN===a?'> PULSA TECLA':'[ REASIGNAR ]'}</button></span></div>`).join('')+'<div><button class="btn btn-sm btn-mute" data-rdef>[ RESTAURAR ]</button></div>');
 const mdB=box('> CONEXIÓN MOODLE (iCal .ics)',`<input class="inp" id="mdUrl" value="${esc(M.url||'')}" placeholder="URL privada del calendario (.ics)" autocomplete="off"><input class="inp" id="mdProxy" value="${esc(M.proxy||'')}" placeholder="Proxy propio, ej. ./proxy.php?url= (opcional)" autocomplete="off"><input class="inp" id="mdBase" value="${esc(M.base||'')}" placeholder="URL Base de tu Moodle (respaldo, opcional)" autocomplete="off"><textarea class="inp resize-y" id="mdPaste" rows="2" spellcheck="false" placeholder="o pega aquí el contenido .ics completo"></textarea><div class="flex flex-wrap gap-2 items-center"><button class="btn btn-sm" data-aj="md-auto">[ AUTO-SYNC AL ABRIR: ${M.auto?'ON':'OFF'} ]</button><button class="btn btn-sm" data-aj="md-sync">[ SINCRONIZAR MOODLE ]</button><button class="btn btn-sm" data-aj="md-paste">[ IMPORTAR TEXTO .ICS ]</button><label class="btn btn-sm">[ SUBIR ARCHIVO .ICS ]<input type="file" accept=".ics" id="mdFile" class="hidden"></label><span class="text-sm text-mute" id="mdSt">${MDST}</span></div><div class="flex flex-wrap gap-2"><button class="btn btn-sm" data-aj="md-save">[ GUARDAR URL Y VÍNCULOS ]</button></div><div class="text-mute text-sm break-words">> VÍNCULOS: si el texto de Moodle contiene la palabra, se asigna esa asignatura</div><div class="space-y-2">${(M.map||[]).map((x,i)=>`<div class="flex flex-wrap gap-2 items-center"><input class="inp" data-mdk="${i}" value="${esc(x.k)}" placeholder="texto, ej. SOR" style="flex:1 1 8rem"><select class="inp" data-mds="${i}" style="flex:1 1 10rem"><option value="">— ninguna —</option>${S.subjects.map(sj=>`<option value="${esc(sj.name)}"${sj.name===x.s?' selected':''}>${esc(sj.name)}</option>`).join('')}</select><button class="btn btn-sm btn-x" data-aj="md-del" data-v="${i}">[ x ]</button></div>`).join('')}</div><div><button class="btn btn-sm" data-aj="md-add">[ + VÍNCULO ]</button></div>`,'md:col-span-2');
 const typB=box('> TIPOS DE EVENTO PERSONALIZADOS',`<div class="space-y-2">${(S.ct||[]).map((x,i)=>`<div class="flex flex-wrap gap-2 items-center"><input class="inp" data-ctn="${i}" value="${esc(x.n)}" style="flex:1 1 8rem"><button class="btn btn-sm" data-cp="tc:${esc(x.n)}"><span class="cpchip inline-block w-3 h-3" style="background:${typC(x.n)}"></span>[ COLOR ]</button><button class="btn btn-sm btn-x" data-aj="ct-del" data-v="${i}">[ x ]</button></div>`).join('')||'<div class="text-mute text-sm">> SIN TIPOS PROPIOS</div>'}</div><div class="flex flex-wrap gap-2 items-center"><input class="inp" id="ctNew" placeholder="nombre, ej. Exposición" style="flex:1 1 10rem"><button class="btn btn-sm" data-aj="ct-add">[ + TIPO ]</button><button class="btn btn-sm" data-aj="ct-save">[ GUARDAR NOMBRES ]</button></div>`);
const aiB=box('> MOTOR IA (GEMINI API)',`<input class="inp" type="password" id="aiKey" placeholder="${(CFG.ai&&(CFG.ai.key||CFG.ai.keyEnc))?'•••• API key guardada (vacío = mantener)':'AIzaSy... (API key de Google AI Studio)'}" autocomplete="new-password"><input class="inp" id="aiModel" value="${esc((CFG.ai&&CFG.ai.model)||'gemini-2.5-flash')}" list="aiML" placeholder="modelo"><datalist id="aiML"><option value="gemini-2.5-flash"></option><option value="gemini-2.5-pro"></option></datalist><div class="flex flex-wrap gap-2"><button class="btn btn-sm btn-pri" data-aj="ai-save">[ GUARDAR MOTOR ]</button><button class="btn btn-sm" data-aj="ai-swarm">[ SWARM: ${CFG.ai&&CFG.ai.swarm?'ON':'OFF'} ]</button></div><div class="text-mute text-sm break-words">> ${CFG.enc?'La API key se guarda cifrada con la clave maestra.':'Sin clave maestra, la API key se guarda sin cifrar en este navegador.'}</div>`,'md:col-span-2');
const bkB=box('> COPIAS DE SEGURIDAD (PC ↔ MÓVIL)',`<div class="text-mute text-sm break-words">> Exporta un .json y cárgalo en el otro dispositivo. Con cifrado activo, la copia va cifrada.</div><div class="flex flex-wrap gap-2"><button class="btn btn-sm btn-pri" data-aj="bk-exp">[ EXPORTAR COPIA ]</button><label class="btn btn-sm">[ IMPORTAR COPIA ]<input type="file" accept=".json" id="bkFile" class="hidden"></label></div>`,'md:col-span-2');
const lkB=box('> BLOQUEO DE SESIÓN',`<div class="text-sm">ESTADO: ${MPASS?'DESBLOQUEADA':'BLOQUEADA'}</div><div class="flex flex-wrap gap-2 items-center"><button class="btn btn-sm btn-x" data-aj="lock">[ BLOQUEAR AHORA ]</button><label class="text-sm flex items-center gap-2">AUTO-BLOQUEO<select class="inp" data-aj="autolock" style="width:auto">${[0,5,15].map(m=>`<option value="${m}"${(CFG.autolock||0)===m?' selected':''}>${m?m+' MIN':'OFF'}</option>`).join('')}</select></label></div>`);
const drB=box('> SINCRONIZACIÓN GOOGLE DRIVE',`<div class="text-sm break-words">ESTADO: <span id="drSt">${esc(DRST)}</span></div><div class="text-mute text-sm break-words">> Guarda akad_os_data.json en la carpeta oculta de la app (appdata). Sin clave maestra, el archivo se sube sin cifrar.</div><div class="flex flex-wrap gap-2"><button class="btn btn-sm btn-pri" data-aj="drv-connect">[ CONECTAR CON GOOGLE DRIVE ]</button><button class="btn btn-sm" data-aj="drv-sync">[ SINCRONIZAR AHORA ]</button><button class="btn btn-sm btn-mute" data-aj="drv-off">[ DESCONECTAR ]</button></div>`,'md:col-span-2');
const secB=box('> SEGURIDAD & CIFRADO',`<div class="text-mute text-sm break-words">> AES-GCM 256 con PBKDF2.  La clave no se guarda: si la olvidas, esos datos no se recuperan.</div><div class="text-sm">ESTADO: ${CFG.enc?(MPASS?'CIFRADO · DESBLOQUEADO':'CIFRADO · BLOQUEADO'):'SIN CIFRADO'}</div><div class="text-mute text-sm break-words">> El token de GitHub y la API key se cifran si el cifrado está activo. El canal ntfy se guarda sin cifrar.</div><input class="inp" type="password" id="ajPass" placeholder="clave maestra (mín. 8)" autocomplete="new-password"><div class="flex flex-wrap gap-2">${CFG.enc?'<button class="btn btn-sm" data-aj="enc-unlock">[ DESBLOQUEAR ]</button><button class="btn btn-sm btn-mute" data-aj="enc-off">[ DESACTIVAR ]</button>':'<button class="btn btn-sm btn-pri" data-aj="enc-on">[ ACTIVAR CIFRADO ]</button>'}</div>`);
 modal(`<div class="p-5 space-y-4"><div class="flex justify-between items-center gap-3"><h3 class="font-bold text-acid">// AJUSTES</h3><button class="btn btn-sm btn-x" data-close>[ x ]</button></div><div class="grid gap-4 md:grid-cols-2">${appB}${langB}${tcB}${typB}${scB}${keysB}${mdB}${bkB}${drB}${lkB}${secB}${aiB}</div></div>`);
}
let IDBX=null;
function idbOpen(){return new Promise((res,rej)=>{if(!('indexedDB' in window))return rej(new Error('sin IndexedDB'));const q=indexedDB.open('acados',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error);});}
async function idbDb(){if(!IDBX)IDBX=await idbOpen();return IDBX;}
async function idbPut(k,v){try{const db=await idbDb();await new Promise((res,rej)=>{const t=db.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});}catch(_){}}
async function idbGet(k){try{const db=await idbDb();return await new Promise((res,rej)=>{const r=db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}catch(_){return undefined;}}
let BOOTING=true;
function bak(){if(!BOOTING)idbPut('state',{s:S,c:cfgOut()});}
async function restoreIdb(){
 const v=await idbGet('state');
 if(v&&v.s&&v.s.events){S=v.s;normS();if(v.c)CFG=v.c;toast('> DATOS RESTAURADOS DEL RESPALDO');}
}
const BUILTIN=['Examen','Entrega','Práctica','Repaso'];
function typeList(){return [...BUILTIN.map(k=>({k,l:TL[k],c:typC(k)})),...(S.ct||[]).map(x=>({k:x.n,l:String(x.n).toUpperCase(),c:typC(x.n)}))];}
function typeOpts(sel){return typeList().map(t=>`<option value="${esc(t.k)}"${t.k===sel?' selected':''}>${esc(t.l)}</option>`).join('');}
function linkBtn(e){
 if(e.src!=='moodle')return '';
 const u=String(e.url||((CFG.moodle&&CFG.moodle.base)||'')).trim();
 if(!/^https?:\/\//i.test(u))return '';
 return `<a class="btn btn-sm" href="${esc(u)}" target="_blank" rel="noopener noreferrer">[ IR A ENTREGA ↗ ]</a>`;
}
function linkOf(f){
 const u=String(f.URL||'').trim();if(/^https?:\/\//i.test(u))return u;
 const d=String(f.DESCRIPTION||'').replace(/\\n/gi,' ').replace(/\\,/g,',');
 const m=d.match(/https?:\/\/[^\s"<>]+/g)||[];
 return m.find(x=>/\/mod\//.test(x))||m[0]||'';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-nt]');if(!b)return;
 const n=($('ntName').value||'').trim().slice(0,30);
 if(!n)return toast('> ESCRIBE EL NOMBRE DEL TIPO');
 if(BUILTIN.includes(n)||(S.ct||[]).some(x=>x.n===n))return toast('> ESE TIPO YA EXISTE');
 S.ct=[...(S.ct||[]),{n,c:'#A855F7'}];S.tc=S.tc||{};S.tc[n]='#A855F7';save();toast('> TIPO CREADO');
 openDay(dayDate||ymd(new Date()),formVals('dayF'));
});
let AILOG=[],AIBUSY=false;
const SYS={
 planner:'Eres @PLANNER, arquitecto de soluciones. Desglosa la duda o tarea del usuario en pasos clave numerados. No des la respuesta final.',
 tech:'Eres @TECH_SMR, especialista técnico en sistemas microinformáticos y redes. Redacta comandos Linux, configuraciones, código o teoría precisa siguiendo el plan dado. Sé concreto.',
 rev:'Eres @REVIEWER. Revisa el borrador técnico buscando errores, corrígelos y entrega la respuesta final limpia y resumida, lista para estudiar o aplicar.',
 solo:'Eres un tutor técnico experto en sistemas y redes. Responde de forma clara, precisa y resumida.'
};
function updSwarm(){$('aiSwarm').textContent=CFG.ai&&CFG.ai.swarm?'[ SWARM: ON ]':'[ SWARM: OFF ]';}
async function encBox(txt){
 if(!CFG.encSalt){CFG.encSalt=b64(crypto.getRandomValues(new Uint8Array(16)));saveCfg();}
 const iv=crypto.getRandomValues(new Uint8Array(12)),key=await keyFor(MPASS,unb64(CFG.encSalt));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(txt));
 return{salt:CFG.encSalt,iv:b64(iv),data:b64(ct)};
}
async function decBox(o){
 let pt;
 try{const key=await keyFor(MPASS,unb64(o.salt));pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv)},key,unb64(o.data));}
 catch(_){throw new Error('CLAVE INCORRECTA');}
 return new TextDecoder().decode(pt);
}
async function protectSecrets(){
 if(!CFG.enc||!MPASS)return;
 if(CFG.ai&&CFG.ai.key){CFG.ai.keyEnc=await encBox(CFG.ai.key);delete CFG.ai.key;}
 if(CFG.moodle&&CFG.moodle.url)CFG.moodle.urlEnc=await encBox(CFG.moodle.url);
}
async function aiKey(){const a=CFG.ai||{};if(a.keyEnc){if(!MPASS)throw new Error('DESBLOQUEA EL CIFRADO PARA USAR LA API KEY');return decBox(a.keyEnc);}return a.key||'';}
async function gemini(sys,prompt,key,model){
 const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),30000);
 try{
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({systemInstruction:{parts:[{text:sys}]},contents:[{role:'user',parts:[{text:prompt}]}]}),signal:ctl.signal});
  const j=await r.json().catch(()=>({}));
  if(!r.ok)throw new Error((j.error&&j.error.message)||('HTTP '+r.status));
  const c=j.candidates&&j.candidates[0],out=c&&c.content&&c.content.parts?c.content.parts.map(p=>p.text||'').join(''):'';
  if(!out)throw new Error('respuesta vacía');
  return out;
 }finally{clearTimeout(tm);}
}
function aiRender(){
 $('aiLog').innerHTML=AILOG.map((m,i)=>`<div class="border border-line bg-bg p-3"><div class="flex flex-wrap justify-between items-center gap-2 mb-2 text-sm"><span class="font-bold ${m.kind==='err'?'text-neon':m.kind==='user'?'text-ice':'text-acid'}">${esc(m.who)}</span>${m.kind==='agent'?`<span class="flex flex-wrap gap-2"><button class="btn btn-sm" data-aic="${i}">[ COPIAR ]</button><button class="btn btn-sm" data-ain="${i}">[ → NOTAS ]</button></span>`:''}</div>${m.text?`<div class="whitespace-pre-wrap break-words text-sm">${esc(m.text)}</div>`:''}</div>`).join('')||'<div class="text-mute text-sm">> CONSOLA LISTA · escribe una consulta</div>';
 $('aiLog').scrollTop=$('aiLog').scrollHeight;
}
function aiPush(who,text,kind){AILOG.push({who,text,kind});aiRender();}
async function aiSend(q){
 if(AIBUSY||!q)return;AIBUSY=true;$('aiGo').disabled=true;
 aiPush('> USUARIO',q,'user');
 try{
  const a=CFG.ai||{},model=a.model||'gemini-2.5-flash',key=await aiKey();
  if(!key)throw new Error('AÑADE TU API KEY EN AJUSTES > MOTOR IA');
  if(a.swarm){
   aiPush('> @PLANNER · desglosando la tarea…','','status');
   const plan=await gemini(SYS.planner,q,key,model);aiPush('@PLANNER',plan,'agent');
   aiPush('> @TECH_SMR · redactando la solución…','','status');
   const tech=await gemini(SYS.tech,`Petición: ${q}\n\nPlan:\n${plan}`,key,model);aiPush('@TECH_SMR',tech,'agent');
   aiPush('> @REVIEWER · verificando…','','status');
   const fin=await gemini(SYS.rev,`Petición: ${q}\n\nBorrador técnico:\n${tech}`,key,model);aiPush('@REVIEWER',fin,'agent');
  }else aiPush('@AGENTE',await gemini(SYS.solo,q,key,model),'agent');
 }catch(err){aiPush('ERROR',err.message,'err');}
 finally{AIBUSY=false;$('aiGo').disabled=false;}
}
function toggleAI(f){const d=$('ai'),o=f??d.classList.contains('translate-x-full');if(o)toggleDrawer(false);d.classList.toggle('translate-x-full',!o);d.classList.toggle('invisible',!o);if(o)setTimeout(()=>$('aiIn').focus(),220);}
$('btnAi').onclick=()=>toggleAI();
$('aiX').onclick=()=>toggleAI(false);
$('aiClr').onclick=()=>{AILOG=[];aiRender();};
$('aiSwarm').onclick=()=>{CFG.ai=Object.assign({model:'gemini-2.5-flash'},CFG.ai,{swarm:!(CFG.ai&&CFG.ai.swarm)});saveCfg();updSwarm();};
$('aiF').onsubmit=e=>{e.preventDefault();const q=$('aiIn').value.trim();$('aiIn').value='';aiSend(q);};
$('aiLog').addEventListener('click',e=>{
 const c=e.target.closest('[data-aic]'),n=e.target.closest('[data-ain]');
 if(c)return copyText(AILOG[+c.dataset.aic].text);
 if(n){const m=AILOG[+n.dataset.ain];S.notes.unshift({id:uid(),t:'IA '+m.who,b:m.text});save();renderPad();toast('> ENVIADO A NOTAS');}
});
aiRender();updSwarm();

/* ---- v1.2: copias de seguridad, bloqueo, edición y vínculos ---- */
let editId=null,lastAct=Date.now();
['pointerdown','keydown'].forEach(ev=>document.addEventListener(ev,()=>{lastAct=Date.now();},{passive:true}));
setInterval(()=>{if(CFG.autolock&&MPASS&&Date.now()-lastAct>CFG.autolock*6e4)lockNow();},15000);
document.addEventListener('change',e=>{
 if(e.target&&e.target.dataset&&e.target.dataset.aj==='autolock'){CFG.autolock=+e.target.value;saveCfg();}
 if(e.target&&e.target.id==='bkFile'){const f=e.target.files&&e.target.files[0];if(!f)return;const r=new FileReader();r.onload=()=>importBackupText(String(r.result)).catch(err=>toast('> '+err.message));r.readAsText(f);e.target.value='';}
});
function markDone(ev){ev.ok=true;if(ev.link){const p=S.events.find(x=>x.id===ev.link);if(p){p.ok=true;p.res=true;}}}
function lockNow(){MPASS=null;if(CFG.moodle&&CFG.moodle.urlEnc&&CFG.moodle.url)delete CFG.moodle.url;AILOG=[];aiRender();toast('> SESIÓN BLOQUEADA');}
async function unlockSecrets(){if(CFG.moodle&&CFG.moodle.urlEnc&&!CFG.moodle.url){try{CFG.moodle.url=await decBox(CFG.moodle.urlEnc);}catch(_){toast('> CLAVE INCORRECTA');MPASS=null;}}}
async function buildBackupText(){
 const c=cfgOut();if(c.ai)delete c.ai.key;if(c.moodle)delete c.moodle.url;
 let txt=JSON.stringify({v:'1.3',at:S.updatedAt||0,s:S,c},null,2);
 if(CFG.enc)txt=JSON.stringify(Object.assign({v:'1.3',enc:1,at:S.updatedAt||0},await encBox(txt)));
 return txt;
}
async function exportBackup(){
 if(CFG.enc&&!MPASS)return toast('> DESBLOQUEA EL CIFRADO PARA EXPORTAR');
 const txt=await buildBackupText();
 const u=URL.createObjectURL(new Blob([txt],{type:'application/json'})),x=document.createElement('a');
 x.href=u;x.download='acad-backup-'+ymd(new Date())+'.json';x.click();URL.revokeObjectURL(u);
 toast('> COPIA EXPORTADA');
}
async function importBackupText(txt){
 let o;try{o=JSON.parse(txt);}catch(_){throw new Error('archivo no válido');}
 if(o.enc){if(!MPASS)throw new Error('DESBLOQUEA CON LA CLAVE MAESTRA Y REINTENTA');o=JSON.parse(await decBox(o));}
 if(!o||!o.s||!o.s.events)throw new Error('copia no válida');
 S=o.s;normS();gc();persistLocal();
 if(o.c){CFG=Object.assign({},o.c,{enc:CFG.enc,encSalt:CFG.encSalt,autolock:CFG.autolock});saveCfg();}
 applyAccent();applyFs();renderAll();toast('> COPIA IMPORTADA');
}
function openKeys(){openAjustes();}
async function ajAct(b){
 const a=b.dataset.aj,v=b.dataset.v;
 if(a==='accent'){CFG.accent=v;applyAccent();saveCfg();return openAjustes();}
 if(a==='fs'){CFG.fs=v;applyFs();saveCfg();return openAjustes();}
 if(a==='hol'){CFG.hol=CFG.hol===false;saveCfg();renderCal();return openAjustes();}
 if(a==='lang'){CFG.lang=v;saveCfg();renderAll();return openAjustes();}
 if(a==='drv-connect'){if(!window.AkadDrive)return toast('> DRIVE NO DISPONIBLE');return AkadDrive.connect();}
 if(a==='drv-sync'){if(window.AkadDrive)return AkadDrive.syncNow(true);return;}
 if(a==='drv-off'){if(window.AkadDrive)AkadDrive.disconnect();return openAjustes();}
 if(a==='bk-exp'){return exportBackup();}
 if(a==='lock'){lockNow();return openAjustes();}
 if(a==='md-save'){CFG.moodle={url:$('mdUrl').value.trim(),base:$('mdBase')?$('mdBase').value.trim():'',proxy:$('mdProxy')?$('mdProxy').value.trim():'',auto:!!(CFG.moodle&&CFG.moodle.auto),map:readMap()};if(CFG.enc&&MPASS&&CFG.moodle.url)CFG.moodle.urlEnc=await encBox(CFG.moodle.url);if(!CFG.enc)delete CFG.moodle.urlEnc;saveCfg();toast('> CONEXIÓN GUARDADA');return openAjustes();}
 if(a==='md-auto'){CFG.moodle=Object.assign({url:'',auto:false,map:[]},CFG.moodle,{auto:!(CFG.moodle&&CFG.moodle.auto)});saveCfg();return openAjustes();}
 if(a==='md-paste')return pasteIcs();
 if(a==='md-sync')return syncMoodle(true);
 if(a==='md-add'){CFG.moodle=Object.assign({url:'',auto:false,map:[]},CFG.moodle,{map:[...readMap(),{k:'',s:''}]});saveCfg();return openAjustes();}
 if(a==='md-del'){const mp=readMap();mp.splice(+b.dataset.v,1);CFG.moodle=Object.assign({url:'',auto:false,map:[]},CFG.moodle,{map:mp});saveCfg();return openAjustes();}
 if(a==='enc-on'){const p=$('ajPass').value;if(p.length<8)return toast('> CLAVE DE 8 CARACTERES COMO MÍNIMO');MPASS=p;CFG.enc=true;await protectSecrets();saveCfg();return openAjustes();}
 if(a==='enc-unlock'){
  const p=$('ajPass').value;if(!p)return toast('> INTRODUCE LA CLAVE MAESTRA');MPASS=p;await unlockSecrets();
  return openAjustes();
 }
 if(a==='enc-off'){if(CFG.moodle&&CFG.moodle.urlEnc){if(!MPASS)return toast('> DESBLOQUEA PRIMERO');CFG.moodle.url=await decBox(CFG.moodle.urlEnc);delete CFG.moodle.urlEnc;}if(CFG.ai&&CFG.ai.keyEnc){if(!MPASS)return toast('> DESBLOQUEA PRIMERO');CFG.ai.key=await decBox(CFG.ai.keyEnc);delete CFG.ai.keyEnc;}CFG.enc=false;delete CFG.encSalt;MPASS=null;saveCfg();toast('> CIFRADO DESACTIVADO');return openAjustes();}
 if(a==='ct-add'){const n=($('ctNew').value||'').trim().slice(0,30);if(!n)return toast('> ESCRIBE UN NOMBRE');if(BUILTIN.includes(n)||(S.ct||[]).some(x=>x.n===n))return toast('> ESE TIPO YA EXISTE');S.ct=[...(S.ct||[]),{n,c:'#A855F7'}];S.tc=S.tc||{};S.tc[n]='#A855F7';save();return openAjustes();}
 if(a==='ct-save'){document.querySelectorAll('[data-ctn]').forEach(el=>{const x=S.ct[+el.dataset.ctn];if(!x)return;const nn=el.value.trim().slice(0,30),old=x.n;if(!nn||nn===old||BUILTIN.includes(nn)||S.ct.some(y=>y.n===nn))return;x.n=nn;if(S.tc&&S.tc[old]!=null){S.tc[nn]=S.tc[old];delete S.tc[old];}S.events.forEach(ev=>{if(ev.type===old)ev.type=nn;});if(S.dt===old)S.dt=nn;});save();return openAjustes();}
 if(a==='ct-del'){const i=+b.dataset.v,x=S.ct[i];if(x&&confirm('¿Eliminar el tipo '+x.n+'? Sus eventos conservarán el nombre.')){S.ct.splice(i,1);if(S.dt===x.n)S.dt='Examen';save();}return openAjustes();}
 if(a==='ct-def'){S.dt=b.dataset.v;save();return openAjustes();}
 if(a==='ai-swarm'){CFG.ai=Object.assign({model:'gemini-2.5-flash'},CFG.ai,{swarm:!(CFG.ai&&CFG.ai.swarm)});saveCfg();return openAjustes();}
 if(a==='ai-save'){const k=$('aiKey').value.trim(),m=($('aiModel').value||'').trim()||'gemini-2.5-flash',p=CFG.ai||{},ai={model:m,swarm:!!p.swarm};
  if(k){if(CFG.enc){if(!MPASS)return toast('> DESBLOQUEA EL CIFRADO ANTES');ai.keyEnc=await encBox(k);}else ai.key=k;}
  else{if(p.keyEnc)ai.keyEnc=p.keyEnc;if(p.key)ai.key=p.key;}
  CFG.ai=ai;saveCfg();toast('> MOTOR IA GUARDADO');return openAjustes();}
}
$('btnAjustes').onclick=openAjustes;
if($('btnDrive'))$('btnDrive').onclick=()=>{if(window.AkadDrive)AkadDrive.toggle();};
$('btnNewEv').onclick=()=>openDay(ymd(new Date()));
$('calGrid').addEventListener('click',e=>{const d=e.target.closest('[data-day]');if(d)openDay(d.dataset.day);});
$('calPrev').onclick=()=>{calRef.setMonth(calRef.getMonth()-1);renderCal();};
$('calNext').onclick=()=>{calRef.setMonth(calRef.getMonth()+1);renderCal();};
$('calToday').onclick=()=>{calRef=new Date();calRef.setDate(1);selDay=ymd(new Date());renderCal();};
$('evList').addEventListener('click',rowAct);
$('modalBox').addEventListener('click',e=>{
 const sw=e.target.closest('[data-sw]');if(sw&&$('dayF')){$('dayF').querySelector('[name=color]').value=sw.dataset.sw;paintCP();return;}
 const b=e.target.closest('[data-dact]');
 if(b&&dayDate&&b.dataset.dact==='cancel'){editId=null;openDay(dayDate);return;}
 if(b&&dayDate){const ev=S.events.find(x=>x.id===b.closest('[data-dev]').dataset.dev);if(!ev)return;
  if(b.dataset.dact==='edit'){editId=ev.id;openDay(ev.date,{title:ev.title,subject:ev.subject||'',type:ev.type,time:ev.time||'',rec:!!ev.rec,link:ev.link||'',color:col(ev)});return;}
  if(b.dataset.dact==='done')markDone(ev);else{if(!confirm('¿Eliminar evento?'))return;delEvt(ev);}
  save();renderAll();openDay(dayDate);return;}
 const a=e.target.closest('[data-aj]');if(a)ajAct(a);
});




/* ---- Asignaturas: Asignatura > Temas > Criterios > Notas ---- */
const openT=new Set();
const cAvg=c=>{const rc={};c.notes.forEach(n=>{if(n.rec&&n.of&&n.g!=null)rc[n.of]=n.g;});const g=c.notes.filter(n=>!n.rec).map(n=>rc[n.id]!=null?rc[n.id]:n.g).filter(v=>v!=null);return g.length?g.reduce((a,b)=>a+b,0)/g.length:null;};
function tStat(t){let sum=0,wE=0,wP=0,W=0,pc=0;t.criteria.forEach(c=>{const w=+c.w||0,a=cAvg(c);W+=w;if(a!=null){sum+=a*w;wE+=w;}else{wP+=w;pc++;}});return{sum,wE,wP,W,pc,grade:wE?sum/wE:null};}
function sStat(s){const T=s.topics.filter(t=>t.criteria.length).map(tStat),g=T.map(t=>t.grade).filter(v=>v!=null);return{n:T.length,gr:g.length,avg:g.length?g.reduce((a,b)=>a+b,0)/g.length:null,sumS:T.reduce((a,t)=>a+t.sum,0),sumR:T.reduce((a,t)=>a+t.wP,0),pend:T.reduce((a,t)=>a+t.pc,0)};}
const card=id=>document.querySelector(`[data-subj="${id}"]`);
const wSt=w=>{const d=100-w;return d===0?'<span class="text-acid">■ PESOS 100%</span>':d>0?`<span class="text-ice">■ SUMA ${w}% · FALTAN ${d}%</span>`:`<span class="text-neon">■ SUMA ${w}% · SOBRAN ${-d}%</span>`;};
function runSim(id){
 const s=subj(id),el=card(id),out=el.querySelector('[data-f="res"]'),T=parseFloat(el.querySelector('[data-k="target"]').value);
 if(isNaN(T)){out.innerHTML='<span class="text-mute">> INTRODUCE UNA NOTA OBJETIVO</span>';return;}
 const st=sStat(s);
 if(!st.n){out.innerHTML='<span class="text-mute">> AÑADE TEMAS CON CRITERIOS</span>';return;}
 if(!st.pend){const f=st.avg??0;out.innerHTML=f>=T?`<span class="text-acid">■ OBJETIVO CONSEGUIDO · FINAL ${f.toFixed(2)}</span>`:`<span class="text-neon">■ NO ALCANZADO · FINAL ${f.toFixed(2)}</span>`;return;}
 /* Cada tema se normaliza sobre su peso total real W, como tStat() al estar calificado todo (sum/W).
    Así, si un tema suma 80 %, el 20 % restante no cuenta como cero. */
 const tops=s.topics.filter(t=>t.criteria.length).map(tStat).filter(t=>t.W>0);
 const D=tops.reduce((a,t)=>a+t.wP/t.W,0);
 if(!D){out.innerHTML='<span class="text-mute">> LOS CRITERIOS PENDIENTES TIENEN PESO 0%</span>';return;}
 const base=tops.reduce((a,t)=>a+t.sum/t.W,0);
 const x=(tops.length*T-base)/D;
 out.innerHTML=x<=0?`<span class="text-acid">■ ASEGURADO · ya superas ${T.toFixed(2)}</span>`:x>10?`<span class="text-neon">■ IMPOSIBLE · requeriría ${x.toFixed(2)} (máx. 10)</span>`:`<span class="text-acid">■ NECESITAS ${(Math.ceil(x*100-1e-9)/100).toFixed(2)} DE MEDIA</span><div class="text-mute mt-1">en ${st.pend} criterio(s) sin nota · media de temas</div>`;
}
const noteH=(n,c)=>{const rc=c.notes.find(x=>x.rec&&x.of===n.id&&x.g!=null),hasR=c.notes.some(x=>x.rec&&x.of===n.id);
 return `<div class="flex flex-wrap items-center gap-1 border border-line bg-bg p-1" data-sn="${n.id}">${n.rec?'<span class="text-xs font-bold" style="color:#F59E0B">[ RECUP ]</span>':''}<input class="inp" data-k="nl" value="${esc(n.l)}" style="padding:.35rem .4rem;min-width:0;flex:1 1 6rem"><input class="inp" data-k="ng" type="number" min="0" max="10" step="0.01" value="${n.g??''}" style="padding:.35rem .4rem;width:4.5rem"><button class="btn btn-sm btn-x" data-act="delNote" style="padding:.3rem .45rem">[x]</button>${!n.rec&&!hasR?'<button class="btn btn-sm" data-act="addRec" style="padding:.3rem .45rem">[ RECUP ]</button>':''}${rc?`<span class="text-sm"><s class="text-mute">${n.g??'—'}</s> → <span class="text-acid font-bold">${rc.g.toFixed(2)}</span></span>`:''}</div>`;};
const critH=c=>`<div class="border border-line bg-bg p-3 space-y-3" data-crit="${c.id}"><div class="flex gap-2"><input class="inp" data-k="cname" value="${esc(c.n)}" placeholder="criterio"><input class="inp" data-k="cw" type="number" min="0" max="100" step="1" value="${c.w}" style="width:5.5rem;flex:none" placeholder="%"><button class="btn btn-sm btn-x" data-act="delCrit">[ x ]</button></div><div class="flex flex-wrap justify-between items-center gap-2 text-sm"><span class="text-mute">MEDIA: <span class="text-acid font-bold" data-f="cavg">—</span></span><button class="btn btn-sm" data-act="addNote">[ + NOTA ]</button></div><div class="grid grid-cols-2 md:grid-cols-3 gap-2">${c.notes.map(n=>noteH(n,c)).join('')}</div></div>`;
const topH=t=>`<div class="border border-line" data-topic="${t.id}"><div class="flex items-center gap-2 p-2 bg-bg"><button class="btn btn-sm flex-1 text-left" data-act="togTopic"><span data-f="ttl"></span></button><button class="btn btn-sm btn-x" data-act="delTopic">[ x ]</button></div><div class="${openT.has(t.id)?'':'hidden'} p-3 space-y-3" data-f="body"><div class="flex gap-2 items-center"><span class="text-mute text-sm">> TEMA</span><input class="inp" data-k="tname" value="${esc(t.name)}"></div>${t.criteria.map(critH).join('')}<div class="flex flex-wrap justify-between items-center gap-2"><button class="btn btn-sm" data-act="addCrit">[ + CRITERIO ]</button><span class="text-sm" data-f="tsum"></span></div></div></div>`;
const subjH=s=>`<div class="panel p-5 flex flex-col gap-4" data-subj="${s.id}" style="border-left:4px solid ${s.color||'#22252A'}"><div class="flex items-center gap-2"><span style="color:${s.color||'var(--accent)'}">■</span><input class="inp font-bold" data-k="sname" value="${esc(s.name)}"><button class="btn btn-sm btn-x" data-act="delSubj">[ x ]</button></div><div class="flex flex-wrap gap-2 items-center"><span class="text-mute text-sm">> COLOR</span><button class="btn btn-sm" data-cp="subj:${s.id}"><span class="cpchip inline-block w-3 h-3" style="background:${s.color||'#B4FF00'}"></span>[ COLOR ]</button></div><div class="border border-line bg-bg p-3 flex flex-wrap justify-between items-center gap-3"><div><div class="text-mute text-sm">NOTA MEDIA FINAL</div><div class="text-acid text-2xl font-bold" data-f="avg">—</div><div class="text-mute text-sm" data-f="prog"></div></div><button class="btn btn-sm" data-act="addTopic">[ + TEMA ]</button></div><div class="space-y-3">${s.topics.map(topH).join('')}</div><div><button class="btn w-full" data-act="sim">[ SIMULADOR ]</button><div class="${openSim.has(s.id)?'':'hidden'} mt-3 border border-line bg-bg p-3 space-y-3" data-f="simbox"><input class="inp" data-k="target" type="number" step="0.1" min="0" max="10" placeholder="nota objetivo de la asignatura, ej. 5.0"><div class="text-sm" data-f="res"></div></div></div></div>`;
function renderSubjects(){$('subjGrid').innerHTML=S.subjects.length?S.subjects.map(subjH).join(''):'<div class="text-mute">> SIN ASIGNATURAS · PULSA [ + AÑADIR ]</div>';S.subjects.forEach(s=>paint(s.id));applyLang();}
function paint(id){
 const s=subj(id),el=card(id);if(!s||!el)return;
 const st=sStat(s);
 el.querySelector('[data-f="avg"]').textContent=st.avg==null?'—':st.avg.toFixed(2)+(st.gr<st.n?' · PROVISIONAL':'');
 el.querySelector('[data-f="prog"]').textContent=`TEMAS CON NOTA ${st.gr}/${st.n}`;
 s.topics.forEach(t=>{const tr=tStat(t),te=el.querySelector(`[data-topic="${t.id}"]`);if(!te)return;
  te.querySelector('[data-f="ttl"]').textContent=`> ${t.name||'TEMA'} // NOTA: ${tr.grade==null?'—':tr.grade.toFixed(2)}`;
  te.querySelector('[data-f="tsum"]').innerHTML=wSt(tr.W);
  t.criteria.forEach(c=>{const a=cAvg(c),ce=te.querySelector(`[data-crit="${c.id}"]`);if(ce)ce.querySelector('[data-f="cavg"]').textContent=a==null?'—':a.toFixed(2);});
 });
 if(openSim.has(id))runSim(id);
}
function upgSub(s){if(s.topics)return s;return{id:s.id,name:s.name,topics:[{id:uid(),name:'Tema 1',criteria:(s.secs||[]).map(x=>({id:uid(),n:x.n,w:x.w,notes:x.g==null?[]:[{id:uid(),l:'Nota',g:x.g}]}))}]};}
function seedSub(){
 const c=(n,w,ns)=>({id:uid(),n,w,notes:ns.map(([l,g])=>({id:uid(),l,g}))}),t=(name,criteria)=>({id:uid(),name,criteria});
 return[{id:uid(),name:'Sistemas Operativos',topics:[
  t('Tema 1: Procesos y planificación',[c('Actividades',20,[['Act 1',8.5],['Act 2',7]]),c('Examen',80,[['Examen parcial',7.5]])]),
  t('Tema 2: Gestión de memoria',[c('Prácticas',40,[['Práctica 1',9],['Práctica 2',8]]),c('Examen',60,[['Examen parcial 2',6]])]),
  t('Tema 3: Sistemas de ficheros',[c('Prácticas',40,[]),c('Examen',60,[])])]}];
}
function renderDock(){
 $('dock').innerHTML=S.links.map(l=>`<a class="btn btn-sm" href="${esc(l.u)}" target="_blank" rel="noopener noreferrer">» ${esc(l.n)}</a>`).join('')+'<button class="btn btn-sm btn-pri" data-links>[ + ]</button>';
}
function openLinks(){
 modal(`<div class="p-5 space-y-4"><div class="flex justify-between items-center gap-3"><h3 class="font-bold text-acid">// ACCESOS RÁPIDOS</h3><button class="btn btn-sm btn-x" data-close>[ x ]</button></div>
 <div class="space-y-3">${S.links.map((l,i)=>`<div class="flex gap-2 items-start" data-lk="${i}"><div class="flex-1 min-w-0 space-y-2"><input class="inp" data-f="n" value="${esc(l.n)}"><input class="inp" data-f="u" value="${esc(l.u)}"></div><button class="btn btn-sm btn-x" data-dl="${i}">[ x ]</button></div>`).join('')}</div>
 <form id="lkF" class="space-y-2 pt-3 border-t border-line"><div class="text-mute text-sm">> NUEVO ENLACE</div><input class="inp" name="n" placeholder="NOMBRE" required><div class="flex gap-2"><input class="inp" name="u" placeholder="https://..." required><button class="btn btn-pri" type="submit">[ + ]</button></div></form></div>`);
 $('lkF').onsubmit=x=>{x.preventDefault();const f=new FormData($('lkF'));S.links.push({n:String(f.get('n')).trim().toUpperCase(),u:normUrl(f.get('u'))});save();renderDock();openLinks();};
}

let MPASS=null;
const b64=u=>{let s='';new Uint8Array(u).forEach(x=>{s+=String.fromCharCode(x);});return btoa(s);};
const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function keyFor(pass,salt){const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:200000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);}
async function packS(){
 if(!CFG.enc)return JSON.stringify(S);
 if(!CFG.encSalt){CFG.encSalt=b64(crypto.getRandomValues(new Uint8Array(16)));saveCfg();}
 const iv=crypto.getRandomValues(new Uint8Array(12)),key=await keyFor(MPASS,unb64(CFG.encSalt));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(S)));
 return JSON.stringify({enc:1,salt:CFG.encSalt,iv:b64(iv),data:b64(ct)});
}
async function unpackEnv(o){
 let pt;
 try{const key=await keyFor(MPASS,unb64(o.salt));pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(o.iv)},key,unb64(o.data));}
 catch(_){throw new Error('CLAVE INCORRECTA');}
 return JSON.parse(new TextDecoder().decode(pt));
}
function renderAll(){renderMando();renderHabits();renderCal();renderSubjects();renderDock();renderPad();renderSchedule();applyLang();}

document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
$('btnAddSubj').onclick=()=>{const id=uid();S.subjects.push({id:uid(),name:'NUEVA ASIGNATURA',topics:[{id,name:'Tema 1',criteria:[{id:uid(),n:'Actividades',w:20,notes:[]},{id:uid(),n:'Examen',w:80,notes:[]}]}]});openT.add(id);save();renderSubjects();};
$('taskForm').onsubmit=e=>{e.preventDefault();const t=$('taskText').value.trim();if(!t)return;S.tasks.push({id:uid(),text:t,crit:$('taskCrit').checked});$('taskText').value='';$('taskCrit').checked=false;save();renderMando();};
$('focus').addEventListener('click',e=>{
 const tg=e.target.closest('[data-tog]'),dt=e.target.closest('[data-deltask]');
 if(tg){const k=tg.dataset.tog;S.done[k]=!S.done[k];save();renderMando();}
 if(dt){const id=dt.dataset.deltask;S.tasks=S.tasks.filter(t=>t.id!==id);delete S.done['t:'+id];save();renderMando();}
});
$('subjGrid').addEventListener('input',e=>{
 const k=e.target.dataset.k,v=e.target.value,cd=e.target.closest('[data-subj]');if(!cd)return;
 const s=subj(cd.dataset.subj);
 if(k==='target'){runSim(s.id);return;}
 const t=s.topics.find(x=>x.id===e.target.closest('[data-topic]')?.dataset.topic);
 const c=t&&t.criteria.find(x=>x.id===e.target.closest('[data-crit]')?.dataset.crit);
 const n=c&&c.notes.find(x=>x.id===e.target.closest('[data-sn]')?.dataset.sn);
 if(k==='sname')s.name=v;
 if(k==='tname'&&t)t.name=v;
 if(k==='cname'&&c)c.n=v;
 if(k==='cw'&&c)c.w=parseFloat(v)||0;
 if(k==='nl'&&n)n.l=v;
 if(k==='ng'&&n)n.g=isNaN(parseFloat(v))?null:parseFloat(v);
 save();paint(s.id);
});
$('subjGrid').addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 const cd=b.closest('[data-subj]'),s=subj(cd.dataset.subj),a=b.dataset.act;
 const tp=b.closest('[data-topic]'),cr=b.closest('[data-crit]');
 const t=tp&&s.topics.find(x=>x.id===tp.dataset.topic),c=t&&cr&&t.criteria.find(x=>x.id===cr.dataset.crit);
  if(a==='delSubj'){if(confirm('¿Eliminar asignatura y todos sus temas?')){S.subjects=S.subjects.filter(x=>x!==s);save();renderSubjects();}return;}
 if(a==='addTopic'){const id=uid();s.topics.push({id,name:'Tema '+(s.topics.length+1),criteria:[]});openT.add(id);save();renderSubjects();return;}
 if(a==='sim'){openSim.has(s.id)?openSim.delete(s.id):openSim.add(s.id);cd.querySelector('[data-f="simbox"]').classList.toggle('hidden',!openSim.has(s.id));if(openSim.has(s.id))runSim(s.id);return;}
 if(!t)return;
 if(a==='togTopic'){openT.has(t.id)?openT.delete(t.id):openT.add(t.id);tp.querySelector('[data-f="body"]').classList.toggle('hidden',!openT.has(t.id));return;}
 if(a==='delTopic'){if(confirm('¿Eliminar tema?')){s.topics=s.topics.filter(x=>x!==t);save();renderSubjects();}return;}
 if(a==='addCrit'){t.criteria.push({id:uid(),n:'Nuevo criterio',w:0,notes:[]});save();renderSubjects();return;}
 if(!c)return;
 if(a==='addRec'){const on=c.notes.find(x=>x.id===b.closest('[data-sn]').dataset.sn);if(on){c.notes.splice(c.notes.indexOf(on)+1,0,{id:uid(),l:'RECUP · '+on.l,g:null,rec:true,of:on.id});save();renderSubjects();}return;}
 if(a==='delCrit'){t.criteria=t.criteria.filter(x=>x!==c);save();renderSubjects();}
 if(a==='addNote'){c.notes.push({id:uid(),l:'Nota '+(c.notes.length+1),g:null});save();renderSubjects();}
 if(a==='delNote'){const nid=b.closest('[data-sn]').dataset.sn;c.notes=c.notes.filter(x=>x.id!==nid&&x.of!==nid);save();renderSubjects();}
});
$('dock').addEventListener('click',e=>{if(e.target.closest('[data-links]'))openLinks();});

$('modal').addEventListener('click',e=>{if(e.target.id==='modal')closeModal();});
$('modalBox').addEventListener('click',e=>{
 const t=e.target;
 if(t.closest('[data-close]'))return closeModal();
 const dl=t.closest('[data-dl]');if(dl){S.links.splice(+dl.dataset.dl,1);save();renderDock();openLinks();return;}
 if(t.closest('#btnReset')){if(confirm('¿Borrar todos los datos y restaurar los ejemplos?')){S=seed();save();closeModal();renderAll();toast('> DATOS RESTAURADOS');}return;}
 const rb=t.closest('[data-rb]');if(rb)return startListen(rb.dataset.rb);
 if(t.closest('[data-rdef]')){KEYS=Object.assign({},DEFK);saveKeys();return openKeys();}
 const dc=t.closest('[data-delc]');if(dc){const id=dc.dataset.delc;S.schedule=S.schedule.filter(x=>x.id!==id);save();closeModal();renderAll();return;}
 
});
$('modalBox').addEventListener('change',e=>{
 const r=e.target.closest('[data-lk]'),k=e.target.dataset.f,L=r&&S.links[+r.dataset.lk];
 if(!L||!k)return;
 L[k]=k==='u'?normUrl(e.target.value):e.target.value.trim();save();renderDock();
});
document.addEventListener('keydown',e=>{
 if(['Shift','Control','Alt','Meta'].includes(e.key))return;
 if(LISTEN){e.preventDefault();if(e.key!=='Escape'){const k=kn(e.key);Object.keys(KEYS).forEach(a=>{if(KEYS[a]===k)KEYS[a]='';});KEYS[LISTEN]=k;saveKeys();toast('> '+LBL[LISTEN]+' → ['+kl(k)+']');}LISTEN=null;openKeys();return;}
 const open=$('modal').classList.contains('flex');
 if(e.key==='Escape'){if(CPK)hideCP();if(open)closeModal();toggleDrawer(false);toggleAI(false);return;}
 if(open||e.ctrlKey||e.metaKey||e.altKey)return;
 if(e.target.closest&&e.target.closest('input,textarea,select,[contenteditable]'))return;
 const k=kn(e.key),a=Object.keys(KEYS).find(x=>KEYS[x]&&KEYS[x]===k);
 if(a){e.preventDefault();run(a);}
});

function seedX(){
 const H=[uid(),uid(),uid()],hl={};
 [1,2,3].forEach(k=>{hl[addD(-k)]={[H[0]]:true,[H[1]]:true,[H[2]]:true};});
 hl[addD(-4)]={[H[0]]:true};
 const c=(d,s,e,n,r)=>({id:uid(),day:d,start:s,end:e,subject:n,room:r});
 return{
  habits:[{id:H[0],name:'Revisar Moodle'},{id:H[1],name:'Estudiar 1 h'},{id:H[2],name:'Ejercicio'}],hlog:hl,
  notes:[
   {id:uid(),t:'Comandos Linux',b:'sudo apt update && sudo apt upgrade -y\nls -la\nfind . -name "*.log" -mtime +7 -delete\ntar -czvf backup.tar.gz carpeta/\ngrep -rn "TODO" ./src'},
   {id:uid(),t:'Recordatorio',b:'Preguntar al profesor la fecha del examen de Cálculo.\nLlevar calculadora científica.'},
   {id:uid(),t:'Snippet Python',b:'import csv\nwith open("notas.csv") as f:\n    print(sum(float(r["nota"]) for r in csv.DictReader(f)))'}],
  schedule:[c(1,'08:30','10:00','Cálculo I','A-203'),c(1,'10:15','11:45','Programación','B-101'),c(2,'09:00','10:30','Historia','C-02'),c(2,'12:00','13:30','Cálculo I','A-203'),c(3,'08:30','10:00','Programación','B-101'),c(4,'10:00','11:30','Historia','C-02'),c(4,'11:45','13:15','Cálculo I','A-203'),c(5,'09:00','11:00','Laboratorio Física','LAB-3')]
 };
}

/* ---- Scratchpad ---- */
function toggleDrawer(f){const d=$('pad'),o=f??d.classList.contains('translate-x-full');if(o)toggleAI(false);d.classList.toggle('translate-x-full',!o);d.classList.toggle('invisible',!o);}
function renderPad(){$('padList').innerHTML=S.notes.length?S.notes.map(n=>`<div class="border border-line bg-bg" data-note="${n.id}"><div class="flex items-center gap-2 p-2 border-b border-line"><input class="inp" data-nk="t" value="${esc(n.t)}" placeholder="título"><button class="btn btn-sm" data-ncopy>[ COPIAR ]</button><button class="btn btn-sm btn-x" data-ndel>[ x ]</button></div><textarea class="inp resize-y" data-nk="b" rows="7" spellcheck="false" placeholder="> nota, comando o snippet...">${esc(n.b)}</textarea></div>`).join(''):'<div class="text-mute">> SIN NOTAS · PULSA [ + NOTA ]</div>';}
const copyText=t=>(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).catch(()=>{const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove();}).then(()=>toast('> COPIADO'));
$('btnPad').onclick=()=>toggleDrawer();
$('btnPadClose').onclick=()=>toggleDrawer(false);
$('btnNoteAdd').onclick=()=>{S.notes.unshift({id:uid(),t:'NOTA '+new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}),b:''});save();renderPad();$('padList').querySelector('textarea').focus();};
$('padList').addEventListener('input',e=>{const card=e.target.closest('[data-note]'),k=e.target.dataset.nk;if(!card||!k)return;S.notes.find(x=>x.id===card.dataset.note)[k]=e.target.value;save();});
$('padList').addEventListener('click',e=>{
 const card=e.target.closest('[data-note]');if(!card)return;const n=S.notes.find(x=>x.id===card.dataset.note);
 if(e.target.closest('[data-ncopy]'))copyText(n.b);
 if(e.target.closest('[data-ndel]')&&confirm('¿Borrar nota?')){S.notes=S.notes.filter(x=>x!==n);save();renderPad();}
});

/* ---- Hábitos diarios ---- */
const dOff=n=>addD(-n);
const doneDay=ds=>{const hs=S.habits.filter(h=>(h.createdAt||'0000-00-00')<=ds);return hs.length>0&&hs.every(h=>(S.hlog[ds]||{})[h.id]);};
function streak(){let n=0,o=doneDay(dOff(0))?0:1;while(o<3650&&doneDay(dOff(o))){n++;o++;}return n;}
function renderHabits(){
 const t=dOff(0),on=S.habits.filter(h=>(S.hlog[t]||{})[h.id]).length;
 $('streak').innerHTML=`STREAK: <span class="text-2xl">${streak()}</span> DÍAS <span class="text-mute text-sm">· HOY ${on}/${S.habits.length}</span>`;
 $('habits').innerHTML=S.habits.length?S.habits.map(h=>{const d=(S.hlog[t]||{})[h.id];return `<div class="flex items-center gap-2 border border-line bg-bg px-2 py-1"><button class="btn btn-sm" data-htog="${h.id}">${d?'■':'□'}</button><span class="${d?'line-through text-mute':''}">${esc(h.name)}</span><button class="btn btn-sm btn-x" data-hdel="${h.id}">[ x ]</button></div>`;}).join(''):'<div class="text-mute">> SIN HÁBITOS · AÑADE UNO ABAJO</div>';
}
$('habitForm').onsubmit=e=>{e.preventDefault();const v=$('habitText').value.trim();if(!v)return;S.habits.push({id:uid(),name:v,createdAt:ymd(new Date())});$('habitText').value='';save();renderHabits();};
$('habits').addEventListener('click',e=>{
 const tg=e.target.closest('[data-htog]'),dl=e.target.closest('[data-hdel]');
 if(tg){const t=dOff(0),id=tg.dataset.htog;S.hlog[t]=S.hlog[t]||{};S.hlog[t][id]=!S.hlog[t][id];save();renderHabits();}
 if(dl&&confirm('¿Quitar hábito?')){const id=dl.dataset.hdel;S.habits=S.habits.filter(h=>h.id!==id);gc();save();renderHabits();}
});

/* ---- Horario en vivo ---- */
const DAYS=['LUNES','MARTES','MIÉRCOLES','JUEVES','VIERNES'];
const toM=h=>{const[a,b]=h.split(':');return a*60+ +b;};
const hms=s=>[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(x=>String(x).padStart(2,'0')).join(':');
const curDay=()=>{const w=new Date().getDay();return w===0?7:w;};
function liveState(){
 const d=new Date(),now=d.getHours()*3600+d.getMinutes()*60+d.getSeconds();
 const L=S.schedule.filter(c=>+c.day===curDay()).sort((a,b)=>toM(a.start)-toM(b.start));
 return{cur:L.find(c=>now>=toM(c.start)*60&&now<toM(c.end)*60),nxt:L.find(c=>toM(c.start)*60>now),now};
}
let lastMin=null;
function renderSchedule(){
 const {cur}=liveState(),cd=curDay();lastMin=new Date().getMinutes();
 $('live').innerHTML=`<div class="text-mute text-sm">> ${DAYS[cd-1]||'FIN DE SEMANA'} · ${new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})}</div>
 <div class="font-bold mt-1 ${cur?'text-acid':'text-mute'}">${cur?'■ EN CURSO · '+esc(cur.subject)+' · '+esc(cur.room||'—'):'■ SIN CLASE ACTIVA'}</div>
 <div class="text-2xl font-bold mt-2" id="liveCnt"></div><div class="text-mute text-sm" id="liveSub"></div>`;
 $('week').innerHTML=DAYS.map((n,i)=>{const day=i+1,L=S.schedule.filter(c=>+c.day===day).sort((a,b)=>toM(a.start)-toM(b.start));
  return `<div class="bg-panel p-3 min-h-[140px]"><div class="font-bold mb-3 ${day===cd?'text-acid':'text-mute'}">${day===cd?'■ ':''}${n}</div>${L.map(c=>{const on=cur&&cur.id===c.id;return `<div data-cls="${c.id}" class="p-2 mb-2 cursor-pointer border border-line bg-bg" style="${on?'background:var(--accent);color:#050505;border-color:var(--accent);box-shadow:0 0 0 2px var(--accent),0 0 16px var(--accent)':''}"><div class="text-sm font-bold">${c.start} – ${c.end}</div><div class="break-words">${esc(c.subject)}</div><div class="text-sm ${on?'':'text-mute'}">${esc(c.room||'—')}</div></div>`;}).join('')||'<div class="text-mute text-sm">> libre</div>'}</div>`;}).join('');
 countdown();
}
function countdown(){
 const c=$('liveCnt');if(!c)return;
 const {cur,nxt,now}=liveState();
 if(cur){c.textContent='FIN EN '+hms(toM(cur.end)*60-now);$('liveSub').textContent=nxt?`siguiente: ${nxt.start} · ${nxt.subject}`:'última clase de hoy';}
 else if(nxt){c.textContent='INICIO EN '+hms(toM(nxt.start)*60-now);$('liveSub').textContent=`${nxt.start} · ${nxt.subject}`;}
 else{c.textContent='—';$('liveSub').textContent='no quedan clases hoy';}
}
let lastDay=ymd(new Date());
function tick(){
 const dd=ymd(new Date());
 if(dd!==lastDay){lastDay=dd;renderMando();renderHabits();renderCal();}
 const m=new Date().getMinutes();if(m!==lastMin){renderSchedule();}else countdown();
}
function openClass(c,day){
 const x=c||{day:Math.min(Math.max(curDay(),1),5),start:'08:00',end:'09:30',subject:'',room:''};
 modal(`<form id="clsF" class="p-5 space-y-4"><div class="flex justify-between items-center gap-3"><h3 class="font-bold text-acid">// ${c?'EDITAR':'NUEVA'} CLASE</h3><button type="button" class="btn btn-sm btn-x" data-close>[ x ]</button></div>
 <label class="block"><span class="text-mute text-sm">> ASIGNATURA</span><input class="inp" name="subject" required value="${esc(x.subject)}" list="sl2"><datalist id="sl2">${S.subjects.map(s=>`<option value="${esc(s.name)}">`).join('')}</datalist></label>
 <div class="grid grid-cols-2 gap-3"><label class="block"><span class="text-mute text-sm">> DÍA</span><select class="inp" name="day">${DAYS.map((d,i)=>`<option value="${i+1}"${i+1===+x.day?' selected':''}>${d}</option>`).join('')}</select></label>
 <label class="block"><span class="text-mute text-sm">> AULA</span><input class="inp" name="room" value="${esc(x.room)}"></label></div>
 <div class="grid grid-cols-2 gap-3"><label class="block"><span class="text-mute text-sm">> INICIO</span><input class="inp" type="time" name="start" required value="${x.start}"></label>
 <label class="block"><span class="text-mute text-sm">> FIN</span><input class="inp" type="time" name="end" required value="${x.end}"></label></div>
 <div class="flex justify-between items-center gap-2 pt-2">${c?`<button type="button" class="btn btn-x" data-delc="${c.id}">[ ELIMINAR ]</button>`:'<span></span>'}<button class="btn btn-pri" type="submit">[ GUARDAR ]</button></div></form>`);
 $('clsF').onsubmit=e=>{e.preventDefault();const f=new FormData($('clsF')),d={subject:f.get('subject').trim(),day:+f.get('day'),room:f.get('room').trim(),start:f.get('start'),end:f.get('end')};
  if(toM(d.end)<=toM(d.start)){toast('> FIN DEBE SER POSTERIOR AL INICIO');return;}
  if(c)Object.assign(c,d);else S.schedule.push({id:uid(),...d});save();closeModal();renderAll();};
}
$('btnAddClass').onclick=()=>openClass(null);
$('week').addEventListener('click',e=>{const c=e.target.closest('[data-cls]');if(c)openClass(S.schedule.find(x=>x.id===c.dataset.cls));});

/* ---- Atajos configurables (en este dispositivo) ---- */
const DEFK={t1:'1',t2:'2',t3:'3',t4:'4',pad:'s',add:'n'};
const LBL={t1:'Pestaña 01 · Centro de mando',t2:'Pestaña 02 · Calendario',t3:'Pestaña 03 · Notas',t4:'Pestaña 04 · Horario',pad:'Scratchpad lateral',add:'Nueva tarea / evento'};
const TABS=['mando','cal','notas','horario'];
let KEYS=Object.assign({},DEFK,CFG.keys||{});
const kn=k=>k.length===1?k.toLowerCase():k;
const kl=k=>k===' '?'SPACE':k.toUpperCase();
function saveKeys(){CFG.keys=KEYS;saveCfg();}
function startListen(a){LISTEN=a;openKeys();}
function run(a){
 if(a[0]==='t'){showTab(TABS[+a[1]-1]);return;}
 if(a==='pad'){toggleDrawer();return;}
 if(a==='add'){if(!$('v-mando').classList.contains('hidden'))return $('taskText').focus();openDay(ymd(new Date()));}
}


async function init(){
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();
 // Primero la restauración: si localStorage estaba vacío, IndexedDB puede tener datos reales. Nada de sync ni de escrituras antes de esto.
 if(BOOT_EMPTY)await restoreIdb();
 if(window.AkadDrive)AkadDrive.init();
 applyAccent();applyFs();
 BOOTING=false;gc();persistLocal();saveCfg();
 if(CFG.ai&&(!CFG.ai.model||CFG.ai.model==='gemini-3.8-flash')){CFG.ai.model='gemini-2.5-flash';saveCfg();}
 if(CFG.moodle&&CFG.moodle.auto&&CFG.moodle.url)setTimeout(()=>syncMoodle(false),1500);
 renderAll();showTab('mando'); 
 setInterval(()=>{renderMando();renderHabits();renderCal();},6e4);
 setInterval(tick,1000);
}
init().catch(err=>{console.error(err);toast('> ERROR AL INICIAR · '+err.message);});
