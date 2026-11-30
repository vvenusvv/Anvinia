const { chromium } = require('playwright'); const fs=require('fs');
const [,, lang, clip, ...times] = process.argv;
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto(`file://${__dirname}/reel.html?lang=${lang}&clip=${clip}`); await p.waitForTimeout(800);
 const total=await p.evaluate(()=>TOTAL);
 for(let k=0;k<total*2;k++) await p.evaluate(t=>render(t),k/2); await p.evaluate(()=>document.fonts.ready); await p.waitForTimeout(1200);
 fs.mkdirSync(__dirname+'/stills',{recursive:true});
 for(const t of times){ await p.evaluate(t=>render(t),+t); await p.screenshot({path:`${__dirname}/stills/${lang}-${clip}-${String(t).padStart(5,'0')}.png`}); }
 await b.close(); })();
