/* art.js · original illustrations (no photos, no logos): side-view cars by body type, page scenes, road-style repair tracker.
   Loaded after portal.js and before journey.js / live.js. */
(function(){
const H=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
const mix=(hex,t,to)=>{const n=parseInt(hex.slice(1),16),m=parseInt(to.slice(1),16),c=i=>Math.round(((n>>i)&255)*(1-t)+((m>>i)&255)*t);return '#'+[16,8,0].map(i=>c(i).toString(16).padStart(2,'0')).join('')};
const PAINT=[['#C8102E','Ruby red'],['#1F4E8C','Ocean blue'],['#EEF1F5','Pearl white'],['#2B3038','Graphite'],['#A7B0BA','Moon silver'],['#0F6B5C','Jade green'],['#B5652B','Copper'],['#151A22','Midnight black']];
GX.paint=key=>PAINT[H(key)%PAINT.length];
const TYPE=m=>/hunter/i.test(m)?'pickup':/alsvin|eado|uni-v/i.test(m)?'sedan':/uni-t|uni-k/i.test(m)?'coupe':/cs95|cs75/i.test(m)?'suvL':'suv';
const SHAPES={
 suv:{body:'M18 112c0-15 9-22 27-25l46-6c20-22 38-33 68-34h70c27 0 45 12 66 33l29 6c12 3 19 12 19 25v7c0 4-3 6-7 6H25c-4 0-7-2-7-6z',win:['M104 80l26-25c6-5 14-7 24-7h40v32z','M202 48h29c18 0 32 10 49 32h-78z'],w:[[92,124],[279,124]],r:25,line:'M40 98h290'},
 suvL:{body:'M14 112c0-16 10-23 28-26l46-6c22-24 40-35 72-36h78c28 0 46 13 68 34l30 6c12 3 20 12 20 26v7c0 4-3 6-7 6H21c-4 0-7-2-7-6z',win:['M102 79l27-26c7-5 15-7 26-7h38v33z','M201 46h33c19 0 33 11 51 33h-84z'],w:[[90,124],[284,124]],r:26,line:'M36 97h300'},
 coupe:{body:'M18 112c0-15 9-21 27-24l44-6c23-24 44-35 76-35h58c34 0 56 14 80 35l26 6c12 3 19 11 19 24v7c0 4-3 6-7 6H25c-4 0-7-2-7-6z',win:['M102 81l26-24c8-6 18-9 30-9h36v33z','M202 48h22c26 0 44 11 62 33h-84z'],w:[[92,124],[279,124]],r:25,line:'M40 99h290'},
 sedan:{body:'M16 114c0-12 8-18 26-20l52-7c24-21 44-30 74-30h50c30 0 52 11 76 29l34 6c11 2 18 10 18 21v8c0 4-3 6-7 6H23c-4 0-7-2-7-6z',win:['M108 86l24-19c8-6 18-9 30-9h34v28z','M204 58h18c24 0 40 9 56 28h-74z'],w:[[94,126],[278,126]],r:23,line:'M40 102h290'},
 pickup:{body:'M14 114V92c0-6 4-9 10-9h152l7-27c2-7 8-11 16-11h50c18 0 30 11 46 32l32 6c12 3 19 11 19 24v7c0 4-3 6-7 6H21c-4 0-7-2-7-6z',win:['M190 80l6-23c2-5 5-7 10-7h22v30z','M236 50h10c13 0 24 9 36 30h-46z'],w:[[86,124],[282,124]],r:25,line:'M30 99h310',bed:'M24 83h150'}};
GX.carArt=(model,key='',size='md',opt={})=>{const t=TYPE(model||''),S=SHAPES[t],[col]=opt.color?[opt.color]:GX.paint(key||model),id='g'+H(model+key+size+(opt.id||'')).toString(36);
 const light=mix(col,.35,'#FFFFFF'),dark=mix(col,.35,'#000000'),dim={sm:[96,40],md:[220,92],lg:[340,142]}[size]||[220,92];
 const wheel=([x,y])=>`<g><circle cx="${x}" cy="${y}" r="${S.r}" fill="#161C25"/><circle cx="${x}" cy="${y}" r="${S.r*.56}" fill="url(#${id}r)"/><circle cx="${x}" cy="${y}" r="${S.r*.16}" fill="#2A323E"/>${[0,72,144,216,288].map(a=>`<rect x="${x-1.6}" y="${y-S.r*.5}" width="3.2" height="${S.r*.34}" rx="1.4" fill="#5C6878" transform="rotate(${a} ${x} ${y})"/>`).join('')}</g>`;
 return `<svg class="gx-car gx-car-${size}" viewBox="0 0 360 158" width="${dim[0]}" height="${dim[1]}" role="img" aria-label="${(model||'Car').replace(/"/g,'')} illustration"><defs><linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${col}"/><stop offset="1" stop-color="${dark}"/></linearGradient><linearGradient id="${id}w" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#DDEBF7"/><stop offset="1" stop-color="#7E9AB5"/></linearGradient><radialGradient id="${id}r"><stop offset="0" stop-color="#E6EBF1"/><stop offset="1" stop-color="#9AA6B4"/></radialGradient></defs>
 <ellipse cx="185" cy="${S.w[0][1]+S.r-2}" rx="165" ry="9" fill="#0B1F3A" opacity=".14"/>
 <path d="${S.body}" fill="url(#${id}b)" stroke="${dark}" stroke-width="1.5"/>${S.bed?`<path d="${S.bed}" stroke="${dark}" stroke-width="2" opacity=".5"/>`:''}
 ${S.win.map(w=>`<path d="${w}" fill="url(#${id}w)" stroke="${dark}" stroke-width="1.2"/>`).join('')}
 <path d="${S.line}" stroke="#FFFFFF" stroke-width="2" opacity=".35"/><rect x="${t==='pickup'?336:332}" y="${t==='sedan'?98:94}" width="14" height="6" rx="3" fill="#FFF4C7"/><rect x="${t==='pickup'?14:18}" y="${t==='sedan'?98:94}" width="10" height="6" rx="3" fill="#E5484D"/>
 ${S.w.map(([x,y])=>`<path d="M${x-S.r-6} ${y}a${S.r+6} ${S.r+6} 0 0 1 ${2*S.r+12} 0" fill="#0E141C" opacity=".85"/>`).join('')}${S.w.map(wheel).join('')}</svg>`};

/* small scenes for page banners */
const sun=(c)=>`<circle cx="300" cy="40" r="26" fill="#FFFFFF" opacity=".14"/><circle cx="300" cy="40" r="14" fill="#FFFFFF" opacity=".18"/>`;
const road=`<rect x="0" y="150" width="360" height="30" fill="#FFFFFF" opacity=".10"/><path d="M10 165h40M80 165h40M150 165h40M220 165h40M290 165h40" stroke="#FFFFFF" stroke-width="3" opacity=".45" stroke-linecap="round"/>`;
const lift=`<rect x="70" y="128" width="220" height="8" rx="3" fill="#FFFFFF" opacity=".45"/><rect x="92" y="136" width="10" height="20" fill="#FFFFFF" opacity=".35"/><rect x="258" y="136" width="10" height="20" fill="#FFFFFF" opacity=".35"/>`;
const wrap=(inner,car)=>`<svg class="gx-scene" viewBox="0 0 360 180" aria-hidden="true">${inner}</svg>${car?`<div class="gx-scene-car">${car}</div>`:''}`;
GX.scene=(p)=>{const me=window.GFlive&&GFlive.me;
 if(p==='customer')return wrap(sun()+road,GX.carArt(me?me.model:'Changan CS55 Plus',me?(me.plate||me.name):'x','md',{id:'hero'}));
 if(p==='tech')return wrap(sun()+lift+`<path d="M318 24l14 14-30 30-10 4 4-10z" fill="#FFFFFF" opacity=".28"/>`,GX.carArt('Changan CS75 Plus','lift','md',{id:'tech'}));
 if(p==='cashier')return wrap(sun()+road+`<rect x="226" y="60" width="104" height="70" rx="8" fill="#FFFFFF" opacity=".16"/><rect x="238" y="74" width="80" height="8" rx="4" fill="#FFFFFF" opacity=".4"/><rect x="238" y="90" width="56" height="8" rx="4" fill="#FFFFFF" opacity=".3"/>`,GX.carArt('Changan Alsvin','desk','md',{id:'desk'}));
 if(p==='manager')return wrap(sun()+`${[0,1,2,3].map(r=>[0,1,2,3,4].map(c=>`<rect x="${150+c*40}" y="${18+r*30}" width="34" height="24" rx="5" fill="#FFFFFF" opacity="${(r*5+c)%3?'.10':'.26'}"/>`).join('')).join('')}`+road,GX.carArt('Changan UNI-K','mgr','md',{id:'mgr'}));
 if(p==='owner')return wrap(sun()+[46,70,58,96,84,120].map((h,i)=>`<rect x="${170+i*28}" y="${150-h}" width="18" height="${h}" rx="4" fill="#FFFFFF" opacity="${i===5?'.42':'.18'}"/>`).join('')+road,GX.carArt('Changan CS95','own','md',{id:'own'}));
 return ''};
/* big welcome scene for the sign-in page: a workshop with two bays */
GX.workshop=()=>`<svg class="gx-shop" viewBox="0 0 640 260" aria-hidden="true"><defs><linearGradient id="shopsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16345E"/><stop offset="1" stop-color="#0B1F3A"/></linearGradient></defs>
 <rect width="640" height="260" fill="url(#shopsky)"/><circle cx="560" cy="52" r="34" fill="#FFB547" opacity=".9"/><circle cx="560" cy="52" r="52" fill="#FFB547" opacity=".12"/>
 <path d="M40 210V96l140-56 140 56v114z" fill="#203F6B"/><path d="M28 100l152-62 152 62" stroke="#3E6BA8" stroke-width="10" fill="none" stroke-linecap="round"/>
 <rect x="74" y="118" width="212" height="92" rx="6" fill="#0E2341"/><rect x="74" y="118" width="212" height="14" fill="#2C5590"/>${[0,1,2,3,4,5].map(i=>`<rect x="74" y="${136+i*12}" width="212" height="2" fill="#1B3760"/>`).join('')}
 <rect x="128" y="72" width="104" height="24" rx="6" fill="#FFB547"/><text x="180" y="89" text-anchor="middle" font-family="Plus Jakarta Sans,Arial,sans-serif" font-weight="800" font-size="13" fill="#0B1F3A">SERVICE</text>
 <rect x="330" y="150" width="270" height="8" rx="3" fill="#4F78B0"/><rect x="352" y="158" width="10" height="52" fill="#3E6BA8"/><rect x="566" y="158" width="10" height="52" fill="#3E6BA8"/>
 <rect x="0" y="210" width="640" height="50" fill="#0A182C"/><path d="M20 236h50M110 236h50M200 236h50M290 236h50M380 236h50M470 236h50M560 236h50" stroke="#FFB547" stroke-width="4" stroke-linecap="round" opacity=".7"/>
 <g transform="translate(336 58) scale(.72)">${GX.carArt('Changan CS75 Plus','shop-lift','lg',{id:'shop1'}).replace(/<svg[^>]*>/,'').replace('</svg>','')}</g>
 <g transform="translate(108 150) scale(.5)">${GX.carArt('Changan Alsvin','shop-in','lg',{id:'shop2',color:'#E9EDF2'}).replace(/<svg[^>]*>/,'').replace('</svg>','')}</g></svg>`;

/* page banners: each workspace gets its own scene */
const head=V.head;V.head=(title,sub,actions='')=>{const r=V.route(),p=r?r.p:'';const html=head(title,sub,actions);return html.replace('<div class="v-head">',`<div class="v-head gx-hero gx-${p}"><div class="gx-hero-art" aria-hidden="true">${GX.scene(p)}</div>`)};

/* repair tracker drawn as a road with the car at its current stage */
V.stepper=j=>{const st=['Requested','Approved','Scheduled','In repair','Quality check','Ready'],ix=V.stageIx(j),pct=ix/(st.length-1)*100;
 return `<div class="gx-road" role="list" aria-label="Repair progress: ${st[ix]}"><div class="gx-road-track"><i style="width:${pct}%"></i><div class="gx-road-car" style="left:${pct}%">${GX.carArt(j.car,j.plate||j.id,'sm',{id:'st'+j.id})}</div></div><ol>${st.map((s,i)=>`<li role="listitem" class="${i<ix?'done':i===ix?'now':''}"><b></b><span>${s}</span></li>`).join('')}</ol></div>`};

/* car pictures inside existing cards */
const jc=V.jobCard;V.jobCard=(j,o={})=>jc(j,o).replace('<h3>',`<div class="gx-job-car">${GX.carArt(j.car,j.plate||j.id,'sm',{id:'jc'+j.id})}</div><h3>`);
})();
