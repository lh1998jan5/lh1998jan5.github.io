# LH 小站 · 日常与年记

一个纯静态的个人小站：一个入口用来等假期，一个入口用来读别人的一年。

| 路径 | 页面 | 用途 |
| --- | --- | --- |
| `/` | 日常与年记 | 首页，两个功能入口 |
| `/holiday/` | 假期倒计时 | 今天、农历、周末、下一个假期；可复制群通知 |
| `/2026-summary/` | 2026 年终总结 | 随机浏览独立博客的 2026 年度记录 |

没有后端、没有数据库、没有构建步骤。整个目录可以从 GitHub Pages 直接访问。

## 目录结构

```text
lh1998jan5.github.io/
├── index.html                     首页
├── favicon.svg                    全站图标
├── assets/
│   ├── home.css                   首页样式
│   ├── hero-1280.jpg              首页移动端背景
│   └── hero-2560.jpg              首页大屏背景
├── holiday/                       ① 假期倒计时
│   ├── index.html
│   ├── holidays.config.js
│   ├── backgrounds/
│   └── scripts/make-bg-variants.sh
├── 2026-summary/                  ② 2026 年终总结
│   ├── index.html
│   ├── assets/
│   ├── data/entries.json
│   └── scripts/build_data.py
├── scripts/check-site.mjs         全站静态自检
├── .nojekyll
└── README.md
```

## 本地预览

在仓库根目录：

```bash
python3 -m http.server 8080 --bind 127.0.0.1
# 打开 http://127.0.0.1:8080/
```

首页可以直接打开 `index.html`；但浏览器在 `file://` 下不会把目录链接自动解析成 `index.html`，所以点击二级入口或使用 `../` 返回，请通过本地 HTTP 服务器验证。也可以直接打开 `holiday/index.html`、`2026-summary/index.html` 查看单页。

## 导航关系

```text
/  (首页)
├── /holiday/        ← 顶部 "LH 小站 / 假期倒计时" 可返回
└── /2026-summary/   ← 侧栏、页脚 "LH 小站" 可返回
```

以后新增功能时，保持同一套约定：

1. 在仓库根目录新建一个子目录，例如 `notes/`；
2. 子页面自己持有入口 `index.html`，内部资源使用**相对路径**；
3. 在首页 `index.html` 的 `.menu` 里加一张入口卡片，链接到 `notes/`；
4. 在子页面顶部放一个返回 `../` 的可见入口；
5. 把新路径加进 `scripts/check-site.mjs` 的检查范围。

这样首页只负责导航，每个功能都可以独立维护、独立部署，不需要引入路由库或后端。

## 统一视觉

首页和子页共用同一套基调：

- 暖米色纸面、墨绿色文字、低饱和的温室玻璃质感；
- 首页背景取自已归档的山野照片，与假期页同一组；更新时替换 `assets/hero-1280.jpg` / `assets/hero-2560.jpg`；
- 二级页面使用同一套圆角、毛玻璃和 1px 细边；
- 2026 年终总结也换成了墨绿 / 米色配色，与首页、假期页同一视觉语言；
- 页面只在前端做交互；没有第三方统计、广告脚本或远程字体依赖。

## 页面说明

- [假期倒计时](holiday/README.md)：原 V1.0 功能，已迁入 `holiday/`。日期、农历、周末、假期列表、复制通知、假期设置和背景轮换都保留。
- [2026 年终总结](2026-summary/README.md)：39 篇真实 2026 年文章；31 篇可 iframe 展示，8 篇因来源站限制使用原文回退。

## GitHub Pages

仓库是 `lh1998jan5/lh1998jan5.github.io`，属于 GitHub Pages 的站点仓库，使用 `main` 分支根目录发布。

- `.nojekyll` 已保留，避免 Jekyll 处理静态资源；
- 所有页面资源都是相对路径，不依赖仓库名或自定义域名；
- 没有构建步骤，不需要 `npm install` 就能浏览；
- 修改后提交并推送到 `main`，等待 GitHub Pages 重新发布。

部署前先运行自检：

```bash
node scripts/check-site.mjs
```

它会检查三页入口、相对链接、`holidays.config.js`、背景图两档变体、2026 文章数据和 `entries.json`/`data.js` 一致性、`.DS_Store` 以及体积/大小写冲突。

## 数据与版权

- 假期倒计时：农历库为内联的 solarlunar 数据；假期安排来自国务院办公厅公开安排和 `holidays.config.js`。
- 2026 年终总结：只索引公开文章，通过 iframe 或原文链接展示；正文不在本站镜像，版权归原作者。
- 背景照片为站点自用照片，按页面路径放在 `holiday/backgrounds/`。
- 2026 年终总结的页面灵感来自 [TrumanDu 的 2024 版本](https://www.trumandu.top/2024-summary)，数据线索参考 [SaveWeb review-2024](https://github.com/saveweb/review-2024)。
