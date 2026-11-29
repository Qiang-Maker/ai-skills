# 来源与改动说明

## 来源

- 上游仓库：[itshen/learn-ai](https://github.com/itshen/learn-ai)（AI 产品培训课程）
- 具体文件：`slides/skill-data.js`（中文正文 / 默认文案 / 页面注册表）
- 呈现方式：课程各章页面上的「复制 Skill」按钮，由 `slides/skill-copy.js` 渲染
- 上游许可：AGPL-3.0（见上游根目录 `LICENSE`）

## 本仓库做了什么

只做提取与规范化，不重写正文：

1. 从 `skill-data.js` 的 `SKILLS` 对象取 39 段正文。
2. 每段拆成 `skills/<name>/SKILL.md`，补 YAML frontmatter（`name` + `description`）。
3. 去掉正文开头的原文标题（`# Skill：…` / `# 项目规则：…`），换成不带前缀的短标题。
4. 目录名统一成英文 kebab-case，正文里的中文标题与内容保持不变。
5. 按主题分成 7 组写进 README，生成 `catalog.json` 记录每份 skill 的原始键名和对应课件页面。

未改动：正文的句子、清单条目、红线与报告格式。

## 同步

`scripts/sync-upstream.mjs` 可重新拉取上游并覆盖生成 `skills/`、`catalog.json` 和 README 的目录表。
名字、分组和描述写在脚本的 `MAP` 里，正文永远以脚本输出的上游内容为准。

## 署名

内容版权归上游作者所有。若上游作者要求下架或调整，请开 issue。
