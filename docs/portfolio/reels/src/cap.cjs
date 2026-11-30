const { chromium } = require('playwright'); const fs=require('fs');
const [,, lang, clip, fps='30', only] = process.argv;
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto(`file://${__dirname}/reel.html?lang=${lang}&clip=${clip}`); await p.waitForTimeout(800);
 const total=await p.evaluate(()=>TOTAL); const N=Math.round(total*+fps);
 const dir=`${__dirname}/frames/${lang}-${clip}`; fs.mkdirSync(dir,{recursive:true});
 // warm up fonts for every caption
 for (let k=0;k<N;k+=Math.round(+fps/2)) await p.evaluate(t=>render(t),k/+fps); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(800);
 if (only) { await p.evaluate(t=>render(t),+only); await p.screenshot({path:`${__dirname}/still-${lang}-${clip}-${only}.png`}); await b.close(); return; }
 for(let i=0;i<N;i++){ await p.evaluate(t=>render(t), i/+fps); await p.screenshot({path:`${dir}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92}); }
 await b.close(); console.log('done',lang,clip,N,total); })();
