const { chromium } = require('playwright'); const fs=require('fs');
const [,, name, fps='30', dur='8'] = process.argv; const N=Math.round(+fps*+dur);
(async()=>{ const b=await chromium.launch(); const p=await b.newPage({viewport:{width:1080,height:1920}});
 await p.goto('file://'+__dirname+'/'+name+'.html'); await p.waitForTimeout(500);
 fs.mkdirSync(__dirname+'/frames/'+name,{recursive:true});
 for(let i=0;i<N;i++){ await p.evaluate(t=>render(t), i/+fps); await p.screenshot({path:`${__dirname}/frames/${name}/${String(i).padStart(4,'0')}.jpg`,type:'jpeg',quality:92}); }
 await b.close(); console.log('done',name,N); })();
