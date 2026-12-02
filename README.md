# HUG Liquid Blog

一套零依赖的个人博客静态站点：原生 HTML + CSS + JavaScript，iOS 27 液态玻璃风格，可直接双击本地打开，也可原样上传到 GitHub Pages。

## 文件结构

```text
hug-liquid-blog/
├── index.html              首页：Hero、精选作品、最近文章、社交入口
├── posts.html              文章列表：搜索 + 分类筛选
├── post.html               文章详情示例：目录、代码、点赞、上一篇/下一篇
├── about.html              关于我：简介、技能、时间线
├── works.html              作品展示：半成品项目 / 赛事成品 / 网站筛选
├── social.html             社交入口：B站、工作室、GitHub、复制账号名
├── 404.html                找不到页面时的提示页
├── README.md               本说明
├── .nojekyll               告诉 GitHub Pages 跳过 Jekyll 处理
└── assets/
    ├── css/style.css       全部样式：玻璃材质、主题变量、响应式
    ├── js/main.js          全部交互：主题、导航、筛选、动效、点赞、文章切换
    └── img/                全部本地 SVG：favicon 与作品缩略图
```

## 本地打开

直接双击 `index.html` 即可，不需要安装任何软件、不需要联网、不需要构建。

如果想用本地服务器预览（可选）：

```bash
cd hug-liquid-blog
python -m http.server 8000
```

然后访问 `http://localhost:8000`。

## 上传到 GitHub Pages

1. 在 GitHub 新建一个仓库，例如 `hug-liquid-blog`。
2. 把本文件夹里的**全部文件**上传进去（保持目录结构，不要只传 HTML）。
3. 进入仓库 `Settings` → `Pages`。
4. `Build and deployment` 选择 `Deploy from a branch`。
5. 分支选 `main`，目录选 `/ (root)`，点击保存。
6. 等待部署完成，访问 `https://你的用户名.github.io/hug-liquid-blog/`。

如果仓库名就是 `你的用户名.github.io`，则访问地址是 `https://你的用户名.github.io/`。

所有链接都使用相对路径，放在子目录仓库下也能正常工作。

## 已经包含的内容

- B站账号：**智宸叫HUG**（页面里使用搜索入口，见下方替换说明）
- 工作室网站：**hwstudios6666.github.io**
- 个人半成品项目：SchoolWars、MyOS 概念、FPS 模板整合
- 赛事成品：48 小时赛事 Demo、校园战术演练 Demo
- 工作室外链、GitHub 入口、站内文章与作品互链
- 深浅主题切换（选择会保存在浏览器本地）
- 移动端折叠菜单、滚动淡入、返回顶部
- 文章搜索与分类筛选、作品分类筛选
- 文章详情页通过 `?id=` 参数切换示例内容
- 点赞按钮（计数变化只记录在本机浏览器）

## 需要替换的地方

1. **B站主页直链**：目前用的是搜索链接。知道 UID 后，把所有
   `https://search.bilibili.com/all?keyword=%E6%99%BA%E5%AE%B8%E5%8F%ABHUG`
   替换成 `https://space.bilibili.com/你的UID` 即可。
2. **GitHub 主页**：`social.html` 里用了 `https://github.com/hwstudios6666`，按实际账号修改。
3. **文章正文**：在 `assets/js/main.js` 的 `ARTICLES` 对象里增删条目；`key` 就是 `post.html?id=key` 里的参数。
4. **作品卡片**：直接改 `works.html` 和 `index.html` 里对应卡片的文字、标签与进度条宽度。
5. **主题色**：在 `assets/css/style.css` 顶部的 `:root` 与 `html[data-theme="light"]` 两组变量里统一修改。

## 说明

- 没有使用任何框架、CDN、字体服务或外部图片，全部素材都在 `assets/img/` 里。
- 作品缩略图是本地 SVG 示意图，可以换成自己的截图，替换同名文件即可。
- 点赞、主题选择使用 `localStorage`，只记录在当前浏览器，不上传服务器。
