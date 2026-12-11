// ---- tiny deterministic animation helpers: every page exposes render(t) ----
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const seg=(t,a,b)=>clamp((t-a)/(b-a));
const eo=x=>1-Math.pow(1-x,3), eio=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
const back=x=>{const c=1.70158;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2)};
const lerp=(a,b,x)=>a+(b-a)*x;
const money=v=>'£'+v.toLocaleString('en-GB',{minimumFractionDigits:2,maximumFractionDigits:2});
const $=id=>document.getElementById(id);
const type=(s,p)=>s.slice(0,Math.round(s.length*clamp(p)));
function S(id,o){const e=typeof id==='string'?$(id):id;for(const k in o){if(k==='html')e.innerHTML=o[k];else if(k==='text')e.textContent=o[k];else e.style[k]=o[k];}}
// shared story timeline (seconds)
const T={tap:1.2,notif:2.6,pick:4.0,upd0:4.6,upd1:5.4,end:6.4};
const SPENT0=1757.95, DINING0=81.37, ADD=3.80;
const FONT_SERIF='Caladea,Cambria,serif', FONT_SANS='Inter,"WenQuanYi Zen Hei","Noto Sans",sans-serif';

// ---- the phone with three app scenes (wallet tap -> lock-screen notification -> Ledger) ----
function buildPhone(root){
  root.innerHTML=`
  <div class="ph-body"><div class="ph-screen" id="scr">
   <div class="sc" id="s1"><div class="s1top">Apple Pay</div>
     <div class="card" id="card"><div class="chip"></div><div class="cn">VISA · 4242</div>
       <svg class="wave" viewBox="0 0 100 100" width="150" height="150"><path id="w1" d="M30 30 A28 28 0 0 1 30 70" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path id="w2" d="M44 18 A46 46 0 0 1 44 82" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path id="w3" d="M58 6 A64 64 0 0 1 58 94" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/></svg></div>
     <div class="done" id="done"><div class="tick">✓</div><div><b>Pacific Coffee</b><span>£3.80 · Done</span></div></div></div>
   <div class="sc" id="s2"><div class="lk-time">08:12</div><div class="lk-date">Monday, 30 November</div>
     <div class="banner" id="banner"><div class="bh"><span class="bi">A</span><b>Anvinia</b><em>now</em></div>
       <div class="bt">Pacific Coffee · £3.80</div><div class="bs" id="bs">Choose a category</div>
       <div class="btns" id="btns"><span id="b1">Groceries</span><span id="b2">Dining</span><span id="b3">Transport</span></div><i class="rip" id="rip"></i></div></div>
   <div class="sc" id="s3"><div class="appin" id="appin">
     <div class="mast">Anvinia</div><div class="rule2"></div>
     <div class="sec"><i>2</i> Ledger</div>
     <div class="lab">Spent this month</div><div class="big" id="spent">£1,757.95</div><div class="chipadd" id="chipadd">+£3.80</div>
     <div class="sub">Against <b style="color:#2b6a3f">£3,850.00</b> income.</div>
     <div class="rows">
      <div class="row"><span>Rent</span><u></u><b>£1,350.00</b></div>
      <div class="row"><span>Groceries</span><u></u><b>£95.80</b></div>
      <div class="row"><span>Utilities</span><u></u><b>£82.00</b></div>
      <div class="row hl" id="rdin"><span>Dining</span><u></u><b id="dining">£81.37</b></div></div>
     <div class="bars"><div class="bar"><i id="bar"></i></div></div></div></div>
   <div class="wipe" id="wipe"></div>
  </div></div>`;
  const css=document.createElement('style');css.textContent=`
  .ph-body{width:760px;height:1560px;border-radius:104px;background:#0a0a0c;padding:22px;box-shadow:0 60px 120px rgba(0,0,0,.35),inset 0 0 0 4px #2a2a2e;position:relative}
  .ph-screen{width:716px;height:1516px;border-radius:84px;overflow:hidden;position:relative;background:#111}
  .ph-body:before{content:"";position:absolute;left:50%;top:44px;width:200px;height:56px;margin-left:-100px;border-radius:30px;background:#000;z-index:9}
  .sc{position:absolute;inset:0;opacity:0;font-family:${FONT_SANS}}
  #s1{background:linear-gradient(160deg,#171a21,#0b0c10);color:#fff}.s1top{position:absolute;top:150px;width:100%;text-align:center;font-size:44px;font-weight:600;opacity:.9}
  .card{position:absolute;left:78px;top:380px;width:560px;height:350px;border-radius:38px;background:linear-gradient(135deg,#3a4050,#12141a 70%);box-shadow:0 30px 60px rgba(0,0,0,.5);padding:36px}
  .chip{width:70px;height:54px;border-radius:12px;background:linear-gradient(135deg,#e8c97a,#b8913c)}.cn{position:absolute;left:36px;bottom:34px;font-size:34px;letter-spacing:3px;opacity:.9}
  .wave{position:absolute;right:30px;top:24px}.done{position:absolute;left:78px;top:860px;width:560px;display:flex;gap:26px;align-items:center;opacity:0}
  .tick{width:96px;height:96px;border-radius:50%;background:#30d158;display:flex;align-items:center;justify-content:center;font-size:58px;font-weight:700;color:#04210c}.done b{display:block;font-size:44px}.done span{font-size:34px;opacity:.7}
  #s2{background:linear-gradient(170deg,#3b2c5a,#1c2a4a 55%,#0f1a2e);color:#fff}.lk-time{position:absolute;top:200px;width:100%;text-align:center;font-size:230px;font-weight:200;letter-spacing:-6px}.lk-date{position:absolute;top:150px;width:100%;text-align:center;font-size:36px;opacity:.85}
  .banner{position:absolute;left:36px;right:36px;top:560px;border-radius:44px;background:rgba(255,255,255,.2);backdrop-filter:blur(30px);padding:34px;overflow:hidden}
  .bh{display:flex;align-items:center;gap:16px;font-size:30px}.bh em{margin-left:auto;font-style:normal;opacity:.7}.bi{width:52px;height:52px;border-radius:13px;background:#f4efe4;color:#1c1a16;font-family:${FONT_SERIF};font-weight:700;font-size:38px;display:flex;align-items:center;justify-content:center;border-bottom:5px solid #9e2b25}
  .bt{font-size:46px;font-weight:600;margin-top:20px}.bs{font-size:34px;opacity:.85;margin-top:6px}
  .btns{display:flex;gap:16px;margin-top:28px}.btns span{flex:1;text-align:center;padding:24px 0;border-radius:26px;background:rgba(255,255,255,.22);font-size:34px;font-weight:600}
  .rip{position:absolute;width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.7);opacity:0;transform:translate(-50%,-50%)}
  #s3{background:#f4efe4;color:#1c1a16}.appin{position:absolute;inset:0;padding:120px 50px 0;transform-origin:30% 26%}
  .mast{font-family:${FONT_SERIF};font-weight:700;font-size:84px;text-align:center;border-top:3px solid #1c1a16;padding-top:18px}.rule2{border-top:7px double #1c1a16;margin:14px 0 40px}
  .sec{font-family:${FONT_SERIF};font-weight:700;font-size:56px}.sec i{color:#9e2b25;font-weight:400;margin-right:8px}
  .lab{font-size:30px;font-weight:700;margin-top:44px}.big{font-family:${FONT_SERIF};font-weight:700;font-size:150px;line-height:1.05;letter-spacing:-2px}
  .chipadd{position:absolute;left:470px;top:405px;font-size:48px;font-weight:700;color:#9e2b25;opacity:0}.sub{font-size:32px;color:#4a4539;margin:8px 0 40px}
  .row{display:flex;align-items:baseline;gap:14px;font-size:38px;padding:14px 0}.row u{flex:1;border-bottom:3px dotted #8a8372;transform:translateY(-8px)}.row b{font-weight:600}
  .row.hl span,.row.hl b{color:#9e2b25;font-weight:700}.bars{margin-top:30px}.bar{height:26px;background:#d9d1bd}.bar i{display:block;height:100%;background:#1c1a16;width:20%}
  .wipe{position:absolute;inset:0;background:#1c1a16;transform:translateX(-101%);z-index:5}`;
  document.head.appendChild(css);
  return {update(t,opt={}){
    const wipe=!!opt.wipe;
    const v=(a,b)=>t>=a&&t<b;
    const x1=wipe?(v(0,T.notif)?1:0):1-seg(t,T.notif-.25,T.notif-.05);
    S('s1',{opacity:wipe?(t<T.notif?1:0):x1});
    S('s2',{opacity:wipe?(t>=T.notif&&t<T.upd0-.2?1:0):seg(t,T.notif-.05,T.notif+.15)*(1-seg(t,T.upd0-.35,T.upd0-.15))});
    S('s3',{opacity:wipe?(t>=T.upd0-.2?1:0):seg(t,T.upd0-.2,T.upd0)});
    if(wipe){const p1=seg(t,T.notif-.35,T.notif+.35),p2=seg(t,T.upd0-.4,T.upd0+.2);
      const w=(p,)=>p<.5?lerp(-101,0,eio(p*2)):lerp(0,101,eio((p-.5)*2));
      S('wipe',{transform:`translateX(${p2>0&&p2<1?w(p2):(p1>0&&p1<1?w(p1):-101)}%)`});}
    // scene 1
    const pulse=(i)=>.25+.75*Math.max(0,Math.sin((t*5)-i*.8))*(t<T.tap?1:.2);
    S('w1',{opacity:pulse(0)});S('w2',{opacity:pulse(1)});S('w3',{opacity:pulse(2)});
    S('card',{transform:`translateY(${Math.sin(t*2)*10-seg(t,0,.8)*0}px) rotate(${lerp(-3,0,eo(seg(t,0,.9)))}deg) scale(${lerp(.9,1,back(seg(t,0,.7)))})`});
    const d=seg(t,T.tap,T.tap+.35);S('done',{opacity:d,transform:`translateY(${lerp(40,0,eo(d))}px)`});
    // scene 2
    const b=eo(seg(t,T.notif,T.notif+.5));S('banner',{transform:`translateY(${lerp(-420,0,b)}px)`,opacity:b});
    const pk=seg(t,T.pick,T.pick+.4);
    $('b2').style.background=pk>0?`rgba(255,255,255,${lerp(.22,.95,pk)})`:'';$('b2').style.color=pk>.5?'#1c1a16':'';
    $('b1').style.opacity=$('b3').style.opacity=1-pk*.6;
    $('bs').textContent=pk>.5?'Saved to Dining ✓':'Choose a category';
    const r=seg(t,T.pick-.25,T.pick+.1);const bb=$('b2').getBoundingClientRect(),bn=$('banner').getBoundingClientRect();
    const sc=parseFloat(root.dataset.scale||1);
    S('rip',{opacity:r>0&&r<1?1-r:0,left:((bb.left-bn.left)/sc+bb.width/sc/2)+'px',top:((bb.top-bn.top)/sc+bb.height/sc/2)+'px',transform:`translate(-50%,-50%) scale(${lerp(.3,3.2,r)})`});
    // scene 3 (ledger)
    const u=eo(seg(t,T.upd0,T.upd1));
    $('spent').textContent=money(lerp(SPENT0,SPENT0+ADD,u));$('dining').textContent=money(lerp(DINING0,DINING0+ADD,u));
    S('bar',{width:lerp(20,21.6,u)+'%'});
    const c=seg(t,T.upd0,T.upd0+1.2);S('chipadd',{opacity:c>0&&c<1?Math.sin(c*Math.PI)*1.2:0,transform:`translateY(${-c*70}px)`});
    S('rdin',{background:`rgba(158,43,37,${.12*(1-seg(t,T.upd1+.2,T.end))*seg(t,T.upd0,T.upd0+.2)})`});
    S('appin',{transform:`scale(${lerp(1,1.07,eio(seg(t,T.upd0,7.6)))})`});
  }};
}
