const { chromium } = require('playwright');
(async()=>{ const b=await chromium.launch();
 const ctx=await b.newContext({viewport:{width:390,height:791},deviceScaleFactor:3});
 const p=await ctx.newPage();
 await p.goto('file://'+__dirname+'/mock/obsidian-mobile.html'); await p.waitForTimeout(300);
 await p.screenshot({path:__dirname+'/reel/assets/obsidian-note.png',fullPage:true});
 await p.goto('file://'+__dirname+'/mock/obsidian-list.html'); await p.waitForTimeout(300);
 await p.screenshot({path:__dirname+'/reel/assets/obsidian-list.png'});
 await b.close(); })();
