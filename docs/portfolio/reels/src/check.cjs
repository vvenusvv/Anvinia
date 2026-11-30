const { chromium } = require('playwright');
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('pageerror',e=>console.log('PAGEERROR',e.message)); p.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text())});
 await p.goto(`file://${__dirname}/reel.html?lang=tc&clip=master`); await p.waitForTimeout(1500);
 console.log('total',await p.evaluate(()=>TOTAL)); console.log(JSON.stringify(await p.evaluate(()=>checkLayout()))); await b.close(); })();
