/* ============================================================
   ZC CONSOLE · 原生交互
   主题 / 时钟 / 开始菜单 / 窗口控制 / 筛选 / 文章切换
   ============================================================ */

(function () {
  'use strict';

  var THEME_KEY = 'zc-console-theme';
  var UI_KEY = 'zc-console-ui';
  var root = document.documentElement;

  function safeGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* 忽略 */ }
  }
  function safeRemove(key) {
    try { localStorage.removeItem(key); } catch (e) { /* 忽略 */ }
  }

  /* ---------- 界面偏好：URL 参数 > localStorage > 标签页名 ----------
     file:// 下 localStorage 不跨 HTML 共享，所以用 URL 参数和 window.name 兜底。 */
  function readUIParam() {
    try {
      var q = new URLSearchParams(location.search).get('ui');
      if (q === 'xp' || q === '95') return q;
    } catch (e) {}
    return '';
  }
  function readUIName() {
    try {
      var m = String(window.name || '').match(/zc-ui=(xp|95)/);
      if (m) return m[1];
    } catch (e) {}
    return '';
  }
  function readUI() {
    var v = readUIParam() || safeGet(UI_KEY) || readUIName();
    return v === 'xp' ? 'xp' : '95';
  }
  function persistUI(ui) {
    safeSet(UI_KEY, ui);
    try {
      var parts = String(window.name || '').split(/\s+/);
      var kept = [];
      for (var i = 0; i < parts.length; i++) {
        if (parts[i] && parts[i].indexOf('zc-ui=') !== 0) kept.push(parts[i]);
      }
      kept.push('zc-ui=' + ui);
      window.name = kept.join(' ');
    } catch (e) {}
  }

  /* ---------- 主题 ---------- */
  var saved = safeGet(THEME_KEY);
  var theme = saved === 'light' || saved === 'dark' ? saved : 'dark';
  root.setAttribute('data-theme', theme);

  var themeToggle = document.getElementById('themeToggle');
  if (themeToggle) {
    themeToggle.setAttribute('aria-label', theme === 'light' ? '切换到深色模式' : '切换到浅色模式');
    themeToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      safeSet(THEME_KEY, next);
      themeToggle.setAttribute('aria-label', next === 'light' ? '切换到深色模式' : '切换到浅色模式');
    });
  }

  /* ---------- 界面样式：Windows 95 / XP ---------- */
  function applyUI(ui) {
    root.setAttribute('data-ui', ui);
    var links = document.querySelectorAll('link[data-ui-css]');
    for (var i = 0; i < links.length; i++) {
      links[i].disabled = links[i].getAttribute('data-ui-css') !== ui;
    }
    var label = document.getElementById('uiToggleLabel');
    if (label) label.textContent = ui === 'xp' ? 'XP' : '95';
    var uiToggle = document.getElementById('uiToggle');
    if (uiToggle) {
      uiToggle.setAttribute('aria-label', ui === 'xp' ? '当前 XP，切换到 Windows 95' : '当前 Windows 95，切换到 XP');
      uiToggle.title = ui === 'xp' ? '当前 XP 界面，点击切回 Windows 95' : '当前 Windows 95 界面，点击切到 XP';
    }
  }

  var currentUI = readUI();
  applyUI(currentUI);

  var uiToggle = document.getElementById('uiToggle');
  if (uiToggle) {
    uiToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-ui') === 'xp' ? '95' : 'xp';
      applyUI(next);
      persistUI(next);
    });
  }

  // 站内链接自动带上界面参数：XP/95 全局生效，包括新标签页和 file:// 本地预览
  document.addEventListener('click', function (event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    var node = event.target;
    while (node && node.nodeName !== 'A') node = node.parentNode;
    if (!node || node.nodeName !== 'A' || node.hasAttribute('download')) return;
    var href = node.getAttribute('href') || '';
    if (!href || /^(#|javascript:|mailto:|tel:|data:)/i.test(href)) return;
    var url;
    try { url = new URL(node.href, location.href); } catch (e) { return; }
    if (url.protocol !== 'http:' && url.protocol !== 'https:' && url.protocol !== 'file:') return;
    if (location.protocol === 'file:' && url.protocol !== 'file:') return;
    if (url.protocol !== 'file:' && url.origin !== location.origin) return;
    try {
      url.searchParams.set('ui', root.getAttribute('data-ui') === 'xp' ? 'xp' : '95');
      node.href = url.href;
    } catch (e) {}
  }, true);

  /* ---------- 任务栏时钟 ---------- */
  var clock = document.querySelector('[data-clock]');
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  function tick() {
    if (!clock) return;
    var d = new Date();
    clock.textContent = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
      '  ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }
  if (clock) { tick(); window.setInterval(tick, 1000); }

  /* ---------- 当前页面高亮 ---------- */
  var currentFile = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.shortcut, .task-item').forEach(function (link) {
    var href = (link.getAttribute('href') || '').split('/').pop() || 'index.html';
    var active = href === currentFile;
    if (currentFile === 'post.html' && href === 'posts.html') active = true;
    if (active) link.classList.add('active');
  });

  /* ---------- 开始菜单 ---------- */
  var startBtn = document.getElementById('startBtn');
  var startMenu = document.getElementById('startMenu');

  if (startBtn && startMenu) {
    startBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      var open = startMenu.classList.toggle('open');
      startBtn.setAttribute('aria-expanded', String(open));
    });
    startMenu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        startMenu.classList.remove('open');
        startBtn.setAttribute('aria-expanded', 'false');
      });
    });
    document.addEventListener('click', function (event) {
      if (!startMenu.contains(event.target) && !startBtn.contains(event.target)) {
        startMenu.classList.remove('open');
        startBtn.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------- 窗口按钮 ---------- */
  document.querySelectorAll('.win').forEach(function (win) {
    var minBtn = win.querySelector('.w-min');
    if (minBtn) {
      minBtn.addEventListener('click', function () {
        var collapsed = win.classList.toggle('collapsed');
        minBtn.setAttribute('aria-label', collapsed ? 'Restore' : 'Minimize');
        minBtn.title = collapsed ? '还原窗口' : '最小化';
      });
    }

    var maxBtn = win.querySelector('.w-max');
    if (maxBtn) {
      maxBtn.addEventListener('click', function () {
        var wide = win.classList.toggle('wide');
        maxBtn.setAttribute('aria-label', wide ? 'Restore' : 'Maximize');
        maxBtn.title = wide ? '还原窗口大小' : '最大化';
      });
    }

    var closeBtn = win.querySelector('.w-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () {
        var titleEl = win.querySelector('.w-title');
        var title = titleEl ? titleEl.textContent.trim() : '窗口';
        win.classList.add('closed');

        var restore = document.createElement('button');
        restore.type = 'button';
        restore.className = 'restore-win';
        restore.textContent = '还原窗口 · ' + title;

        if (win.parentNode) {
          win.parentNode.insertBefore(restore, win.nextSibling);
        }
        restore.addEventListener('click', function () {
          if (restore.parentNode) restore.parentNode.removeChild(restore);
          win.classList.remove('closed');
        });
      });
    }
  });

  /* ---------- 滚动出现 ---------- */
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px -4% 0px' });
    reveals.forEach(function (item) { observer.observe(item); });
  } else {
    reveals.forEach(function (item) { item.classList.add('is-visible'); });
  }

  /* ---------- 返回顶部 ---------- */
  var toTop = document.getElementById('toTop');
  function updateToTop() {
    if (!toTop) return;
    toTop.classList.toggle('show', window.scrollY > 460);
  }
  window.addEventListener('scroll', updateToTop, { passive: true });
  updateToTop();
  if (toTop) {
    toTop.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  /* ---------- 筛选 ---------- */
  function bindFilter(chipSelector, cardSelector, emptyId, getTags) {
    var chips = Array.prototype.slice.call(document.querySelectorAll(chipSelector));
    var cards = Array.prototype.slice.call(document.querySelectorAll(cardSelector));
    var empty = document.getElementById(emptyId);
    if (!chips.length || !cards.length) return null;

    var active = 'all';
    var query = '';

    function apply() {
      var shown = 0;
      cards.forEach(function (card) {
        var tags = getTags(card);
        var text = (card.textContent || '').toLowerCase();
        var ok = (active === 'all' || tags.indexOf(active) !== -1) &&
          (!query || text.indexOf(query) !== -1);
        card.hidden = !ok;
        if (ok) shown += 1;
      });
      if (empty) empty.hidden = shown !== 0;
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (item) { item.classList.remove('active'); });
        chip.classList.add('active');
        active = chip.getAttribute('data-filter') || 'all';
        apply();
      });
    });

    return {
      setQuery: function (value) {
        query = (value || '').trim().toLowerCase();
        apply();
      }
    };
  }

  var postFilter = bindFilter(
    '#postFilters .filter-chip',
    '.post-card',
    'postEmpty',
    function (card) { return (card.getAttribute('data-tags') || '').split(/\s+/); }
  );

  var postSearch = document.getElementById('postSearch');
  if (postSearch && postFilter) {
    postSearch.addEventListener('input', function () { postFilter.setQuery(postSearch.value); });
  }

  bindFilter(
    '#workFilters .filter-chip',
    '.work-card',
    'workEmpty',
    function (card) { return (card.getAttribute('data-type') || '').split(/\s+/); }
  );

  /* ---------- 复制账号 ---------- */
  var copyBtn = document.getElementById('copyBili');
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        ok ? resolve() : reject(new Error('copy failed'));
      } catch (err) {
        document.body.removeChild(ta);
        reject(err);
      }
    });
  }

  if (copyBtn) {
    var originalLabel = copyBtn.textContent;
    copyBtn.addEventListener('click', function () {
      copyText('智宸叫HUG').then(function () {
        copyBtn.textContent = '已复制';
      }).catch(function () {
        copyBtn.textContent = '请手动复制';
      }).finally(function () {
        window.setTimeout(function () { copyBtn.textContent = originalLabel; }, 1800);
      });
    });
  }

  /* ---------- 文章数据 ---------- */
  var ARTICLES = {
    'zhiqiang': {
      title: '智谋疆场：把未来战场塞进一个 HTML',
      date: '2026-11-30',
      tag: '项目复盘',
      read: '8 分钟',
      cover: 'assets/img/zhiqiang-battle.png',
      body: [
        '<h2 id="section-1">先有战场，再有单位</h2>',
        '<p>《智谋疆场》最初只是想验证“单人指挥一场未来战争”能不能成立。我先做了那张被河道切开的城市地图，把桥梁和制高点摆好，再往上放兵种——因为地图上没有一个值得抢的位置，做什么单位都只是堆数字。</p>',
        '<ul>',
        '<li>战区司令：高消耗指挥单位，负责扩编与压制。</li>',
        '<li>突击步兵 / 装甲步兵 / 狙击手：三种基础地面单位。</li>',
        '<li>无人机、导弹车、机甲：后期决定性火力。</li>',
        '</ul>',
        '<p>截图里的 HUD、小地图和底部指令栏，都是围绕“看清战场、快速下达命令”来排的，不是单纯为了好看。</p>',
        '<h2 id="section-2">单文件交付的取舍</h2>',
        '<p>成品是一个接近 50 MB 的单 HTML 文件，图片和逻辑都内联。好处是发给别人双击就能玩，不需要装环境；坏处是改一行代码都要重新生成整包。</p>',
        '<pre class="code-block"><code>// 指令栏的核心思路\nfunction issueCommand(type, target) {\n  if (!canAfford(type)) return false;\n  spawnUnit(type, target);\n  updateHUD();\n  return true;\n}</code></pre>',
        '<p>所以我另外保留了一份源码版，正式发布版只给单文件。这样既能保证传播简单，也不会把自己锁死在生成物里。</p>',
        '<h2 id="section-3">现在的状态</h2>',
        '<p>菜单、军械库、兵书、设置和实战都已经串通，机甲驾驶视角也能正常进入战场。接下来主要是平衡数值和补更多单位反馈。</p>',
        '<div class="note">这个项目证明了一件事：浏览器里的策略游戏不用框架也能做得很完整，关键是先把信息层级想清楚。</div>'
      ].join('')
    },
    'green-earth': {
      title: '解码地球·智慧家园：参赛项目复盘',
      date: '2026-05-30',
      tag: '赛事',
      read: '6 分钟',
      cover: 'assets/img/competition-green.png',
      body: [
        '<h2 id="section-1">题目与切入点</h2>',
        '<p>这是全国青少年劳动技能与智能设计大赛的参赛项目。题目给了很大的空间，我把切入点压到一件很具体的事上：社区绿植的养护判断，能不能用代码和 AI 变得更准确。</p>',
        '<ul>',
        '<li>硬件：电脑、摄像头、环境检测传感器。</li>',
        '<li>软件：Python 3.9 + AI 数据分析工具。</li>',
        '<li>方法：社区绿植照片识别 + 环境数据交叉分析。</li>',
        '</ul>',
        '<p>比起做一个“大而全”的环保网站，我更想让评委看到一个能跑通的检测流程。</p>',
        '<h2 id="section-2">最后冲刺</h2>',
        '<p>海报、讲解词和演示脚本是最后两天补的。当时删掉了三个没跑稳的功能，只保留“拍照识别—数据对照—给出建议”这条主线。赛事演示最怕现场卡住，少一点比多一点安全。</p>',
        '<div class="note">海报上的那句话是我一直记住的：用科学方法守护绿色家园。技术只是工具，问题得是真的。</div>',
        '<h2 id="section-3">收获</h2>',
        '<p>这次真正练到的是把 AI 能力包装成一个普通人能理解的产品。下次参赛，我会更早准备演示脚本，而不是等代码写完再想怎么讲。</p>'
      ].join('')
    },
    'schoolwars': {
      title: 'SchoolWars：灰盒校园地图进度',
      date: '2026-09-15',
      tag: '开发日志',
      read: '5 分钟',
      cover: 'assets/img/school-topdown.png',
      body: [
        '<h2 id="section-1">地图先能跑起来</h2>',
        '<p>SchoolWars 的校园地图现在还是灰盒阶段：绿色地面、橙色路线块、白色分界线。看起来简陋，但它已经能回答最关键的问题——玩家从 A 点到 B 点要花多久，中途有没有可以阴人的位置。</p>',
        '<ul>',
        '<li>椭圆跑道与地下空间：验证高低差和绕后路线。</li>',
        '<li>俯视图：检查路线是否过于集中。</li>',
        '<li>侧视图：确认掩体高度是否挡得住视线。</li>',
        '</ul>',
        '<h2 id="section-2">下一步</h2>',
        '<p>先把物资点撒到几个高价值路口，再接 AI 巡逻。美术资源可以晚一点，但路线节奏必须现在定下来，否则后面换模型会牵一发动全身。</p>',
        '<h2 id="section-3">状态</h2>',
        '<p>项目仍在开发中。作品页里的截图就是当前真实进度，没有用概念图代替。</p>',
        '<div class="note">灰盒不是“没做完的借口”，它是把设计问题提前暴露出来的工具。</div>'
      ].join('')
    },
    'tools': {
      title: '两个小工具：音效板与图片屏蔽器',
      date: '2026-07-22',
      tag: '工具',
      read: '6 分钟',
      cover: 'assets/img/cover-soundboard.svg',
      body: [
        '<h2 id="section-1">音效板</h2>',
        '<p>一个用 PyQt6 写的桌面音效板：点击按钮播放自定义音效，可以拖拽标题栏移动窗口，可以最小化到系统托盘，配置写在本地 JSON 里。它解决的问题很私人——做视频或直播时，不想每次都去文件夹里翻音频。</p>',
        '<pre class="code-block"><code>可播放格式：mp3 / wav / ogg / flac / m4a\n配置位置：~/.soundboard/sounds.json\n启动：双击 启动音效板.bat</code></pre>',
        '<h2 id="section-2">图片屏蔽器</h2>',
        '<p>一个 Manifest V3 浏览器扩展，Ctrl+Shift+H 一键屏蔽所有网页图片。写它的原因是有些页面图片太多、太吵，我想保留文字和链接，把视觉噪音关掉。</p>',
        '<ul>',
        '<li>content script 在 document_start 注入。</li>',
        '<li>service worker 保存开关状态。</li>',
        '<li>点击工具栏图标也能切换。</li>',
        '</ul>',
        '<h2 id="section-3">共同点</h2>',
        '<p>两个工具都不上传任何数据，配置留在本地。它们很小，但每天都在用，这种“自己造的顺手工具”特别有成就感。</p>',
        '<div class="note">工具的价值不在于规模，而在于它是不是真的解决了你每天都会遇到的小麻烦。</div>'
      ].join('')
    },
    'noteos': {
      title: 'noteOS：把解谜写进一个 HTML',
      date: '2026-09-13',
      tag: '开发日志',
      read: '5 分钟',
      cover: 'assets/img/cover-noteos.svg',
      body: [
        '<h2 id="section-1">一个终端，一个世界</h2>',
        '<p>noteOS 是一个恐怖代码解谜游戏，主体就是一块黑底绿字的终端。玩家靠输入命令、阅读日志、追踪进程来推进剧情。它没有复杂画面，所有氛围都靠文字节奏和异常反馈堆出来。</p>',
        '<ul>',
        '<li>单文件 HTML，双击即可运行。</li>',
        '<li>命令解析与剧情状态分离。</li>',
        '<li>用“异常输出”制造压迫感，而不是跳脸。</li>',
        '</ul>',
        '<h2 id="section-2">为什么做成终端</h2>',
        '<p>终端天然适合恐怖解谜：玩家看到的每一行字都像是系统给他的反馈，而不是作者在讲故事。只要控制好延迟和错别字，冷冰冰的命令行也能有情绪。</p>',
        '<h2 id="section-3">当前状态</h2>',
        '<p>主流程已经能从头走到尾，还有一条隐藏线没接完。它属于半成品项目，但已经是一个可以玩的版本。</p>',
        '<div class="note">约束反而帮了创意：只有一块终端，就逼着我把每一次输出都写得有价值。</div>'
      ].join('')
    },
    'console': {
      title: '把这个站点做成一台“电脑”',
      date: '2026-12-01',
      tag: 'Web',
      read: '4 分钟',
      cover: 'assets/img/cover-myos.svg',
      body: [
        '<h2 id="section-1">为什么是窗口，不是卡片</h2>',
        '<p>我想要的不是一个“像 App 的网页”，而是一台能打开好几扇窗口的电脑。顶部是系统栏，左边是快捷方式，底部是任务栏，内容全部装进带标题栏的窗口里。</p>',
        '<ul>',
        '<li>标题栏上的最小化、最大化、关闭都真的能点。</li>',
        '<li>关闭窗口后会留下一个“还原窗口”入口，不会把内容弄丢。</li>',
        '<li>开始菜单里放的是常用页面和外站入口。</li>',
        '</ul>',
        '<h2 id="section-2">零依赖怎么做到</h2>',
        '<p>没有框架、没有 CDN、没有外部字体。图标是内联 SVG 和本地 SVG 文件，项目截图直接从 E 盘工程目录复制到 assets/img。</p>',
        '<pre class="code-block"><code>zc-console/\n├── index.html / posts.html / post.html\n├── about.html / works.html / social.html / 404.html\n└── assets/{css,js,img}</code></pre>',
        '<p>所有路径都是相对路径，双击本地文件能开，传到 GitHub Pages 子目录也能开。</p>',
        '<h2 id="section-3">交互细节</h2>',
        '<p>主题切换、时钟、筛选、文章参数切换、点赞和复制账号名全部用原生 JavaScript。任务栏时钟每秒更新，窗口按钮改的是真实的 class 状态。</p>',
        '<div class="note">一个站点像不像“真的”，很多时候不取决于视觉多炫，而取决于按钮按下去有没有反应。</div>'
      ].join('')
    }
  };

  function setText(selector, value) {
    document.querySelectorAll(selector).forEach(function (el) { el.textContent = value; });
  }

  if (document.body && document.body.getAttribute('data-page') === 'post') {
    var params = new URLSearchParams(location.search);
    var id = params.get('id') || 'zhiqiang';
    var article = ARTICLES[id] || ARTICLES['zhiqiang'];

    document.title = article.title + ' · ZC CONSOLE';
    setText('[data-post-title]', article.title);
    setText('[data-post-date]', article.date);
    setText('[data-post-tag]', article.tag);
    setText('[data-post-read]', article.read);

    var cover = document.querySelector('[data-post-cover]');
    if (cover) cover.setAttribute('src', article.cover);

    var body = document.querySelector('[data-post-body]');
    if (body) body.innerHTML = article.body;
  }

  /* ---------- 点赞：真实写入 likes.json ---------- */
  var likeBtn = document.getElementById('likeBtn');
  if (likeBtn) {
    var likeId = new URLSearchParams(location.search).get('id') || 'zhiqiang';
    var countEl = document.getElementById('likeCount');
    var statusEl = document.getElementById('likeStatus');
    var bindBtn = document.getElementById('likeBind');
    var exportBtn = document.getElementById('likeExport');
    var canWriteFiles = typeof window.showSaveFilePicker === 'function';
    var likeHandle = null;
    var likeData = null;
    var busy = false;

    function setStatus(text, isError) {
      if (!statusEl) return;
      statusEl.textContent = text;
      statusEl.classList.toggle('error', !!isError);
    }

    function emptyLikes() {
      return { version: 1, updated: null, items: {} };
    }

    function normalizeLikes(raw) {
      var data = raw && typeof raw === 'object' ? raw : emptyLikes();
      if (!data.items || typeof data.items !== 'object') data.items = {};
      Object.keys(data.items).forEach(function (key) {
        if (!Array.isArray(data.items[key])) data.items[key] = [];
      });
      if (!data.items[likeId]) data.items[likeId] = [];
      return data;
    }

    function clientId() {
      var id = safeGet('zc-console-client-id');
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : ('c-' + Date.now() + '-' + Math.random().toString(16).slice(2));
        safeSet('zc-console-client-id', id);
      }
      return id;
    }

    function openDb() {
      return new Promise(function (resolve, reject) {
        if (!window.indexedDB) { reject(new Error('no indexedDB')); return; }
        var req = indexedDB.open('zc-console-files', 1);
        req.onupgradeneeded = function () {
          var db = req.result;
          if (!db.objectStoreNames.contains('handles')) db.createObjectStore('handles');
        };
        req.onsuccess = function () { resolve(req.result); };
        req.onerror = function () { reject(req.error); };
      });
    }

    function getHandle() {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction('handles', 'readonly');
          var req = tx.objectStore('handles').get('likes');
          req.onsuccess = function () { resolve(req.result || null); };
          req.onerror = function () { reject(req.error); };
        });
      }).catch(function () { return null; });
    }

    function saveHandle(handle) {
      return openDb().then(function (db) {
        return new Promise(function (resolve, reject) {
          var tx = db.transaction('handles', 'readwrite');
          tx.objectStore('handles').put(handle, 'likes');
          tx.oncomplete = function () { resolve(); };
          tx.onerror = function () { reject(tx.error); };
        });
      });
    }

    function readFile(handle) {
      return handle.getFile().then(function (file) { return file.text(); })
        .then(function (text) {
          try { return normalizeLikes(JSON.parse(text)); }
          catch (e) { return emptyLikes(); }
        });
    }

    function writeFile(handle, data) {
      data.updated = new Date().toISOString();
      return handle.createWritable().then(function (writable) {
        return writable.write(JSON.stringify(data, null, 2) + '\n').then(function () {
          return writable.close();
        });
      });
    }

    function renderLike() {
      var records = likeData && likeData.items && likeData.items[likeId]
        ? likeData.items[likeId] : [];
      var liked = records.indexOf(clientId()) !== -1;
      if (countEl) countEl.textContent = String(records.length);
      likeBtn.classList.toggle('liked', liked);
      likeBtn.setAttribute('aria-pressed', String(liked));
    }

    function bindFile() {
      if (!canWriteFiles) {
        setStatus('浏览器不支持直接写文件，可点“导出记录”手动保存。', true);
        return Promise.reject(new Error('unsupported'));
      }
      return window.showSaveFilePicker({
        suggestedName: 'likes.json',
        types: [{ description: 'JSON 记录文件', accept: { 'application/json': ['.json'] } }]
      }).then(function (handle) {
        likeHandle = handle;
        return saveHandle(handle).catch(function () { return null; });
      }).then(function () {
        return readFile(likeHandle);
      }).then(function (data) {
        likeData = data;
        renderLike();
        setStatus('已绑定 likes.json · 记录从文件读取');
      });
    }

    function ensureReady() {
      if (likeHandle) return Promise.resolve(true);
      return getHandle().then(function (handle) {
        if (!handle) return false;
        likeHandle = handle;
        return true;
      });
    }

    function load() {
      if (!canWriteFiles) {
        likeData = normalizeLikes(null);
        renderLike();
        setStatus('浏览器不支持文件写入 · 计数 0，不显示假赞', true);
        return;
      }
      ensureReady().then(function (ready) {
        if (!ready) {
          likeData = normalizeLikes(null);
          renderLike();
          setStatus('未绑定 likes.json · 首次点赞会让你选择文件');
          return;
        }
        if (likeHandle.queryPermission) {
          return likeHandle.queryPermission({ mode: 'readwrite' }).then(function (perm) {
            if (perm === 'granted') {
              return readFile(likeHandle).then(function (data) {
                likeData = data;
                renderLike();
                setStatus('已从 likes.json 读取真实记录');
              });
            }
            setStatus('文件权限未开启 · 点“重新绑定”授权');
          });
        }
        return readFile(likeHandle).then(function (data) {
          likeData = data;
          renderLike();
          setStatus('已从 likes.json 读取真实记录');
        });
      }).catch(function () {
        likeData = normalizeLikes(null);
        renderLike();
        setStatus('读取失败 · 点“重新绑定”选择 likes.json', true);
      });
    }

    likeBtn.addEventListener('click', function () {
      if (busy) return;
      busy = true;
      likeBtn.disabled = true;
      ensureReady().then(function (ready) {
        if (!ready) return bindFile();
        return null;
      }).then(function () {
        if (!likeHandle) return null;
        if (likeHandle.requestPermission) {
          return likeHandle.requestPermission({ mode: 'readwrite' }).then(function (perm) {
            if (perm !== 'granted') throw new Error('permission denied');
          });
        }
        return null;
      }).then(function () {
        if (!likeHandle) return;
        return readFile(likeHandle).then(function (data) {
          likeData = data;
          var records = likeData.items[likeId];
          var me = clientId();
          var at = records.indexOf(me);
          if (at === -1) records.push(me); else records.splice(at, 1);
          return writeFile(likeHandle, likeData).then(function () {
            renderLike();
            setStatus('已写入 likes.json · ' + new Date().toLocaleTimeString());
          });
        });
      }).catch(function (err) {
        setStatus('写入失败：' + (err && err.message ? err.message : '未知错误'), true);
      }).finally(function () {
        busy = false;
        likeBtn.disabled = false;
      });
    });

    if (bindBtn) bindBtn.addEventListener('click', function () {
      bindFile().catch(function (err) {
        setStatus('绑定失败：' + (err && err.message ? err.message : '取消或不支持'), true);
      });
    });

    if (exportBtn) exportBtn.addEventListener('click', function () {
      var payload = JSON.stringify(likeData || normalizeLikes(null), null, 2) + '\n';
      var blob = new Blob([payload], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'likes.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      setStatus('已导出 likes.json');
    });

    load();
  }
})();
