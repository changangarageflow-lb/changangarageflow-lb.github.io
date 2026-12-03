/* live.js · shared live garage for the class: one Firebase Realtime Database behind every phone,
   a demo car for each student, and a PIN in front of the staff screens. Loaded after journey.js. */
(function(){
const DB_URL=(window.GF_DB_URL||'').replace(/\/+$/,'');   // set in config.js
const STAFF_PIN='642', OWNER_PIN='2026';
const ROOT='gf';
const L=window.GFlive={url:DB_URL,on:!!DB_URL,ready:false,tree:{},mirror:{},dirty:false,status:DB_URL?'connecting':'local',people:0};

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
L.badge=()=>{const s=L.status,lab=s==='live'?`Live · ${Math.max(1,L.people)} connected`:s==='connecting'?'Connecting…':s==='error'?'Offline · retrying':'Local demo';return `<span id="gf-live" class="gf-live ${s}">${lab}</span>`};
L.connect=()=>{if(!L.on)return;let es;try{es=new EventSource(`${L.url}/${ROOT}.json`)}catch{setStatus('error');return}
 const onData=(type,e)=>{const d=P(e.data);if(!d)return;if(type==='put')L.tree=d.path==='/'?(d.data||{}):setAt(L.tree,d.path,d.data);else Object.entries(d.data||{}).forEach(([k,v])=>setAt(L.tree,(d.path==='/'?'':d.path)+'/'+k,v));
  if(!L.ready){L.ready=true;setStatus('live');if(!L.tree.jobs){/* empty database: this phone seeds the shared garage */state=seed();delete state.ext;ensureGarageSettings();gxEnsure();GX.bgEnsure();L.mirror={};flush();render();return}}
  else setStatus('live');
  if(L.tree.presence)countPeople();
  if(d.path.startsWith('/presence'))return;applyRemote()};
 es.addEventListener('put',e=>onData('put',e));es.addEventListener('patch',e=>onData('patch',e));
 es.addEventListener('cancel',()=>setStatus('error'));es.onerror=()=>setStatus('error')};
const countPeople=()=>{const t=Date.now();L.people=Object.values(L.tree.presence||{}).filter(p=>p&&t-p.at<90000).length;const el=document.getElementById('gf-live');if(el&&L.status==='live')el.textContent=`Live · ${Math.max(1,L.people)} connected`};
const beat=()=>{if(!L.on||!L.ready)return;const r=V.route();fetch(`${L.url}/${ROOT}/presence/${L.devId}.json`,{method:'PUT',body:JSON.stringify({at:Date.now(),role:r?r.p:'chooser',name:L.me?L.me.name:''})}).catch(()=>{})};
setInterval(beat,30000);setInterval(countPeople,15000);

/* ---------- customer identity: everyone gets a demo Changan ---------- */
customerJobs=function(){return state.jobs.filter(j=>identityKey(j.customer)===identityKey(meName()))};
GX.myVehicles=()=>(state.ext.vehicles||[]).filter(v=>identityKey(v.owner)===identityKey(meName()));
GX.inbox=(()=>{const base=GX.inbox;return ()=>{const m=(state.ext.messages||[]).filter(x=>identityKey(x.who)===identityKey(meName())).slice(0,4);return m.length?V.card('Messages from the garage',`<ol class="j-feed">${m.map(x=>`<li><i style="background:#0E7C7B">${esc(String(x.via||'A')[0])}</i><div><b>${esc(x.text)}</b><small>${esc(x.via)} · ${GX.ago2(x.at)}</small></div></li>`).join('')}</ol>`):''}})();
const nf=V.newForm;V.newForm=desk=>{const f=nf(desk);if(!desk&&L.me){f.customer=L.me.name;f.phone=L.me.phone}return f};
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
L.makeCar=(name,model)=>{const plate=`B ${rnd(100000,999999)}`,days=rnd(335,350),km=rnd(8300,9100),kpd=km/(days-12);
 return GX.V(name,L.me.phone,model,plate,'LS5DEMO'+rnd(1000000,9999999),days,[[days,0],[12,km]],[days,0],'WhatsApp',true,'private','Online',{hist:[[days,'Delivered new from the showroom',0]],demo:true})};
L.ensureMyCar=()=>{if(!L.me)return;if(!GX.myVehicles().length){const v=L.makeCar(L.me.name,L.me.model);v.plate=L.me.plate||v.plate;L.me.plate=v.plate;lsSet('gf-me',L.me);state.ext.vehicles.push(v);save()}};
L.join=(first,model)=>{let name=first.trim().replace(/\s+/g,' ').slice(0,24);name=name.charAt(0).toUpperCase()+name.slice(1);
 const taken=new Set((state.ext.vehicles||[]).map(v=>identityKey(v.owner)).concat(state.jobs.map(j=>identityKey(j.customer))));let n=name,i=2;while(taken.has(identityKey(n)))n=`${name} ${i++}`;
 L.me={name:n,model,phone:`+961 70 ${rnd(100,999)} ${rnd(100,999)}`,plate:null};lsSet('gf-me',L.me);L.ensureMyCar();V.form=null;log(`${n} joined the live demo with a ${model.replace('Changan ','')}`);save()};
L.joinPage=()=>`<section class="gf-join"><span class="v-pill">Live class demo</span><h1>Welcome to the Changan service centre</h1><p>For the next few minutes you are a Changan owner. Pick any model: you get a made-up car with a plate and a mileage, so you can book a visit and follow it live while we run the garage on the projector.</p>
 <label class="gf-lab" for="gf-name">Your first name</label><input id="gf-name" class="gf-in" maxlength="24" autocomplete="given-name" placeholder="e.g. Maya">
 <p class="gf-lab">Pick your Changan</p><div class="gf-models">${V.models.map(m=>`<button type="button" class="gf-model" data-model="${esc(m)}" aria-pressed="false">${V.ic('car',22)}<span>${esc(m.replace('Changan ',''))}</span></button>`).join('')}</div>
 <p class="v-err" id="gf-err" role="alert"></p><button class="v-btn primary gf-go" id="gf-go">Get my demo car</button><p class="v-hint">No real data: names are only shown inside this demo, and everything is reset after class.</p></section>`;
L.bindJoin=()=>{let model=null;document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{model=b.dataset.model;document.querySelectorAll('[data-model]').forEach(x=>x.setAttribute('aria-pressed',x===b))});
 $('#gf-go').onclick=()=>{const n=$('#gf-name').value.trim();if(n.length<2)return $('#gf-err').textContent='Type your first name.';if(!model)return $('#gf-err').textContent='Pick a model.';L.join(n,model);location.hash='customer-home';render()}};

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

/* ---------- PIN in front of the staff screens ---------- */
const need=p=>p==='owner'?'owner':['cashier','tech','manager'].includes(p)?'staff':null;
L.pinPage=lvl=>`<section class="gf-join gf-pin"><span class="v-pill">${lvl==='owner'?'Owner view':'Team only'}</span><h1>${lvl==='owner'?'Owner dashboard':'Garage staff screens'}</h1><p>${lvl==='owner'?'For the professor and the team. Enter the owner code.':'These screens are run by the team on the projector. Enter the team code.'}</p>
 <input id="gf-pin" class="gf-in" inputmode="numeric" autocomplete="off" maxlength="6" placeholder="Code"><p class="v-err" id="gf-err" role="alert"></p><button class="v-btn primary gf-go" id="gf-unlock">Unlock</button><p class="v-hint">Taking part as a student? <a href="#customer-home">Open the customer app</a>.</p></section>`;
L.bindPin=lvl=>{const go=()=>{const v=$('#gf-pin').value.trim();if(v===OWNER_PIN||(lvl==='staff'&&v===STAFF_PIN)){L.unlock[lvl]=true;if(v===OWNER_PIN)L.unlock.staff=true;lsSet('gf-unlock',L.unlock);render()}else $('#gf-err').textContent='Wrong code.'};$('#gf-unlock').onclick=go;$('#gf-pin').onkeydown=e=>{if(e.key==='Enter')go()};setTimeout(()=>$('#gf-pin')?.focus(),50)};

/* ---------- chooser and render ---------- */
const ch=V.chooser;V.chooser=()=>{ch();const main=$('#main');main.querySelectorAll('.v-portal').forEach(a=>{const p=(a.getAttribute('href')||'').slice(1).split('-')[0],lvl=need(p);if(lvl&&!L.unlock[lvl])a.insertAdjacentHTML('beforeend',`<i class="gf-lock">${lvl==='owner'?'Owner code':'Team code'}</i>`);if(p==='customer')a.classList.add('gf-me')});
 const foot=main.querySelector('.v-foot');if(foot)foot.textContent=L.on?'Student prototype for an official Changan service centre in Lebanon · not affiliated with Changan · live demo: everyone who scans the QR code shares the same garage; all data is made up.':'Student prototype for an official Changan service centre in Lebanon · not affiliated with Changan · sample data stays in this browser.';
 const hero=main.querySelector('.v-hero p');if(hero)hero.innerHTML=`Students: open the <b>Customer app</b> and book a visit. The team runs the garage from the staff screens, and everything you do appears there live.`};
const r1=render;render=function(){r1();const top=$('#v-top');if(top&&!$('#gf-live'))top.insertAdjacentHTML('beforeend',L.badge());const r=V.route();if(!r)return;
 if(r.p==='customer'){if(!L.me){$('#main').innerHTML=L.joinPage();$('#nav').innerHTML='';$('#v-tabs').innerHTML='';L.bindJoin();return}L.ensureMyCar();const wb=$('#v-whobox small');if(wb)wb.textContent=L.me.name}
 const lvl=need(r.p);if(lvl&&!L.unlock[lvl]){$('#main').innerHTML=L.pinPage(lvl);$('#nav').innerHTML='';$('#v-tabs').innerHTML=`<a href="#portals">${V.ic('swap',20)}<span>Switch</span></a>`;L.bindPin(lvl)}};
/* reset: team only, and it resets the shared garage */
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#v-reset')&&!L.unlock.staff){e.stopImmediatePropagation();e.preventDefault();toast('Only the team can reset the live demo.')}},true);

document.addEventListener('click',e=>{if(L.on&&e.target.closest&&e.target.closest('#v-reset-ok'))fetch(`${L.url}/${ROOT}/ids.json`,{method:'DELETE'}).catch(()=>{})});/* booking numbers restart after a reset */
if(L.on){setStatus('connecting');L.connect();setTimeout(beat,1500)}
render();
})();
