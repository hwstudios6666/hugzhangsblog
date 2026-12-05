# NovaOS 16 · 网页里真正跑着的 Linux 桌面

打开网页，浏览器里就会**真的开机**一台 Linux 电脑：不是 HTML 画出来的假桌面，而是 v86 用 WebAssembly 模拟的 32 位 x86 机器，里面跑着 **TinyCore Linux 16.2（内核 6.12）** 和一个重做的现代桌面（Openbox + tint2 状态栏 + wbar 图标坞）。

**画面里只有一套桌面 UI**：网页这一层不画顶栏、不画 Dock、不画窗口，只负责开机动画、加载系统盘、全屏和存档控制；你在屏幕上看到的任务栏、图标坞、窗口、菜单，全部是 guest 里 TinyCore 自带的那一套。所有应用也都装在 Linux 系统里面，不是网页里套的壳。

所有运算都在你自己的浏览器里完成，不需要服务器。

> **在线完整版（推荐直接玩）**：<https://hwstudios6666.github.io/hugzhangsblog/play/web-linux/>
> B 站 Toy 是精简引流版；完整 Firefox、中文界面、4 套主题、以及从官方仓库装好的游戏与工具软件都在博客完整版里。

---

## 这一版（v5 · 2026-12-05）改了什么

| 项目 | 上一版 | 这一版 |
|---|---|---|
| 桌面层数 | 网页仿 GNOME 外壳 + guest 桌面叠在一起，**两个任务栏** | **只留 TinyCore 自带那一套**：网页层顶栏/Dock/窗口/活动总览全部撤掉，画面里只有一个图标坞 |
| 功能实现方式 | 网页层自写小游戏/游戏厅 | **不写程序**，直接从 TinyCore 16.x 官方仓库下载现成 `.tcz` 包安装进系统 |
| 系统盘软件 | 基础桌面 + Firefox | 追加 **13 个现成软件**（游戏 + 办公工具），共 113 个开机加载包 |
| Linux 版本 | TinyCore 14（内核 5.x） | **TinyCore 16.2 · 内核 6.12.11** |
| 软件 | 基本没有 | 文件管理器、终端、文本编辑、**Firefox ESR**、看图、画图、压缩包、系统监视、外观设置，加上新装的游戏与工具 |
| 联网 | 只能访问白名单 API | **真互联网**：`ping 1.1.1.1` 通、`wget` 能抓外网数据 |
| 语言 | 全英文 | **中文界面**：应用菜单、主题设置、提示全部中文（内置文泉驿中文字体） |
| 主题 | 单一 | **4 套主题**：极夜紫 / 晨光白 / 深海青 / 落日橙，右键菜单或 `Ctrl+Alt+M` 切换 |
| 全屏 | 无 | 右下角 ⛶ 按钮或 `F11` 一键全屏，桌面按 4:3 等比居中显示不变形 |
| 启动 | 冷启动约 2 分钟 | 冷启动约 3–4 分钟；首次进桌面后自动缓存快照，之后**约 10 秒恢复** |
| **在线部署** | 180 MB 单文件被 GitHub 100 MB 上限卡住 | **切成 25 个 8 MB 分片**（共 198 MB），浏览器端拼回 Blob 交给 v86；恢复快照时跳过镜像下载 |

## 怎么跑

**必须用 http:// 打开**，直接双击 `index.html`（`file://`）浏览器会拦镜像下载，会看到一页绿色提示。

```sh
# 在 web-linux 目录里
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

或者整个文件夹丢到 Netlify Drop / GitHub Pages / Vercel（注意 `.wasm` 的 MIME 必须是 `application/wasm`）。

> GitHub Pages 单文件上限 100 MB，所以在线版不放 198 MB 的完整 ISO，改放 `images/TinyCore16-nova.iso.parts.json` + 25 个 `.pNNN` 分片。`js/app.js` 会 fetch 清单、**5 路并行下载**（按清单顺序拼接，保证字节顺序不变）、校验总大小后拼成 Blob；本地 zip 里没有清单，自动回退用完整 ISO。

## 系统里装好的软件（都是别人做好的现成包）

从 TinyCore 16.x 官方 `.tcz` 仓库直接安装，没有自己写任何应用：

**游戏**（右键菜单 → 游戏）
- 俄罗斯方块：GTKTetris、LTris
- 打砖块：LBreakout2
- Ace of Penguins 纸牌合集：空当接龙 / 蜘蛛 / 接龙 / 高尔夫 / 台北 / 扫雷 / 猜码 / 独立钻石 / 企鹅 等 13 个
- DOSBox（DOS 模拟器）

**办公与工具**（右键菜单 → 办公与工具）
- Geany 代码编辑器、Midnight Commander 双栏文件管理、Nano 文本编辑
- ePDFView（PDF 阅读）、flcalc（计算器）、xzgv（看图）、Links（文本浏览器）、ncdu（磁盘占用）

**原有**：pcmanfm 文件管理器、aterm 终端、leafpad 文本编辑、Dillo、Firefox ESR（首次点开才加载）、gpicview、mtpaint、xarchiver、htop、scrot、obconf。

## 桌面里能做什么

- **底部图标坞**（TinyCore 自带 wbar）：文件管理器 · 终端 · 文本编辑 · 浏览器 · 看图 · 画图 · 压缩包 · 系统监视 · 外观设置 · 游戏
- **顶部状态栏**：tint2（窗口列表、时钟）
- **右键桌面**（或按 `Alt + F1`）弹出中文应用菜单 → 游戏 / 办公与工具 / 网络 / 图形与图像 / 系统工具 / 外观主题
- **终端里试试**：
  ```sh
  uname -a
  ifconfig eth0
  ping -c2 1.1.1.1
  wget -qO- http://httpbin.org/ip
  htop
  ```
- **换主题**：右键桌面 → 外观主题，或 `Ctrl+Alt+M` 轮换四套
- **浏览器**：点图标坞上的浏览器，首次约 30 秒加载 Firefox ESR，之后可开现代 HTTPS 网页
- **快捷键**：`Ctrl+Alt+T` 终端、`Ctrl+Alt+B` 浏览器、`Ctrl+Alt+M` 换主题、`Alt+F1` 菜单、`Alt+Tab` 切窗口、`Alt+F4` 关窗口

> 虚拟机的键盘布局是美式，中文没法在虚拟机里**输入**（无中文输入法），但系统**界面显示**已是中文。

## 网页这一层（只做播放器，不做桌面）

右下角只有两颗按钮：**⛶ 全屏** 和 **⋯**（存档 / 读档 / 重启 / 关机）。它们控制的是虚拟机本身，不是 Linux 系统里的应用 —— 系统里能做的事都在 guest 里。

| 快捷键 | 功能 |
|---|---|
| `F11` | 切换全屏（或点右下角 ⛶） |
| `Ctrl + Alt + S` | 保存整机存档（IndexedDB） |
| `Ctrl + Alt + L` | 读取存档 |
| `Ctrl + Alt + R` | 重新开机（完整启动） |
| `Esc` | 释放鼠标锁定 |

点击画面会把鼠标锁进虚拟机（Pointer Lock），按 `Esc` 释放。画面按 1024×768 的原始 4:3 比例等比缩放居中，左右留黑边，绝不变形——这也是窗口按钮能被准确点到的前提。

## 目录结构

```
web-linux/
├── index.html              入口（只有开机屏 + 真桌面画布 + 两颗播放器按钮）
├── js/app.js               开机动画 + 存档 + 分片拼接 + 模拟器启动
├── js/libv86.js, v86.wasm  v86 模拟器
├── bios/                   SeaBIOS + VGA BIOS
├── images/
│   ├── TinyCore16-nova.iso 定制系统盘（198 MB，含 Firefox ESR 与全部现成软件包）
│   ├── TinyCore16-nova.iso.parts.json + .p001 … .p025   在线版分片（本地 zip 不含）
│   └── buildroot-bzimage68.bin   快速模式（?mode=fast）用的应急内核
└── css/ assets/            网页样式与素材
```

## 定制系统盘是怎么做的

1. 取官方 `TinyCore-16.2.iso`（清华镜像），保留它的 El Torito 启动记录；
2. 从 16.x 仓库递归解析依赖，下载 113 个 `.tcz` 扩展（桌面组件 + 从仓库直接安装的现成软件 + 中文字体 + Firefox ESR），全部塞进 `cde/optional/`，并重写 `cde/onboot.lst`；
3. 把桌面配置（Openbox rc.xml + 主题 + 中文菜单、tint2 状态栏、wbar 图标坞、GTK2 深色 gtkrc、壁纸、图标）打包成一段 cpio.gz，**直接追加到 `core.gz` 后面**——Linux 会按多个 gzip 成员依次解包，等于往 initramfs 里叠了一层自己的文件，不用重新编译任何东西；
4. 用 pycdlib 把新的 `core.gz`、`onboot.lst`、扩展包写回 ISO（保留启动记录）。

> 三个已经踩过的坑：① 所有进 guest 的文本文件必须是 **LF 换行**——CRLF 会让 `startx\r` 变成"命令不存在"，桌面直接起不来；② Openbox 的 `themerc` 注释符是 `!`，写成 `#` 会让整个主题解析失败并静默回落成系统默认的蓝色窗口框；③ 分片清单里存的是**纯文件名**，`fetch()` 相对的是页面而不是清单目录，必须补 `images/` 前缀，且拼出的镜像尺寸对不上时绝不能交给 v86。

## 两个发行包

| 包 | 体积 | 说明 |
|---|---|---|
| `NovaOS16-博客版.zip` | 约 206 MB | **完整版**：198 MB 系统盘（Firefox ESR + 中文字体 + 官方仓库现成软件）。本地 `python -m http.server` 或自有静态托管用 |
| **博客在线版** | 分片部署 | 同一套完整版，镜像切成 25×8 MB 分片放在 GitHub Pages，地址见本文开头。访客点开即玩 |
| `NovaOS16-Toy版.zip` | 约 44 MB | B 站 Toy 引流版，系统盘精简到 43 MB（不含 Firefox、中文字体、新装软件），**zip 根目录直接是 `index.html`**，镜像与 BIOS 改成 `.data` 后缀以过白名单 |

> **引流关系**：Toy 版是"点开就能体验"的入口，软件更多、更好玩的留在博客完整版。因为 Toy 平台禁止站外链接，**不要在 Toy 网页里放博客地址**；在 B 站视频简介 / 动态 / 评论区里引导即可（话术见 `B站Toy发布教程.md`）。

## 已知限制

- 冷启动约 3–4 分钟（v86 是纯软件模拟 + 113 个包要解压）；首次进桌面后会自动存快照，第二次起约 10 秒。在线版首次还要下载 198 MB 分片（5 路并行），请连 WiFi；**网络被限速时可能要十几分钟才拼得完**（本次实测环境 15 分钟下到 61%，零报错但没进桌面），本地 zip / 一键试玩不受影响。
- 快照存在浏览器 IndexedDB 里，约 130 MB，换浏览器/清缓存就没了。
- 网络走公共 wisp 中继，延迟高（ping 1.1.1.1 约 2–3 秒），能通但别指望快。
- 桌面分辨率是 guest 里 Xvesa 决定的 1024×768，浏览器窗口比例不是 4:3 时两侧会有黑边。
- SDL 类游戏（LTris / LBreakout2 / DOSBox）在纯 CPU 模拟 + 16bpp 的 Xvesa 下可能较慢；GTKTetris 与纸牌合集是 GTK/Xlib 原生，最稳。
- Toy 版为了压到 50 MB 以内砍掉了 Firefox、中文字体和新装软件，只剩基础桌面与完整外壳；`ping`、`uname`、`ps` 这些照样能用。

---

作者署名：**智宸叫HUG**
