#!/usr/bin/env node
/* =========================================================
   LH 小站 — 上传 GitHub Pages 之前自检
   ---------------------------------------------------------
   用法（在站点根目录）：
     node scripts/check-site.mjs

   检查首页、假期倒计时、2026 年终总结三页及其本地资源。
   不依赖网络，不需要安装任何 npm 包。
   ========================================================= */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = [
  { name: '首页', file: 'index.html' },
  { name: '假期倒计时', file: 'holiday/index.html' },
  { name: '2026 年终总结', file: '2026-summary/index.html' },
];

let problems = 0;
let warnings = 0;
const ok = (m) => console.log('  ✓ ' + m);
const warn = (m) => { warnings++; console.log('  ! ' + m); };
const bad = (m) => { problems++; console.log('  ✗ ' + m); };
const exists = (p) => fs.existsSync(p);
const rel = (p) => path.relative(root, p) || '.';
const read = (p) => fs.readFileSync(p, 'utf8');

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === '.preview' || entry.name === 'node_modules') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

console.log('\n检查目录：' + root + '\n');

/* ---------- 1. GitHub Pages 基础 ---------- */
console.log('【入口与 GitHub Pages】');
if (exists(path.join(root, '.nojekyll'))) ok('存在 .nojekyll，GitHub Pages 不会跑 Jekyll 处理');
else bad('缺少 .nojekyll：GitHub Pages 可能忽略部分静态文件');

for (const page of PAGES) {
  const full = path.join(root, page.file);
  if (!exists(full)) { bad('缺少页面：' + page.file); continue; }
  const html = read(full);
  const viewport = /<meta\s+name="viewport"[^>]*width=device-width/i.test(html);
  const title = (html.match(/<title>([^<]+)<\/title>/i) || [])[1];
  if (viewport) ok(`${page.name}：${page.file} 已声明 viewport`);
  else bad(`${page.file} 缺少 viewport meta`);
  if (title) ok(`${page.name}：标题「${title}」`);
  else bad(`${page.file} 缺少 title`);
}

/* ---------- 2. 本地链接索引 ---------- */
console.log('\n【本地链接】');
function checkPageLinks(page) {
  const full = path.join(root, page.file);
  if (!exists(full)) return;
  const html = read(full);
  const refs = new Map();
  for (const match of html.matchAll(/\b(?:src|href)\s*=\s*"([^"]+)"/g)) {
    refs.set(match[1], 'src/href');
  }
  for (const match of html.matchAll(/\b(?:srcset|imagesrcset)\s*=\s*"([^"]+)"/g)) {
    for (const part of match[1].split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (url) refs.set(url, 'srcset');
    }
  }

  let checked = 0;
  for (const [rawRef] of refs) {
    const ref = rawRef.trim();
    if (!ref || ref.startsWith('#') || /^(https?:|mailto:|tel:|data:|about:|javascript:)/i.test(ref)) continue;
    if (ref.startsWith('/')) { bad(`${page.file} 有写死根路径：${ref}`); continue; }
    const clean = decodeURIComponent(ref.split('#')[0].split('?')[0]);
    if (!clean) continue;
    let target = path.resolve(path.dirname(full), clean);
    try {
      if (fs.statSync(target).isDirectory()) target = path.join(target, 'index.html');
    } catch {}
    if (!target.startsWith(root)) { bad(`${page.file} 链接跑出站点目录：${ref}`); continue; }
    checked++;
    if (!exists(target)) bad(`${page.file} 链接不存在：${ref}`);
  }
  ok(`${page.name}：检查了 ${checked} 个本地资源引用`);
}

PAGES.forEach(checkPageLinks);

// 首页必须同时能进入两个二级页面。
const homeHtml = exists(path.join(root, 'index.html')) ? read(path.join(root, 'index.html')) : '';
for (const link of ['holiday/', '2026-summary/']) {
  if (homeHtml.includes(`href="${link}"`)) ok(`首页包含入口：${link}`);
  else bad(`首页缺少入口：${link}`);
}

/* ---------- 3. 假期倒计时 ---------- */
console.log('\n【假期倒计时】');
const holidayDir = path.join(root, 'holiday');
const holidayIndex = path.join(holidayDir, 'index.html');
const holidayConfigPath = path.join(holidayDir, 'holidays.config.js');
if (exists(holidayIndex) && !read(holidayIndex).includes('src="holidays.config.js"')) {
  bad('holiday/index.html 没有按相对路径引入同目录的 holidays.config.js');
}
if (!exists(holidayConfigPath)) {
  bad('缺少 holiday/holidays.config.js');
} else {
  let cfg = {};
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(read(holidayConfigPath), sandbox, { filename: 'holiday/holidays.config.js' });
    cfg = sandbox.window.HOLIDAY_CONFIG || {};
    ok('holiday/holidays.config.js 语法正确');
  } catch (e) {
    bad('holiday/holidays.config.js 解析失败：' + e.message);
  }

  const names = Array.isArray(cfg.backgrounds) ? cfg.backgrounds.map((n) => String(n).trim()) : [];
  if (!names.length) warn('假期背景名单为空，会尝试默认文件名');
  let missing = 0;
  let noVariant = 0;
  let caseMismatch = 0;
  for (const name of names) {
    const base = name.replace(/^backgrounds\//, '');
    const original = path.join(holidayDir, 'backgrounds', base);
    if (!exists(original)) { bad('背景图不存在：holiday/backgrounds/' + base); missing++; continue; }
    const disk = fs.readdirSync(path.dirname(original)).find((f) => f.toLowerCase() === path.basename(original).toLowerCase());
    if (disk && disk !== path.basename(original)) {
      bad(`背景图大小写不一致：配置 ${base}，磁盘 ${disk}`);
      caseMismatch++;
    }
    for (const variant of ['1280', '2560']) {
      if (!exists(path.join(holidayDir, 'backgrounds', variant, base))) {
        warn(`缺少 ${variant} 变体：${base}`);
        noVariant++;
      }
    }
  }
  if (names.length && !missing && !caseMismatch) ok(`${names.length} 张背景图存在且大小写一致`);
  if (names.length && !noVariant) ok('1280 / 2560 两档变体齐全');
}

/* ---------- 4. 2026 年终总结 ---------- */
console.log('\n【2026 年终总结】');
const summaryDir = path.join(root, '2026-summary');
const summaryDataPath = path.join(summaryDir, 'assets', 'data.js');
const summaryEntriesPath = path.join(summaryDir, 'data', 'entries.json');
if (!exists(summaryDataPath) || !exists(summaryEntriesPath)) {
  bad('缺少 2026-summary/assets/data.js 或 data/entries.json');
} else {
  try {
    const sandbox = { window: {} };
    vm.runInNewContext(read(summaryDataPath), sandbox, { filename: '2026-summary/assets/data.js' });
    const payload = sandbox.window.YEAR_REVIEW_DATA || {};
    const entries = Array.isArray(payload.entries) ? payload.entries : [];
    const source = JSON.parse(read(summaryEntriesPath));
    const urls = new Set(entries.map((e) => e.url));
    const blocked = entries.filter((e) => !e.embeddable).length;
    if (!entries.length) bad('2026 年终总结没有文章数据');
    if (urls.size !== entries.length) bad('2026 年终总结存在重复 URL');
    if (JSON.stringify(entries) !== JSON.stringify(source.entries)) bad('entries.json 与 assets/data.js 内容不一致');
    if (entries.some((e) => !String(e.url).startsWith('https://'))) bad('2026 年终总结存在非 HTTPS 链接');
    ok(`2026 年终总结：${entries.length} 篇，${entries.length - blocked} 篇可嵌入，${blocked} 篇使用原文回退`);
    if (payload.year !== 2026) bad('2026 年终总结的年份不是 2026');
  } catch (e) {
    bad('2026 年终总结数据校验失败：' + e.message);
  }
}
const summaryHtml = exists(path.join(summaryDir, 'index.html')) ? read(path.join(summaryDir, 'index.html')) : '';
if (!summaryHtml.includes('href="../"')) bad('2026 年终总结没有返回首页的链接');
else ok('2026 年终总结包含返回首页的链接');
const holidayHtml = exists(holidayIndex) ? read(holidayIndex) : '';
if (!holidayHtml.includes('href="../"')) bad('假期倒计时没有返回首页的链接');
else ok('假期倒计时包含返回首页的链接');

/* ---------- 5. 体积与文件卫生 ---------- */
console.log('\n【体积与文件】');
const files = walk(root);
let total = 0;
for (const file of files) {
  if (file.endsWith('.DS_Store')) warn('发现本地 .DS_Store，已被 .gitignore 忽略，不要提交：' + rel(file));
  const size = fs.statSync(file).size;
  total += size;
  if (size > 100 * 1024 * 1024) bad('超过 GitHub 单文件 100MB 限制：' + rel(file));
}
const mb = total / 1048576;
if (mb > 1024) bad(`仓库合计 ${mb.toFixed(1)}MB，超过 GitHub Pages 建议的 1GB`);
else ok(`仓库合计 ${mb.toFixed(1)}MB（${files.length} 个文件）`);

const lower = new Map();
for (const file of files) {
  const key = rel(file).toLowerCase();
  if (lower.has(key)) bad('只差大小写的重名文件：' + lower.get(key) + ' / ' + rel(file));
  else lower.set(key, rel(file));
}

/* ---------- 结论 ---------- */
console.log('');
if (problems) {
  console.log(`结论：有 ${problems} 个必须先修的问题${warnings ? `，${warnings} 个提醒` : ''}。\n`);
  process.exit(1);
}
console.log(`结论：可以上传到 GitHub Pages${warnings ? `（有 ${warnings} 个非阻塞提醒）` : ''}。\n`);
