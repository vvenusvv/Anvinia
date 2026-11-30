const fs = require('fs');
const payload = JSON.parse(fs.readFileSync(__dirname + '/payload.json', 'utf8'));
const md = fs.readFileSync(__dirname + '/briefing.md', 'utf8');
const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');

// ---- tiny inline markdown (bold, italic, code, links) ----
function inline(s, cls = {}) {
  s = esc(s);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a>$1</a>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^\w])_([^_]+)_(?=$|[^\w])/g, '$1<i>$2</i>');
  s = s.replace(/\*([^*]+)\*/g, '<i>$1</i>');
  s = s.replace(/(https?:\/\/[^\s<]+)/g, (m, u, off, str) => str.slice(Math.max(0, off - 3), off).includes('">') ? m : `<a>${u}</a>`);
  return s;
}

// ---------------- Discord ----------------
const embedHtml = e => {
  const fields = (e.fields || []).map(f => `<div class="f"><div class="fn">${inline(f.name)}</div><div class="fv">${f.value.split('\n').map(l => inline(l)).join('<br>')}</div></div>`).join('');
  const desc = e.description ? `<div class="ed">${e.description.split('\n').map(l => l ? `<div>${inline(l)}</div>` : '<div style="height:8px"></div>').join('')}</div>` : '';
  return `<div class="embed"><div class="bar"></div><div class="eb">${e.title && e.url ? `<div class="et link">${inline(e.title)}</div>` : e.title ? `<div class="et">${inline(e.title)}</div>` : ''}${desc}${fields}</div></div>`;
};
const discord = theme => `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><style>
:root{--bg:#313338;--chan:#2b2d31;--embed:#2b2d31;--text:#dbdee1;--muted:#949ba4;--name:#f2f3f5;--link:#00a8fc;--code:#1e1f22;--hdr:#313338;--line:#1f2023;--bot:#5865f2}
[data-theme=light]{--bg:#ffffff;--chan:#f2f3f5;--embed:#f2f3f5;--text:#313338;--muted:#5c5e66;--name:#060607;--link:#006ce7;--code:#e3e5e8;--hdr:#ffffff;--line:#e3e5e8}
*{box-sizing:border-box;margin:0}body{width:640px;background:var(--bg);font-family:"gg sans","Noto Sans","Inter",system-ui,sans-serif;color:var(--text);font-size:16px;line-height:1.375}
.top{height:48px;border-bottom:1px solid var(--line);display:flex;align-items:center;padding:0 16px;gap:8px;color:var(--name);font-weight:600}
.top .h{color:var(--muted);font-size:24px;font-weight:400}.top .t{color:var(--muted);font-weight:400;font-size:14px;margin-left:12px;border-left:1px solid var(--line);padding-left:12px}
.msgs{padding:24px 16px 28px}
.msg{display:flex;gap:16px;position:relative;padding-left:56px}
.av{position:absolute;left:0;top:2px;width:40px;height:40px;border-radius:50%;background:#f4efe4 url(icon.png) center/cover}
.hd{display:flex;align-items:center;gap:6px;margin-bottom:2px}.nm{font-weight:500;color:var(--name)}.tag{background:var(--bot);color:#fff;font-size:10px;font-weight:600;padding:1px 5px;border-radius:3px;letter-spacing:.3px;display:flex;align-items:center;gap:2px;height:15px}
.ts{color:var(--muted);font-size:12px;margin-left:4px}
.embeds{display:flex;flex-direction:column;gap:6px;max-width:520px}
.embed{display:flex;background:var(--embed);border-radius:4px;overflow:hidden;border:1px solid var(--line)}
.bar{width:4px;background:#9e2b25;flex:none}.eb{padding:8px 16px 16px 12px;min-width:0}
.et{font-weight:600;margin-top:8px;font-size:16px;color:var(--name)}.et.link{color:var(--link)}
.ed{margin-top:8px;font-size:14px}.f{margin-top:8px}.fn{font-weight:600;font-size:14px;color:var(--name);margin-bottom:2px}.fv{font-size:14px}
a{color:var(--link)}code{background:var(--code);padding:1px 4px;border-radius:3px;font-family:"Noto Sans Mono",ui-monospace,monospace;font-size:13px}
b{font-weight:700}
</style></head><body>
<div class="top"><span class="h">#</span><span>daily-briefing</span><span class="t">Anvinia posts here every morning at 07:30</span></div>
<div class="msgs"><div class="msg"><div class="av"></div><div class="body"><div class="hd"><span class="nm">Anvinia</span><span class="tag">APP</span><span class="ts">Today at 07:31</span></div>
<div class="embeds">${payload.embeds.map(embedHtml).join('')}</div></div></div></div></body></html>`;

// ---------------- Obsidian ----------------
const fm = md.match(/^---\n([\s\S]*?)\n---\n/)[1].split('\n').map(l => l.split(/: (.*)/s).slice(0, 2));
const body = md.replace(/^---[\s\S]*?---\n\n?/, '').split('\n');
const propIcon = { date: '📅', type: '≡', generated: '🕒', weather: '≡', repayment_month_total: '#', repayment_due_to_date: '#', unread_emails: '#', tags: '🏷' };
const props = fm.map(([k, v]) => {
  v = v.replace(/^"(.*)"$/, '$1');
  const val = k === 'tags' ? v.replace(/[\[\]]/g, '').split(',').map(t => `<span class="pill">${t.trim()}</span>`).join('') : esc(v);
  return `<div class="pr"><span class="pk"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="${k==='tags'?5:3}"/></svg>${k}</span><span class="pv">${val}</span></div>`;
}).join('');
let html = '', list = false, table = [];
const flush = () => { if (list) { html += '</ul>'; list = false; } if (table.length) { const rows = table.filter(r => !/^\|[-:|]+\|$/.test(r)).map(r => r.split('|').slice(1, -1).map(c => c.trim())); html += '<table><thead><tr>' + rows[0].map(c => `<th>${inline(c)}</th>`).join('') + '</tr></thead><tbody>' + rows.slice(1).map(r => '<tr>' + r.map(c => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</tbody></table>'; table = []; } };
for (const l of body) {
  if (l.startsWith('|')) { if (list) flush(); table.push(l); continue; } else if (table.length) flush();
  let m;
  if ((m = l.match(/^# (.*)/))) { flush(); html += `<h1>${inline(m[1])}</h1>`; }
  else if ((m = l.match(/^## (.*)/))) { flush(); html += `<h2>${inline(m[1])}</h2>`; }
  else if ((m = l.match(/^> (.*)/))) { flush(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
  else if ((m = l.match(/^- \[( |x)\] (.*)/))) { if (!list) { html += '<ul>'; list = true; } html += `<li class="task"><span class="cb${m[1] === 'x' ? ' on' : ''}">${m[1] === 'x' ? '<svg viewBox="0 0 16 16" width="12" height="12"><path d="M3.5 8.5l3 3 6-7" stroke="#fff" stroke-width="2" fill="none"/></svg>' : ''}</span><span class="${m[1] === 'x' ? 'done' : ''}">${inline(m[2])}</span></li>`; }
  else if ((m = l.match(/^- (.*)/))) { if (!list) { html += '<ul>'; list = true; } html += `<li>${inline(m[1])}`; }
  else if ((m = l.match(/^  (.+)/))) { html += `<div class="sub">${inline(m[1])}</div>`; }
  else if (l.trim() === '') { /* skip */ }
  else { flush(); html += `<p>${inline(l)}</p>`; }
}
flush();
html = html.replace(/<li>((?:(?!<li|<\/ul>).)*?)(<div class="sub">.*?<\/div>)/g, '<li>$1</li>$2').replace(/<li>([^<]*(?:<(?!\/?li)[^>]*>[^<]*)*?)(?=<li|<\/ul>)/g, (m) => m.endsWith('</li>') ? m : m + '</li>');

const tree = [
  ['📁', '30 Knowledge', 0, 'closed'], ['📁', '90 Anvinia', 0, 'closed'],
  ['📂', 'Daily Briefings', 0, 'open'], ['', '2026-11-26', 1], ['', '2026-11-27', 1], ['', '2026-11-28', 1], ['', '2026-11-29', 1], ['', '2026-11-30', 1, 'active'],
  ['📁', 'Projects', 0, 'closed'],
].map(([i, n, d, s]) => `<div class="ti${s === 'active' ? ' act' : ''}" style="padding-left:${12 + d * 16}px"><span class="ic">${i}</span>${n}</div>`).join('');

const obsidian = theme => `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><style>
:root{--bg:#1e1e1e;--side:#262626;--text:#dadada;--muted:#999;--line:#363636;--acc:#a68af9;--h:#fff;--code:#2b2b2b;--tab:#1e1e1e;--hover:#363636;--pillbg:#3a3358;--pilltx:#d3c8ff}
[data-theme=light]{--bg:#fff;--side:#f6f6f6;--text:#222;--muted:#707070;--line:#e3e3e3;--acc:#705dcf;--h:#000;--code:#f1f1f1;--tab:#fff;--hover:#e9e9e9;--pillbg:#e6e0fa;--pilltx:#4a3a9e}
*{box-sizing:border-box;margin:0}body{width:1100px;min-height:1500px;background:var(--bg);font-family:"Inter","Noto Sans",system-ui,sans-serif;color:var(--text);display:flex;font-size:16px;line-height:1.6}
.side{width:230px;background:var(--side);border-right:1px solid var(--line);flex:none;padding-top:44px;font-size:13.5px}
.sh{padding:6px 12px;color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.5px;margin-bottom:6px}.ti{padding:3px 12px;border-radius:4px;margin:0 6px;display:flex;gap:6px}.ti.act{background:var(--hover);color:var(--h)}.ic{width:16px;display:inline-block;font-size:12px}
.main{flex:1;min-width:0;display:flex;flex-direction:column}.tabs{height:36px;background:var(--side);border-bottom:1px solid var(--line);display:flex;align-items:flex-end;padding-left:8px}
.tab{background:var(--tab);border:1px solid var(--line);border-bottom:none;border-radius:6px 6px 0 0;padding:6px 14px;font-size:13px;color:var(--h)}
.crumb{height:32px;display:flex;align-items:center;padding:0 24px;color:var(--muted);font-size:13px;border-bottom:1px solid var(--line)}
.doc{padding:24px 56px 0;max-width:820px;width:100%;margin:0 auto}
.props{border:0;margin:0 0 18px}.ph{font-weight:600;color:var(--muted);font-size:13px;margin-bottom:6px;display:flex;gap:6px;align-items:center}
.pr{display:flex;font-size:14px;line-height:1.9}.pk{width:210px;color:var(--muted);display:flex;gap:8px;align-items:center}.pk svg{opacity:.7}.pv{color:var(--text)}
.pill{background:var(--pillbg);color:var(--pilltx);border-radius:12px;padding:0 10px;font-size:13px}
h1{font-size:2em;color:var(--h);margin:.4em 0 .2em;line-height:1.25}h2{font-size:1.45em;color:var(--h);margin:1.2em 0 .35em;line-height:1.3}
blockquote{border-left:3px solid var(--acc);padding-left:14px;color:var(--muted);margin:.4em 0}
p{margin:.35em 0}ul{list-style:none;padding:0;margin:.2em 0}li{padding-left:22px;position:relative;margin:.12em 0}li:not(.task)::before{content:"";position:absolute;left:6px;top:.8em;width:5px;height:5px;border-radius:50%;background:var(--muted)}
li.task{padding-left:28px}.cb{position:absolute;left:3px;top:.45em;width:16px;height:16px;border-radius:50%;border:1.5px solid var(--muted);display:flex;align-items:center;justify-content:center}.cb.on{background:var(--acc);border-color:var(--acc)}.done{text-decoration:line-through;color:var(--muted)}
.sub{padding-left:22px;color:var(--muted);font-size:.92em;margin-top:-.1em}
table{border-collapse:collapse;margin:.5em 0}th,td{border:1px solid var(--line);padding:5px 14px;text-align:right}th{font-weight:600;color:var(--h)}
a{color:var(--acc);text-decoration:none}b{color:var(--h)}code{background:var(--code);padding:1px 5px;border-radius:4px;font-size:.88em}
.status{margin-top:auto;height:26px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;display:flex;justify-content:flex-end;align-items:center;padding:0 16px;gap:16px}
</style></head><body>
<div class="side"><div class="sh">Vault</div>${tree}</div>
<div class="main"><div class="tabs"><div class="tab">2026-11-30</div></div><div class="crumb">Daily Briefings / 2026-11-30</div>
<div class="doc"><div class="props"><div class="ph">▾ Properties</div>${props}</div>${html}</div>
<div class="status"><span>255 words</span></div></div></body></html>`;

for (const t of ['light', 'dark']) { fs.writeFileSync(`${__dirname}/mock/discord-${t}.html`, discord(t)); fs.writeFileSync(`${__dirname}/mock/obsidian-${t}.html`, obsidian(t)); }
