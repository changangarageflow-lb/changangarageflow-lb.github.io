/* live.js · one shared live garage: a Firebase Realtime Database behind every phone, a car for each customer,
   and private test garages. Loaded after journey.js. */
(function(){
const DB_URL=(window.GF_DB_URL||'').replace(/\/+$/,'');   // set in config.js
/* garages: everyone shares the main one; anyone can open a private test garage that never mixes with it */
const qs=new URLSearchParams(location.search);
const clean=r=>String(r||'').trim().toLowerCase().replace(/\s+/g,'-').replace(/[^a-z0-9-]/g,'').slice(0,24);
let ROOM=clean(qs.get('garage'))||clean((()=>{try{return localStorage.getItem('gf-room')}catch{return ''}})())||'class';
try{localStorage.setItem('gf-room',ROOM)}catch{}
const ROOT='gf/'+(ROOM==='local'?'class':ROOM);
const L=window.GFlive={room:ROOM,url:DB_URL,on:!!DB_URL&&ROOM!=='local',ready:false,tree:{},mirror:{},dirty:false,status:DB_URL&&ROOM!=='local'?'connecting':'local',people:0};

/* ---------- who am I ---------- */
const lsGet=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
L.me=lsGet('gf-me',null);L.unlock=lsGet('gf-unlock',{});
L.devId=lsGet('gf-dev',null)||(()=>{const id=Math.random().toString(36).slice(2,10);lsSet('gf-dev',id);return id})();
const meName=()=>L.me?L.me.name:'Nour Haddad';

/* ---------- flatten state into paths whose values are JSON strings (Firebase drops empty arrays and nulls otherwise) ---------- */
const K=s=>String(s).replace(/[.#$\[\]\/]/g,'_');
const h32=s=>{let h=2166136261;for(const c of String(s))h=Math.imul(h^c.charCodeAt(0),16777619);return (h>>>0).toString(36)};
const ek=e=>e.at+'_'+h32((e.text||'')+(e.who||'')+(e.via||''));
L.flatten=st=>{const o={},J=JSON.stringify;
 (st.jobs||[]).forEach(j=>{if(!j._pending)o['jobs/'+K(j.id)]=J(j)});
 (st.inventory||[]).forEach((x,i)=>o['inventory/'+K(x.id)]=J([i,x]));
 (st.orders||[]).forEach((x,i)=>o['orders/'+K(x.id)]=J([i,x]));
 (st.events||[]).forEach(e=>o['events/'+ek(e)]=J(e));
 const ext=st.ext||{};(ext.vehicles||[]).forEach((v,i)=>o['vehicles/'+K(v.plate)]=J([i,v]));(ext.messages||[]).forEach(m=>o['messages/'+ek(m)]=J(m));
 const {vehicles,messages,...rest}=ext;o['s/ext']=J(rest);o['s/config']=J(st.config||null);
 ['version','wip','presentationSetup'].forEach(k=>o['s/'+k]=J(st[k]??null));return o};
const leaves=t=>{const o={};['jobs','inventory','orders','events','vehicles','messages','s'].forEach(c=>Object.entries((t&&t[c])||{}).forEach(([k,v])=>{if(typeof v==='string')o[c+'/'+k]=v}));return o};
const P=v=>{try{return JSON.parse(v)}catch{return null}};
const num=id=>+String(id).split('-')[1]||0;
L.build=t=>{const g=c=>Object.values((t&&t[c])||{}).map(P).filter(Boolean);const s=(t&&t.s)||{};
 const ext=P(s.ext)||{};ext.vehicles=g('vehicles').sort((a,b)=>a[0]-b[0]).map(x=>x[1]);ext.messages=g('messages').sort((a,b)=>b.at-a.at).slice(0,60);
 return {version:P(s.version)??1,wip:P(s.wip)??2,presentationSetup:P(s.presentationSetup)??true,config:P(s.config)||undefined,
  jobs:g('jobs').sort((a,b)=>num(a.id)-num(b.id)),inventory:g('inventory').sort((a,b)=>a[0]-b[0]).map(x=>x[1]),orders:g('orders').sort((a,b)=>a[0]-b[0]).map(x=>x[1]),
  events:g('events').sort((a,b)=>b.at-a.at).slice(0,40),ext}};
/* merge remote into the live state object in place, so open dialogs keep working on the same objects */
const refill=(o,n)=>{Object.keys(o).forEach(k=>{if(!(k in n))delete o[k]});Object.assign(o,n);return o};
const mergeList=(cur,next,key)=>{const by=new Map((cur||[]).map(x=>[x[key],x]));return next.map(n=>by.has(n[key])?refill(by.get(n[key]),n):n)};
L.merge=n=>{const pend=(state.jobs||[]).filter(j=>j._pending);state.jobs=mergeList(state.jobs,n.jobs,'id').concat(pend);state.inventory=mergeList(state.inventory,n.inventory,'id');state.orders=mergeList(state.orders,n.orders,'id');state.events=n.events;
 ['version','wip','presentationSetup'].forEach(k=>state[k]=n[k]);if(n.config)state.config=refill(state.config||{},n.config);
 const ext=state.ext||(state.ext={});const nv=n.ext.vehicles,nm=n.ext.messages;refill(ext,n.ext);ext.vehicles=mergeList(nv&&state.ext.vehicles,nv,'plate');ext.messages=nm};

/* ---------- tree helpers ---------- */
const setAt=(t,path,val)=>{const ps=path.split('/').filter(Boolean);if(!ps.length)return val;let o=t;for(let i=0;i<ps.length-1;i++){if(typeof o[ps[i]]!=='object'||!o[ps[i]])o[ps[i]]={};o=o[ps[i]]}if(val===null)delete o[ps.at(-1)];else o[ps.at(-1)]=val;return t};

/* ---------- push local changes (called by save) ---------- */
let flushT=null;
L.push=()=>{if(!L.on||!L.ready)return;clearTimeout(flushT);flushT=setTimeout(flush,60)};
const flush=()=>{const f=L.flatten(state),up={};for(const k in f)if(L.mirror[k]!==f[k])up[k]=f[k];for(const k in L.mirror)if(!(k in f))up[k]=null;
 const n=Object.keys(up).length;if(!n)return;L.mirror=f;Object.entries(up).forEach(([k,v])=>setAt(L.tree,k,v));
 fetch(`${L.url}/${ROOT}.json`,{method:'PATCH',body:JSON.stringify(up)}).then(r=>{if(!r.ok)throw new Error(r.status);setStatus('live')}).catch(()=>{setStatus('error');L.mirror={}})};

/* ---------- receive remote changes ---------- */
const busy=()=>{const a=document.activeElement,d=document.getElementById('dialog');return (d&&d.open)||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.type!=='checkbox'&&a.type!=='radio')};
let applyT=null;
const applyRemote=()=>{clearTimeout(applyT);applyT=setTimeout(()=>{const before=mySnapshot();L.merge(L.build(L.tree));L.mirror=leaves(L.tree);notifyMine(before);L.fixMyHolds();if(busy())L.dirty=true;else render()},80)};
setInterval(()=>{if(L.dirty&&!busy()){L.dirty=false;render()}},700);
const mySnapshot=()=>Object.fromEntries((state.jobs||[]).filter(j=>identityKey(j.customer)===identityKey(meName())).map(j=>[j.id,j.status+'|'+(j.extraReq?.state||'')+'|'+(j.diagnosed&&!j.approval?'q':'')]));
const notifyMine=before=>{if(!L.me||V.route()?.p!=='customer')return;const now=mySnapshot();for(const id in now){if(before[id]&&before[id]!==now[id]){const j=state.jobs.find(x=>x.id===id);const s=now[id].split('|');const msg=s[1]==='pending'?`${id}: the garage needs your approval for extra work`:s[2]==='q'?`${id}: your quote is ready to approve`:{scheduled:`${id} is confirmed for ${j.date?nice(j.date):''} ${j.start!=null?clock(j.start):''}`,running:`${id}: your car is in repair`,qc:`${id}: quality check before release`,done:`${id} is ready to collect`}[s[0]];if(msg)toast(msg)}}};

/* ---------- connection ---------- */
const setStatus=s=>{L.status=s;const el=document.getElementById('gf-live');if(el)el.outerHTML=L.badge()};
L.gname=()=>ROOM==='class'?'Main garage':ROOM==='local'?'Practice on this device':`Test garage “${ROOM}”`;
L.badge=()=>{const s=L.status,n=Math.max(1,L.people),lab=s==='live'?`${L.gname()} · ${n} connected`:s==='connecting'?'Connecting…':s==='error'?'Offline · retrying':L.gname();return `<a id="gf-live" href="#portals" class="gf-live ${s} ${ROOM==='class'?'room-class':'room-test'}" title="Change garage">${esc(lab)}</a>`};
L.connect=()=>{if(!L.on)return;let es;try{es=new EventSource(`${L.url}/${ROOT}.json`)}catch{setStatus('error');return}
 const onData=(type,e)=>{const d=P(e.data);if(!d)return;if(type==='put')L.tree=d.path==='/'?(d.data||{}):setAt(L.tree,d.path,d.data);else Object.entries(d.data||{}).forEach(([k,v])=>setAt(L.tree,(d.path==='/'?'':d.path)+'/'+k,v));
  if(!L.ready){L.ready=true;setStatus('live');if(!L.tree.jobs){/* empty database: this phone seeds the shared garage */state=seed();delete state.ext;ensureGarageSettings();gxEnsure();GX.bgEnsure();L.mirror={};flush();render();return}}
  else setStatus('live');
  if(L.tree.presence)countPeople();
  if(d.path.startsWith('/presence'))return;applyRemote()};
 es.addEventListener('put',e=>onData('put',e));es.addEventListener('patch',e=>onData('patch',e));
 es.addEventListener('cancel',()=>setStatus('error'));es.onerror=()=>setStatus('error')};
const countPeople=()=>{const t=Date.now();L.people=Object.values(L.tree.presence||{}).filter(p=>p&&t-p.at<90000).length;const el=document.getElementById('gf-live');if(el&&L.status==='live')el.textContent=`${L.gname()} · ${Math.max(1,L.people)} connected`};
const beat=()=>{if(!L.on||!L.ready)return;const r=V.route();fetch(`${L.url}/${ROOT}/presence/${L.devId}.json`,{method:'PUT',body:JSON.stringify({at:Date.now(),role:r?r.p:'chooser',name:L.me?L.me.name:''})}).catch(()=>{})};
setInterval(beat,30000);setInterval(countPeople,15000);

/* ---------- customer identity: everyone gets a demo Changan ---------- */
customerJobs=function(){return state.jobs.filter(j=>identityKey(j.customer)===identityKey(meName()))};
GX.myVehicles=()=>(state.ext.vehicles||[]).filter(v=>identityKey(v.owner)===identityKey(meName()));
GX.inbox=(()=>{const base=GX.inbox;return ()=>{const m=(state.ext.messages||[]).filter(x=>identityKey(x.who)===identityKey(meName())).slice(0,4);return m.length?V.card('Messages from the garage',`<ol class="j-feed">${m.map(x=>`<li><i style="background:#0E7C7B">${esc(String(x.via||'A')[0])}</i><div><b>${esc(x.text)}</b><small>${esc(x.via)} · ${GX.ago2(x.at)}</small></div></li>`).join('')}</ol>`):''}})();
const nf=V.newForm;V.newForm=desk=>{const f=nf(desk);if(!desk&&L.me){f.customer=L.me.name;f.phone=L.me.phone}return f};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const THIS_YEAR=+today().slice(0,4),YEARS=Array.from({length:8},(_,k)=>THIS_YEAR-k);
/* a car of a given model and year: delivered in that year, last check-up about 11 months ago, so it is due soon */
L.makeCar=(name,model,year)=>{year=+year||THIS_YEAR-2;const plate=`B ${rnd(100000,999999)}`,sinceSvc=rnd(335,350),age=Math.max(sinceSvc,Math.round((THIS_YEAR-year)*365+rnd(60,200))),perDay=rnd(28,36),kmNow=Math.round(age*perDay),kmSvc=Math.max(0,kmNow-rnd(8300,9000));
 return GX.V(name,L.me.phone,model,plate,'LS5DEMO'+rnd(1000000,9999999),age,[[age,0],[sinceSvc,kmSvc],[12,kmNow]],[sinceSvc,kmSvc],'WhatsApp',true,'private','Online',{year,hist:[[age,'Delivered new from the showroom',0]].concat(age>sinceSvc+30?[[sinceSvc,'Periodic check-up',kmSvc]]:[]),demo:true})};
L.myCars=()=>{if(!L.me)return[];if(!Array.isArray(L.me.cars))L.me.cars=L.me.model?[{model:L.me.model,year:L.me.year||THIS_YEAR-2,plate:L.me.plate||null}]:[];return L.me.cars};
L.ensureMyCar=()=>{if(!L.me)return;let changed=false;const mine=GX.myVehicles();L.myCars().forEach(c=>{if(c.plate&&mine.some(v=>v.plate===c.plate))return;const v=L.makeCar(L.me.name,c.model,c.year);if(c.plate)v.plate=c.plate;else c.plate=v.plate;state.ext.vehicles.push(v);changed=true});
 mine.forEach(v=>{if(!v.year){const c=L.myCars().find(x=>x.plate===v.plate);v.year=c?c.year:THIS_YEAR-2;changed=true}});if(changed){lsSet('gf-me',L.me);save()}};
L.addCar=(model,year)=>{L.myCars().push({model,year:+year,plate:null});L.ensureMyCar();log(`${L.me.name} added a ${model.replace('Changan ','')} (${year})`);save()};
L.join=(first,cars)=>{let name=first.trim().replace(/\s+/g,' ').slice(0,24);name=name.charAt(0).toUpperCase()+name.slice(1);
 const taken=new Set((state.ext.vehicles||[]).map(v=>identityKey(v.owner)).concat(state.jobs.map(j=>identityKey(j.customer))));let n=name,i=2;while(taken.has(identityKey(n)))n=`${name} ${i++}`;
 L.me={name:n,phone:`+961 70 ${rnd(100,999)} ${rnd(100,999)}`,cars:cars.map(c=>({model:c.model,year:+c.year,plate:null}))};lsSet('gf-me',L.me);L.ensureMyCar();V.form=null;log(`${n} joined with ${cars.map(c=>c.model.replace('Changan ','')+' '+c.year).join(' and ')}`);save()};
/* model grid + chosen cars with their year; used when joining and when adding a car later */
L.carPicker=(multi)=>`<p class="gf-lab">${multi?'Pick your Changan (one or more)':'Pick the model'}</p><div class="gf-models">${V.models.map(m=>`<button type="button" class="gf-model" data-model="${esc(m)}" aria-pressed="false">${GX.carPic(m,m,'sm','jm'+esc(m).replace(/\W/g,''))}<span>${esc(m.replace('Changan ',''))}</span></button>`).join('')}</div><div class="gf-chosen" id="gf-chosen"></div>`;
L.bindPicker=(multi)=>{const sel=[];const draw=()=>{document.querySelectorAll('[data-model]').forEach(x=>x.setAttribute('aria-pressed',sel.some(c=>c.model===x.dataset.model)));
  $('#gf-chosen').innerHTML=sel.length?`<p class="gf-lab">${multi&&sel.length>1?'Your cars':'Your car'}</p>${sel.map((c,k)=>`<div class="gf-carrow">${GX.carPic(c.model,c.model,'sm','ch'+k)}<b>${esc(c.model.replace('Changan ',''))}</b><label>Year <select data-year="${k}" class="gf-in">${YEARS.map(y=>`<option ${y===c.year?'selected':''}>${y}</option>`).join('')}</select></label>${multi?`<button type="button" class="gf-x" data-rm="${k}" aria-label="Remove ${esc(c.model)}">✕</button>`:''}</div>`).join('')}`:'';
  document.querySelectorAll('[data-year]').forEach(s=>s.onchange=()=>{sel[+s.dataset.year].year=+s.value});document.querySelectorAll('[data-rm]').forEach(b=>b.onclick=()=>{sel.splice(+b.dataset.rm,1);draw()})};
 document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{const m=b.dataset.model,k=sel.findIndex(c=>c.model===m);if(k>=0)sel.splice(k,1);else{if(!multi)sel.length=0;sel.push({model:m,year:THIS_YEAR-2})}draw()});return sel};
L.joinPage=()=>`<section class="gf-join"><span class="v-pill">Welcome</span><h1>Welcome to the Changan service centre</h1><p>Tell us your first name and pick your Changan. You can then book a visit and follow your car live, from the first request to pick-up.</p>
 <label class="gf-lab" for="gf-name">Your first name</label><input id="gf-name" class="gf-in" maxlength="24" autocomplete="given-name" placeholder="e.g. Maya">
 ${L.carPicker(true)}
 <p class="v-err" id="gf-err" role="alert"></p><button class="v-btn primary gf-go" id="gf-go">Continue</button><p class="v-hint">Your first name is only used inside GarageFlow.</p></section>`;
L.bindJoin=()=>{const sel=L.bindPicker(true);
 $('#gf-go').onclick=()=>{const n=$('#gf-name').value.trim();if(n.length<2)return $('#gf-err').textContent='Type your first name.';if(!sel.length)return $('#gf-err').textContent='Pick at least one model.';L.join(n,sel);location.hash='customer-home';render()}};
L.addCarDialog=()=>{modal('Add a car','Pick the model and the year.',`${L.carPicker(false)}<p class="v-err" id="gf-err" role="alert"></p><div class="dialog-actions"><button class="btn primary" id="gf-add-ok">Add this car</button><button class="btn" id="gf-add-no">Cancel</button></div>`);
 const sel=L.bindPicker(false);$('#gf-add-no').onclick=()=>$('#dialog').close();$('#gf-add-ok').onclick=()=>{if(!sel.length)return $('#gf-err').textContent='Pick a model.';const c=sel[0];$('#dialog').close();L.addCar(c.model,c.year);V.form&&(V.form.car='',V.form.plate='');render();toast(`${c.model} (${c.year}) added to your cars.`)}};
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-addcar]');if(b){e.preventDefault();L.addCarDialog()}});

/* ---------- unique job numbers when many phones book at the same moment ----------
   each new job takes a server-ordered ticket; its rank among all tickets gives the number */
const BASE=1050;
const cjob=V.createJob;V.createJob=d=>{const j=cjob(d);if(L.on&&L.ready){j._pending=true;L.claim(j)}return j};
L.claim=async j=>{const old=j.id;let nid;try{
 const r=await fetch(`${L.url}/${ROOT}/ids.json`,{method:'POST',body:JSON.stringify({at:Date.now(),dev:L.devId})}).then(r=>{if(!r.ok)throw 0;return r.json()});
 const keys=Object.keys(await fetch(`${L.url}/${ROOT}/ids.json?shallow=true`).then(r=>{if(!r.ok)throw 0;return r.json()})||{}).sort();
 const i=keys.indexOf(r.name);if(i<0)throw 0;nid='GF-'+(BASE+1+i);
}catch{nid=old+'-'+L.devId.slice(0,3).toUpperCase()/* offline: local number plus a device tag, so two phones never collide */}
 {j.id=nid;const fix=t=>String(t).split(old).join(nid);state.events.forEach(e=>e.text=fix(e.text));(state.ext.messages||[]).forEach(m=>m.text=fix(m.text));if(V.justBooked===old)V.justBooked=nid;if(V.done===old)V.done=nid}
 delete j._pending;
 /* two phones may have picked the same time: keep the first, move this one to the nearest free time */
 const h=j.hold;if(h&&!GX.free(j,h.date,h.tech,h.resource,h.start)){const a=GX.slotAt(j.family,h.date,h.start,j.hours,j.id)||GX.slots(j.family,h.date).map(x=>x.free&&GX.slotAt(j.family,h.date,x.s,j.hours,j.id)).find(Boolean);if(a){j.hold=a;if(a.start!==h.start)toast(`${clock(h.start)} was just taken: we held ${clock(a.start)} for you instead.`)}else{delete j.hold;toast('That day just filled up: the garage will propose a time.')}}
 save();if(!busy())render();else L.dirty=true};

/* clash rule for held times: the lower booking number keeps the time; a later one moves to the nearest free time */
L.fixMyHolds=()=>{if(!L.me)return;let moved=false;customerJobs().filter(j=>j.hold&&!j._pending&&['requested','waiting','ready'].includes(j.status)).forEach(j=>{const h=j.hold;
 const clash=GX.occ(h.date).some(o=>o.id!==j.id&&!(o.hold&&num(o.id)>num(j.id))&&(o.tech===h.tech||o.resource===h.resource)&&h.start<o.start+o.hours&&h.start+j.hours>o.start);if(!clash)return;
 const a=GX.slotAt(j.family,h.date,h.start,j.hours,j.id)||GX.slots(j.family,h.date).map(x=>x.free&&GX.slotAt(j.family,h.date,x.s,j.hours,j.id)).find(Boolean);
 if(a){j.hold=a;if(a.start!==h.start)toast(`${clock(h.start)} was just taken by another customer: we held ${clock(a.start)} for you instead.`)}else{delete j.hold;toast('That day just filled up: the garage will propose a time.')}moved=true});if(moved)save()};

/* technicians pull today's next job; a slot that already passed without the car is skipped (late or no-show) */
nextPullJob=function(tech){const td=today(),now=GX.nowHour();return state.jobs.filter(j=>j.tech===tech&&j.status==='scheduled'&&j.date===td&&!j.blocker&&!releaseReasons(j).length&&!(j.start!=null&&j.start+j.hours<=now)).sort((a,b)=>(a.start??99)-(b.start??99)||a.created-b.created)[0]};

/* ---------- sign-in page: pick a role (no password), and pick the garage ---------- */
const ROLES=[['customer','I’m a customer','Book a visit for your Changan and follow it live.','customer-home'],['cashier','Front desk','Register calls and walk-ins, hand cars back, take payment.','cashier-today'],['tech','Technician','Pull the next ready job and work through its checklist.','tech-board'],['manager','Workshop manager','Triage requests, reserve slots, run the quality check.','manager-overview'],['owner','Garage owner','Performance, demand and the simulator.','owner-performance']];
L.go=(room)=>{room=clean(room)||'class';try{localStorage.setItem('gf-room',room)}catch{};const u=new URL(location.href);if(room==='class')u.searchParams.delete('garage');else u.searchParams.set('garage',room);u.hash='portals';location.href=u.toString();if(room===ROOM)location.reload()};
L.testLink=()=>{const u=new URL(location.href);u.searchParams.set('garage',ROOM);u.hash='portals';return u.toString()};
V.chooser=()=>{$('#v-app').className='chooser';$('#v-app').style.setProperty('--acc','#0B457F');const test=ROOM!=='class';
 $('#main').innerHTML=`<section class="gf-signin">
 <div class="gf-shopwrap">${GX.workshop()}</div><div class="gf-brand">${V.ic('wrench',30)}<div><b>GarageFlow</b><span>Changan service centre · Lebanon</span></div></div>
 <h1>Sign in</h1><p class="gf-sub">Who are you today? No password needed.</p>
 <div class="gf-roles">${ROLES.map(([k,t,d,h])=>{const P=V.portals[k];return `<a class="gf-role" href="#${h}" style="--acc:${P.color}"><span class="gf-ri">${V.ic(P.icon,26)}</span><span class="gf-rt"><b>${t}</b><small>${d}</small></span>${k==='customer'&&L.me?`<em>${esc(L.me.name)}</em>`:''}<i>→</i></a>`}).join('')}</div>
 <div class="gf-garage ${test?'test':''}"><div><span class="gf-gl">You are in</span><b>${esc(L.gname())}</b><small>${ROOM==='class'?'Shared live with everyone using GarageFlow.':ROOM==='local'?'Changes stay in this browser only.':'Only people with this test link see it. Nothing here reaches the main garage.'}</small></div>
 ${test?`<div class="gf-gact"><button class="v-btn" id="gf-copy">Copy test link</button><button class="v-btn" id="gf-reset">Reset this garage</button><button class="v-btn primary" id="gf-class">Back to the main garage</button></div>`:`<div class="gf-gact"><input id="gf-room" class="gf-in" maxlength="24" placeholder="Test garage name"><button class="v-btn primary" id="gf-open">Open test garage</button></div>`}</div>
 ${L.me?`<p class="gf-foot">Signed in on this phone as <b>${esc(L.me.name)}</b> · <button class="gf-link" id="gf-forget">Use a different name</button></p>`:''}
 <p class="gf-foot">GarageFlow is independent software, not affiliated with Changan Automobile. <button class="gf-link" id="gf-credits">Photo credits</button></p></section>`;
 $('#crumb').textContent='Sign in';$('#v-portal').textContent='GarageFlow';$('#nav').innerHTML='';$('#v-tabs').innerHTML='';$('#v-whobox').innerHTML='';
 const g=id=>document.getElementById(id);
 if(g('gf-open'))g('gf-open').onclick=()=>{const r=clean(g('gf-room').value);if(!r||r==='class'){toast('Type a name for your test garage.');return}L.go(r)};
 if(g('gf-room'))g('gf-room').onkeydown=e=>{if(e.key==='Enter')g('gf-open').click()};
 if(g('gf-class'))g('gf-class').onclick=()=>L.go('class');
 if(g('gf-copy'))g('gf-copy').onclick=()=>{navigator.clipboard?.writeText(L.testLink()).then(()=>toast('Test link copied. Send it to a teammate.'),()=>prompt('Copy this link',L.testLink()))};
 if(g('gf-reset'))g('gf-reset').onclick=()=>{if(!confirmReset())return;state=seed();delete state.ext;ensureGarageSettings();gxEnsure();GX.bgEnsure();V.form=null;V.done=null;save();if(L.on)fetch(`${L.url}/${ROOT}/ids.json`,{method:'DELETE'}).catch(()=>{});render();toast('This test garage is back to its starting state.')};
 if(g('gf-credits'))g('gf-credits').onclick=()=>GX.showCredits();
 if(g('gf-forget'))g('gf-forget').onclick=()=>{L.me=null;try{localStorage.removeItem('gf-me')}catch{};render()}};
const confirmReset=()=>window.confirm(`Reset ${L.gname()} to its starting state? Everyone in it starts over.`);
const r1=render;render=function(){V.portals.customer.who=L.me?L.me.name:'Not signed in yet';r1();const top=$('#v-top');if(top&&!$('#gf-live'))top.insertAdjacentHTML('beforeend',L.badge());const r=V.route();if(!r)return;
 if(r.p==='customer'){if(!L.me){$('#main').innerHTML=L.joinPage();$('#nav').innerHTML='';$('#v-tabs').innerHTML='';L.bindJoin();return}L.ensureMyCar();const wb=$('#v-whobox small');if(wb)wb.textContent=L.me.name}
 const rs=$('#v-reset');if(rs)rs.style.display=r.p==='customer'?'none':''};


document.addEventListener('click',e=>{if(L.on&&e.target.closest&&e.target.closest('#v-reset-ok'))fetch(`${L.url}/${ROOT}/ids.json`,{method:'DELETE'}).catch(()=>{})});/* booking numbers restart after a reset */
if(L.on){setStatus('connecting');L.connect();setTimeout(beat,1500)}
render();
})();
