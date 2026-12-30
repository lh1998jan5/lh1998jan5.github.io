# 2026 年终总结

LH 小站的「2026 年终总结」子页，入口是 `/2026-summary/`。页面会随机打开一篇 2026 年独立博客年终总结，并在左侧保留阅读轨迹。

- 当前收录：39 篇；
- 31 篇允许站点内嵌，直接显示原文；
- 8 篇明确拒绝 iframe 嵌入，页面改为显示说明卡片和「打开原文」；
- 纯静态，无后端、无构建步骤、无统计脚本；
- 数据在 `data/entries.json`，运行时读取 `assets/data.js`。

## 页面操作

- 点击「随机翻一篇」或顶部「下一站」，会从**未读**文章中抽取；
- 左侧阅读轨迹可以回看；
- 全部读完后按钮变为「重开一轮」；
- 刷新即开始新一轮；
- 键盘 `R` 可以随机；
- 文章顶部始终保留「打开原文」，页面不绕过来源站的 `X-Frame-Options` / CSP。

## 目录

```text
2026-summary/
├── index.html
├── assets/
│   ├── app.js              随机、计数、阅读轨迹、iframe、移动端
│   ├── data.js             由 entries.json 生成，浏览器读取
│   └── styles.css
├── data/
│   └── entries.json        最终数据（标题、站点、链接、摘要、是否可嵌入）
├── scripts/
│   └── build_data.py       重新生成 assets/data.js
└── README.md
```

## 更新文章

1. 编辑 `data/entries.json`；
2. 在**站点根目录**运行：

```bash
python3 2026-summary/scripts/build_data.py
node scripts/check-site.mjs
```

`entries.json` 的每条记录格式：

```json
{
  "url": "https://example.com/2026-summary/",
  "title": "2026 年终总结",
  "blog": "站点名称",
  "publishedAt": "2026-12-20",
  "description": "一句摘要",
  "embeddable": true,
  "frameReason": "",
  "year": 2026
}
```

`embeddable` 需要根据来源页面的 `X-Frame-Options` / CSP `frame-ancestors` 判断。**不要把它当成默认值**：明确拒绝嵌入的站点应设为 `false`，填入原因，并让页面走原文回退。页面尊重来源站设置，不做代理，也不抓取正文。

## 数据来源

数据线索来自 [SaveWeb](https://github.com/saveweb) 的博客搜索索引和 RSS 源，再由人工筛选、核对；只收录独立博客的 2026 年度总结/年度记录。文章版权归原作者，站点只做链接索引。

制作时的数据快照为 2026-12-30，共 39 篇。后续有新文章时按上面的方式追加即可。

## 设计

页面沿用全站的暖米色 / 墨绿色调，与首页、假期倒计时保持一致。桌面端是侧栏 + 原文 iframe；移动端侧栏折叠为抽屉。
