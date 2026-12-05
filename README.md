# ZC CONSOLE · Windows 95 / XP 双界面

智宸叫HUG 的个人静态站点。原生 HTML + CSS + JavaScript，零框架、零 CDN，双击可开，可直接上传 GitHub Pages。

## 两套界面（默认 95）

顶栏右上角有个 **`95 / XP`** 按钮，点一下在两套真实系统风格间切换，选择会记在浏览器里，下次打开还是上次那套：

- **Windows 95**（默认）：青色桌面、银灰窗口、深蓝标题栏，用真实 **[98.css v0.1.20](https://github.com/jdan/98.css)**。
- **Windows XP**：蓝天绿坡桌面、Luna 蓝色渐变标题栏、圆角窗口、绿色开始按钮，用真实 **[XP.css v0.2.6](https://github.com/botoxparty/XP.css)**（98.css 的 XP 分支）。

两套用的是同一套 HTML 语义结构（`.window / .title-bar / .title-bar-controls / .window-body`），切换时只换样式表，不改内容、不刷新页面，也不会闪。所有窗口控件都是这两个开源库画的真组件，不是自己描的。

**目录：`E:\新建文件夹\zc-console`**

> 上一版 `hug-liquid-blog` 我没有删，留在原处。确认新版 OK 后再自行处理即可。

## 这一版改了什么

- 窗口不是自己画的：真正引入 **[98.css v0.1.20](https://github.com/jdan/98.css)**（MIT），所有 `.window / .title-bar / .title-bar-controls / .window-body` 都按官方语义结构写进 HTML。
- 字体也是 98.css 自带的 **Pixelated MS Sans Serif**，四个 woff/woff2 已放在 `assets/vendor/98css/`，完全离线。
- 图标是**真实 Win95 ICO**，38 个文件来自开源仓库 `trapd00r/win95-winxp_icons`，用作 favicon、标题栏小图标和开始菜单。
- 桌面是经典青色 `#008080`，窗口银灰 `#c0c0c0`，标题栏深蓝渐变；主题按钮只在青色 / 深青两种桌面间切换。
- B站链接已从源码里的 UID 改成主页直链：`https://space.bilibili.com/582736285`。
- 新增 **NovaOS · 网页 Linux 桌面**（`web-linux`），可在线试玩，也有 ZIP 下载。
- 把所有还在 `E:\新建文件夹` 里的可玩成品和作品工程都搬进来了，导 GitHub 时一个都不漏：
  - `play/` 新增智谋疆场源码版、HW Studios 站点整套镜像、MC.js 电脑/手机入口、早期游戏选择器。
  - `downloads/` 从 5 个 ZIP 扩到 **12 个**，新增 ChinaSchool / EmmysPhasmophobia / Unity 工程、SchoolWars 地图素材、MyOS 素材、学校 .blend、方块跑酷 .sb3。
  - 方块跑酷原目录的 TurboWarp 安装包 136 MB 超过 GitHub 单文件 100 MB 上限，没有上传；项目 `.sb3` 和音效照原样打包。

## 文件结构

```text
zc-console/
├── index.html          首页终端
├── posts.html          开发日志：搜索 + 分类筛选
├── post.html           文章详情：?id= 切换、真实点赞写文件
├── about.html          关于我
├── works.html          项目档案：15 个项目、6 组筛选、下载直链
├── social.html         社交入口（B站主页直链）
├── 404.html            错误页
├── play/
│   ├── index.html      试玩目录 + 12 个 ZIP 下载区
│   ├── zhiqiang.html   《智谋疆场》（约 47 MB）
│   ├── zhiqiang-source.html  源码版（约 48 MB）
│   ├── noteos.html / noteos-text.html
│   ├── car-race.html / pong.html / pvp-gun.html
│   ├── mcjs.html / mcjs-mobile.html   MC.js 双端入口
│   ├── game-select.html 早期游戏选择器（历史文件）
│   ├── hwstudios/      HW Studios 站点整套镜像
│   └── web-linux/      NovaOS 16 完整源码（约 69 MB，真 v86 虚拟机）
├── downloads/          12 个可下载 ZIP，合计约 288 MB
│   ├─ 小工具：soundboard / image-blocker / noteos
│   ├─ 游戏：hw-mini-games / fangkuai-runner / novaos-web-linux
│   ├─ 素材：school-progress / myos-assets / modeling-blender
│   └─ 工程：china-school-ue5 / emmys-phasmophobia-ue5 / unity-platformer
├── data/
│   └── likes.json      真实点赞记录
├── .nojekyll
├── README.md
└── assets/
    ├── css/style.css       站点布局
    ├── css/classic.css     Win95 主题覆盖
    ├── css/xp.css          Windows XP Luna 主题覆盖
    ├── js/main.js          UI 切换、主题、时钟、开始菜单、窗口按钮、筛选、文章、点赞
    ├── img/                真实截图 + 少量本地绘制示意图
    ├── img/icons/          38 个真实 Win95 ICO
    ├── vendor/98css/       98.css、MIT LICENSE、4 个像素字体
    └── vendor/xpcss/       XP.css、MIT LICENSE、4 个像素字体
```

## 已归档的 15 个项目

智谋疆场、解码地球·智慧家园、SchoolWars、方块跑酷 DEMO、noteOS、音效板、图片屏蔽器、MyOS、Unity 2D 平台跳跃、HW Studios 官网、HW 小游戏合集、ChinaSchool、EmmysPhasmophobia、学校建筑模型、**NovaOS 网页 Linux 桌面**。

没有截图的工具明确用本地绘制示意图，并标注“示意图”，不冒充实机画面。

## 试玩与下载

- 试玩入口：`play/index.html`。11 个可打开版本（含源码版、站点镜像、双端入口、历史文件），点击卡片新窗口打开。
- NovaOS 已升级到 **16 版**（智哥自制的"博客版"）：TinyCore 16.2 / 内核 6.12，重做的 Openbox + tint2 深色桌面，自带文件管理、终端、浏览器、画图等软件，联网走 wisp 中继能 ping 通外网。首次冷启动约 3 分钟，之后从快照恢复约 10 秒进桌面。源码和 ZIP 都换成了新版。
  - 本地预览：在 `zc-console` 根目录运行 `python -m http.server 8000`，访问 `http://localhost:8000/play/web-linux/`；或在 `play/web-linux` 内运行，访问 `http://localhost:8000`。
  - 双击 `file://` 会显示绿色提示页，不再黑屏。
  - 上传后直接点 GitHub Pages 链接即可，访客不用运行任何命令。HTTPS 页面下虚拟网卡的部分 `http://` 请求可能被浏览器拦截，只影响虚拟机联网，不影响开机。
- ZIP 下载直链形如 `downloads/soundboard.zip`，点击会用浏览器下载。

## 部署到 GitHub Pages

1. 新建仓库，例如 `zc-console`。
2. 上传 `zc-console` 文件夹里的**全部内容**（包括 `downloads/` 和 `play/web-linux/`），保持目录结构。
3. `Settings` → `Pages` → `Deploy from a branch`。
4. 分支选 `main`，目录选 `/ (root)`，保存。
5. 访问 `https://你的用户名.github.io/zc-console/`。

所有链接使用相对路径，放在仓库子目录也能正常跳转。

> GitHub Pages 是静态托管，**访客不能把点赞写回仓库里的 `likes.json`**。写文件能力是给本机打开 / 本地预览用的，不伪装成公共点赞。需要公共计数得另接后端。

## 交互说明

- 顶栏 `95 / XP` 按钮切换两套界面；旁边的月亮按钮在 95 下切桌面深浅，XP 下桌面固定蓝天绿坡。
- 标题栏的 `– / □ / ×` 是 98.css / XP.css 原生控件，最小化、最大化、关闭都能点；关闭后会出现“还原窗口”。
- 开始菜单、任务栏时钟、搜索筛选、作品筛选、文章 `?id=` 切换都保留。
- 点赞初始为 0。首次点赞选 `data/likes.json`，之后直接写回该文件；同一浏览器再点是取消。不支持写文件的浏览器会提示导出，不会假装成功。

## 素材来源与许可证

- 98.css v0.1.20 — MIT，Copyright 2020 Jordan Scales，见 `assets/vendor/98css/LICENSE`。
- XP.css v0.2.6 — MIT，Copyright 2020 Adam Hammad, Jordan Scales，见 `assets/vendor/xpcss/LICENSE`。
- Win95 ICO — `trapd00r/win95-winxp_icons`，从 Windows 系统文件提取的图标归档；Windows 图标版权归微软，仅作个人站点UI使用。
- v86 / TinyCore / SeaBIOS 的许可写在 `play/web-linux/README.md` 里。

## 需要改的地方

1. 文章：在 `assets/js/main.js` 的 `ARTICLES` 里增删条目，`key` 对应 `post.html?id=key`。
2. 项目卡片：直接改 `works.html` / `index.html` 的文字、标签与进度条。
3. 经典配色：`assets/css/classic.css` 顶部的变量。
