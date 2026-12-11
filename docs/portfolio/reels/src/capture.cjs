const { chromium } = require('playwright'); const fs=require('fs');
const OUT=__dirname+'/assets', U='http://localhost:3100';
const HIDE='nextjs-portal,[data-nextjs-toast],[data-next-badge-root]{display:none!important}';
(async()=>{
 const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:390,height:791},deviceScaleFactor:3,isMobile:true,hasTouch:true,colorScheme:'light',locale:'en-GB',timezoneId:'Europe/London'});
 await ctx.addInitScript(()=>{try{localStorage.setItem('theme','light')}catch(e){}});
 const p=await ctx.newPage(); const meta={};
 const go=async(path)=>{await p.goto(U+path,{waitUntil:'networkidle'});await p.addStyleTag({content:HIDE});await p.waitForTimeout(500)};
 const hideTabs=()=>p.addStyleTag({content:'nav[aria-label="Modules"]{display:none!important}body{padding-bottom:0!important}'});
 // tall pages (tab bar hidden)
 await go('/'); await hideTabs(); await p.screenshot({path:OUT+'/front-full.png',fullPage:true});
 await go('/health'); await hideTabs(); await p.screenshot({path:OUT+'/health-full.png',fullPage:true});
 meta.healthSvg=await p.evaluate(()=>[...document.querySelectorAll('svg')].map(s=>{const r=s.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height}}).filter(r=>r.w>200));
 await go('/knowledge/source/1'); await hideTabs(); await p.screenshot({path:OUT+'/source-full.png',fullPage:true});
 // knowledge review (viewport, with tab bar)
 await go('/knowledge/review'); await p.screenshot({path:OUT+'/review-q.png'});
 await p.getByText('Tap to show the answer').click(); await p.waitForTimeout(400); await p.screenshot({path:OUT+'/review-a.png'});
 // habits: before / after really ticking "Run 5k"
 await go('/habits'); await p.screenshot({path:OUT+'/habits-before.png'});
 const btn=p.getByRole('button',{name:/Run 5k/}).first(); const bb=await btn.boundingBox(); meta.runBtn=bb;
 meta.runCheck=await p.evaluate(()=>{const e=[...document.querySelectorAll('button[aria-pressed]')].find(b=>/Run 5k/.test(b.textContent));const c=e.querySelector('.check').getBoundingClientRect();return {x:c.x,y:c.y,w:c.width,h:c.height}});
 await btn.click(); await p.waitForTimeout(1500); await p.screenshot({path:OUT+'/habits-after.png'});
 meta.docH=await p.evaluate(()=>document.documentElement.scrollHeight);
 fs.writeFileSync(OUT+'/meta.json',JSON.stringify(meta,null,1)); console.log(JSON.stringify(meta));
 await b.close();
})();
