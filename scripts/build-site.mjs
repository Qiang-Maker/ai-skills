#!/usr/bin/env node
// 从 skills/*/SKILL.md + catalog.json 生成 docs/index.html（单文件，无构建依赖）
//
// 用法：node scripts/build-site.mjs
// 输出：docs/index.html

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'index.html');

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'catalog.json'), 'utf8'));

function readBody(file) {
  const raw = fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');
  return raw.replace(/^---\n[\s\S]*?\n---\n\n/, '').trim();
}

const skills = catalog.skills.map((s, i) => ({
  no: String(i + 1).padStart(2, '0'),
  name: s.name,
  title: s.title,
  group: s.category,
  desc: s.description,
  chars: s.chars,
  pages: s.coursePages.length,
  file: s.file,
  body: readBody(s.file),
}));

const GROUP_META = {
  '站点与获客': { en: 'Growth & GEO', i: 1 },
  '视觉与交互': { en: 'Interface', i: 2 },
  '用户心理与体验': { en: 'Psychology', i: 3 },
  '成本与性能': { en: 'Cost & Perf', i: 4 },
  '大模型原理与防线': { en: 'LLM Foundation', i: 5 },
  'Agent 工程': { en: 'Agent Engineering', i: 6 },
  '协作规则（写进 AGENTS.md）': { en: 'Working Rules', i: 7 },
};

const groups = [];
for (const s of skills) {
  let g = groups.find((x) => x.name === s.group);
  if (!g) {
    const m = GROUP_META[s.group] || { en: 'Skills', i: groups.length + 1 };
    groups.push((g = { name: s.group, en: m.en, i: m.i, items: [] }));
  }
  g.items.push(s);
}

const DATA = JSON.stringify({ groups, total: skills.length, syncedAt: catalog.syncedAt }, null, 0)
  .replace(/</g, '\\u003c');

const CSS = `
:root{
  --paper:#fbfbf8; --card:#fff; --ink:#111a20; --muted:#68757a;
  --line:rgba(26,43,50,.14); --line-strong:rgba(26,43,50,.28);
  --blue:#286cbb; --blue-soft:rgba(40,108,187,.07); --signal:#f4d91b;
  --green:#2c7a52; --purple:#8983e3; --wash:#f3f2ec;
  --sans:"Avenir Next",-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
  --mono:"SFMono-Regular",Consolas,"Liberation Mono",Menlo,monospace;
  --serif:"Noto Serif SC","Songti SC","STSong","SimSun",serif;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{
  margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);
  -webkit-font-smoothing:antialiased;line-height:1.6;
}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;cursor:pointer}
::selection{background:var(--signal);color:var(--ink)}
.wrap{width:min(1180px,calc(100% - 48px));margin:0 auto}

/* topbar */
.topbar{
  position:sticky;top:0;z-index:40;height:72px;display:flex;align-items:center;
  background:rgba(251,251,248,.86);backdrop-filter:blur(14px);
  border-bottom:1px solid var(--line);
}
.topbar .wrap{display:flex;align-items:center;gap:28px;height:100%}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.02em}
.brand .mark{width:26px;height:26px;border:1.5px solid var(--ink);border-radius:7px;display:grid;place-items:center;font:700 11px/1 var(--mono)}
.brand small{display:block;font:500 10px/1.2 var(--mono);letter-spacing:.14em;color:var(--muted);text-transform:uppercase}
.nav{display:flex;gap:22px;margin-left:auto;font-size:13px;color:var(--muted)}
.nav a{position:relative;padding:4px 0}
.nav a:hover{color:var(--ink)}
.nav a.on{color:var(--ink)}
.nav a.on::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;background:var(--signal)}
.gh{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line-strong);border-radius:999px;
  padding:8px 14px;font-size:13px;font-weight:600;background:var(--card);transition:.18s}
.gh:hover{border-color:var(--ink);transform:translateY(-1px)}

/* hero */
.hero{position:relative;overflow:hidden;border-bottom:1px solid var(--line);
  background:
    radial-gradient(circle at 18% 12%,rgba(40,108,187,.09),transparent 42%),
    radial-gradient(circle at 88% 0%,rgba(137,131,227,.08),transparent 38%),
    var(--paper);
}
.hero::after{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;
  background-image:radial-gradient(rgba(17,26,32,.10) 1px,transparent 1px);
  background-size:22px 22px;mask-image:linear-gradient(180deg,#000,transparent 78%)}
.hero .wrap{position:relative;z-index:1;padding:64px 0 0}
.hero-grid{display:grid;grid-template-columns:1.4fr .6fr;gap:56px;align-items:start}
@media(max-width:980px){.hero-grid{grid-template-columns:1fr;gap:32px}}
.eyebrow{display:flex;align-items:center;gap:10px;font:500 11px/1 var(--mono);
  letter-spacing:.22em;text-transform:uppercase;color:var(--muted)}
.eyebrow i{display:block;width:26px;height:1px;background:var(--line-strong)}
h1{font-family:var(--serif);font-weight:600;font-size:clamp(34px,4.6vw,58px);line-height:1.16;
  letter-spacing:-.01em;margin:22px 0 18px;max-width:19em}
h1 em{font-style:normal;background:linear-gradient(transparent 64%,var(--signal) 64%,var(--signal) 94%,transparent 94%)}
.lead{font-size:16px;color:var(--muted);max-width:44em;margin:0}
.lead b{color:var(--ink);font-weight:600}
.index{border-top:1px solid var(--line-strong);padding-top:6px}
.index .hd{display:flex;justify-content:space-between;font:500 10.5px/1 var(--mono);letter-spacing:.16em;
  text-transform:uppercase;color:var(--muted);padding:10px 0 14px}
.index a{display:flex;align-items:center;gap:10px;padding:9px 0;border-bottom:1px dashed var(--line);
  font-size:13px;transition:.16s}
.index a:hover{color:var(--blue)}
.index a b{margin-left:auto;font:500 11px/1 var(--mono);color:var(--muted)}
.dot{width:7px;height:7px;border-radius:50%;flex:none;background:var(--blue)}
.dot.g1{background:#286cbb}.dot.g2{background:#8a5cd0}.dot.g3{background:#c1752f}
.dot.g4{background:#2c7a52}.dot.g5{background:#b03a4a}.dot.g6{background:#5a6b73}
.stats{display:flex;flex-wrap:wrap;gap:0;margin:40px 0 0;border-top:1px solid var(--line)}
.stat{flex:1 1 180px;padding:18px 24px 20px;border-right:1px solid var(--line)}
.stat:last-child{border-right:0}
.stat b{display:block;font:600 30px/1.1 var(--serif)}
.stat span{display:block;margin-top:6px;font:500 11px/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.hero-cta{display:flex;flex-wrap:wrap;gap:12px;padding:26px 0 48px}
.btn{display:inline-flex;align-items:center;gap:9px;border-radius:10px;padding:12px 20px;font-size:14px;font-weight:600;
  border:1px solid var(--ink);background:var(--ink);color:#fff;transition:.18s}
.btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px -10px rgba(17,26,32,.6)}
.btn.ghost{background:transparent;color:var(--ink);border-color:var(--line-strong)}
.btn.ghost:hover{border-color:var(--ink)}

/* controls */
.controls{position:sticky;top:72px;z-index:30;background:rgba(251,251,248,.94);
  backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.controls .wrap{display:flex;align-items:center;gap:18px;padding:14px 0;flex-wrap:wrap}
.search{position:relative;flex:1 1 280px;max-width:420px}
.search input{width:100%;padding:11px 14px 11px 38px;border:1px solid var(--line-strong);border-radius:9px;
  background:var(--card);font-size:13.5px;outline:none;transition:.18s}
.search input:focus{border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-soft)}
.search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:15px;height:15px;color:var(--muted)}
.chips{display:flex;gap:8px;flex-wrap:wrap}
.chip{border:1px solid var(--line);background:transparent;border-radius:999px;padding:7px 13px;font-size:12.5px;color:var(--muted);transition:.16s}
.chip:hover{border-color:var(--line-strong);color:var(--ink)}
.chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.count{margin-left:auto;font:500 11px/1 var(--mono);letter-spacing:.12em;color:var(--muted)}

/* sections */
main{padding-bottom:40px}
.grp{padding:54px 0 8px;border-bottom:1px solid var(--line)}
.grp:last-of-type{border-bottom:0}
.grp-head{display:flex;align-items:baseline;gap:16px;margin-bottom:26px}
.grp-no{font:600 12px/1 var(--mono);letter-spacing:.16em;color:var(--blue)}
.grp-head h2{font-family:var(--serif);font-size:24px;font-weight:600;margin:0;letter-spacing:.01em}
.grp-head .en{font:500 10.5px/1 var(--mono);letter-spacing:.18em;color:var(--muted);text-transform:uppercase}
.grp-head .n{margin-left:auto;font:500 11px/1 var(--mono);color:var(--muted);letter-spacing:.1em}

.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
@media(max-width:980px){.grid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:640px){.grid{grid-template-columns:1fr}}

.card{position:relative;display:flex;flex-direction:column;gap:12px;padding:20px 20px 16px;
  background:var(--card);border:1px solid var(--line);border-radius:14px;transition:.2s;cursor:pointer}
.card:hover{transform:translateY(-2px);border-color:rgba(40,108,187,.5);box-shadow:0 16px 34px -24px rgba(17,26,32,.55)}
.card:hover .card-no{color:var(--blue)}
.card-top{display:flex;align-items:center;gap:10px}
.card-no{font:600 11px/1 var(--mono);color:var(--blue);letter-spacing:.08em}
.card-slug{font:500 11px/1 var(--mono);color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card h3{margin:0;font-size:17px;line-height:1.45;font-weight:700;letter-spacing:.01em}
.card p{margin:0;font-size:13px;line-height:1.7;color:var(--muted);
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.grp[data-n="1"] .card{grid-column:span 2}
@media(max-width:640px){.grp[data-n="1"] .card{grid-column:auto}}
.card-foot{margin-top:auto;display:flex;align-items:center;gap:10px;padding-top:12px;border-top:1px dashed var(--line)}
.meta{font:500 11px/1 var(--mono);color:var(--muted);letter-spacing:.06em}
.act{margin-left:auto;display:flex;gap:8px}
.mini{border:1px solid var(--line);background:transparent;border-radius:7px;padding:6px 10px;font-size:12px;color:var(--ink);transition:.16s}
.mini:hover{background:var(--wash);border-color:var(--line-strong)}
.mini.done{background:var(--green);border-color:var(--green);color:#fff}

.empty{padding:70px 0;text-align:center;color:var(--muted);font-size:14px;display:none}
.empty.on{display:block}

/* how-to band */
.band{background:var(--wash);border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-top:40px}
.band .wrap{padding:56px 0}
.band h2{font-family:var(--serif);font-size:26px;margin:0 0 8px}
.band p.sub{margin:0 0 30px;color:var(--muted);font-size:14px}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
@media(max-width:820px){.steps{grid-template-columns:1fr}}
.step{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:20px}
.step .k{font:600 11px/1 var(--mono);color:var(--blue);letter-spacing:.14em}
.step h3{margin:10px 0 6px;font-size:15px}
.step p{margin:0;font-size:12.5px;color:var(--muted);line-height:1.7}
.step code{display:inline-block;margin-top:10px;font:12px/1.5 var(--mono);background:var(--paper);
  border:1px solid var(--line);border-radius:6px;padding:4px 8px;word-break:break-all}

/* footer */
footer{padding:52px 0 64px}
.foot{display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start;justify-content:space-between}
.foot .left{max-width:44em}
.foot b{font-weight:700}
.foot p{margin:8px 0 0;font-size:13px;color:var(--muted)}
.tiny{font:500 11px/1.7 var(--mono);letter-spacing:.08em;color:var(--muted);text-transform:uppercase}
.rule{height:1px;background:var(--line);margin:34px 0 22px}

/* drawer */
.veil{position:fixed;inset:0;background:rgba(17,26,32,.42);opacity:0;pointer-events:none;transition:.22s;z-index:60}
.veil.on{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(720px,100%);background:var(--paper);z-index:70;
  transform:translateX(102%);transition:transform .26s cubic-bezier(.32,.72,0,1);display:flex;flex-direction:column;
  border-left:1px solid var(--line)}
.drawer.on{transform:none}
.d-head{padding:26px 30px 18px;border-bottom:1px solid var(--line);background:var(--card)}
.d-top{display:flex;align-items:center;gap:10px;margin-bottom:12px}
.d-close{margin-left:auto;width:32px;height:32px;border-radius:8px;border:1px solid var(--line);background:transparent;
  display:grid;place-items:center;font-size:16px;line-height:1}
.d-close:hover{background:var(--wash)}
.d-head h2{margin:0 0 8px;font-size:22px;line-height:1.4;font-family:var(--serif);font-weight:600}
.d-head p{margin:0;font-size:13px;color:var(--muted)}
.d-actions{display:flex;gap:10px;margin-top:18px}
.d-body{overflow:auto;padding:26px 30px 60px;font-size:13.5px;line-height:1.8}
.d-body h1,.d-body h2,.d-body h3{font-family:var(--serif);font-weight:600;line-height:1.45;margin:26px 0 10px}
.d-body h1{font-size:20px;margin-top:0}
.d-body h2{font-size:16px;padding-top:14px;border-top:1px solid var(--line)}
.d-body p{margin:10px 0}
.d-body ul,.d-body ol{margin:10px 0;padding-left:1.35em}
.d-body li{margin:6px 0}
.d-body strong{font-weight:700}
.d-body code{font-family:var(--mono);font-size:12px;background:var(--wash);padding:1px 5px;border-radius:4px}
.copy-big{background:var(--green);border-color:var(--green);color:#fff}
.copy-big.done{background:var(--ink);border-color:var(--ink)}

@media(max-width:720px){
  .nav{display:none}
  .hero .wrap{padding-top:52px}
  .stat{flex-basis:50%}
  .d-head,.d-body{padding-left:20px;padding-right:20px}
  .grp-head{flex-wrap:wrap;gap:8px 12px}
  .grp-head .en{display:none}
  .grp-head h2{font-size:20px}
  .grp-head .n{flex-basis:100%;margin-left:0}
}
`;

const JS = `
(function(){
  var DATA = window.__SKILLS__;

  function el(tag, cls, html){
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }
  function esc(s){
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* 极简 markdown：标题、列表、粗体、行内代码 */
  function md(src){
    var lines = src.split('\\n');
    var out = [], list = null;
    function closeList(){ if(list){ out.push('</' + list + '>'); list = null; } }
    lines.forEach(function(raw){
      var line = raw.replace(/\\s+$/,'');
      if(!line.trim()){ closeList(); return; }
      var m;
      if((m = line.match(/^(#{1,3})\\s+(.*)$/))){
        closeList();
        var lv = m[1].length;
        out.push('<h' + lv + '>' + inline(m[2]) + '</h' + lv + '>');
      } else if((m = line.match(/^\\s*[-*]\\s+(.*)$/))){
        if(list !== 'ul'){ closeList(); out.push('<ul>'); list = 'ul'; }
        out.push('<li>' + inline(m[1]) + '</li>');
      } else if((m = line.match(/^\\s*\\d+[.、]\\s+(.*)$/))){
        if(list !== 'ol'){ closeList(); out.push('<ol>'); list = 'ol'; }
        out.push('<li>' + inline(m[1]) + '</li>');
      } else {
        closeList();
        out.push('<p>' + inline(line) + '</p>');
      }
    });
    closeList();
    return out.join('');
  }
  function inline(s){
    return esc(s)
      .replace(/\\*\\*([^*]+)\\*\\*/g,'<strong>$1</strong>')
      .replace(/\`([^\`]+)\`/g,'<code>$1</code>');
  }

  var grid = document.getElementById('all-groups');
  var chipBar = document.getElementById('chips');
  var search = document.getElementById('q');
  var countEl = document.getElementById('count');
  var emptyEl = document.getElementById('empty');
  var groupNames = DATA.groups.map(function(g){ return g.name; });

  function card(s){
    var c = el('article','card');
    c.dataset.group = s.group;
    c.dataset.search = (s.title + ' ' + s.name + ' ' + s.desc + ' ' + s.body).toLowerCase();
    c.innerHTML =
      '<div class="card-top"><span class="card-no">' + s.no + '</span><span class="card-slug">' + esc(s.name) + '</span></div>' +
      '<h3>' + esc(s.title) + '</h3>' +
      '<p>' + esc(s.desc) + '</p>' +
      '<div class="card-foot"><span class="meta">' + s.chars + ' 字 · ' + s.pages + ' 页</span>' +
      '<span class="act"><button class="mini" data-copy="' + s.name + '" type="button">复制</button>' +
      '<button class="mini" data-open="' + s.name + '" type="button">全文</button></span></div>';
    return c;
  }

  var byName = {};
  DATA.groups.forEach(function(g){
    var sec = el('section','grp');
    sec.dataset.group = g.name;
    sec.dataset.n = g.items.length;
    sec.id = 'g-' + g.i;
    var h = el('div','grp-head',
      '<span class="grp-no">' + String(g.i).padStart(2,'0') + '</span>' +
      '<h2>' + esc(g.name) + '</h2><span class="en">' + esc(g.en) + '</span>' +
      '<span class="n">' + g.items.length + ' SKILLS</span>');
    var box = el('div','grid');
    g.items.forEach(function(s){ byName[s.name] = s; box.appendChild(card(s)); });
    sec.appendChild(h); sec.appendChild(box);
    grid.appendChild(sec);
  });

  /* 筛选 */
  var activeGroup = 'all', keyword = '';
  function apply(){
    var shown = 0;
    document.querySelectorAll('.card').forEach(function(c){
      var okG = activeGroup === 'all' || c.dataset.group === activeGroup;
      var okK = !keyword || c.dataset.search.indexOf(keyword) >= 0;
      var ok = okG && okK;
      c.style.display = ok ? '' : 'none';
      if(ok) shown++;
    });
    document.querySelectorAll('.grp').forEach(function(sec){
      var any = [].some.call(sec.querySelectorAll('.card'), function(c){ return c.style.display !== 'none'; });
      sec.style.display = any ? '' : 'none';
    });
    countEl.textContent = shown === DATA.total ? (DATA.total + ' SKILLS') : (shown + ' / ' + DATA.total + ' SKILLS');
    emptyEl.classList.toggle('on', shown === 0);
  }
  search.addEventListener('input', function(){ keyword = this.value.trim().toLowerCase(); apply(); });
  chipBar.addEventListener('click', function(e){
    var b = e.target.closest('.chip'); if(!b) return;
    [].forEach.call(chipBar.children, function(x){ x.classList.toggle('on', x === b); });
    activeGroup = b.dataset.group;
    apply();
  });

  /* 复制 */
  function say(btn, text, ok){
    if(!ok){ window.prompt('自动复制失败，手动全选复制：', text); return; }
    var old = btn.textContent;
    btn.textContent = '已复制';
    btn.classList.add('done');
    setTimeout(function(){ btn.textContent = old; btn.classList.remove('done'); }, 1600);
  }
  function copy(text, btn){
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(text).then(function(){ say(btn,text,true); }, function(){ fallback(text,btn); });
    } else { fallback(text,btn); }
  }
  function fallback(text, btn){
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.cssText = 'position:fixed;left:-9999px';
    document.body.appendChild(ta); ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch(e){}
    document.body.removeChild(ta);
    say(btn, text, ok);
  }

  /* 抽屉 */
  var veil = document.getElementById('veil'), drawer = document.getElementById('drawer');
  var dTitle = document.getElementById('d-title'), dDesc = document.getElementById('d-desc');
  var dBody = document.getElementById('d-body'), dCopy = document.getElementById('d-copy');
  var dMeta = document.getElementById('d-meta');
  var current = null;

  function open(name){
    var s = byName[name]; if(!s) return;
    current = s;
    dTitle.textContent = s.title;
    dDesc.textContent = s.desc;
    dMeta.textContent = s.no + ' · ' + s.name + ' · ' + s.group + ' · ' + s.chars + ' 字';
    dBody.innerHTML = md(s.body.replace(/^#\\s+.*\\n+/, ''));
    dBody.scrollTop = 0;
    dCopy.textContent = '复制这个 Skill';
    dCopy.classList.remove('done');
    veil.classList.add('on'); drawer.classList.add('on');
    document.body.style.overflow = 'hidden';
    drawer.focus();
  }
  function close(){
    veil.classList.remove('on'); drawer.classList.remove('on');
    document.body.style.overflow = '';
    current = null;
  }
  veil.addEventListener('click', close);
  document.getElementById('d-close').addEventListener('click', close);
  document.addEventListener('keydown', function(e){ if(e.key === 'Escape') close(); });

  document.addEventListener('click', function(e){
    var c = e.target.closest('[data-copy]');
    if(c){ e.stopPropagation(); c.dataset.example; copy(byName[c.dataset.copy].body, c); return; }
    var o = e.target.closest('[data-open]');
    if(o){ e.stopPropagation(); open(o.dataset.open); return; }
    var cardEl = e.target.closest('.card');
    if(cardEl){ open(cardEl.querySelector('[data-open]').dataset.open); }
  });
  dCopy.addEventListener('click', function(){
    if(!current) return;
    var btn = this;
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(current.body).then(function(){
        btn.textContent = '已复制，去贴给你的 Agent'; btn.classList.add('done');
        setTimeout(function(){ btn.textContent = '复制这个 Skill'; btn.classList.remove('done'); }, 2200);
      }, function(){ fallback(current.body, btn); });
    } else { fallback(current.body, btn); }
  });

  apply();
  document.getElementById('year').textContent = new Date().getFullYear();
})();
`;

const chips = ['<button class="chip on" data-group="all" type="button">全部</button>']
  .concat(groups.map((g) => `<button class="chip" data-group="${g.name}" type="button">${g.name}</button>`))
  .join('');

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>AI Skills 手册 · 39 份给 AI 产品做体检的 Skill</title>
<meta name="description" content="39 份可直接交给 Coding Agent 执行的审计 Skill：先扫描项目，再按清单逐项给证据，能改的直接改。覆盖 SEO/GEO、审美、交互、Token 成本、RAG、Agent 工程与协作规则。">
<meta property="og:title" content="AI Skills 手册">
<meta property="og:description" content="39 份给 AI 产品做体检的 Skill，拷目录即用。">
<meta property="og:type" content="website">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23fbfbf8' stroke='%23111a20' stroke-width='3'/%3E%3Ctext x='32' y='42' font-family='monospace' font-size='24' font-weight='700' fill='%23111a20' text-anchor='middle'%3EAI%3C/text%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.loli.net">
<link rel="stylesheet" href="https://fonts.loli.net/css2?family=Noto+Serif+SC:wght@400;600;700&display=swap" media="print" onload="this.media='all'">
<style>${CSS}</style>
</head>
<body>
<header class="topbar">
  <div class="wrap">
    <a class="brand" href="#top">
      <span class="mark">AI</span>
      <span>Skill 手册<small>Field Manual · ${skills.length}</small></span>
    </a>
    <nav class="nav">
      ${groups.map((g) => `<a href="#g-${g.i}">${g.name.replace('（写进 AGENTS.md）', '')}</a>`).join('')}
    </nav>
    <a class="gh" href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
      GitHub
    </a>
  </div>
</header>

<section class="hero" id="top">
  <div class="wrap">
    <div class="hero-grid">
      <div>
        <div class="eyebrow"><i></i>AI Skills · Field Manual</div>
        <h1>把 AI 产品体检，<br>做成 <em>${skills.length} 份清单</em></h1>
        <p class="lead">每一份都能直接丢给 Coding Agent 执行：<b>先扫描项目</b>，<b>按清单逐项给证据</b>（文件名 + 行号）。能改的直接改，改完按固定格式报账；判据全是可量化的，所以「感觉更好了」交不了差。</p>
        <div class="hero-cta">
          <a class="btn" href="#all-groups">浏览全部 ${skills.length} 份</a>
          <a class="btn ghost" href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener">看仓库 →</a>
        </div>
      </div>
      <aside class="index">
        <div class="hd"><span>Index</span><span>${groups.length} groups</span></div>
        ${groups.map((g) => `<a href="#g-${g.i}"><span class="dot g${g.i}"></span>${g.name.replace('（写进 AGENTS.md）', '')}<b>${g.items.length}</b></a>`).join('\n        ')}
      </aside>
    </div>
    <div class="stats">
      <div class="stat"><b>${skills.length}</b><span>Skills</span></div>
      <div class="stat"><b>${groups.length}</b><span>Groups</span></div>
      <div class="stat"><b>${skills.reduce((n, s) => n + s.pages, 0)}</b><span>Course Pages</span></div>
      <div class="stat"><b>0</b><span>Dependencies</span></div>
    </div>
  </div>
</section>

<div class="controls">
  <div class="wrap">
    <label class="search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
      <input id="q" type="search" placeholder="搜：SEO、成本、注入、记忆、缓存…" autocomplete="off">
    </label>
    <div class="chips" id="chips">${chips}</div>
    <span class="count" id="count">${skills.length} SKILLS</span>
  </div>
</div>

<main class="wrap" id="all-groups"></main>
<div class="empty" id="empty">没有匹配的 Skill，换个关键词试试。</div>

<section class="band">
  <div class="wrap">
    <h2>怎么用</h2>
    <p class="sub">不用装依赖，三种方式任选。规则型 Skill 会要求 Agent 把规则写进 <code>AGENTS.md</code>，单独跑一次让它落盘即可。</p>
    <div class="steps">
      <div class="step">
        <div class="k">01 / CLAUDE CODE</div>
        <h3>拷进 skills 目录</h3>
        <p>项目级或全局都行，重启会话后按名字触发。</p>
        <code>.claude/skills/&lt;name&gt;/SKILL.md</code>
      </div>
      <div class="step">
        <div class="k">02 / DEEPSEEK HARNESS</div>
        <h3>挂进 agent preset</h3>
        <p>DSH 的 skill 同样是「目录 + SKILL.md」，把需要的目录挂进 preset 的 skills 目录。</p>
        <code>skills/&lt;name&gt;/SKILL.md</code>
      </div>
      <div class="step">
        <div class="k">03 / 任何 AGENT</div>
        <h3>直接复制正文</h3>
        <p>不想装也行：点开任意一张卡，复制全文丢给 Agent，效果一样。</p>
        <code>复制这个 Skill</code>
      </div>
    </div>
  </div>
</section>

<footer>
  <div class="wrap">
    <div class="foot">
      <div class="left">
        <div class="tiny">Source &amp; License</div>
        <p style="font-size:14px;color:var(--ink);margin-top:10px">
          <b>内容来源</b>：<a href="https://github.com/itshen/learn-ai" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line-strong)">itshen/learn-ai</a>
          课程各章的「复制 Skill」按钮 · AGPL-3.0。本仓库只做提取、补 frontmatter 与分组，正文保持原样。
        </p>
        <p>同步于 ${catalog.syncedAt} · 由 <code style="font-family:var(--mono);font-size:12px">scripts/build-site.mjs</code> 生成，别手改这个页面。</p>
      </div>
      <div style="text-align:right">
        <div class="tiny">Repo</div>
        <p><a href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line-strong)">github.com/Qiang-Maker/ai-skills</a></p>
        <p class="tiny" style="margin-top:18px">© <span id="year"></span> AI Skills Manual</p>
      </div>
    </div>
    <div class="rule"></div>
    <div class="tiny">Built as a field manual — scan, audit, fix, report.</div>
  </div>
</footer>

<div class="veil" id="veil"></div>
<aside class="drawer" id="drawer" tabindex="-1" aria-label="Skill 详情">
  <div class="d-head">
    <div class="d-top">
      <span class="card-no" id="d-no"></span>
      <span class="card-slug" id="d-meta"></span>
      <button class="d-close" id="d-close" type="button" aria-label="关闭">✕</button>
    </div>
    <h2 id="d-title"></h2>
    <p id="d-desc"></p>
    <div class="d-actions">
      <button class="btn copy-big" id="d-copy" type="button">复制这个 Skill</button>
    </div>
  </div>
  <div class="d-body" id="d-body"></div>
</aside>

<script>window.__SKILLS__ = ${DATA};</script>
<script>${JS}</script>
</body>
</html>
`;

fs.mkdirSync(path.dirname(OUT), { recursive: true });
// 生成前先校验内联脚本语法，避免再产出白页
try {
  new vm.Script(JS, { filename: 'index.inline.js' });
} catch (e) {
  console.error('内联脚本语法错误，页面会白屏：' + e.message);
  process.exit(1);
}
fs.writeFileSync(OUT, html, 'utf8');
console.log(`wrote ${path.relative(ROOT, OUT)}  ${(html.length / 1024).toFixed(1)} KB  ${skills.length} skills / ${groups.length} groups`);
