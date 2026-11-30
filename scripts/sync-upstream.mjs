#!/usr/bin/env node
// 从 itshen/learn-ai 的 slides/skill-data.js 重新生成 skills/ 与 README 目录表。
//
// 用法：
//   node scripts/sync-upstream.mjs                      # 从 GitHub 拉最新
//   node scripts/sync-upstream.mjs --from <skill-data.js>  # 用本地文件（离线/调试）
//
// 只覆盖 skills/<name>/SKILL.md、catalog.json、README.md 的目录段落；
// LICENSE 与 NOTICE.md 不重写。

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_URL = 'https://raw.githubusercontent.com/itshen/learn-ai/main/slides/skill-data.js';

// key 是上游 skill-data.js 里的键；slug 是本仓库的目录名，也是 frontmatter 的 name。
const MAP = [
  // 站点与获客
  { key: 'seo', slug: 'seo-geo-audit', group: '站点与获客', title: '网站 SEO + GEO 巡检与修复',
    desc: '当要给网站做一轮 SEO 与 GEO 巡检时使用：扫页面、审 title/description/canonical/sitemap/robots/结构化数据/llms.txt，逐项给证据并直接改代码。' },

  // 视觉与交互
  { key: 'taste', slug: 'ui-taste-audit', group: '视觉与交互', title: '界面审美体检与修复',
    desc: '当界面觉得丑但说不清哪里丑时使用：按层级、间距、颜色、字重、圆角等可量化判据审界面，逐项给证据并修复。' },
  { key: 'ixd', slug: 'interaction-audit', group: '视觉与交互', title: '交互巡检与修复',
    desc: '当要给产品做交互验收时使用：通读前端代码，按 13 项清单查三态、防错、流程、控件与文案，按「现象 + 判据 + 改法」输出。' },
  { key: 'designtokens', slug: 'design-token-extraction', group: '视觉与交互', title: '提炼设计变量，揪出裸值',
    desc: '当样式里全是魔法数字、改一处崩一片时使用：从 CSS/Tailwind/主题文件提炼变量，列出散落的裸值并收敛。' },
  { key: 'cssconverge', slug: 'css-convergence-audit', group: '视觉与交互', title: '样式收敛审计',
    desc: '当同一种控件攒了好几套 CSS 时使用：先出样式欠债清单给人看，再分批合并收敛，不直接动代码。' },
  { key: 'imgprompt', slug: 'image-prompt-rewrite', group: '视觉与交互', title: '重写生图提示词',
    desc: '当生图结果不稳、提示词只会堆形容词时使用：用构图、光影、镜头、色彩的视觉语言重写。' },
  { key: 'refdissect', slug: 'reference-ui-dissection', group: '视觉与交互', title: '拆解参考界面成规格',
    desc: '当拿到好看的参考却复刻不出来时使用：按固定顺序拆布局、层级、间距、配色与交互，输出能直接执行的规格。' },
  { key: 'ixdspec', slug: 'interaction-spec-template', group: '视觉与交互', title: '交互规格模板',
    desc: '当需求只有功能清单、Agent 写出来总缺状态时使用：把需求写成五态齐全、边界与异常说死的交互规格。' },
  { key: 'playground', slug: 'component-playground', group: '视觉与交互', title: '给项目搭组件 PlayGround',
    desc: '当调一个组件要跑完整流程、UI 改动影响面太大时使用：搭一个隔离的组件试衣间。' },

  // 用户心理与体验
  { key: 'psy', slug: 'user-psychology-audit', group: '用户心理与体验', title: '用户心理巡检',
    desc: '当要检查产品的等待、信任、犯错与付费时刻时使用：扫代码审计用户心理设计缺口并给出改法。' },
  { key: 'waitux', slug: 'waiting-ux-audit', group: '用户心理与体验', title: '等待体验审计',
    desc: '当用户抱怨慢、等待像黑箱时使用：审计每个等待点的反馈、进度、可中断与预期管理。' },

  // 成本与性能
  { key: 'cost', slug: 'token-cost-audit', group: '成本与性能', title: 'Token 成本审计',
    desc: '当要查清 AI 应用的钱花在哪、怎么降本时使用：统计输入量、轮次与 I/O 比，按架构、历史、语义、输出四层审计并修复。' },
  { key: 'kvcache', slug: 'kv-cache-audit', group: '成本与性能', title: '缓存机会审计',
    desc: '当要查 AI 应用有没有重复计算、缓存有没有打中时使用：扫模型调用点，找前缀不稳、重复拼装与该缓存没缓存的地方。' },
  { key: 'bigo', slug: 'complexity-audit', group: '成本与性能', title: '复杂度隐患扫描',
    desc: '当要预防数据量涨十倍就炸时使用：扫热点路径，标出嵌套循环、重复遍历、N+1 查询等复杂度隐患。' },
  { key: 'hashscan', slug: 'hashmap-scan', group: '成本与性能', title: '找出该用哈希表的线性查找',
    desc: '当代码里满是列表遍历查找、性能随数据量下降时使用：扫出可换成 Map/Set 的线性查找并修复。' },

  // 大模型原理与防线
  { key: 'hallu', slug: 'hallucination-guardrail', group: '大模型原理与防线', title: '幻觉防线审计',
    desc: '当要把模型输出直接给用户、担心它编造时使用：审计所有 AI 出口的事实校验、引用、置信提示与兜底。' },
  { key: 'rag', slug: 'rag-audit', group: '大模型原理与防线', title: 'RAG 链路体检',
    desc: '当检索效果差、答非所问时使用：查分块、嵌入、检索、重排、拼装与引用一致性，逐项给证据并修复。' },
  { key: 'evalmin', slug: 'minimal-eval-harness', group: '大模型原理与防线', title: '搭一套最小评测',
    desc: '当改提示词全凭感觉、需要一套能跑的评测时使用：挑核心功能建数据集、判分与回归流程，当天可跑。' },

  // Agent 工程
  { key: 'context', slug: 'context-management-audit', group: 'Agent 工程', title: '上下文管理审计',
    desc: '当上下文塞满、长对话失忆时使用：审计每一处往模型塞内容的地方，检查预算、截断、摘要与历史管理。' },
  { key: 'sysprompt', slug: 'system-prompt-refactor', group: 'Agent 工程', title: 'System Prompt 重构',
    desc: '当系统提示词又长又乱、还占着缓存前缀时使用：把提示词当代码审，拆结构、去冗余、稳前缀、控 token。' },
  { key: 'aci', slug: 'agent-tool-audit', group: 'Agent 工程', title: 'Agent 工具定义审计（ACI）',
    desc: '当 Agent 用错工具、参数乱填时使用：审计全部 function calling / MCP 定义的命名、描述与参数约束，重写不合格的。' },
  { key: 'guardrail', slug: 'agent-loop-guardrail', group: 'Agent 工程', title: 'Agent 循环熔断检查',
    desc: '当 Agent 卡死或空转烧钱时使用：检查最大轮次、超时、重复调用检测、预算上限与人工接管。' },
  { key: 'sandbox', slug: 'agent-security-audit', group: 'Agent 工程', title: '密钥与越权安全检查',
    desc: '当担心 AI 应用泄密或越权时使用：扫密钥硬编码、工具权限、文件与网络访问边界、提示词泄露面。' },
  { key: 'patterns', slug: 'workflow-vs-agent', group: 'Agent 工程', title: 'Workflow 还是 Agent：选型评估',
    desc: '当拿不准功能该用固定流程还是自主 Agent 时使用：按可控性、成本与任务确定性给判据和改法。' },
  { key: 'promptcraft', slug: 'prompt-audit', group: 'Agent 工程', title: '提示词审计',
    desc: '当提示词写得随缘、效果不稳时使用：找出写死在代码里的提示词，按角色、任务、约束、示例与输出格式逐条审计改写。' },
  { key: 'injection', slug: 'prompt-injection-audit', group: 'Agent 工程', title: '提示词注入防线审计',
    desc: '当外部内容会拼进提示词、担心被注入时使用：清点注入面，按输入隔离、权限最小化、输出校验三层逐层验。' },
  { key: 'memory', slug: 'agent-memory-audit', group: 'Agent 工程', title: '记忆系统审计',
    desc: '当记忆又贵又乱、或用户要反复自报家门时使用：审计记什么、怎么存、怎么取、冲突与遗忘策略。' },
  { key: 'multiagent', slug: 'multi-agent-necessity', group: 'Agent 工程', title: '多 Agent 必要性评估',
    desc: '当想上多 Agent、或已被多 Agent 拖慢时使用：用通信开销、状态同步与成本数据判断是否真的需要。' },
  { key: 'observe', slug: 'agent-observability', group: 'Agent 工程', title: 'Agent 可观测性检查',
    desc: '当 Agent 在生产里像黑箱、出事查不出原因时使用：补全调用链、工具日志、token 成本与失败归因。' },
  { key: 'failover', slug: 'model-failover-audit', group: 'Agent 工程', title: '模型故障容错检查',
    desc: '当模型超时、限流、返回空或格式不对时使用：审计每个调用点的重试、降级、兜底与超时设置。' },

  // 协作规则
  { key: 'vibe', slug: 'vibe-coding-rules', group: '协作规则（写进 AGENTS.md）', title: 'Vibe Coding 十条',
    desc: '当要跟 Agent 定协作规矩时使用：十条覆盖先给计划、人工断点、小步提交、质量底线、破坏性操作与文档沉淀。' },
  { key: 'fourstep', slug: 'four-step-rule', group: '协作规则（写进 AGENTS.md）', title: '动手前先复述、写 PRD、拿许可',
    desc: '当要约束 Agent 动手前先对齐时使用：复述需求、写一页 PRD、拿到许可再写代码。' },
  { key: 'comments', slug: 'comment-rule', group: '协作规则（写进 AGENTS.md）', title: '注释三要素与删码先问',
    desc: '当代码缺注释、或注释与实现不符时使用：定下注释写什么，并回头补齐现有代码。' },
  { key: 'debugrule', slug: 'debug-rule', group: '协作规则（写进 AGENTS.md）', title: '先 Log 再改码',
    desc: '当 Agent 靠猜修 bug、越修越乱时使用：禁止猜测性修复，先加日志定位再改。' },
  { key: 'nopartial', slug: 'no-partial-delivery', group: '协作规则（写进 AGENTS.md）', title: '不接受分期交付',
    desc: '当交付总是半成品、留一堆 TODO 时使用：不交半成品，做不完就缩小范围。' },
  { key: 'destructive', slug: 'destructive-ops-gate', group: '协作规则（写进 AGENTS.md）', title: '破坏性操作三道闸',
    desc: '当涉及删文件、删数据、改配置或强制推送时使用：先说影响、等明确同意、确认可回退。' },
  { key: 'longchat', slug: 'long-chat-rule', group: '协作规则（写进 AGENTS.md）', title: '长对话锚定与中文写作',
    desc: '当长对话跑偏、输出带 AI 腔时使用：超过 10 轮先复述目标，并按中文写作规范输出。' },
  { key: 'projdocs', slug: 'four-project-docs', group: '协作规则（写进 AGENTS.md）', title: '建立四份项目文档',
    desc: '当 git log 说不清「为什么这么设计」时使用：建 FEATURES / CHANGELOG / RELEASE_NOTES / METHODOLOGY 并纳入规则。' },
  { key: 'envrule', slug: 'project-env-facts', group: '协作规则（写进 AGENTS.md）', title: '环境事实写进规则文件',
    desc: '当每开新对话都要重复交代技术栈、模型与超时或已知坑时使用：扫项目，把环境事实固化进规则文件。' },
];

const args = process.argv.slice(2);
const fromIdx = args.indexOf('--from');
const localSource = fromIdx >= 0 ? args[fromIdx + 1] : null;

async function loadSkillData() {
  let code;
  if (localSource) {
    code = fs.readFileSync(path.resolve(localSource), 'utf8');
  } else {
    const res = await fetch(SOURCE_URL);
    if (!res.ok) throw new Error('下载上游数据失败: HTTP ' + res.status);
    code = await res.text();
  }
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(code, sandbox, { timeout: 5000 });
  return sandbox.window.SKILL_DATA;
}

function stripHeading(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const first = lines.findIndex((l) => l.trim() !== '');
  if (first >= 0 && /^#\s+/.test(lines[first].trim())) lines.splice(0, first + 1);
  else lines.splice(0, first < 0 ? 0 : first);
  while (lines.length && lines[0].trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1].trim() === '') lines.pop();
  return lines.join('\n');
}

function formatSkill(m, text) {
  const body = stripHeading(text);
  return ['---', 'name: ' + m.slug, 'description: ' + m.desc, '---', '', '# ' + m.title, '', body, ''].join('\n');
}

async function main() {
  const { SKILLS, REG } = await loadSkillData();
  const missing = MAP.filter((m) => !SKILLS[m.key]);
  if (missing.length) throw new Error('上游缺少这些 skill: ' + missing.map((m) => m.key).join(', '));

  for (const m of MAP) {
    const dir = path.join(ROOT, 'skills', m.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'SKILL.md'), formatSkill(m, SKILLS[m.key]), 'utf8');
  }

  // 不在 MAP 里的目录：默认只提示，不删（可能是自己加的 skill）
  // 需要清理由改名产生的旧目录时，显式加 --clean
  const keep = new Set(MAP.map((m) => m.slug));
  const clean = process.argv.includes('--clean');
  const extras = fs.readdirSync(path.join(ROOT, 'skills')).filter((name) => !keep.has(name));
  if (extras.length) {
    console.log('保留 ' + extras.length + ' 个不在 MAP 里的目录：' + extras.join(', '));
    if (clean) {
      for (const name of extras) {
        fs.rmSync(path.join(ROOT, 'skills', name), { recursive: true, force: true });
        console.log('已删除（--clean）: ' + name);
      }
    }
  }

  const pageMap = new Map();
  for (const [page, conf] of Object.entries(REG)) {
    const key = typeof conf === 'string' ? conf : conf.skill;
    if (!pageMap.has(key)) pageMap.set(key, []);
    pageMap.get(key).push(page);
  }

  const catalog = {
    source: 'https://github.com/itshen/learn-ai (slides/skill-data.js)',
    license: 'AGPL-3.0',
    syncedAt: new Date().toISOString().slice(0, 10),
    count: MAP.length,
    skills: MAP.map((m) => ({
      name: m.slug,
      upstreamKey: m.key,
      title: m.title,
      category: m.group,
      description: m.desc,
      file: 'skills/' + m.slug + '/SKILL.md',
      chars: SKILLS[m.key].length,
      coursePages: (pageMap.get(m.key) || []).sort(),
    })),
  };
  fs.writeFileSync(path.join(ROOT, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n', 'utf8');

  fs.writeFileSync(path.join(ROOT, 'README.md'), buildReadme(catalog), 'utf8');
  console.log('已生成 ' + MAP.length + ' 个 skill，catalog.json 与 README.md 已更新。');
}

function buildReadme(catalog) {
  const groups = [];
  for (const s of catalog.skills) {
    let g = groups.find((x) => x.name === s.category);
    if (!g) groups.push((g = { name: s.category, items: [] }));
    g.items.push(s);
  }

  const L = [];
  L.push('# 产品体检手册');
  L.push('');
  L.push('给 AI 产品做体检的 ' + catalog.count + ' 份 Skill：站点 SEO/GEO、审美、交互、成本、RAG、Agent 工程、协作规则。');
  L.push('');
  L.push('每一份都是一段能直接交给 Coding Agent 执行的巡检任务。它的共同结构是：');
  L.push('');
  L.push('1. **先扫描**你的项目，列清有哪些页面、调用点、提示词、工具定义；');
  L.push('2. **按清单逐项判**，每条只给「通过 / 不通过 + 证据（文件名 + 行号）」，判据全是可量化的；');
  L.push('3. **能改的直接改**，一次只动一类问题，改完说明改了什么；');
  L.push('4. **最后报账**：已修复 / 待你手动做 / 当前基线数字。');
  L.push('');
  L.push('所以它没法用「感觉更好了」交差，也不用你自己想检查项——清单已经写死了。');
  L.push('');
  L.push('这不是代码库，没有依赖要装：拷目录就能用，或者直接复制正文贴给任何一个 Agent。');
  L.push('');
  L.push('> 内容来自 [itshen/learn-ai](https://github.com/itshen/learn-ai) 课程各章的「复制 Skill」按钮（原仓库 AGPL-3.0）。');
  L.push('> 本仓库只做提取、补 frontmatter、按主题分组，正文保持原样；改动与出处见 [NOTICE.md](NOTICE.md)。');
  L.push('');
  L.push('**在线浏览**：<https://qiang-maker.github.io/ai-skills/> —— 可搜索、按分类筛选、点开看全文并一键复制。');
  L.push('');
  L.push('## 从哪开始');
  L.push('');
  L.push('| 你想干的事 | 跑这几个 |');
  L.push('|---|---|');
  L.push('| 网站上线前体检 | `seo-geo-audit` → `ui-taste-audit` → `interaction-audit` |');
  L.push('| AI 应用降本 | `token-cost-audit` → `kv-cache-audit` → `context-management-audit` |');
  L.push('| Agent 跑不稳 | `agent-loop-guardrail` → `agent-tool-audit` → `prompt-injection-audit` |');
  L.push('| 给项目立规矩 | `vibe-coding-rules`（先跑这条落盘）→ 其余规则按需 |');
  L.push('');
  L.push('## 怎么用');
  L.push('');
  L.push('### Claude Code / Cursor');
  L.push('');
  L.push('把需要的目录拷进 skills 目录，重启会话后按名字或直接说需求触发：');
  L.push('');
  L.push('- 全局：`~/.claude/skills/<name>/SKILL.md`');
  L.push('- 项目级：`<repo>/.claude/skills/<name>/SKILL.md`');
  L.push('');
  L.push('### DeepSeek Harness');
  L.push('');
  L.push('DSH 的 skill 同样是「一个目录 + SKILL.md（YAML frontmatter：name / description）」。');
  L.push('把 `skills/` 下需要的目录挂进你在用的 agent preset 的 skills 目录即可。');
  L.push('');
  L.push('### 任何 Agent（不装也行）');
  L.push('');
  L.push('打开对应 `skills/<name>/SKILL.md`，把正文复制给 Agent，效果一样。');
  L.push('');
  L.push('> 有几条是「规则型」（见最后一组）：它们的正文会要求 Agent 把规则写进 `AGENTS.md` 或 `.cursor/rules/`。');
  L.push('> 建议先单独跑一次让它落盘，之后就不再需要每次都加载。');
  L.push('');
  L.push('## 目录');
  L.push('');
  for (const g of groups) {
    L.push('### ' + g.name + '（' + g.items.length + '）');
    L.push('');
    L.push('| Skill | 干什么 |');
    L.push('|---|---|');
    for (const s of g.items) {
      L.push('| [`' + s.name + '`](skills/' + s.name + '/SKILL.md) | **' + s.title + '** — ' + s.description + ' |');
    }
    L.push('');
  }
  L.push('## 维护');
  L.push('');
  L.push('本仓库的 `skills/` 就是数据源，改正文直接编辑对应 `SKILL.md` 即可——上游 `skill-data.js` 自 2026-08 起没再更新，不需要跟着同步。');
  L.push('');
  L.push('改完重生成页面（`docs/index.html` 不是手写的）：');
  L.push('');
  L.push('```bash');
  L.push('node scripts/build-site.mjs');
  L.push('```');
  L.push('');
  L.push('加自己的 skill：建 `skills/<name>/SKILL.md`（带 `name` / `description` frontmatter），在 `catalog.json` 里补一条（分组、标题、简介），再跑一次 `build-site.mjs`。');
  L.push('');
  L.push('想再从上游拉一次（手动执行，不会自动同步）：`node scripts/sync-upstream.mjs`。名字、分组、描述写在脚本的 `MAP` 里。');
  L.push('');
  L.push('## 许可');
  L.push('');
  L.push('正文来自 AGPL-3.0 的 [itshen/learn-ai](https://github.com/itshen/learn-ai)，本仓库同样以 **AGPL-3.0** 发布，见 [LICENSE](LICENSE)。');
  L.push('二次分发或改造后提供服务，需要保留同样的开源义务与出处。');
  L.push('');
  return L.join('\n');
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
