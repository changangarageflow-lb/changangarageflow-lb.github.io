/* journey.js · realistic capacity, time-slot booking and a connected customer journey (loaded last) */
(function(){
const ACT=['scheduled','running','qc','done'];
const NAMES=['Hadi Saab','Carla Azar','Fadi Rizk','Joanna Khalil','Tony Gemayel','Rana Issa','Samir Hayek','Dana Matar','Walid Karam','Lea Boutros','Ziad Nasr','Mira Fakhoury','Charbel Aoun','Yara Chidiac','Bassam Tannous','Nadine Sfeir'];
// share of each working day already booked by other customers (platforms, body areas)
const PLAT=[.9,1,.4,.75,.3,.85,.55,1,.35,.7,.8,.5],BODY=[.5,.8,.25,.9,.4,.6,1,.3,.7,.5,.6,.4];
GX.rng=seed=>{let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);return()=>{h=Math.imul(h^(h>>>15),2246822507);h=Math.imul(h^(h>>>13),3266489909);h^=h>>>16;return(h>>>0)/4294967296}};

/* background bookings: other customers' confirmed visits, so days fill up realistically */
GX.bgEnsure=()=>{const e=state.ext;if(!e)return;if(e.bgDay===today()&&Array.isArray(e.bg))return;const blocks=[];
 GX.days(12).forEach((d,k)=>{const open=openingHour(),span=Math.max(0,GX.close(d)-open);
  [['platform',PLAT[k]],['body',BODY[k]]].forEach(([kind,f])=>garageResources(kind).forEach(r=>{const R=GX.rng(d+r),cells=Array(span).fill(false);let booked=0,guard=0;const target=Math.round(span*f);
   if(f>=1){cells.fill(true);booked=span}
   while(booked<target&&guard++<300){const len=kind==='body'?1+Math.floor(R()*3):(R()<.5?1:2+Math.floor(R()*2)),st=Math.floor(R()*span);let ok=st+len<=span;for(let i=st;ok&&i<st+len;i++)if(cells[i])ok=false;if(!ok)continue;for(let i=st;i<st+len;i++)cells[i]=true;booked+=len}
   for(let i=0;i<span;){if(!cells[i]){i++;continue}let L=1;while(i+L<span&&cells[i+L]&&L<3)L++;blocks.push({d,r,kind,s:open+i,h:L,R});i+=L}}))});
 const bg=[];blocks.forEach((b,n)=>{const fam=b.kind==='body'?'body':(b.h===1?'maintenance':'mechanical');const cand=techs.filter(t=>fam==='body'?t.skill==='body':t.skill!=='body');
  const t=cand.find(t=>!bg.some(o=>o.date===b.d&&o.tech===t.id&&b.s<o.start+o.hours&&b.s+b.h>o.start));if(!t)return;
  bg.push({id:`BG-${b.d}-${n}`,bg:true,date:b.d,start:b.s,hours:b.h,resource:b.r,tech:t.id,family:fam,customer:NAMES[Math.floor(b.R()*NAMES.length)],car:V.models[Math.floor(b.R()*V.models.length)],status:'scheduled'})});
 e.bg=bg;e.bgDay=today()};

/* everything that occupies a workspace on a day: confirmed jobs, other customers' bookings, and times customers have requested */
GX.holds=d=>state.jobs.filter(j=>j.hold&&j.hold.date===d&&!ACT.includes(j.status)).map(j=>({id:j.id,date:d,start:j.hold.start,hours:j.hours,resource:j.hold.resource,tech:j.hold.tech,family:j.family,customer:j.customer,car:j.car,hold:true}));
GX.occ=d=>[...state.jobs.filter(o=>!o.resourceReleased&&o.date===d&&ACT.includes(o.status)).map(o=>{/* a car still on its platform keeps it busy until it is moved */if(d===today()&&o.start!=null&&(['running','qc'].includes(o.status)||(o.status==='done'&&!o.resourceReleased))){const end=Math.max(o.start+o.hours,Math.ceil(GX.nowHour()+0.5));return end>o.start+o.hours?{...o,hours:end-o.start}:o}return o}),...((state.ext&&state.ext.bg)||[]).filter(b=>b.date===d),...GX.holds(d)];
GX.free=(j,d,t,r,s)=>!GX.occ(d).some(o=>o.id!==j.id&&(o.tech===t||o.resource===r)&&s<o.start+o.hours&&s+j.hours>o.start);
/* hours a workspace is actually taken on a day: overlapping bookings counted once, only within opening hours, so it can never pass 100% */
/* confirmed bookings exactly as the schedule shows them: garage jobs (finished ones included) + other customers' bookings; unconfirmed requests are not counted as booked */
GX.booked=d=>[...state.jobs.filter(o=>o.date===d&&ACT.includes(o.status)&&o.start!=null&&o.resource),...((state.ext&&state.ext.bg)||[]).filter(b=>b.date===d)];
GX.busyHours=(d,r)=>{const open=openingHour(),close=GX.close(d);const iv=GX.booked(d).filter(o=>o.resource===r&&o.start!=null).map(o=>[Math.max(open,o.start),Math.min(close,o.start+o.hours)]).filter(([a,b])=>b>a).sort((x,y)=>x[0]-y[0]);let tot=0,cs=null,ce=null;for(const [a,b] of iv){if(cs===null||a>ce){if(cs!==null)tot+=ce-cs;cs=a;ce=b}else ce=Math.max(ce,b)}if(cs!==null)tot+=ce-cs;return tot};
GX.load=(d,kind='platform')=>{const rs=garageResources(kind),span=GX.close(d)-openingHour(),cap=rs.length*span;if(cap<=0)return 1;return Math.min(1,rs.reduce((s,r)=>s+GX.busyHours(d,r),0)/cap)};
GX.techLoad=(t,d)=>GX.occ(d).filter(o=>o.tech===t).reduce((s,o)=>s+o.hours,0);

/* demo clock: outside working hours the demo day restarts at opening time, so the walkthrough can be rehearsed any time */
const nh=GX.nowHour.bind(GX);GX.realHour=nh;GX.afterHours=()=>{const h=nh(),d=today();return GX.workday(d)&&(h<openingHour()||h>=GX.close(d)-1)};GX.nowHour=function(){return GX.afterHours()?openingHour():nh()};
/* time slots */
GX.slotAt=(fam,d,s,hours=1,id='_new')=>{const kind=fam==='body'?'body':'platform';if(s+hours>GX.close(d)||s<openingHour())return null;if(d===today()&&s<GX.nowHour())return null;
 const cand=techs.filter(t=>fam==='maintenance'?t.skill!=='body':t.skill===fam).sort((a,b)=>GX.techLoad(a.id,d)-GX.techLoad(b.id,d));for(const t of cand)for(const r of garageResources(kind))if(GX.free({id,hours},d,t.id,r,s))return {date:d,start:s,tech:t.id,resource:r};return null};
GX.slots=(fam,d)=>{const out=[];for(let s=openingHour();s<GX.close(d);s++)out.push({s,free:!!GX.slotAt(fam,d,s)});return out};
GX.setHold=(j,d,s)=>{const a=GX.slotAt(j.family,d,s,j.hours,j.id);if(a){j.hold=a;j.preferredStart=s;log(`${j.id}: customer asked for ${nice(d)} ${clock(s)} (held on ${a.resource})`)}};
const sg=GX.suggest;GX.suggest=j=>{const h=j.hold;if(h&&h.date>=today()&&!ACT.includes(j.status)){const pd=GX.partsDate(j);if(pd&&pd<=h.date){if(GX.free(j,h.date,h.tech,h.resource,h.start)&&h.start+j.hours<=GX.close(h.date))return {date:h.date,start:h.start,tech:h.tech,resource:h.resource};const a=GX.slotAt(j.family,h.date,h.start,j.hours,j.id);if(a)return a}}return sg(j)};

/* the inspection visit happens at the time the customer picked */
const gv=GX.visit;GX.visit=j=>{const h=j.hold;if(h&&h.date>=today())return {date:h.date,start:h.start};return gv(j)};
/* booking step 4: days that fill up, and the free times of the chosen day */
GX.cellOcc=(d,kind,h)=>{const rs=garageResources(kind);if(!rs.length)return 1;return new Set(GX.occ(d).filter(o=>rs.includes(o.resource)&&o.start<h+1&&o.start+o.hours>h).map(o=>o.resource)).size/rs.length};
/* a day's label comes from the free hours the customer sees: quiet = at least 3/4 of the day still free, busy = a third or less */
GX.dayState=(fam,d)=>{const free=GX.slots(fam,d).filter(x=>x.free).length,span=GX.close(d)-openingHour();return free===0?'full':free/span<=.34?'busy':free/span>=.75?'quiet':'ok'};
GX.dayPicker=f=>{const fam=f.family,kind=fam==='body'?'body':'platform';
 const days=[...(GX.workday(today())&&GX.nowHour()<GX.close(today())-1?[today()]:[]),...GX.days(10)].slice(0,10);
 const cards=days.map(d=>{const sl=GX.slots(fam,d),free=sl.filter(x=>x.free).length,st=GX.dayState(fam,d),[wd,dn,mo]=nice(d).split(' ');
  const cells=[];for(let h=openingHour();h<GX.close(d);h++){const o=GX.cellOcc(d,kind,h);cells.push(`<i class="${o>=1?'c2':o>0?'c1':'c0'}"></i>`)}
  return `<button type="button" class="j-day ${st}" data-day="${d}" aria-pressed="${f.day===d}" ${free===0?'disabled':''}><span class="j-dn">${d===today()?'Today':wd}</span><b>${dn} ${mo||''}</b><span class="j-hb" aria-hidden="true">${cells.join('')}</span><em>${free===0?'Full':st==='busy'?free+' h free · busy':st==='quiet'?free+' h free · quiet':free+' h free'}</em></button>`}).join('');
 let slots='';if(f.day){const sl=GX.slots(fam,f.day),chip=x=>x.free?`<button type="button" class="j-slot" data-slot="${x.s}" aria-pressed="${f.slot===x.s}">${clock(x.s)}</button>`:`<button type="button" class="j-slot off" disabled aria-label="${clock(x.s)} booked">${clock(x.s)}<small>Booked</small></button>`;
  const am=sl.filter(x=>x.s<12),pm=sl.filter(x=>x.s>=12);
  slots=`<div class="j-slots"><div class="j-slots-h"><b>Free times on ${nice(f.day)}</b><span>${sl.filter(x=>x.free).length} of ${sl.length} free</span></div>${am.length?`<div class="j-sg"><span>Morning</span><div>${am.map(chip).join('')}</div></div>`:''}${pm.length?`<div class="j-sg"><span>Afternoon</span><div>${pm.map(chip).join('')}</div></div>`:''}<p class="v-hint">A ${fam==='maintenance'?'check-up':fam==='body'?'body-work inspection':'mechanical inspection'} holds one ${kind==='body'?'body area':'platform'} for about 1 hour. Grey times are already booked.</p></div>`}
 return `${GX.afterHours()?`<p class="j-demo">${V.ic('clock',15)} Outside opening hours: today’s times are shown from ${clock(openingHour())}.</p>`:''}<div class="j-days">${cards}</div><div class="j-leg"><span><i class="c0"></i>Free hour</span><span><i class="c1"></i>Partly booked</span><span><i class="c2"></i>Fully booked</span></div><p class="v-hint">Green days are quieter${fam==='maintenance'?' and come with a free car wash':''}. Full days cannot be picked.</p>${slots}`};

/* customer: pick one of my cars */
GX.myCarChips=f=>{const vs=GX.myVehicles();if(!vs.length)return '';return `<p class="v-q">Which car?</p><div class="v-chips">${vs.map((v,i)=>`<button type="button" class="v-chip" data-mycar="${i}" aria-pressed="${f.plate===v.plate}">${GX.carPic(v.model,v.plate,'sm','mcc'+i)}<span>${esc(v.model.replace('Changan ',''))}${v.year?' '+v.year:''} · ${esc(v.plate)}</span></button>`).join('')}<button type="button" class="v-chip gx-addchip" data-addcar>${V.ic('plus',16)} Add a car</button></div>`};

/* customer: what each car is doing now */
const norm=p=>String(p||'').replace(/\s/g,'').toUpperCase();
GX.carJob=v=>customerJobs().filter(j=>j.status!=='done'||!j.paid).find(j=>norm(j.plate)===norm(v.plate));
GX.carState=j=>j.status==='done'?['Ready to collect','good','Pay at the desk and drive home','check']:j.status==='qc'?['In the garage','info','Quality check before release','check']:j.status==='running'?['In the garage','info',`In repair on ${esc(j.resource||'a platform')}`,'wrench']:j.status==='scheduled'?['Booked','good',`Confirmed: ${nice(j.date)} at ${clock(j.start)}`,'clock']:j.hold?['Visit requested','warn',`${nice(j.hold.date)} at ${clock(j.hold.start)} · waiting for the garage to confirm`,'clock']:['Request sent','warn','The garage confirms a slot soon','clock'];
GX.carPill=j=>{const s=GX.carState(j);return `<span class="v-pill ${s[1]==='info'?'':s[1]}">${s[0]}</span>`};
GX.carBanner=j=>{const s=GX.carState(j);return `<a class="j-carst ${s[1]}" href="#customer-repairs">${V.ic(s[3],18)}<div><b>${esc(j.task)}</b><span>${s[2]}</span></div><em>${esc(j.id)} →</em></a>`};
GX.slotLine=j=>j.date&&j.start!=null&&ACT.includes(j.status)?`<p class="j-slotline ok">${V.ic('clock',16)} Confirmed: ${nice(j.date)} at ${clock(j.start)}${j.resource?' · '+esc(j.resource):''}</p>`:j.hold?`<p class="j-slotline">${V.ic('clock',16)} Requested: ${nice(j.hold.date)} at ${clock(j.hold.start)} · waiting for the garage to confirm</p>`:'';

/* after booking: land on My repairs with a confirmation */
const rp=V.customer.repairs;V.customer.repairs=()=>{const html=rp(),j=V.justBooked&&state.jobs.find(x=>x.id===V.justBooked);if(!j)return html;const h=j.hold,m=V.fam[j.family];
 const top=`<section class="j-booked" style="--c:${m.color}"><div class="j-bk-i">✓</div><div><span class="v-pill good">Request sent · ${esc(j.id)}</span><h2>${esc(j.car)} · ${esc(j.task)}</h2><p>${h?`<b>${nice(h.date)} at ${clock(h.start)}</b> is held for you. `:''}The garage checks it and confirms within 2 working hours; you get a ${esc(GX.contactVia(j))} message.</p><ol class="j-next"><li class="on">Request sent</li><li>Garage confirms</li><li>Visit</li><li>Ready to collect</li></ol></div></section>`;
 return html.replace('<div class="v-list">',top+'<div class="v-list">')};

/* owner: same capacity view as everyone else */
/* manager schedule: show other customers' bookings and requested times */
GX.ganttExtra=(d,r,open,n)=>[...((state.ext&&state.ext.bg)||[]).filter(b=>b.date===d&&b.resource===r),...GX.holds(d).filter(b=>b.resource===r)].map(b=>`<span class="v-g-b ${b.hold?'j-hold':'j-bgb'}" style="left:${(b.start-open)/n*100}%;width:${b.hours/n*100}%"><b>${esc(b.car.replace('Changan ',''))}</b><span>${b.hold?'Requested · '+esc(b.customer.split(' ')[0]):'Booked · '+esc(V.tname(b.tech))}</span></span>`).join('');

/* demand: a weekly platform chart whose parts add up */
GX.drawChart=()=>{const s=$('#gx-chart');if(!s)return;const Wd=s.clientWidth,H=s.clientHeight;if(!Wd)return;const f=GX.forecast(),lev=!!state.ext.levelled,n=f.W.length;
 const nar=Wd<520,m={l:40,r:nar?8:70,t:22,b:30},iw=Wd-m.l-m.r,ih=H-m.t-m.b,lim=f.C.map(c=>c*.9),tot=i=>(lev?f.L[i]:f.M[i])+f.R[i];
 const max=Math.ceil(Math.max(...lim,...f.M.map((x,i)=>x+f.R[i]),...f.L.map((x,i)=>x+f.R[i]))/20)*20+10,y=v=>m.t+ih-(v/max)*ih,slot=iw/n,bw=slot*(nar?.62:.5);let g='';
 for(let v=0;v<=max;v+=20)g+=`<line x1="${m.l}" x2="${Wd-m.r}" y1="${y(v)}" y2="${y(v)}" stroke="#E6EAF0"/>${v%40===0?`<text x="${m.l-6}" y="${y(v)+4}" text-anchor="end" font-size="11" fill="#7C8795">${v} h</text>`:''}`;
 g+=`<defs><pattern id="gx-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#BFE5CD"/><rect width="2.5" height="6" fill="#1E8E5A"/></pattern></defs>`;
 let moved=0;
 f.W.forEach((w,i)=>{const x=m.l+slot*i+(slot-bw)/2,R=f.R[i],M=f.M[i],L=f.L[i],lm=lim[i];
  g+=`<rect x="${x}" y="${y(R)}" width="${bw}" height="${y(0)-y(R)}" fill="#8A9BB0"/>`;
  if(!lev){const ok=Math.min(R+M,Math.max(R,lm)),over=R+M-ok;g+=`<rect x="${x}" y="${y(ok)}" width="${bw}" height="${y(R)-y(ok)}" fill="#1E8E5A"/>`;if(over>0.5)g+=`<rect x="${x}" y="${y(R+M)}" width="${bw}" height="${y(ok)-y(R+M)}" fill="#C0392B"/>`}
  else{const kept=Math.min(M,L),inn=Math.max(0,L-M),out=Math.max(0,M-L);moved+=out;g+=`<rect x="${x}" y="${y(R+kept)}" width="${bw}" height="${y(R)-y(R+kept)}" fill="#1E8E5A"/>`;if(inn>0.5)g+=`<rect x="${x}" y="${y(R+L)}" width="${bw}" height="${y(R+kept)-y(R+L)}" fill="url(#gx-hatch)"/>`;if(out>0.5)g+=`<rect x="${x+1}" y="${y(R+M)}" width="${bw-2}" height="${y(R+kept)-y(R+M)}" fill="none" stroke="#C0392B" stroke-width="1.5" stroke-dasharray="4 3"/>`}
  const t=tot(i),o=t>lm;g+=o?`<text x="${x+bw/2}" y="${y(lev?Math.max(t,R+M):t)-6}" text-anchor="middle" font-size="12" font-weight="800" fill="#C0392B">${Math.round(t)}${nar?'':' h'}</text>`:`<text x="${x+bw/2}" y="${y(lev&&L>M+0.5?R+Math.min(M,L):t)+16}" text-anchor="middle" font-size="12" font-weight="800" fill="#fff">${Math.round(t)}${nar?'':' h'}</text>`;
  g+=`<line x1="${m.l+slot*i+2}" x2="${m.l+slot*(i+1)-2}" y1="${y(lm)}" y2="${y(lm)}" stroke="#D98A00" stroke-width="2" stroke-dasharray="6 4"/>`;
  if(!nar||i%2===0)g+=`<text x="${x+bw/2}" y="${H-10}" text-anchor="middle" font-size="11" fill="#5B6B7C">${nice(w.start).replace(/^\w+ /,'')}${w.hol?' ★':''}</text>`});
 if(!nar)g+=`<text x="${Wd-m.r+6}" y="${y(lim[n-1])+4}" font-size="11" font-weight="700" fill="#B86E00">90% limit</text>`;
 s.setAttribute('viewBox',`0 0 ${Wd} ${H}`);s.innerHTML=g;
 const before=f.M.map((x,i)=>x+f.R[i]),after=f.L.map((x,i)=>x+f.R[i]),over=a=>a.filter((x,i)=>x>lim[i]).length;
 const leg=$('#gx-leg');if(leg)leg.innerHTML=`<span><i style="background:#8A9BB0"></i>Mechanical repairs (booked and expected)</span><span><i style="background:#1E8E5A"></i>Check-ups, in the week they fall due</span>${lev?`<span><i class="hatch"></i>Check-ups moved here by levelling</span><span><i class="ghost"></i>Moved out of this week</span>`:`<span><i style="background:#C0392B"></i>Above the 90% limit</span>`}<span><i class="lim"></i>90% of capacity${f.W.some(w=>w.hol)?' (★ holiday week: fewer open hours)':''}</span>`;
 const sum=$('#gx-sum');if(sum)sum.innerHTML=lev?`<b>After levelling:</b> ${Math.round(moved)} check-up hours are offered a nearby quieter week, so the busiest week falls from ${Math.round(Math.max(...before))} h to ${Math.round(Math.max(...after))} h${over(after)?`, right at the limit (${over(after)} ${over(after)===1?'week stays':'weeks stay'} a fraction of an hour over)`:' and no week goes above the limit'}. Repairs are never moved.`:`<b>As customers would arrive:</b> check-ups land in the week they fall due, so ${over(before)} ${over(before)===1?'week goes':'weeks go'} above the 90% limit (peak ${Math.round(Math.max(...before))} h). Switch to “After levelling” to see what the planner does.`};
GX.ckBars=f=>{const mx=Math.max(...f.M,...f.L,1);return `<div class="j-ck">${f.W.map((w,i)=>`<div class="j-ckc"><div class="j-ckb"><i style="height:${f.M[i]/mx*100}%" title="When due ${Math.round(f.M[i])} h"><em>${Math.round(f.M[i])}</em></i><i class="lv" style="height:${f.L[i]/mx*100}%" title="After levelling ${Math.round(f.L[i])} h"><em>${Math.round(f.L[i])}</em></i></div><span>${nice(w.start).replace(/^\w+ /,'')}${w.hol?' ★':''}</span></div>`).join('')}</div><div class="j-leg"><span><i style="background:#BFE5CD"></i>Hours due that week</span><span><i style="background:#1E8E5A"></i>Hours after levelling</span></div><p class="v-hint">One check-up holds a platform for about 1 hour. Levelling only moves check-ups, by at most a few weeks, with the customer’s agreement.</p>`};

/* check-ups are fixed-price standard work: the price is accepted at booking, so the job only needs a slot */
const cj=V.createJob;V.createJob=d=>{const j=cj(d);if(j.family==='maintenance'){j.diagnosed=true;j.approval=true;j.status=ready(j)?'ready':'waiting';log(`${j.id}: customer accepted the fixed check-up price ${usd(demoPrices(j).total)}`);save()}return j};
/* hours as planned keep the agreed price; only a different number of hours reopens the quote */
const rl=recordLabor;recordLabor=function(id,hours){const j=state.jobs.find(x=>x.id===id);if(j&&Number.isFinite(hours)&&hours===+j.hours&&j.approval&&!j.materialReview){if(j.actualLaborHours===hours)return {changed:false};j.actualLaborHours=hours;j.actual=hours;log(`${id}: ${hours} labour hours, as planned in the quote`);return {changed:true}}return rl(id,hours)};
/* manager: one queue of everything waiting for the manager, so each role's action shows up here */
GX.mgrQueue=()=>{const q=[];state.jobs.forEach(j=>{const car=`${esc(j.car)} · ${esc(j.id)}`;
 if(j.blocker){const x=j.extraReq;if(j.blocker.reason==='Extra damage'&&!x)q.push({j,t:'Extra damage found',d:`${esc(j.blocker.note)} · technician estimate ${usd(j.blocker.amount||0)}`,b:`<button class="v-btn primary sm" data-j-send="${esc(j.id)}">Send ${usd(j.blocker.amount||0)} to customer</button>`,c:'warn'});
  else if(x&&x.state==='pending')q.push({j,t:'Waiting for the customer',d:`Extra work ${usd(x.amount)} sent for approval in the app`,b:`<span class="v-pill">Customer decides</span>`,c:''});
  else if(x&&x.state!=='pending')q.push({j,t:`Customer ${x.state} the extra work`,d:`${usd(x.amount)} · the technician is waiting to continue`,b:`<button class="v-btn primary sm" data-j-resume="${esc(j.id)}">Resume work</button>`,c:'good'});
  else q.push({j,t:`Blocked: ${esc(j.blocker.reason)}`,d:esc(j.blocker.note),b:`<button class="v-btn sm" data-job="${esc(j.id)}">Open job</button>`,c:'warn'})}
 else if(j.materialReview)q.push({j,t:'Revised quote to review',d:`Actual hours or parts changed the price to ${usd(demoPrices(j).total)}`,b:`<button class="v-btn primary sm" data-j-review="${esc(j.id)}">Send revised quote to customer</button>`,c:'warn'});
 else if(!j.approval&&j.diagnosed&&['running','qc'].includes(j.status))q.push({j,t:'Waiting for the customer',d:`Revised quote ${usd(demoPrices(j).total)} sent for approval`,b:`<span class="v-pill">Customer decides</span>`,c:''});
 else if(j.status==='qc')q.push({j,t:'Ready for quality check',d:'Technician checklist complete',b:`<button class="v-btn primary sm" data-j-qc="${esc(j.id)}">Run quality check</button>`,c:'good'});
 else if(j.status==='requested'&&j.hold&&!j.visit&&j.family!=='maintenance')q.push({j,t:'New request with a chosen time',d:`Inspection asked for ${nice(j.hold.date)} at ${clock(j.hold.start)}`,b:`<button class="v-btn sm" data-job="${esc(j.id)}">Open job</button>`,c:''})});
 return q};
const mo=V.manager.overview;V.manager.overview=()=>{const html=mo(),q=GX.mgrQueue();const card=V.card(`Needs you now <span class="j-count">${q.length}</span>`,q.length?`<div class="j-queue">${q.map(x=>`<div class="j-qi ${x.c}" style="--c:${V.fam[x.j.family].color}"><div><b>${x.t}</b><span>${esc(x.j.car)} · ${esc(x.j.customer)} · ${esc(x.j.id)}</span><small>${x.d}</small></div>${x.b}</div>`).join('')}</div>`:V.empty('Nothing waiting for you. Blockers, customer answers and quality checks appear here.'));
 const i=html.indexOf('<div class="v-three">');return i<0?html+card:html.slice(0,i)+card+html.slice(i)};
const vb=V.bind;V.bind=r=>{vb(r);
 document.querySelectorAll('[data-j-send]').forEach(b=>b.onclick=()=>{const j=state.jobs.find(x=>x.id===b.dataset.jSend),a=+(j.blocker.amount||0);j.extraReq={amount:a,note:j.blocker.note,photo:j.blocker.photo||null,state:'pending',at:Date.now()};log(`${j.id}: extra work ${usd(a)} sent to customer`);GX.msg('App',j.customer,`Approval needed: ${j.blocker.note} (${usd(a)}). Photo in the app.`);save();render();toast('Sent to the customer for approval.')});
 document.querySelectorAll('[data-j-resume]').forEach(b=>b.onclick=()=>{const res=resolveJobBlocker(b.dataset.jResume);if(res.error){toast(res.error);return}render();toast('Blocker cleared. The technician can continue.')});
 document.querySelectorAll('[data-j-review]').forEach(b=>b.onclick=()=>{const j=state.jobs.find(x=>x.id===b.dataset.jReview);j.materialReview=false;log(`${j.id}: revised quote ${usd(demoPrices(j).total)} sent to customer`);GX.msg('App',j.customer,`Revised quote for ${j.id}: ${usd(demoPrices(j).total)}. Please approve in the app.`);save();render();toast('Revised quote sent to the customer.')});
 document.querySelectorAll('[data-j-qc]').forEach(b=>b.onclick=()=>{const j=state.jobs.find(x=>x.id===b.dataset.jQc);qualityCheck(j)})};

/* live activity: what every role just did, so the connection between screens is visible */
GX.ago2=t=>{const m=Math.round((Date.now()-t)/60000);return m<1?'just now':m<60?m+' min ago':Math.round(m/60)+' h ago'};
GX.who=t=>/paid .* by |handed back|: (Walk-in|Phone) booking registered/i.test(t)?['Front desk','#B86E00']:/customer (approved|declined|asked|accepted)|: Online booking registered/i.test(t)?['Customer','#0E7C7B']:/pulled by|technician|blocked —|labou?r hours|: actual /i.test(t)?['Technician','#2F6FDE']:/Owner updated/i.test(t)?['Owner','#5B3FA8']:['Manager','#0B457F'];
GX.feed=(n=8)=>`<ol class="j-feed">${state.events.slice(0,n).map(e=>{const w=GX.who(e.text);return `<li><i style="background:${w[1]}">${w[0][0]}</i><div><b>${esc(e.text)}</b><small>${w[0]} · ${GX.ago2(e.at)}</small></div></li>`}).join('')||'<li class="empty">Actions in any workspace appear here.</li>'}</ol>`;
const op=V.owner.performance;V.owner.performance=()=>{const html=op(),card=V.card('Live activity across the garage',GX.feed(8)+'<p class="v-hint">Every action in the customer app, front desk, technician board and manager screens lands in the same job record.</p>');const i=html.indexOf('<div class="v-two">');return i<0?html+card:html.slice(0,i)+card+html.slice(i)};
GX.inbox=()=>{const m=(state.ext.messages||[]).filter(x=>identityKey(x.who)==='nour haddad').slice(0,4);return m.length?V.card('Messages from the garage',`<ol class="j-feed">${m.map(x=>`<li><i style="background:#0E7C7B">${esc(String(x.via||'A')[0])}</i><div><b>${esc(x.text)}</b><small>${esc(x.via)} · ${GX.ago2(x.at)}</small></div></li>`).join('')}</ol>`):''};
const rp2=V.customer.repairs;V.customer.repairs=()=>{const html=rp2(),inb=GX.inbox();const i=html.indexOf('<section class="v-card"><div class="v-card-h"><h2>Service book');return i<0?html+inb:html.slice(0,i)+inb+html.slice(i)};

/* keep background bookings fresh and clear the booking banner when leaving My repairs */
const r0=render;render=function(){gxEnsure();ensureGarageSettings();GX.bgEnsure();const r=V.route();if(V.justBooked&&!(r&&r.p==='customer'&&r.t==='repairs'))V.justBooked=null;r0()};
})();
/* first render happens in live.js */
