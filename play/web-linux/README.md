# NovaOS · 网页里的真 Linux 桌面

一台打开网页就自动开机的 Linux 电脑。默认进入 **v86 里真正运行的 TinyCore X11 桌面**——不是网页仿出来的图形界面。所有运算都在你自己的浏览器里完成,不经过任何中转服务器。

![NovaOS](https://img.shields.io/badge/NovaOS-Real%20X11%20Desktop-blue)

## 它是什么

- **真·图形桌面**:默认模式跑的是 TinyCore Linux 的 **X11 + FLWM 桌面**,有壁纸、任务栏、图标、窗口、鼠标指针。画面直接来自虚拟显卡的 framebuffer,不是 HTML 仿的。
- **真·Linux 虚拟机**:v86 把 x86 机器码实时翻译成 WebAssembly(JIT),你在网页里操作的是一台完整的 32 位 x86 电脑。
- **联网**:虚拟 NE2000 网卡 + 浏览器 `fetch` 后端 + 自动 DHCP。TinyCore 开机时会自己拿 IP,打开终端就能 `wget` 公开 API。
- **内核加载奇观**:绿色 CRT 开机动画——Linux 内核日志滚屏 → ASCII 艺术 `NOVAOS` + `Powered by Linux` → 作者署名 **智宸叫HUG**。动画和系统启动**同时开始**,动画期间一直在给系统留启动时间。
- **能存档**:整机状态存进浏览器 IndexedDB,可保存/读取。
- **快速启动**:第一次完整开机(冷启动)后,系统会**自动在后台缓存一份整机快照**;之后每次打开网页直接从快照恢复,**约 10 秒进桌面**(冷启动约 80–120 秒,看电脑性能)。系统菜单里的"重启"仍是完整开机,开机后会自动刷新快照。
- **自动开机**:不用点按钮,打开网页自动播动画 → 自动进真桌面。

总大小约 **36 MB**,首次加载后浏览器缓存。

## 快速上手

1. **打开网址**,看开机动画;动画大约 27 秒,系统在这段时间里同步启动
2. 动画结束后自动进入 **TinyCore X11 桌面**(整个启动约 80–100 秒,取决于电脑性能)
3. 点底部任务栏最右边的 **终端图标**,就能在真 Linux 里敲命令
4. 试试:
   ```sh
   uname -a
   ifconfig eth0
   wget -q -O - http://api.github.com/zen
   ```
5. 顶部/底部图标可以打开文件管理器、控制面板、终端等真 X11 程序

### 快捷键(真桌面模式)

| 快捷键 | 功能 |
|--------|------|
| `Ctrl + Alt + S` | 保存整机存档 |
| `Ctrl + Alt + L` | 读取存档 |
| `Ctrl + Alt + R` | 重启系统 |

### 快速模式(可选)

在网址后面加 `?mode=fast`,可进入旧的 **Buildroot 终端 + 网页外壳**模式,启动约 10 秒、带网页版「联网应用」面板。默认不是这个模式。

## 联网说明

- 网卡类型:`ne2k`,后端:`fetch`,DHCP 由 v86 内置虚拟路由器提供。
- 本地 `http://localhost` 预览时,可访问允许跨域(CORS)的公开 HTTP 接口,例如 `api.github.com`、`httpbin.org`。
- 部署到 GitHub Pages 这类 HTTPS 站点时,浏览器会按混合内容规则拦截虚拟机里的部分 `http://` 请求。这不影响开机和桌面,只影响虚拟网卡联网。
- 普通网页(如 `baidu.com`)本来就抓不了,这是浏览器限制,不是机器坏了。

## 本地运行 / 发布

不能直接双击 `index.html`。浏览器不允许 `file://` 加载 BIOS / 系统镜像,页面会显示一个绿色提示页告诉你怎么办,不再黑屏。本地起个静态服务即可,任选一种:

```bash
# 方式 A:进入 web-linux 文件夹
cd web-linux
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

```bash
# 方式 B:在 zc-console 根目录启动
cd "E:\新建文件夹\zc-console"
python -m http.server 8000
# 浏览器打开 http://localhost:8000/play/web-linux/
```

**发布到公网**:纯静态站点。把整个 `zc-console` 上传到 GitHub Pages,Vercel 或 Netlify 也可以。访客直接打开网页链接即可,不需要运行 python。B 站 Toy 同理,分配域名后直接可用。

### 嵌入博客「点击即玩」

拿到网页地址后,在博客页面里插 iframe 就能直接玩:

```html
<iframe src="https://你的域名/play/web-linux/"
        width="1024" height="768"
        allow="pointer-lock; fullscreen"
        style="border:0;border-radius:8px"></iframe>
```

- `allow="pointer-lock; fullscreen"` 要带上,否则访客在 iframe 里锁不了鼠标
- 所有运算都发生在访客自己的浏览器里,你的博客服务器零负担
- 只有 `file://` 本地双击才需要额外起服务

> 用自己的 nginx 时,确认给 `.wasm` 返回 MIME 类型 `application/wasm`。`.iso`、`.bin` 按普通二进制返回即可。

## 技术细节

| 项目 | 内容 |
|------|------|
| 桌面 | TinyCore 14 + X11 + FLWM(真图形桌面) |
| 引擎 | v86(BSD-2 开源许可) |
| 内存 | 128 MB |
| 显卡 | v86 VGA / VBE,1024×768 framebuffer |
| 网络 | NE2000 + v86 `fetch` 后端 + 自动 DHCP,无中转服务器 |
| 开机动画 | 绿色 CRT 终端,内核日志 + ASCII LOGO + 署名,与系统启动并行 |
| 存档 | IndexedDB,单份上限 200 MB |
| 快速启动 | 首次开机后自动后台快照,下次约 10 秒进桌面 |
| 快速模式 | `?mode=fast`:Buildroot Linux 6.8 + 网页外壳 |

## 版权与署名

- v86 引擎:BSD-2 Clause,作者 Fabian Hemmer(copy)。<https://github.com/copy/v86>
- TinyCore Linux:<http://tinycorelinux.net>
- SeaBIOS: LGPL-3.0
- 本项目界面、定制内容:自由使用

视频简介可写一句:"基于开源项目 v86 制作,里面跑的是真正的 TinyCore X11 桌面"。
