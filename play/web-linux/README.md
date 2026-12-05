# NovaOS 16 · 网页里真正跑着的 Linux 桌面

打开网页，浏览器里就会**真的开机**一台 Linux 电脑：不是 HTML 画出来的假桌面，而是 v86 用 WebAssembly 模拟的 32 位 x86 机器，里面跑着 **TinyCore Linux 16.2（内核 6.12）** 和一个自己重做的现代桌面（Openbox + tint2 状态栏 + wbar 图标坞）。

所有运算都在你自己的浏览器里完成，不需要服务器。

---

## 这一版（v3）改了什么

| 项目 | 上一版 | 这一版 |
|---|---|---|
| Linux 版本 | TinyCore 14（内核 5.x） | **TinyCore 16.2 · 内核 6.12.11** |
| 桌面 | 原版 FLWM（很原始） | **重做的桌面**：深色极光壁纸、顶部半透明状态栏（时钟/日期/窗口列表）、底部居中图标坞 |
| 窗口装饰 | 系统默认 | 自写 Openbox 主题（深色、扁平、细边框） |
| 软件 | 基本没有 | 文件管理器、终端、文本编辑、浏览器、看图、画图、压缩包、系统监视、外观设置、控制面板 |
| 联网 | 只能访问白名单 API | **真互联网**：`ping 1.1.1.1` 通、`wget` 能抓外网数据（走 wisp 中继） |
| 启动 | 冷启动约 2 分钟 | 冷启动约 3 分钟（多了 60+ 个软件包），首次进桌面后自动缓存快照，之后**约 10 秒恢复** |

## 怎么跑

**必须用 http:// 打开**，直接双击 `index.html`（`file://`）浏览器会拦镜像下载，会看到一页绿色提示。

```sh
# 在 web-linux 目录里
python -m http.server 8000
# 浏览器打开 http://localhost:8000
```

或者整个文件夹丢到 Netlify Drop / GitHub Pages / Vercel（注意 `.wasm` 的 MIME 必须是 `application/wasm`）。

## 桌面里能做什么

- **底部图标坞**（从左到右）：文件管理器 · 终端 · 文本编辑 · 浏览器 · 看图 · 画图 · 压缩包 · 系统监视 · 外观设置
- **顶部状态栏**：窗口列表 + 时钟/日期
- **右键桌面**（或按 `Alt + F1`）弹出应用菜单
- **终端里试试**：
  ```sh
  uname -a
  ifconfig eth0
  ping -c2 1.1.1.1
  wget -qO- http://httpbin.org/ip
  htop
  ```
- **快捷键**：`Ctrl+Alt+T` 终端、`Alt+F1` 菜单、`Alt+Tab` 切窗口、`Alt+F4` 关窗口

> 虚拟机的键盘布局是美式，中文没法在里面输入（系统里也没有中文输入法），所以系统内部界面用英文；网页这一层是中文的。

## 网页这一层的快捷键

| 快捷键 | 功能 |
|---|---|
| `Ctrl + Alt + S` | 保存整机存档（IndexedDB） |
| `Ctrl + Alt + L` | 读取存档 |
| `Ctrl + Alt + R` | 重新开机（完整启动） |
| `Esc` | 释放鼠标锁定 / 关闭面板 |

点击画面会把鼠标锁进虚拟机（Pointer Lock），按 `Esc` 释放。

## 目录结构

```
web-linux/
├── index.html              入口
├── js/app.js               桌面外壳 + 开机动画 + 存档 + 模拟器启动
├── js/libv86.js, v86.wasm  v86 模拟器
├── bios/                   SeaBIOS + VGA BIOS
├── images/
│   ├── TinyCore16-nova.iso 定制系统盘（62 MB，含全部软件包与新桌面）
│   └── buildroot-bzimage68.bin   快速模式（?mode=fast）用的应急内核
├── css/ assets/            网页样式与素材
└── guest/                  guest 侧辅助脚本
```

## 定制系统盘是怎么做的

1. 取官方 `TinyCore-16.2.iso`（清华镜像），保留它的 El Torito 启动记录；
2. 从 16.x 仓库递归解析依赖，下载 82 个 `.tcz` 扩展（Openbox / tint2 / wbar / pcmanfm / leafpad / dillo / gpicview / mtpaint / xarchiver / htop / 中文字体等），全部塞进 `cde/optional/`，并重写 `cde/onboot.lst`；
3. 把桌面配置（Openbox rc.xml + 自写主题 + 菜单、tint2 状态栏、wbar 图标坞、GTK2 深色 gtkrc、壁纸、图标）打包成一段 cpio.gz，**直接追加到 `core.gz` 后面**——Linux 会按多个 gzip 成员依次解包，等于往 initramfs 里叠了一层自己的文件，不用重新编译任何东西；
4. 用 pycdlib 把新的 `core.gz`、`onboot.lst`、扩展包写回 ISO（保留启动记录）。

> 两个已经踩过的坑：① 所有进 guest 的文本文件必须是 **LF 换行**——CRLF 会让 `startx\r` 变成"命令不存在"，桌面直接起不来；② Openbox 的 `themerc` 注释符是 `!`，写成 `#` 会让整个主题解析失败并静默回落成系统默认的蓝色窗口框。

## 两个发行包

| 包 | 体积 | 说明 |
|---|---|---|
| `NovaOS16-博客版.zip` | 约 69 MB | 完整版，含 61 MB 系统盘 + 快速模式内核，本地/博客/静态托管用 |
| `NovaOS16-Toy版.zip` | 约 40 MB | B 站 Toy 用，系统盘精简到 41 MB（去掉中文字体、浏览器、压缩/看图等），**zip 根目录直接是 `index.html`**，镜像与 BIOS 改成 `.data` 后缀以过白名单 |

## 已知限制

- 冷启动约 3 分钟（v86 是纯软件模拟 + 60 多个包要解压）；首次进桌面后会自动存快照，第二次起约 10 秒。
- 快照存在浏览器 IndexedDB 里，约 130 MB，换浏览器/清缓存就没了。
- 网络走公共 wisp 中继，延迟高（ping 1.1.1.1 约 2–3 秒），能通但别指望快。
- 桌面分辨率是 guest 里 Xvesa 决定的 1024×768，浏览器窗口比例不是 4:3 时两侧会有黑边（壁纸是深色，基本看不出）。
- Toy 版为了压到 50 MB 以内砍掉了浏览器、压缩包、看图、画图、中文字体和 SSL 工具，只剩 文件管理器 / 终端 / 文本编辑 / 外观设置 与完整的桌面外壳；`ping`、`uname`、`ps` 这些照样能用。

---

作者署名：**智宸叫HUG**
