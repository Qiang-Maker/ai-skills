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
  --r-sm:8px; --r-md:12px; --r-pill:999px;
  --fs-11:11px; --fs-13:13px; --fs-15:15px; --fs-17:17px; --fs-20:20px; --fs-24:24px;
  --fs-display:clamp(34px,4.6vw,58px); --fs-display-sm:clamp(27px,3.4vw,36px); --fs-stat:30px;
  --sp-1:4px; --sp-2:8px; --sp-3:12px; --sp-4:16px; --sp-5:24px; --sp-6:32px;
  --sp-7:40px; --sp-8:48px; --sp-9:56px; --sp-10:64px; --sp-11:72px; --sp-12:88px; --sp-13:120px; --sp-14:80px;
  --sans:"Avenir Next",-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif;
  --mono:"SFMono-Regular",Consolas,"Liberation Mono",Menlo,monospace;
  --serif:"Noto Serif SC","Songti SC","STSong","SimSun",serif;
}
*{box-sizing:border-box}
html{scroll-behavior:smooth;scrollbar-width:thin;scrollbar-color:rgba(26,43,50,.22) transparent}
::-webkit-scrollbar{width:11px;height:11px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:rgba(26,43,50,.16);border-radius:99px;border:3px solid var(--paper);background-clip:padding-box}
::-webkit-scrollbar-thumb:hover{background:rgba(26,43,50,.3);background-clip:padding-box}
::-webkit-scrollbar-corner{background:transparent}
body{
  margin:0;background:var(--paper);color:var(--ink);font-family:var(--sans);font-size:var(--fs-15);
  -webkit-font-smoothing:antialiased;line-height:1.6;
}
a{color:inherit;text-decoration:none}
button{font:inherit;color:inherit;cursor:pointer}
::selection{background:var(--signal);color:var(--ink)}
.wrap{width:min(1180px,calc(100% - 48px));margin:0 auto}

/* topbar */
.topbar{
  position:sticky;top:0;z-index:40;height:72px;display:flex;align-items:center;
  background:rgba(251,251,248,.97);backdrop-filter:blur(14px);
  border-bottom:1px solid var(--line);
}
.topbar .wrap{display:flex;align-items:center;gap:var(--sp-5);height:100%}
.brand{display:flex;align-items:center;gap:var(--sp-2);font-weight:800;letter-spacing:.02em}
.brand .mark{width:26px;height:26px;border:1.5px solid var(--ink);border-radius:var(--r-sm);display:grid;place-items:center;font:700 var(--fs-11)/1 var(--mono)}
.brand small{display:block;font:500 var(--fs-11)/1.2 var(--mono);letter-spacing:.14em;color:var(--muted);text-transform:uppercase}
.nav{display:flex;gap:var(--sp-5);margin-left:auto;font-size:var(--fs-13);color:var(--muted)}
.nav a{position:relative;padding:var(--sp-1) 0}
.nav a:hover{color:var(--ink)}
.nav a.on{color:var(--ink)}
.nav a.on::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;background:var(--signal)}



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
.hero .wrap{position:relative;z-index:1;padding:var(--sp-10) 0 0}
.hero-grid{display:grid;grid-template-columns:1.4fr .6fr;gap:var(--sp-9);align-items:start}
@media(max-width:980px){.hero-grid{grid-template-columns:1fr;gap:var(--sp-6)}}
.eyebrow{display:flex;align-items:center;gap:var(--sp-2);font:500 var(--fs-11)/1 var(--mono);
  letter-spacing:.22em;text-transform:uppercase;color:var(--muted)}
.eyebrow i{display:block;width:26px;height:1px;background:var(--line-strong)}
h1{font-family:var(--serif);font-weight:600;font-size:var(--fs-display);line-height:1.16;
  letter-spacing:-.01em;margin:var(--sp-5) 0 var(--sp-4);max-width:19em}
h1 em{font-style:normal;background:linear-gradient(transparent 64%,var(--signal) 64%,var(--signal) 94%,transparent 94%)}
.lead{font-size:var(--fs-15);color:var(--muted);max-width:44em;margin:0}
.lead b{color:var(--ink);font-weight:600}
.index{border-top:1px solid var(--line-strong);padding-top:var(--sp-2)}
.index .hd{display:flex;justify-content:space-between;font:500 var(--fs-11)/1 var(--mono);letter-spacing:.16em;
  text-transform:uppercase;color:var(--muted);padding:var(--sp-2) 0 var(--sp-4)}
.index a{display:flex;align-items:center;gap:var(--sp-2);padding:var(--sp-2) 0;border-bottom:1px dashed var(--line);
  font-size:var(--fs-13);transition:.16s}
.index a:hover{color:var(--blue)}
.index a b{margin-left:auto;font:500 var(--fs-11)/1 var(--mono);color:var(--muted)}
.dot{width:7px;height:7px;border-radius:var(--r-pill);flex:none;background:var(--blue)}
.dot.g1{background:#286cbb}.dot.g2{background:#8a5cd0}.dot.g3{background:#c1752f}
.dot.g4{background:#2c7a52}.dot.g5{background:#b03a4a}.dot.g6{background:#5a6b73}
.stats{display:flex;flex-wrap:wrap;gap:0;margin:var(--sp-7) 0 0;border-top:1px solid var(--line)}
.stat{flex:1 1 180px;padding:var(--sp-4) var(--sp-5) var(--sp-5);border-right:1px solid var(--line)}
.stat:last-child{border-right:0}
.stat b{display:block;font:600 var(--fs-stat)/1.1 var(--serif)}
.stat span{display:block;margin-top:var(--sp-2);font:500 var(--fs-11)/1.4 var(--mono);letter-spacing:.14em;text-transform:uppercase;color:var(--muted)}
.hero-cta{display:flex;flex-wrap:wrap;gap:var(--sp-3);padding:var(--sp-5) 0 var(--sp-8)}
/* 按钮：一个基类 + 变体（ghost / green / sm / icon / pill） */
.btn{display:inline-flex;align-items:center;justify-content:center;gap:var(--sp-2);white-space:nowrap;
  border:1px solid var(--ink);background:var(--ink);color:#fff;border-radius:var(--r-sm);
  padding:var(--sp-3) var(--sp-5);font-size:var(--fs-15);font-weight:600;line-height:1.2;transition:.18s}
.btn:hover{transform:translateY(-1px);box-shadow:0 8px 20px -10px rgba(17,26,32,.6)}
.btn--ghost{background:transparent;color:var(--ink);border-color:var(--line-strong)}
.btn--ghost:hover{border-color:var(--ink);background:var(--wash)}
.btn--green{background:var(--green);border-color:var(--green);color:#fff}
.btn--sm{padding:var(--sp-2) var(--sp-3);font-size:var(--fs-13);font-weight:500}
.btn--icon{width:34px;height:34px;padding:0;gap:0;color:var(--muted);background:transparent;border-color:var(--line)}
.btn--icon:hover{color:var(--ink);background:var(--wash);border-color:var(--line-strong);transform:none;box-shadow:none}
.btn--pill{border-radius:var(--r-pill)}
.btn.done{background:var(--ink);border-color:var(--ink);color:#fff}

/* controls */
.controls{position:sticky;top:72px;z-index:30;background:rgba(251,251,248,.97);
  backdrop-filter:blur(10px);border-bottom:1px solid var(--line);transition:box-shadow .2s ease}
.controls.scrolled{box-shadow:0 12px 28px -26px rgba(17,26,32,.75)}
.controls .wrap{display:flex;align-items:center;gap:var(--sp-4);padding:var(--sp-4) 0;flex-wrap:wrap}
.search{position:relative;flex:1 1 280px;max-width:420px}
.search input{width:100%;padding:var(--sp-3) var(--sp-4) var(--sp-3) var(--sp-7);border:1px solid var(--line-strong);border-radius:var(--r-sm);
  background:var(--card);font-size:var(--fs-13);outline:none;transition:.18s}
.search input:focus{border-color:var(--blue);box-shadow:0 0 0 3px var(--blue-soft)}
.search svg{position:absolute;left:12px;top:50%;transform:translateY(-50%);width:15px;height:15px;color:var(--muted)}
.chips{display:flex;gap:var(--sp-2);flex-wrap:wrap}
.chip{border:1px solid var(--line);background:transparent;border-radius:var(--r-pill);padding:var(--sp-2) var(--sp-3);font-size:var(--fs-13);color:var(--muted);transition:.16s}
.chip:hover{border-color:var(--line-strong);color:var(--ink)}
.chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.count{margin-left:auto;font:500 var(--fs-11)/1 var(--mono);letter-spacing:.12em;color:var(--muted)}

/* masonry list */
main{padding:var(--sp-7) 0 var(--sp-9);scroll-margin-top:180px}
.masonry{display:flex;gap:var(--sp-4);align-items:flex-start}
.masonry.no-anim .card{animation:none}
.mcol{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:var(--sp-4)}
.card{animation:cardIn .3s ease both}
@keyframes cardIn{from{opacity:0}to{opacity:1}}
@media(max-width:640px){.masonry{display:block}}

.card{position:relative;display:flex;flex-direction:column;gap:var(--sp-3);padding:var(--sp-5) var(--sp-5) var(--sp-4);
  background:var(--card);border:1px solid var(--line);border-radius:var(--r-md);transition:.2s;cursor:pointer}
.card:hover{transform:translateY(-2px);border-color:rgba(40,108,187,.5);box-shadow:0 16px 34px -24px rgba(17,26,32,.55)}
.card:hover .card-no{color:var(--blue)}
.card-top{display:flex;align-items:center;gap:var(--sp-2)}
.card-no{font:600 var(--fs-11)/1 var(--mono);color:var(--blue);letter-spacing:.08em}
.card-slug{font:500 var(--fs-11)/1 var(--mono);color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.card h3{margin:0;font-size:var(--fs-17);line-height:1.45;font-weight:700;letter-spacing:.01em}
.card p{margin:0;font-size:var(--fs-13);line-height:1.7;color:var(--muted);
  display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.card-foot{margin-top:auto;display:flex;align-items:center;gap:var(--sp-2);padding-top:var(--sp-3);border-top:1px dashed var(--line)}
.meta{font:500 var(--fs-11)/1 var(--mono);color:var(--muted);letter-spacing:.06em}
.meta.tag{display:inline-flex;align-items:center;gap:var(--sp-2);min-width:0;max-width:56%;
  overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.meta.tag .dot{width:6px;height:6px}
.act{margin-left:auto;display:flex;gap:var(--sp-2);flex:none}




.empty{padding:var(--sp-11) 0;text-align:center;color:var(--muted);font-size:var(--fs-15);display:none}
.empty.on{display:block}

/* how-to band */
.band{background:var(--wash);border-top:1px solid var(--line);border-bottom:1px solid var(--line);margin-top:var(--sp-7)}
.band .wrap{padding:var(--sp-9) 0}
.band h2{font-family:var(--serif);font-size:var(--fs-24);margin:0 0 var(--sp-2)}
.band p.sub{margin:0 0 var(--sp-6);color:var(--muted);font-size:var(--fs-15)}
.steps{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--sp-4)}
@media(max-width:820px){.steps{grid-template-columns:1fr}}
.step{background:var(--card);border:1px solid var(--line);border-radius:var(--r-md);padding:var(--sp-5)}
.step .k{font:600 var(--fs-11)/1 var(--mono);color:var(--blue);letter-spacing:.14em}
.step h3{margin:var(--sp-2) 0 var(--sp-2);font-size:var(--fs-15)}
.step p{margin:0;font-size:var(--fs-13);color:var(--muted);line-height:1.7}
.step code{display:inline-block;margin-top:var(--sp-2);font:var(--fs-13)/1.5 var(--mono);background:var(--paper);
  border:1px solid var(--line);border-radius:var(--r-sm);padding:var(--sp-1) var(--sp-2);word-break:break-all}

/* footer */
footer{padding:var(--sp-8) 0 var(--sp-9)}
.foot{display:flex;gap:var(--sp-5);flex-wrap:wrap;align-items:flex-start;justify-content:space-between}
.foot .left{max-width:40em}
.foot b{font-weight:700}
.foot p{margin:var(--sp-2) 0 0;font-size:var(--fs-13);color:var(--muted)}
.tiny{font:500 var(--fs-11)/1.7 var(--mono);letter-spacing:.08em;color:var(--muted);text-transform:uppercase}
.rule{height:1px;background:var(--line);margin:var(--sp-6) 0 var(--sp-4)}
.credit{display:flex;gap:var(--sp-4);flex-wrap:wrap;justify-content:space-between;align-items:baseline;
  font:500 var(--fs-11)/1.8 var(--mono);letter-spacing:.06em;color:var(--muted)}
.credit a{border-bottom:1px solid var(--line)}
.credit a:hover{color:var(--ink)}

.d-close{position:absolute;top:var(--sp-4);right:var(--sp-4)}

/* toast + focus */
.toast{position:fixed;left:50%;bottom:32px;z-index:120;transform:translate(-50%,12px);
  background:var(--ink);color:#fff;font-size:var(--fs-13);line-height:1.4;padding:var(--sp-3) var(--sp-4);border-radius:var(--r-sm);
  opacity:0;pointer-events:none;transition:.2s ease;box-shadow:0 14px 34px -16px rgba(17,26,32,.65)}
.toast.on{opacity:1;transform:translate(-50%,0)}
:focus-visible{outline:2px solid var(--blue);outline-offset:2px}

/* back to top */
.to-top{position:fixed;right:26px;bottom:26px;z-index:50;width:40px;height:40px;
  border:1px solid var(--line-strong);background:rgba(251,251,248,.97);backdrop-filter:blur(8px);
  display:grid;place-items:center;opacity:0;pointer-events:none;transform:translateY(8px);transition:.2s}
.to-top.on{opacity:1;pointer-events:auto;transform:none}
.to-top:hover{border-color:var(--ink)}

/* drawer：卡片点开的简介面板 */
.veil{position:fixed;inset:0;background:rgba(17,26,32,.42);opacity:0;pointer-events:none;transition:.22s;z-index:60}
.veil.on{opacity:1;pointer-events:auto}
.drawer{position:fixed;top:0;right:0;bottom:0;width:min(520px,100%);background:var(--card);z-index:70;
  transform:translateX(102%);transition:transform .28s cubic-bezier(.32,.72,0,1);display:flex;flex-direction:column;
  border-left:1px solid var(--line);box-shadow:-30px 0 70px -50px rgba(17,26,32,.55)}
.drawer.on{transform:none}
.drawer:focus{outline:none}
.d-head{position:relative;padding:var(--sp-5) var(--sp-5) var(--sp-5);border-bottom:1px solid var(--line)}
.d-kicker{display:flex;align-items:center;gap:var(--sp-2);padding-right:var(--sp-8);
  font:500 var(--fs-11)/1.4 var(--mono);letter-spacing:.06em;color:var(--muted);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}


.d-head h2{margin:var(--sp-4) var(--sp-7) var(--sp-2) 0;font-size:var(--fs-24);line-height:1.4;font-family:var(--serif);font-weight:600}
.d-head p{margin:0;font-size:var(--fs-13);color:var(--muted);line-height:1.75}
.d-actions{display:flex;flex-direction:column;gap:var(--sp-2);margin-top:var(--sp-5)}
.d-actions .btn{width:100%;justify-content:center}
.d-actions .btn.ghost{background:transparent;color:var(--ink);border-color:var(--line-strong)}
.d-actions .btn.ghost:hover{border-color:var(--ink);background:var(--wash)}
.d-foot{margin-top:auto;padding:var(--sp-4) var(--sp-5) var(--sp-5);border-top:1px dashed var(--line);
  font-size:var(--fs-13);color:var(--muted);line-height:1.8}
.d-foot code{font-family:var(--mono);font-size:var(--fs-11);background:var(--wash);padding:0 var(--sp-1);border-radius:var(--r-sm)}
.d-toc{margin-top:var(--sp-5);padding-top:var(--sp-4);border-top:1px solid var(--line)}
.d-toc .t{font:500 var(--fs-11)/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin-bottom:var(--sp-3)}
.d-toc a{display:flex;align-items:baseline;gap:var(--sp-2);padding:var(--sp-2) 0;font-size:var(--fs-13);color:var(--ink);border-bottom:1px dashed transparent}
.d-toc a:hover{color:var(--blue)}
.d-toc a i{font:500 var(--fs-11)/1 var(--mono);color:var(--muted);font-style:normal}

/* reader：全屏阅读 */
.reader{position:fixed;inset:0;z-index:80;background:var(--paper);display:flex;flex-direction:column;
  opacity:0;pointer-events:none;transform:translateY(10px);transition:opacity .2s ease,transform .2s ease}
.reader.on{opacity:1;pointer-events:auto;transform:none}
.reader:focus{outline:none}
.r-bar{flex:none;height:64px;display:flex;align-items:center;gap:var(--sp-4);padding:0 var(--sp-5);
  border-bottom:1px solid var(--line);background:rgba(251,251,248,.97);backdrop-filter:blur(10px)}


.r-title{flex:1;min-width:0;font-size:var(--fs-15);font-weight:600;color:var(--ink);
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.r-right{flex:none;display:flex;align-items:center;gap:var(--sp-2)}
.r-right .btn{padding:var(--sp-2) var(--sp-4);font-size:var(--fs-13);white-space:nowrap}


.r-prog{flex:none;height:2px;background:var(--line)}
.r-prog i{display:block;height:100%;width:0;background:var(--blue)}
.r-scroll{flex:1;overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;
  scrollbar-color:rgba(26,43,50,.22) transparent}
.r-grid{width:min(1000px,calc(100% - 48px));margin:0 auto;padding:var(--sp-9) 0 var(--sp-13);
  display:grid;grid-template-columns:minmax(0,660px) 220px;gap:var(--sp-14);justify-content:center;align-items:start}
@media(max-width:1080px){.r-grid{grid-template-columns:1fr;max-width:720px;gap:0}}
.r-doc{min-width:0}
.r-kicker{font:500 var(--fs-11)/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--muted)}
.r-h1{font-family:var(--serif);font-size:var(--fs-display-sm);line-height:1.32;margin:var(--sp-4) 0 var(--sp-3);font-weight:600}
.r-desc{margin:0;font-size:var(--fs-15);line-height:1.8;color:var(--muted)}
.r-meta{display:flex;gap:var(--sp-4);flex-wrap:wrap;margin:var(--sp-5) 0 var(--sp-2);padding:var(--sp-3) 0;
  border-top:1px solid var(--line);border-bottom:1px solid var(--line);
  font:500 var(--fs-11)/1.6 var(--mono);color:var(--muted);letter-spacing:.05em}
.r-body{font-size:var(--fs-15);line-height:1.9;color:var(--ink)}
.r-body h2{font-family:var(--serif);font-weight:600;font-size:var(--fs-20);line-height:1.5;
  margin:var(--sp-6) 0 var(--sp-2);padding-top:var(--sp-5);border-top:1px solid var(--line);scroll-margin-top:var(--sp-12)}
.r-body h3{font-size:var(--fs-15);font-weight:700;margin:var(--sp-5) 0 var(--sp-2)}
.r-body p{margin:var(--sp-2) 0}
.r-body ul,.r-body ol{margin:var(--sp-2) 0;padding-left:1.4em}
.r-body li{margin:var(--sp-2) 0}
.r-body strong{font-weight:700}
.r-body code{font-family:var(--mono);font-size:var(--fs-13);background:var(--wash);padding:0 var(--sp-1);border-radius:var(--r-sm)}
.toc{position:sticky;top:8px;font-size:var(--fs-13);line-height:1.5}
.toc .t{font:500 var(--fs-11)/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--muted);margin-bottom:var(--sp-3)}
.toc a{display:block;padding:var(--sp-2) 0 var(--sp-2) var(--sp-3);color:var(--muted);border-left:2px solid var(--line);transition:.16s}
.toc a:hover{color:var(--ink);border-left-color:var(--line-strong)}
.toc a.on{color:var(--ink);border-left-color:var(--blue)}
@media(max-width:1080px){.toc{display:none}}



@media(max-width:720px){
  .nav{display:none}
  .hero .wrap{padding-top:var(--sp-8)}
  .index{display:none}
  .stat{flex-basis:50%}
  .d-head{padding-left:var(--sp-5);padding-right:var(--sp-5)}
  .r-bar{height:56px;padding:0 var(--sp-4);gap:var(--sp-2)}
  .rb-label{display:none}
  .r-back{padding:var(--sp-2) var(--sp-3)}
  .r-title{font-size:var(--fs-13)}
  .r-right .btn{padding:var(--sp-2) var(--sp-3);font-size:var(--fs-13)}
  .r-grid{width:calc(100% - 36px);padding:var(--sp-6) 0 var(--sp-12)}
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
  var groupIndex = {};
  DATA.groups.forEach(function(g){ groupIndex[g.name] = g; });

  function card(s){
    var c = el('article','card');
    var g = groupIndex[s.group] || { i: 1 };
    c.dataset.group = s.group;
    c.dataset.search = (s.title + ' ' + s.name + ' ' + s.desc + ' ' + s.body).toLowerCase();
    c.innerHTML =
      '<div class="card-top"><span class="card-no">' + s.no + '</span><span class="card-slug">' + esc(s.name) + '</span></div>' +
      '<h3>' + esc(s.title) + '</h3>' +
      '<p>' + esc(s.desc) + '</p>' +
      '<div class="card-foot"><span class="meta tag"><i class="dot g' + g.i + '"></i>' +
        esc(s.group.replace('（写进 AGENTS.md）', '')) + '</span>' +
      '<span class="act"><button class="btn btn--ghost btn--sm" data-copy="' + s.name + '" type="button">复制</button>' +
      '<button class="btn btn--ghost btn--sm" data-open="' + s.name + '" type="button">全文</button></span></div>';
    return c;
  }

  var byName = {};
  var allCards = [];
  DATA.groups.forEach(function(g){
    g.items.forEach(function(s){
      byName[s.name] = s;
      var c = card(s);
      allCards.push(c);
      grid.appendChild(c);
    });
  });

  /* 瀑布流：按 01→39 的顺序，每张放进当前最短的那一列 */
  function masonry(animate){
    grid.classList.toggle('no-anim', !animate);
    var cards = allCards.filter(function(c){ return c.style.display !== 'none'; });
    var w = grid.clientWidth;
    var cols = w >= 980 ? 3 : (w >= 640 ? 2 : 1);
    grid.innerHTML = '';
    var boxes = [];
    for(var i = 0; i < cols; i++){
      var col = el('div','mcol');
      grid.appendChild(col);
      boxes.push(col);
    }
    cards.forEach(function(c, idx){
      // 按序号轮流落列：横向读仍是 01 02 03 / 04 05 06，纵向各自成瀑布
      if(animate) c.style.animationDelay = Math.min(idx * 16, 240) + 'ms';
      boxes[idx % cols].appendChild(c);
    });
  }

  /* 一套筛选状态：chips、hero 目录、空状态都走这里 */
  var activeGroup = 'all', keyword = '';
  function apply(){
    var shown = 0;
    allCards.forEach(function(c){
      var okG = activeGroup === 'all' || c.dataset.group === activeGroup;
      var okK = !keyword || c.dataset.search.indexOf(keyword) >= 0;
      var ok = okG && okK;
      c.style.display = ok ? '' : 'none';
      if(ok) shown++;
    });
    [].forEach.call(chipBar.children, function(x){ x.classList.toggle('on', x.dataset.group === activeGroup); });
    countEl.textContent = shown === DATA.total ? (DATA.total + ' SKILLS') : (shown + ' / ' + DATA.total + ' SKILLS');
    emptyEl.classList.toggle('on', shown === 0);
    masonry(true);
  }
  function filterBy(g){ activeGroup = g; apply(); saveFilter(); }

  search.addEventListener('input', function(){ keyword = this.value.trim().toLowerCase(); apply(); saveFilter(); });
  chipBar.addEventListener('click', function(e){
    var b = e.target.closest('.chip'); if(!b) return;
    filterBy(b.dataset.group);
  });

  function saveFilter(){
    try { localStorage.setItem('aiSkillsFilter', JSON.stringify({ group: activeGroup, q: search.value })); } catch(e){}
  }
  (function restoreFilter(){
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('aiSkillsFilter') || 'null'); } catch(e){}
    if(!saved) return;
    if(saved.group && (saved.group === 'all' || groupNames.indexOf(saved.group) >= 0)) activeGroup = saved.group;
    if(saved.q){ search.value = saved.q; keyword = String(saved.q).trim().toLowerCase(); }
  })();

  var rz;
  window.addEventListener('resize', function(){
    clearTimeout(rz);
    rz = setTimeout(function(){ masonry(false); }, 120);
  });

  /* 滚动定位：跳过吸顶的筛选条，别把第一张卡挡住 */
  function stickyH(){
    var bar = document.querySelector('.controls');
    return (bar ? bar.getBoundingClientRect().height : 0) + 72 + 8;
  }
  function scrollToGrid(){
    var g = document.getElementById('all-groups');
    var y = g.getBoundingClientRect().top + window.scrollY - stickyH();
    window.scrollTo({ top: Math.max(0, y), behavior: 'smooth' });
  }
  [].forEach.call(document.querySelectorAll('a[href="#all-groups"]'), function(a){
    if(a.hasAttribute('data-filter')) return;
    a.addEventListener('click', function(e){ e.preventDefault(); scrollToGrid(); });
  });

  /* 筛选条滚动后浮起一层阴影 */
  var controls = document.querySelector('.controls');
  function onBarScroll(){ controls.classList.toggle('scrolled', window.scrollY > 8); }
  window.addEventListener('scroll', onBarScroll, { passive: true });
  onBarScroll();

  /* 键盘：/ 聚焦搜索，Esc 清空 */
  document.addEventListener('keydown', function(e){
    var typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName);
    if(e.key === '/' && !typing && !reader.classList.contains('on') && !drawer.classList.contains('on')){
      e.preventDefault(); search.focus();
    }
    if(e.key === 'Escape' && document.activeElement === search && search.value){
      search.value = ''; keyword = ''; apply(); saveFilter();
    }
  });

  /* 复制 */
  function say(btn, text, ok){
    if(!ok){ toast('自动复制失败：请手动选中正文复制'); return; }
    var old = btn.textContent;
    btn.textContent = '已复制';
    btn.classList.add('done');
    setTimeout(function(){ btn.textContent = old; btn.classList.remove('done'); }, 1600);
  }
  function toast(msg){
    var t = document.getElementById('toast');
    if(!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toast._t);
    toast._t = setTimeout(function(){ t.classList.remove('on'); }, 2600);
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

  /* ── 抽屉：卡片点开看简介 ── */
  var veil = document.getElementById('veil'), drawer = document.getElementById('drawer');
  var dTitle = document.getElementById('d-title'), dDesc = document.getElementById('d-desc');
  var dMeta = document.getElementById('d-meta'), dNo = document.getElementById('d-no');
  var dCopy = document.getElementById('d-copy'), dOpen = document.getElementById('d-open');
  var dToc = document.getElementById('d-toc');
  var current = null, lastFocus = null;

  function openDrawer(name, trigger){
    var s = byName[name]; if(!s) return;
    current = s;
    lastFocus = trigger || document.activeElement;
    dNo.textContent = s.no;
    dMeta.textContent = s.name + ' · ' + s.group;
    dTitle.textContent = s.title;
    dDesc.textContent = s.desc;
    dCopy.textContent = '复制 Skill';
    dCopy.classList.remove('done');
    var heads = (s.body.match(/^##\\s+(.+)$/gm) || []).map(function(x){ return x.replace(/^##\\s+/, ''); });
    dToc.innerHTML = heads.length
      ? '<div class="t">本文包含</div>' + heads.map(function(h, i){
          return '<a href="#" data-sec="' + i + '"><i>' + String(i + 1).padStart(2, '0') + '</i><span>' + esc(h) + '</span></a>';
        }).join('')
      : '';
    veil.classList.add('on'); drawer.classList.add('on');
    document.body.style.overflow = 'hidden';
    drawer.focus();
  }
  function closeDrawer(){
    veil.classList.remove('on'); drawer.classList.remove('on');
    if(!reader.classList.contains('on')) document.body.style.overflow = '';
    current = null;
    if(lastFocus && lastFocus.focus) lastFocus.focus();
    lastFocus = null;
  }
  veil.addEventListener('click', closeDrawer);
  document.getElementById('d-close').addEventListener('click', closeDrawer);
  dOpen.addEventListener('click', function(){ if(current) openReader(current.name, 'drawer'); });
  dCopy.addEventListener('click', function(){ if(current) copy(current.body, this); });
  dToc.addEventListener('click', function(e){
    var a = e.target.closest('a[data-sec]');
    if(!a || !current) return;
    e.preventDefault();
    var name = current.name, idx = +a.dataset.sec;
    openReader(name, 'drawer');
    var heads = rBody.querySelectorAll('h2');
    if(heads[idx]) heads[idx].scrollIntoView({ block: 'start' });
  });

  /* ── 全屏阅读 ── */
  var reader = document.getElementById('reader');
  var rScroll = document.getElementById('r-scroll'), rBody = document.getElementById('r-body');
  var rH1 = document.getElementById('r-h1'), rDesc = document.getElementById('r-desc');
  var rMeta = document.getElementById('r-meta'), rKicker = document.getElementById('r-kicker');
  var rCopy = document.getElementById('r-copy');
  var rTitle = document.getElementById('r-title');
  var rToc = document.getElementById('r-toc'), rProgress = document.getElementById('r-progress');
  var reading = null, fromDrawer = false, pushed = false;

  function buildToc(){
    [].forEach.call(rBody.querySelectorAll('h2'), function(h, i){
      h.id = 'sec-' + (i + 1);
      var a = document.createElement('a');
      a.href = '#' + h.id;
      a.textContent = h.textContent;
      a.addEventListener('click', function(ev){
        ev.preventDefault();
        h.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      rToc.appendChild(a);
    });
  }
  function trackToc(){
    var links = [].slice.call(rToc.querySelectorAll('a'));
    if(!links.length) return;
    var heads = [].slice.call(rBody.querySelectorAll('h2'));
    var y = rScroll.scrollTop + 110;
    var idx = 0;
    heads.forEach(function(h, i){ if(h.offsetTop <= y) idx = i; });
    links.forEach(function(a, i){ a.classList.toggle('on', i === idx); });
    var max = rScroll.scrollHeight - rScroll.clientHeight;
    rProgress.style.width = (max > 0 ? Math.min(100, (rScroll.scrollTop / max) * 100) : 0) + '%';
  }

  function openReader(name, from){
    var s = byName[name]; if(!s) return;
    reading = s;
    fromDrawer = from === 'drawer';
    reader.classList.add('on');
    reader.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    rKicker.textContent = s.group;
    rH1.textContent = s.title;
    rDesc.textContent = s.desc;
    rMeta.innerHTML = '<span>' + s.no + '</span><span>' + esc(s.name) + '</span><span>' + s.chars + ' 字</span><span>' +
      s.pages + ' 个课件页</span>';
    rTitle.textContent = s.title;
    rCopy.textContent = '复制 Skill';
    rCopy.classList.remove('done');
    rBody.innerHTML = md(s.body.replace(/^#\\s+.*\\n+/, ''));
    rToc.innerHTML = '<div class="t">On this page</div>';
    buildToc();
    rScroll.scrollTop = 0;
    trackToc();
    if(!pushed){ history.pushState({ skill: name }, '', '#skill/' + name); pushed = true; }
    reader.focus();
  }
  function closeReader(back){
    reader.classList.remove('on');
    reader.setAttribute('aria-hidden', 'true');
    reading = null;
    if(!drawer.classList.contains('on')) document.body.style.overflow = '';
    if(back !== false && pushed){ pushed = false; history.back(); }
    if(!fromDrawer){
      if(lastFocus && lastFocus.focus) lastFocus.focus();
    } else { drawer.focus(); }
    fromDrawer = false;
  }
  document.getElementById('r-back').addEventListener('click', function(){ closeReader(); });
  document.getElementById('r-close').addEventListener('click', function(){ closeReader(); });
  rCopy.addEventListener('click', function(){ if(reading) copy(reading.body, this); });
  rScroll.addEventListener('scroll', trackToc, { passive: true });
  window.addEventListener('popstate', function(){
    var m = location.hash.match(/^#skill\\/(.+)$/);
    if(m){ pushed = true; openReader(decodeURIComponent(m[1]), 'url'); }
    else if(reader.classList.contains('on')){ closeReader(false); pushed = false; }
  });

  /* 卡片点开抽屉；「全文」直接进阅读页 */
  document.addEventListener('click', function(e){
    var c = e.target.closest('[data-copy]');
    if(c){ e.stopPropagation(); copy(byName[c.dataset.copy].body, c); return; }
    var o = e.target.closest('[data-open]');
    if(o){ e.stopPropagation(); openReader(o.dataset.open, 'card'); return; }
    var cardEl = e.target.closest('.card');
    if(cardEl){ openDrawer(cardEl.querySelector('[data-open]').dataset.open, cardEl); }
  });

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape') return;
    if(reader.classList.contains('on')) closeReader();
    else if(drawer.classList.contains('on')) closeDrawer();
  });

  /* 焦点锁在弹层内 */
  document.addEventListener('keydown', function(e){
    if(e.key !== 'Tab') return;
    var scope = reader.classList.contains('on') ? reader : (drawer.classList.contains('on') ? drawer : null);
    if(!scope) return;
    var items = [].slice.call(scope.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])'))
      .filter(function(n){ return n.offsetParent !== null; });
    if(!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if(e.shiftKey && document.activeElement === first){ e.preventDefault(); last.focus(); }
    else if(!e.shiftKey && document.activeElement === last){ e.preventDefault(); first.focus(); }
  });

  /* 带 #skill/xxx 进来直接打开 */
  if(/^#skill\\//.test(location.hash)){ pushed = true; openReader(decodeURIComponent(location.hash.slice(7)), 'url'); }

  apply();
  document.getElementById('year').textContent = new Date().getFullYear();

  /* 顶栏 / hero 目录：和 chips 共用同一套筛选状态 */
  document.addEventListener('click', function(e){
    var f = e.target.closest('[data-filter]');
    if(!f) return;
    e.preventDefault();
    filterBy(f.dataset.filter);
    requestAnimationFrame(scrollToGrid);
  });

  /* 回到顶部 */
  var top = document.getElementById('to-top');
  function onScroll(){ top.classList.toggle('on', window.scrollY > 700); }
  window.addEventListener('scroll', onScroll, { passive: true });
  top.addEventListener('click', function(){ window.scrollTo({ top: 0, behavior: 'smooth' }); });
  onScroll();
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
<title>产品体检手册 · 39 份给 AI 产品做体检的 Skill</title>
<meta name="description" content="39 份可直接交给 Coding Agent 执行的审计 Skill：先扫描项目，再按清单逐项给证据，能改的直接改。覆盖 SEO/GEO、审美、交互、Token 成本、RAG、Agent 工程与协作规则。">
<meta property="og:title" content="产品体检手册">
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
      <span class="mark">检</span>
      <span>产品体检手册<small>Product Checkup · ${skills.length}</small></span>
    </a>
    <nav class="nav">
      <a href="#all-groups">目录</a>
      <a href="#how">怎么用</a>
    </nav>
    <a class="btn btn--ghost btn--pill" href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="currentColor"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>
      GitHub
    </a>
  </div>
</header>

<section class="hero" id="top">
  <div class="wrap">
    <div class="hero-grid">
      <div>
        <div class="eyebrow"><i></i>产品体检 · Field Manual</div>
        <h1>把 AI 产品体检，<br>做成 <em>${skills.length} 份清单</em></h1>
        <p class="lead">每一份都能直接丢给 Coding Agent 执行：<b>先扫描项目</b>，<b>按清单逐项给证据</b>（文件名 + 行号）。能改的直接改，改完按固定格式报账；判据全是可量化的，所以「感觉更好了」交不了差。</p>
        <div class="hero-cta">
          <a class="btn" href="#all-groups" data-filter="all">浏览全部 ${skills.length} 份</a>
          <a class="btn btn--ghost" href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener">看仓库 →</a>
        </div>
      </div>
      <aside class="index">
        <div class="hd"><span>Index</span><span>${groups.length} groups</span></div>
        ${groups.map((g) => `<a href="#all-groups" data-filter="${g.name}"><span class="dot g${g.i}"></span>${g.name.replace('（写进 AGENTS.md）', '')}<b>${g.items.length}</b></a>`).join('\n        ')}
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

<main class="wrap masonry" id="all-groups"></main>
<div class="empty" id="empty">没有匹配的 Skill，换个关键词试试。</div>

<section class="band" id="how">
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
        <div class="tiny">Repository</div>
        <p style="font-size:var(--fs-15);color:var(--ink);margin-top:var(--sp-2)">
          <a href="https://github.com/Qiang-Maker/ai-skills" target="_blank" rel="noopener" style="border-bottom:1px solid var(--line-strong)"><b>github.com/Qiang-Maker/ai-skills</b></a>
        </p>
        <p>39 份给 AI 产品做体检的 Skill · 拷目录即用，不装依赖</p>
      </div>
      <div style="text-align:right">
        <div class="tiny">Manual</div>
        <p class="tiny" style="margin-top:var(--sp-2);letter-spacing:.1em">© <span id="year"></span> · AGPL-3.0</p>
      </div>
    </div>
    <div class="rule"></div>
    <div class="credit">
      <span>Built as a field manual — scan, audit, fix, report.</span>
      <span>内容整理自 <a href="https://github.com/itshen/learn-ai" target="_blank" rel="noopener">itshen/learn-ai</a> · AGPL-3.0</span>
    </div>
  </div>
</footer>
<button class="btn btn--icon to-top" id="to-top" type="button" aria-label="回到顶部">↑</button>
<div class="toast" id="toast" role="status" aria-live="polite"></div>

<div class="veil" id="veil"></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="d-title" tabindex="-1">
  <div class="d-head">
    <div class="d-kicker"><span id="d-no"></span><span id="d-meta"></span></div>
    <button class="btn btn--icon d-close" id="d-close" type="button" aria-label="关闭">✕</button>
    <h2 id="d-title"></h2>
    <p id="d-desc"></p>
    <div class="d-actions">
      <button class="btn" id="d-open" type="button">读全文 →</button>
      <button class="btn btn--ghost" id="d-copy" type="button">复制 Skill</button>
    </div>
    <div class="d-toc" id="d-toc"></div>
  </div>
  <div class="d-foot">全文页支持目录跳转和阅读进度；列表卡片上的「全文」也能直接进。</div>
</aside>

<div class="reader" id="reader" role="dialog" aria-modal="true" aria-labelledby="r-h1" aria-hidden="true" tabindex="-1">
  <div class="r-bar">
    <button class="btn btn--ghost btn--sm" id="r-back" type="button"><span aria-hidden="true">←</span><span class="rb-label">返回手册</span></button>
    <span class="r-title" id="r-title"></span>
    <div class="r-right">
      <button class="btn btn--green" id="r-copy" type="button">复制 Skill</button>
      <button class="btn btn--icon" id="r-close" type="button" aria-label="关闭全文">✕</button>
    </div>
  </div>
  <div class="r-prog"><i id="r-progress"></i></div>
  <div class="r-scroll" id="r-scroll">
    <div class="r-grid">
      <article class="r-doc">
        <div class="r-kicker" id="r-kicker"></div>
        <h1 class="r-h1" id="r-h1"></h1>
        <p class="r-desc" id="r-desc"></p>
        <div class="r-meta" id="r-meta"></div>
        <div class="r-body" id="r-body"></div>
      </article>
      <aside class="toc" id="r-toc"><div class="t">On this page</div></aside>
    </div>
  </div>
</div>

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
  fs.writeFileSync(path.join(OUT, '..', '.inline-debug.js'), JS, 'utf8');
  console.error('内联脚本语法错误，页面会白屏：' + e.message + '（脚本已存到 docs/.inline-debug.js 便于定位）');
  process.exit(1);
}
fs.writeFileSync(OUT, html, 'utf8');
console.log(`wrote ${path.relative(ROOT, OUT)}  ${(html.length / 1024).toFixed(1)} KB  ${skills.length} skills / ${groups.length} groups`);
