const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),seg=(t,a,b)=>clamp((t-a)/(b-a));
const eo=x=>1-Math.pow(1-x,3),eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2,back=x=>{const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)},lerp=(a,b,x)=>a+(b-a)*x;
const $=id=>document.getElementById(id);
const S=(id,o)=>{const e=typeof id==='string'?$(id):id;for(const k in o){if(k==='html')e.innerHTML=o[k];else if(k==='text')e.textContent=o[k];else e.style[k]=o[k]}};
const money=v=>'£'+v.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const Q=new URLSearchParams(location.search),LANG=Q.get('lang')||'tc',CLIP=Q.get('clip')||'master';
const K=1.8359, SCALE=.80; // 390 css px -> 716 screen px ; phone scale on the canvas

// ---------------- captions (confirmed) ----------------
const EN=["My Digital Personal Assistant","*One message* is all I check in the morning.","Today's weather, to-dos, and habits are *all right here*.","No more flipping between pages. *This one page* has everything.","*One tap, one pick*, and my spending is logged.","Check in and see how many *days in a row* I've kept my habits.","Health data syncs *every night*, so trends are clear at a glance.","Turn any link into *notes and flashcards*, effortlessly.","*Automatically* saved to Obsidian.","A web app that needs almost no effort from me: *Anvinia*."];
const TC=["我的電子個人秘書","早上起來，只看一則訊息就夠了","今天的天氣、待辦事項和習慣，都在這裡","不用來回切換頁面，這一頁就有所有資料","一拍、一選，我的消費就記錄好了","打卡，看看習慣連續了多少天","每晚自動同步健康數據，趨勢一眼看懂","輕輕鬆鬆，把連結變成筆記和 Flashcards","自動幫我存進 Obsidian","幾乎不用我操作的\u200b網頁應用：\u200bAnvinia"];
const SC=["我的电子个人秘书","早上起来，只看一条信息就够了","今天的天气、待办事项和习惯，都在这里","不用来回切换页面，这一页就有所有资料","一拍、一选，我的消费就记录好了","打卡，看看习惯连续了多少天","每晚自动同步健康数据，趋势一眼看懂","轻轻松松，把链接变成笔记和 Flashcards","自动帮我存进 Obsidian","几乎不用我操作的\u200b网页应用：\u200bAnvinia"];
const em=s=>s.replace(/\*([^*]+)\*/g,'<em>$1</em>');
const ZH=LANG==='sc'?SC:TC, TOP=LANG==='sc'?{txt:ZH,cls:'zh l'+LANG}:{txt:EN,cls:'en'}, BOT=LANG==='sc'?{txt:EN,cls:'en'}:{txt:ZH,cls:'zh l'+LANG};
let capKey=null;
function setCap(i,big){const k=i+(big?'b':'');if(k===capKey)return;capKey=k;
  const t=$('capt'),b=$('capb');t.className='t '+TOP.cls;b.className='b '+BOT.cls;
  t.innerHTML=em(TOP.txt[i]);b.innerHTML=em(BOT.txt[i]);
  const c=$('cap');
  if(big){S(c,{top:'800px',height:'760px',gap:'30px'});t.style.fontSize=(TOP.cls==='en'?92:84)+'px';b.style.fontSize='58px'}
  else{S(c,{top:'232px',height:'330px',gap:'16px'});t.style.fontSize='';b.style.fontSize=''}}

// ---------------- timeline ----------------
const D={intro:3,intro2:2.6,s1:3.8,s2:4,s3:4.2,s4:4.6,s5:4.4,s6:4.6,s7:5.6,s8:3.2,end:3.6,end2:3.4};
const CLIPS={master:['intro','s1','s2','s3','s4','s5','s6','s7','s8','end'],spend:['intro2','s4','end2'],habit:['intro2','s5','end2'],health:['intro2','s6','end2'],know:['intro2','s7','s8','end2']};
const parts=[];let acc=0;CLIPS[CLIP].forEach(n=>{const kind=n.startsWith('intro')?'intro':n.startsWith('end')?'end':'scene';
 parts.push({n,kind,start:acc,d:D[n],end:acc+D[n],cap:kind==='intro'?0:kind==='end'?9:+n.slice(1)});acc+=D[n]});
const TOTAL=acc;
window.TOTAL=TOTAL;
const SCENES=['lock','disc','front','wal','lock2','ledger','habits','health','share','src','rev','olist','onote'];
const SBBG={lock:'transparent',lock2:'transparent',wal:'transparent',disc:'#fff',olist:'#fff',onote:'#fff',share:'#fff'};
const show=(ids)=>{SCENES.forEach(s=>$(s).style.opacity=ids.includes(s)?1:0);const first=ids[0];document.querySelector('.sb').style.background=first?(SBBG[first]||'#f4efe4'):'transparent'};
const o=(id,v)=>$(id).style.opacity=v;

// ---------------- discord (built once from the real renderer output) ----------------
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function inl(s){s=esc(s);s=s.replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\[([^\]]+)\]\(([^)]+)\)/g,'<a>$1</a>').replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\*([^*]+)\*/g,'<i>$1</i>');return s.replace(/(https?:\/\/[^\s<]+)/g,(m,u,off,str)=>str.slice(Math.max(0,off-3),off).includes('">')?m:`<a>${u}</a>`)}
const emb=e=>{const f=(e.fields||[]).map(x=>`<div class="f"><div class="fn">${inl(x.name)}</div><div class="fv">${x.value.split('\n').map(inl).join('<br>')}</div></div>`).join('');
 const d=e.description?`<div class="ed">${e.description.split('\n').map(l=>l?`<div>${inl(l)}</div>`:'<div style="height:6px"></div>').join('')}</div>`:'';
 return `<div class="embed"><div class="ebar"></div><div class="eb">${e.url?`<div class="et link">${inl(e.title)}</div>`:`<div class="et">${inl(e.title)}</div>`}${d}${f}</div></div>`};
$('discm').innerHTML=`<div class="top"><s>‹</s><s style="margin-left:6px">#</s> daily-briefing</div><div class="dmsg"><div class="dav"></div><div class="dh"><span class="dnm">Anvinia</span><span class="dtag">APP</span><span class="dts">Today at 07:31</span></div>${PAYLOAD.embeds.map(emb).join('')}</div>`;

// ---------------- helpers ----------------
const screenRect=()=>$('scr').getBoundingClientRect();
function centerIn(el){const r=el.getBoundingClientRect(),s=screenRect();return {x:(r.left+r.width/2-s.left)/SCALE,y:(r.top+r.height/2-s.top)/SCALE}}
function tapAt(x,y,p){ // p 0..1 ripple
  const t=$('tap');S(t,{left:x+'px',top:y+'px',opacity:p>0&&p<1?Math.sin(p*Math.PI):0,transform:`translate(-50%,-50%) scale(${lerp(.5,1.6,eo(p))})`})}
const noTap=()=>S('tap',{opacity:0});
const ksc=(css)=>css*K;

// ---------------- scenes ----------------
const scene={
 s1(u,d){show(['lock']);const b=eo(seg(u,.5,1.0));S('lbanner',{transform:`translateY(${lerp(-360,0,b)}px) scale(${1+.03*Math.sin(clamp((u-1)/.3)*Math.PI)})`,opacity:b});noTap()},
 s2(u,d){show(['disc']);const h=$('discm').offsetHeight*K,vis=1516;const mx=Math.max(0,h-vis+30);const sc=eio(seg(u,.7,d-.3))*mx;S('discm',{transform:`translateY(${-sc}px) scale(${K})`});noTap()},
 s3(u,d){show(['front']);const kf=[[0,0],[.7,0],[1.4,590],[1.7,590],[2.6,1625],[2.9,1625],[3.7,2121],[d,2121]];let y=0;for(let i=1;i<kf.length;i++){if(u<=kf[i][0]){y=lerp(kf[i-1][1],kf[i][1],eio(seg(u,kf[i-1][0],kf[i][0])));break}y=kf[i][1]}
  S('frontimg',{transform:`translateY(${-y*K}px)`});noTap()},
 s4(u,d){const T={tap:.8,notif:1.5,pick:2.6,upd0:3.1,upd1:3.8};
  const ph=u<T.notif-.05?'wal':u<T.upd0-.05?'lock2':'ledger';show([ph]);
  // wallet
  const pulse=i=>.25+.75*Math.max(0,Math.sin(u*5-i*.8))*(u<T.tap?1:.2);o('w1',pulse(0));o('w2',pulse(1));o('w3',pulse(2));
  S('card',{transform:`translateY(${Math.sin(u*2)*8}px) rotate(${lerp(-3,0,eo(seg(u,0,.7)))}deg) scale(${lerp(.9,1,back(seg(u,0,.6)))})`});
  const dn=seg(u,T.tap,T.tap+.3);S('done',{opacity:dn,transform:`translateY(${lerp(40,0,eo(dn))}px)`});
  // lock + notification + pick
  const bn=eo(seg(u,T.notif,T.notif+.45));S('banner',{transform:`translateY(${lerp(-380,0,bn)}px)`,opacity:bn});
  const pk=seg(u,T.pick,T.pick+.35);$('b2').style.background=pk>0?`rgba(28,26,22,${lerp(.09,.9,pk)})`:'';$('b2').style.color=pk>.5?'#fff':'';$('b1').style.opacity=$('b3').style.opacity=1-pk*.6;
  $('bs').textContent=pk>.5?'Saved to Dining ✓':'Choose a category';
  if(u>T.notif&&u<T.upd0){const c=centerIn($('b2'));tapAt(c.x,c.y,seg(u,T.pick-.3,T.pick+.15))}else noTap();
  // ledger
  const k=eo(seg(u,T.upd0,T.upd1));$('spent').textContent=money(lerp(1757.95,1761.75,k));$('dining').textContent=money(lerp(81.37,85.17,k));S('bar',{width:lerp(20,21.6,k)+'%'});
  const c=seg(u,T.upd0,T.upd0+1.1);S('chipadd',{opacity:c>0&&c<1?Math.sin(c*Math.PI)*1.2:0,transform:`translateY(${-c*70}px)`});
  S('rdin',{background:`rgba(158,43,37,${.12*(1-seg(u,T.upd1+.2,T.upd1+.8))*seg(u,T.upd0,T.upd0+.2)})`});
  S('appin',{transform:`scale(${lerp(1,1.05,eio(seg(u,T.upd0,d)))})`});
  const st=seg(u,3.9,4.15),sh=Math.max(0,1-seg(u,4.1,4.4));
  S('stamp',{html:'LOGGED',left:'470px',top:'1370px',opacity:st>0?1:0,transform:`rotate(-9deg) scale(${lerp(2.6,1,eo(st))}) translate(${Math.sin(u*90)*6*sh}px,${Math.cos(u*80)*5*sh}px)`})},
 s5(u,d){show(['habits']);const sw=seg(u,1.25,1.45);o('ha',sw);o('hb',1-sw);
  tapAt(ksc(38),64+ksc(403.5),seg(u,.95,1.45));
  const r=$('hring');const rr=seg(u,1.7,2.1)*(1-seg(u,3.6,4.1));S(r,{left:ksc(12)+'px',top:64+ksc(443)+'px',width:ksc(80)+'px',height:ksc(62)+'px',opacity:rr*(.6+.4*Math.sin(u*6))});
  S('habits',{transform:`scale(${lerp(1,1.03,eio(seg(u,0,d)))})`,transformOrigin:'20% 50%'})},
 s6(u,d){show(['health']);noTap();const k1=ksc(279-34),k2=ksc(539-34);
  const sc=u<2.2?k1:lerp(k1,k2,eio(seg(u,2.2,2.9)));S('hl',{transform:`translateY(${-sc}px)`});
  const place=(id,y,h)=>S(id,{top:ksc(y-8)+'px',height:ksc(h+16)+'px'});place('cv1',356,157);place('cv2',638.6,157);
  S('cv1',{transform:`scaleX(${1-eo(seg(u,.5,1.9))})`});S('cv2',{transform:`scaleX(${1-eo(seg(u,3.0,4.2))})`})},
 s7(u,d){noTap();const A=1.9,B=3.95;
  if(u<A){show(['share']);const sh=u<1.45?lerp(420,0,eo(seg(u,.2,.7))):lerp(0,420,eo(seg(u,1.45,1.85)));S('sheet',{transform:`translateY(${sh}px)`});
   const ap=$('anvapp').getBoundingClientRect(),s=screenRect();tapAt((ap.left+ap.width/2-s.left)/SCALE,(ap.top+ap.height/2-s.top)/SCALE-14,seg(u,.95,1.35));
   S('toast',{opacity:seg(u,1.5,1.75)*(1-seg(u,A-.1,A))});
   $('anvapp').firstChild.style.boxShadow=`0 0 0 ${Math.sin(seg(u,.8,1.3)*Math.PI)*8}px rgba(158,43,37,.35)`}
  else if(u<B){show(['src']);noTap();const kf=[[A,265],[2.6,265],[3.1,570],[3.35,570],[B-.05,1137]];let y=265;for(let i=1;i<kf.length;i++){if(u<=kf[i][0]){y=lerp(kf[i-1][1],kf[i][1],eio(seg(u,kf[i-1][0],kf[i][0])));break}y=kf[i][1]}
   S('srcimg',{transform:`translateY(${-y*K}px)`})}
  else{show(['rev']);const lt=u-B;const sw=seg(lt,.7,.9);o('ra',sw);o('rq',1-sw);
   if(lt<1.0)tapAt(ksc(195),64+ksc(427),seg(lt,.45,.9));else tapAt(ksc(287),64+ksc(549.5),seg(lt,1.0,1.4))}},
 s8(u,d){noTap();
  if(u<1.7){show(['olist']);S('onote',{opacity:0});
   const rw=$('olist');let cv=$('olcv');if(!cv){cv=document.createElement('div');cv.id='olcv';S(cv,{position:'absolute',left:'0',width:'716px',background:'#fff',zIndex:3,top:64+ksc(348)+'px',height:ksc(70)+'px'});rw.appendChild(cv)}
   S(cv,{transform:`translateX(${lerp(0,720,eo(seg(u,.3,.8)))}px)`});tapAt(ksc(195),64+ksc(383),seg(u,1.15,1.55));}
  else{show(['onote']);S('onimg',{transform:`translateY(${-eio(seg(u,2.0,3.0))*ksc(430)}px)`});S('onote',{transform:`translateX(${lerp(716,0,eo(seg(u,1.7,2.1)))}px)`})}}
};

// ---------------- render ----------------
function render(t){
 t=clamp(t,0,TOTAL-.001);
 let i=parts.findIndex(p=>t>=p.start&&t<p.end);if(i<0)i=parts.length-1;const p=parts[i],u=t-p.start,prev=parts[i-1],next=parts[i+1];
 const firstScene=parts.find(x=>x.kind==='scene');const lastScene=[...parts].reverse().find(x=>x.kind==='scene');
 const sceneNow=p.kind==='scene'||(p.kind==='end'&&u<.6&&prev&&prev.kind==='scene');
 // chrome
 const inScenes=p.kind==='scene'||(p.kind==='end'&&u<.35);
 const mk=p.kind==='scene'?(i===parts.indexOf(firstScene)?eo(seg(u,0,.6)):1):p.kind==='end'?1-seg(u,0,.3):0;
 S('r1',{width:940*mk+'px'});S('r2',{width:940*mk+'px'});S('mast',{opacity:mk});
 // phone
 let camY=0,camO=1;
 if(p.kind==='scene'&&i===parts.indexOf(firstScene)){const e=eo(seg(u,0,.7));camY=(1-e)*900;camO=1}
 else if(p.kind==='end'){const e=eio(seg(u,.05,.6));camY=e*900;camO=1-seg(u,.35,.6)}
 else if(p.kind==='intro'){camO=0}
 S('cam',{opacity:camO,transform:`translateY(${camY}px) scale(${SCALE})`});
 // scene content
 if(sceneNow){const sp=p.kind==='scene'?p:prev;const su=p.kind==='scene'?u:sp.d;scene[sp.n](su,sp.d)}else{show([]);noTap()}
 if(p.kind!=='scene'||p.n!=='s4')S('stamp',{opacity:0});
 // wipes between consecutive scenes
 let w=-101;if(p.kind==='scene'){const nb=(prev&&prev.kind==='scene')?p.start:null,nn=(next&&next.kind==='scene')?next.start:null;
  const f=(B)=>{const q=seg(t,B-.3,B+.3);return q<=0||q>=1?null:(q<.5?lerp(-101,0,eio(q*2)):lerp(0,101,eio((q-.5)*2)))};
  const a=nb!==null?f(nb):null,b=nn!==null?f(nn):null;w=a!==null?a:(b!==null?b:-101)}
 S('wipe',{transform:`translateX(${w}%)`});
 // captions
 if(p.kind==='scene'){setCap(p.cap,false);const a=seg(u,.1,.45)*(1-seg(u,p.d-.3,p.d-.05));S('cap',{opacity:a,transform:`translateY(${(1-eo(seg(u,.1,.5)))*24}px)`})}
 else if(p.kind==='intro'||p.kind==='end'){setCap(p.cap,true);const s0=p.kind==='intro'?.75:.9;const a=seg(u,s0,s0+.4)*(p.kind==='intro'?(1-seg(u,p.d-.3,p.d)):1);S('cap',{opacity:a,transform:`translateY(${(1-eo(seg(u,s0,s0+.5)))*30}px)`})}
 // intro
 const ia=p.kind==='intro'?(1-seg(u,p.d-.3,p.d)):0;S('intro',{opacity:ia>0?1:0});
 if(p.kind==='intro'){S('ir1',{width:940*eo(seg(u,.05,.65))+'px'});S('ir2',{width:940*eo(seg(u,.2,.8))+'px',opacity:ia});
  const l=back(seg(u,.2,.8));S('logo',{opacity:clamp(seg(u,.2,.5))*ia,transform:`scale(${lerp(.5,1,l)}) rotate(${lerp(-8,0,eo(seg(u,.2,.8)))}deg)`});S('ir1',{opacity:ia})}
 // end card
 if(p.kind==='end'){S('endc',{opacity:seg(u,.3,.6)});const e=back(seg(u,.35,.9));S('endm',{opacity:seg(u,.35,.6),transform:`translateY(${(1-e)*50}px) scale(${lerp(.9,1,e)})`});
  S('endic',{opacity:seg(u,.35,.7),transform:`scale(${lerp(.6,1,back(seg(u,.35,.9)))})`});S('er1',{width:940*eo(seg(u,.5,1.1))+'px'});S('er2',{width:940*eo(seg(u,.7,1.3))+'px'});
  const st=seg(u,1.2,1.45),sh=Math.max(0,1-seg(u,1.4,1.7));S('stamp',{html:'AUTOMATED',left:'300px',top:'1500px',opacity:st>0?1:0,transform:`rotate(-7deg) scale(${lerp(2.6,1,eo(st))}) translate(${Math.sin(u*90)*6*sh}px,${Math.cos(u*80)*5*sh}px)`})}
 else S('endc',{opacity:0});
}
window.render=render;

// ---------------- automated layout check ----------------
window.checkLayout=function(){const bad=[];render(5);
 for(const lang of ['tc','sc']){const zh=lang==='sc'?SC:TC,top=lang==='sc'?{txt:zh,cls:'zh l'+lang}:{txt:EN,cls:'en'},bot=lang==='sc'?{txt:EN,cls:'en'}:{txt:zh,cls:'zh l'+lang};
  for(let i=0;i<10;i++)for(const big of [false,true]){if((i===0||i===9)!==big&&!(i>0&&i<9&&!big))continue;
   const t=$('capt'),b=$('capb'),c=$('cap');t.className='t '+top.cls;b.className='b '+bot.cls;t.innerHTML=em(top.txt[i]);b.innerHTML=em(bot.txt[i]);
   if(big){S(c,{top:'800px',height:'760px',gap:'30px'});t.style.fontSize=(top.cls==='en'?92:84)+'px';b.style.fontSize='58px'}else{S(c,{top:'232px',height:'330px',gap:'16px'});t.style.fontSize='';b.style.fontSize=''}
   const need=t.offsetHeight+b.offsetHeight+(parseFloat(c.style.gap)||16);
   if(need>c.clientHeight||t.scrollWidth>c.clientWidth+1||b.scrollWidth>c.clientWidth+1)bad.push({lang,i,big,need,have:c.clientHeight})}}
 capKey=null;
 if($('discm').scrollWidth>391)bad.push({discord:$('discm').scrollWidth});
 for(const im of document.querySelectorAll('.sc img'))if(Math.abs(im.getBoundingClientRect().width/SCALE-716)>1)bad.push({img:im.id,w:im.getBoundingClientRect().width/SCALE});
 return bad};
