/* NovaOS · 网页 Linux 桌面 — 核心逻辑
 * 默认模式:v86 里真正运行的 TinyCore X11 桌面,全屏显示。
 * 快速模式:?mode=fast 时进入 Buildroot 终端 + 网页外壳。所有运算在本地浏览器完成。
 */
"use strict";
(function () {
  const $ = (id) => document.getElementById(id);
  const el = {
    bootScreen: $("boot-screen"),
    kernelLog: $("kernel-log"),
    stageKernel: $("boot-stage-kernel"),
    stageLogo: $("boot-stage-logo"),
    stageAuthor: $("boot-stage-author"),
    bootAscii: $("boot-ascii"),
    bootPowered: $("boot-powered"),
    bootHint: $("boot-hint"),
    realScreen: $("real-screen"),
    desktop: $("desktop"),
    dock: $("dock"),
    desktopIcons: $("desktop-icons"),
    windows: $("windows"),
    powerMenu: $("power-menu"),
    activities: $("activities"),
    actApps: $("act-apps"),
    actSearch: $("act-search-input"),
    btnActivities: $("btn-activities"),
    btnPowerMenu: $("btn-power-menu"),
    novaTools: $("nova-tools"),
    tbClock: $("tb-clock"),
    tbDate: $("tb-date"),
    tbNet: $("tb-net"),
    toast: $("toast"),
    bootDl: $("boot-dl"),
    bootDlFill: $("boot-dl-fill"),
    bootDlText: $("boot-dl-text"),
    globalBusy: $("global-busy"),
    globalBusyTitle: $("global-busy-title"),
    globalBusyDetail: $("global-busy-detail"),
  };

  // ---------- 版本标识(与 index.html 的 meta novaos-version 保持一致) ----------
  const NOVA_VERSION = "16.2-blog-r2";
  const NOVA_BUILD = "2026-12-05";

  // ---------- 状态 ----------
  const REAL_DESKTOP = new URLSearchParams(location.search).get("mode") !== "fast";
  const STATE = { OFF: "off", STARTING: "starting", ON: "on", SAVING: "saving" };
  let state = STATE.OFF;
  let emulator = null;
  let saving = false;
  let netReady = false;
  let toastTimer = null;
  let zTop = 100;
  let lastBootPct = -1;
  const openWins = {}; // appId -> window element

  const SAVE_LIMIT = 200 * 1024 * 1024;
  const DB_NAME = "web-linux-saves";
  const STORE = "states";
  const SAVE_KEY = "last";      // 手动存档
  const FAST_KEY = "fastboot16";  // 自动快照(快速启动用)

  function fmtSize(b){ if(b<1024)return b+" B"; if(b<1048576)return (b/1024).toFixed(1)+" KB"; return (b/1048576).toFixed(1)+" MB"; }
  function toast(msg,kind){ clearTimeout(toastTimer); el.toast.textContent=msg; el.toast.className="toast"+(kind?" "+kind:""); el.toast.hidden=false; toastTimer=setTimeout(()=>el.toast.hidden=true,3200); }
  // 往内核日志追加一行(绿色终端奇观)
  function klog(text,cls){
    if(!el.kernelLog)return;
    const line=document.createElement("div");
    line.className="kl-line"+(cls?" "+cls:"");
    line.textContent=text;
    el.kernelLog.appendChild(line);
    // 只保留最近 24 行,避免刷出屏幕
    while(el.kernelLog.children.length>24)el.kernelLog.removeChild(el.kernelLog.firstChild);
  }
  const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));

  // ---------- 镜像下载进度条(开机屏内,真桌面模式始终可用) ----------
  function showBootDl(){ if(el.bootDl)el.bootDl.hidden=false; }
  function setBootDl(loaded,total){
    if(!el.bootDl||!el.bootDlFill)return;
    const pct=total>0?Math.min(100,Math.round(loaded/total*100)):0;
    el.bootDlFill.style.width=pct+"%";
    el.bootDl.setAttribute("aria-valuenow",String(pct));
    if(el.bootDlText)el.bootDlText.textContent="正在下载系统镜像 … "+pct+"% ("+fmtSize(loaded)+" / "+fmtSize(total)+")";
  }
  function hideBootDl(){ if(el.bootDl)el.bootDl.hidden=true; }

  // ---------- 全局存档提示层 ----------
  function showBusy(title,detail){
    if(!el.globalBusy)return;
    if(title&&el.globalBusyTitle)el.globalBusyTitle.textContent=title;
    if(detail&&el.globalBusyDetail)el.globalBusyDetail.textContent=detail;
    el.globalBusy.hidden=false;
  }
  function hideBusy(){ if(el.globalBusy)el.globalBusy.hidden=true; }
  // ASCII 艺术 NOVAOS(文字拼成)
  const NOVA_ASCII=[
    "  ███╗   ██╗ ██████╗ ██╗   ██╗  █████╗  ██████╗ ███████╗",
    "  ████╗  ██║██╔═══██╗██║   ██║ ██╔══██╗██╔═══██╗██╔════╝",
    "  ██╔██╗ ██║██║   ██║██║   ██║ ███████║██║   ██║███████╗",
    "  ██║╚██╗██║██║   ██║╚██╗ ██╔╝ ██╔══██║██║   ██║╚════██║",
    "  ██║ ╚████║╚██████╔╝ ╚████╔╝  ██║  ██║╚██████╔╝███████║",
    "  ╚═╝  ╚═══╝ ╚═════╝   ╚═══╝   ╚═╝  ╚═╝ ╚═════╝ ╚══════╝"
  ].join("\n");

  // ---------- 网络状态 ----------
  function setNet(ready){
    netReady=ready;
    el.tbNet.classList.toggle("on",ready);
    const led=$("led-net"); if(led)led.classList.toggle("on",ready);
    const badge=$("net-badge"); if(badge){badge.textContent=ready?"已联网":"未连接";badge.classList.toggle("ready",ready);}
  }

  // ---------- 屏幕缩放 ----------
  function fitScreen(){
    const textDiv=$("screen-text"), canvas=$("screen-canvas");
    if(!textDiv)return;
    const sc=$("screen-container"); if(!sc)return;
    const cw=sc.clientWidth,ch=sc.clientHeight;
    const target=canvas&&canvas.style.display!=="none"?canvas:textDiv;
    const tw=target.scrollWidth||target.clientWidth||640,th=target.scrollHeight||target.clientHeight||400;
    if(!tw||!th||!cw||!ch)return;
    const scale=Math.min(cw/tw,ch/th)*0.98;
    const s="scale("+scale+")";
    textDiv.style.transformOrigin=canvas.style.transformOrigin="center center";
    textDiv.style.transform=s;canvas.style.transform=s;
  }
  window.addEventListener("resize",fitScreen);
  setInterval(()=>{ if(state===STATE.ON)fitScreen(); },1200);

  // ---------- IndexedDB 存档 ----------
  function openDB(){return new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{const db=r.result;if(!db.objectStoreNames.contains(STORE))db.createObjectStore(STORE);};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
  async function getSaveMeta(key){key=key||SAVE_KEY;try{const db=await openDB();return await new Promise(r=>{const q=db.transaction(STORE,"readonly").objectStore(STORE).get(key);q.onsuccess=()=>{const v=q.result;r(v?{size:v.size||0,time:v.time||null}:null);};q.onerror=()=>r(null);});}catch(e){return null;}}
  async function writeSave(buf,key){const db=await openDB();const rec={data:buf,time:Date.now(),size:buf.byteLength};return new Promise((res,rej)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(rec,key||SAVE_KEY);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}
  async function readSave(key){const db=await openDB();return new Promise((res,rej)=>{const q=db.transaction(STORE,"readonly").objectStore(STORE).get(key||SAVE_KEY);q.onsuccess=()=>res(q.result?q.result.data:null);q.onerror=()=>rej(q.error);});}
  async function deleteSave(key){const db=await openDB();return new Promise((res,rej)=>{const tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(key||SAVE_KEY);tx.oncomplete=res;tx.onerror=()=>rej(tx.error);});}

  // ---------- 模拟器 ----------
  function buildEmulator(initialStateBuffer){
    const opts={
      wasm_path:"js/v86.wasm",
      vga_memory_size:8*1024*1024,
      bios:{url:"bios/seabios.bin"},
      vga_bios:{url:"bios/vgabios.bin"},
      autostart:true,
      disable_speaker:true,
    };
    if(REAL_DESKTOP){
      // 默认:真正跑在 v86 里的 TinyCore X11 桌面,NE2000 网卡走浏览器 fetch 后端
      opts.memory_size=256*1024*1024;
      opts.screen_container=el.realScreen;
      opts.cdrom={url:"images/TinyCore16-nova.iso",async:false};
      opts.net_device={type:"ne2k",relay_url:"wisps://wisp.mercurywork.shop/"};
    }else{
      // 快速模式:Buildroot 终端 + 网页外壳
      opts.memory_size=64*1024*1024;
      opts.screen_container=$("screen-container");
      opts.bzimage={url:"images/buildroot-bzimage68.bin"};
      opts.cmdline="tsc=reliable mitigations=off random.trust_cpu=on quiet";
      opts.net_device={type:"virtio",relay_url:"fetch"};
    }
    if(initialStateBuffer)opts.initial_state={buffer:initialStateBuffer};
    const emu=new V86(opts);
    window.__emu=emu;
    let started=false;
    let xiv=null;
    let xTimeout=null;
    emu.add_listener("download-progress",p=>{
      const pct=Math.round(((p.loaded||0)/(p.total||1))*100);
      setBootDl(p.loaded||0,p.total||0);
      if(pct!==lastBootPct){lastBootPct=pct;klog("[boot] loading system image ... "+pct+"% ("+fmtSize(p.loaded||0)+" / "+fmtSize(p.total||1)+")");}
    });
    emu.add_listener("download-error",e=>{
      const name=(e&&e.file)||"system image";
      hideBootDl();
      klog("[boot] FAILED to load "+name+" — 请确认通过 http:// 打开,而不是 file://","err");
      showFileHelp();
    });
    emu.add_listener("emulator-loaded",()=>{if(!started)klog("[boot] virtual hardware initialized, starting CPU ...","ok");});
    function onStarted(){
      if(started)return;started=true;
      hideLoading();
      hideBootDl();
      const led=$("led-power");if(led)led.classList.add("on");
      if(!REAL_DESKTOP){
        setStatus(STATE.ON);
        blinkHdd();
        setTimeout(()=>{fitScreen();const sc=$("screen-container");if(sc)sc.focus();},300);
        if(!initialStateBuffer){
          setTimeout(()=>sendCmd("clear",false),2500);
          setTimeout(()=>sendRaw("ip link set eth0 up\nudhcpc -i eth0 -n -q\n"),3000);
          setTimeout(()=>sendCmd("clear",false),5600);
          setTimeout(()=>{setNet(true);toast("系统就绪,已联网 · 点终端窗口就能打字","ok");},5900);
        }else{
          setTimeout(()=>{setNet(true);toast("已从存档恢复","ok");},1500);
        }
        return;
      }
      // 真 X11:等虚拟 VGA 进入图形模式(canvas 出现)才算真正进桌面
      klog("[boot] X11 session is starting inside the virtual machine ...","ok");
      try{emu.mouse_set_enabled(true);emu.keyboard_set_enabled(true);}catch(e){}
      // 点击画面 → 锁定鼠标指针(Pointer Lock),相对移动不会撞到浏览器边缘;Esc 释放
      if(!el.realScreen.dataset.lockWired){
        el.realScreen.dataset.lockWired="1";
        el.realScreen.addEventListener("click",()=>{
          if(!emulator||document.pointerLockElement)return;
          Promise.resolve(emulator.lock_mouse&&emulator.lock_mouse()).then(()=>{
            toast("鼠标已锁定 · 按 Esc 释放","ok");
          }).catch(()=>{});
        });
        document.addEventListener("pointerlockchange",()=>{
          el.realScreen.classList.toggle("locked",!!document.pointerLockElement);
        });
      }
      xiv=setInterval(()=>{
        const c=el.realScreen.querySelector("canvas");
        if(c&&c.width>=640&&c.height>=480){
          clearInterval(xiv);clearTimeout(xTimeout);
          setStatus(STATE.ON);setNet(true);blinkHdd();
          klog("[boot] X11 framebuffer ready · "+c.width+"x"+c.height,"ok");
          el.realScreen.tabIndex=0;
          setTimeout(()=>el.realScreen.focus(),200);
          toast("点击屏幕可锁定鼠标(按 Esc 释放)","ok");
          // 后台自动保存一份快照,下次打开走快速启动
          if(!initialStateBuffer)setTimeout(autoSnapshot,9000);
        }
      },500);
      xTimeout=setTimeout(()=>{
        clearInterval(xiv);
        hideBootDl();
        setStatus(STATE.ON);setNet(true);
        klog("[boot] display timeout, entering desktop anyway");
      },420000);
    }
    emu.add_listener("emulator-started",onStarted);
    emu.add_listener("emulator-ready",onStarted);
    emu.add_listener("emulator-stopped",()=>{if(xiv)clearInterval(xiv);if(xTimeout)clearTimeout(xTimeout);if(state!==STATE.OFF){setStatus(STATE.OFF);}});
    emu.add_listener("ide-read-start",blinkHdd);
    emu.add_listener("ide-write-start",blinkHdd);
    return emu;
  }
  function blinkHdd(){const l=$("led-hdd");if(!l)return;l.classList.add("on");clearTimeout(blinkHdd._t);blinkHdd._t=setTimeout(()=>l.classList.remove("on"),120);}
  // 后台静默快照:不弹窗、不挡界面,存到 FAST_KEY 供下次快速启动
  async function autoSnapshot(){
    if(!emulator||saving)return;
    try{
      const buf=await emulator.save_state();
      if(buf.byteLength<=SAVE_LIMIT){
        await writeSave(buf,FAST_KEY);
        klog("[boot] quick-boot snapshot cached ("+fmtSize(buf.byteLength)+")","ok");
      }
    }catch(e){/* 快照失败不影响使用,下次完整开机再试 */}
  }
  function setStatus(s){state=s;}
  function showLoading(title,detail,pct){const o=$("loading-overlay");if(!o)return;o.hidden=false;if(title)$("loading-title").textContent=title;if(detail)$("loading-detail").textContent=detail;if(pct!=null)$("progress-bar").style.width=pct+"%";}
  function hideLoading(){const o=$("loading-overlay");if(o)o.hidden=true;}

  // ---------- 键盘输入(关键:用扫描码发真 Enter) ----------
  function sendRaw(text){ if(!emulator)return; try{emulator.keyboard_send_text(text);}catch(e){} }
  function enter(){ if(!emulator)return; try{emulator.keyboard_send_scancodes([28,156]);}catch(e){} }
  function sendCmd(cmd,notify){
    if(state!==STATE.ON||!emulator){toast("请先开机","err");return;}
    sendRaw(cmd); setTimeout(enter,120);
    const sc=$("screen-container");if(sc)sc.focus();
    if(notify!==false)toast("已输入: "+cmd);
  }

  async function powerOn(useSave,key){
    setStatus(STATE.STARTING);
    showLoading("正在启动…","初始化虚拟硬件",6);
    let saveBuf=null;
    if(useSave){try{saveBuf=await readSave(key);if(!saveBuf)toast("没有可用存档,改为全新开机","err");}catch(e){saveBuf=null;}}
    if(saveBuf&&key===FAST_KEY)klog("[boot] restoring quick-boot snapshot from local cache ...","ok");
    if(emulator){try{emulator.stop();}catch(e){}emulator=null;el.realScreen.innerHTML="";}
    setNet(false);
    try{ emulator=buildEmulator(saveBuf); }
    catch(e){console.error(e);setStatus(STATE.OFF);hideLoading();toast("启动失败: "+(e.message||"未知错误"),"err"); }
  }
  function shutdown(){
    if(!emulator)return;
    try{emulator.stop();}catch(e){}
    emulator=null;setNet(false);setStatus(STATE.OFF);
    if(REAL_DESKTOP&&el.realScreen)el.realScreen.innerHTML="";
    const l=$("led-power");if(l)l.classList.remove("on");
    toast("已关机");
  }
  function restart(){const wasOn=state===STATE.ON;shutdown();if(wasOn)setTimeout(()=>powerOn(false),300);}
  async function saveCurrent(){
    if(!emulator||saving)return;saving=true;setStatus(STATE.SAVING);
    showLoading("正在保存存档…","打包整机状态",30);
    showBusy("正在保存存档…","打包整机状态");
    try{
      const buf=await emulator.save_state();
      if(buf.byteLength>SAVE_LIMIT){toast("状态太大("+fmtSize(buf.byteLength)+"),超过上限","err");hideLoading();hideBusy();setStatus(STATE.ON);saving=false;return;}
      showLoading("正在保存存档…","写入本机缓存",80);
      showBusy("正在保存存档…","写入本机缓存");
      await writeSave(buf);await refreshSaveUI();await updateSavePanel();hideLoading();hideBusy();setStatus(STATE.ON);
      toast("存档已保存 · "+fmtSize(buf.byteLength),"ok");
    }catch(e){console.error(e);hideLoading();hideBusy();setStatus(STATE.ON);toast("保存失败: "+e.message,"err");}
    finally{saving=false;}
  }
  async function loadSave(){const meta=await getSaveMeta();if(!meta||!meta.size){toast("没有存档","err");return;}await powerOn(true);}
  async function removeSave(){await deleteSave();await refreshSaveUI();await updateSavePanel();toast("存档已删除");}
  async function refreshSaveUI(){await getSaveMeta();}

  // ---------- 联网应用 ----------
  const NET_APPS={
    zen:{label:"每日名言",cmd:"wget -q -O - http://api.github.com/zen"},
    joke:{label:"随机笑话",cmd:"wget -q -O - http://api.chucknorris.io/jokes/random"},
    weather:{label:"实时天气",cmd:"wget -q -O - 'http://api.open-meteo.com/v1/forecast?latitude=39.9&longitude=116.4&current_weather=true'"},
    ip:{label:"我的公网IP",cmd:"wget -q -O - http://httpbin.org/ip"},
    repo:{label:"GitHub项目",cmd:"wget -q -O - http://api.github.com/repos/copy/v86 | head -c 600"},
    dog:{label:"随机小狗",cmd:"wget -q -O - http://dog.ceo/api/breeds/image/random"},
    todo:{label:"待办示例",cmd:"wget -q -O - http://jsonplaceholder.typicode.com/todos/1"},
  };
  function runNet(key){
    if(key==="nethelp"){openApp("help");return;}
    if(state!==STATE.ON){toast("请先开机","err");return;}
    if(!netReady){toast("网络还在连接中,稍等两秒","err");return;}
    const a=NET_APPS[key];if(!a)return;
    openApp("terminal");
    setTimeout(()=>sendCmd("clear; echo '>> "+a.label+" (来自互联网)'; echo; "+a.cmd+"; echo",false),250);
  }

  // ---------- 应用注册表 ----------
  const APPS={
    web:{name:"浏览器",icon:"🧭",win:920,hei:640,x:120,y:50,build:buildWeb},
    terminal:{name:"终端",icon:">_",win:680,hei:480,x:130,y:70,build:buildTerminal},
    notes:{name:"记事本",icon:"📝",win:560,hei:480,x:170,y:80,build:buildNotes},
    calc:{name:"计算器",icon:"🧮",win:300,hei:420,x:260,y:90,build:buildCalc},
    paint:{name:"画板",icon:"🎨",win:720,hei:560,x:150,y:60,build:buildPaint},
    snake:{name:"贪吃蛇",icon:"🐍",win:420,hei:520,x:240,y:70,build:buildSnake},
    files:{name:"文件管理器",icon:"📁",win:520,hei:420,x:200,y:100,build:buildFiles},
    browser:{name:"联网应用",icon:"🌐",win:560,hei:460,x:180,y:90,build:buildBrowser},
    help:{name:"使用指南",icon:"?",win:640,hei:500,x:220,y:80,build:buildHelp},
    monitor:{name:"系统监视器",icon:"📊",win:520,hei:420,x:240,y:120,build:buildMonitor},
    save:{name:"存档管理",icon:"💾",win:480,hei:360,x:260,y:140,build:buildSave},
    about:{name:"关于本机",icon:"ⓘ",win:480,hei:400,x:280,y:100,build:buildAbout},
  };
  // 真 X11 模式:Dock 放主机应用(Linux 桌面在底层,应用悬浮在上面)
  // 快速模式:保留原来的 Buildroot 终端套件
  const DOCK_APPS = REAL_DESKTOP
    ? ["web","notes","calc","paint","snake","save","help","about"]
    : ["terminal","files","browser","help","monitor","save","about"];
  const DESKTOP_APPS = REAL_DESKTOP ? [] : ["help","browser","files","save"];

  function buildTerminal(body){
    body.innerHTML=$("tpl-terminal").innerHTML;
    fitScreen();
    body.querySelectorAll("[data-cmd]").forEach(b=>b.addEventListener("click",()=>sendCmd(b.dataset.cmd)));
  }
  // ---------- 浏览器 ----------
  function buildWeb(body){
    body.innerHTML=`<div class="web-app">
      <div class="web-bar">
        <button class="web-btn" data-act="home" title="起始页">⌂</button>
        <button class="web-btn" data-act="reload" title="刷新">⟳</button>
        <input class="web-url" type="text" spellcheck="false" placeholder="输入网址回车打开 · 输入关键词回车用必应搜索">
        <button class="web-btn web-go" title="打开">→</button>
        <button class="web-btn" data-act="newtab" title="在新标签页打开当前网址">↗</button>
      </div>
      <div class="web-marks">
        <button class="mark-chip" data-url="https://www.openstreetmap.org/export/embed.html?bbox=116.2,39.8,116.6,40.05&layer=mapnik">北京地图</button>
        <button class="mark-chip" data-url="https://open-meteo.com/">实时天气</button>
        <button class="mark-chip" data-url="https://example.com/">Example</button>
        <button class="mark-chip" data-newtab="https://www.bing.com/search?q=NovaOS">必应搜索 ↗</button>
        <button class="mark-chip" data-newtab="https://www.bilibili.com/">B站 ↗</button>
        <button class="mark-chip" data-newtab="https://www.baidu.com/">百度 ↗</button>
      </div>
      <div class="web-home">
        <div class="wh-logo">🧭</div>
        <div class="wh-title">NovaOS 浏览器</div>
        <div class="wh-tip">在地址栏输入网址回车访问;输入文字回车则用必应搜索(新标签页)</div>
        <div class="wh-cards">
          <button class="wh-card" data-url="https://www.openstreetmap.org/export/embed.html?bbox=116.2,39.8,116.6,40.05&layer=mapnik"><span>🗺️</span>北京地图</button>
          <button class="wh-card" data-url="https://open-meteo.com/"><span>🌤️</span>实时天气</button>
          <button class="wh-card" data-newtab="https://www.bilibili.com/"><span>📺</span>B站 ↗</button>
          <button class="wh-card" data-newtab="https://www.bing.com/"><span>🔍</span>必应 ↗</button>
        </div>
        <div class="wh-note">B站、百度、必应等网站禁止被嵌入框架,点它们会用新标签页打开;其余地址栏输入即可逛。</div>
      </div>
      <iframe class="web-frame" style="display:none" referrerpolicy="no-referrer"></iframe>
      <div class="web-note">如果页面空白,说明该网站拒绝被嵌入 —— 点 ↗ 用新标签页打开。</div>
    </div>`;
    const url=body.querySelector(".web-url"),frame=body.querySelector(".web-frame"),
          home=body.querySelector(".web-home");
    function showHome(){home.style.display="flex";frame.style.display="none";frame.src="about:blank";url.value="";}
    function go(u){
      u=(u||"").trim();
      if(!u){showHome();return;}
      if(!/^https?:\/\//i.test(u)){
        if(/^[\w-]+(\.[\w-]+)+/.test(u))u="https://"+u;
        else{window.open("https://www.bing.com/search?q="+encodeURIComponent(u),"_blank");return;}
      }
      home.style.display="none";frame.style.display="block";
      try{frame.src=u;}catch(e){}
      url.value=u;
    }
    body.querySelector(".web-go").addEventListener("click",()=>go(url.value));
    url.addEventListener("keydown",e=>{if(e.key==="Enter")go(url.value);});
    body.querySelectorAll("[data-act]").forEach(b=>b.addEventListener("click",()=>{
      const a=b.dataset.act;
      if(a==="home")showHome();
      else if(a==="reload"){const s=frame.src;if(s&&s!=="about:blank")frame.src=s;}
      else if(a==="newtab"){if(url.value)window.open(url.value,"_blank");}
    }));
    body.querySelectorAll(".mark-chip,.wh-card").forEach(b=>b.addEventListener("click",()=>{
      if(b.dataset.newtab){window.open(b.dataset.newtab,"_blank");return;}
      go(b.dataset.url);
    }));
    showHome();
  }
  // ---------- 记事本 ----------
  function buildNotes(body){
    const KEY="novaos-notes";
    body.innerHTML=`<div class="notes-app">
      <div class="notes-bar">
        <span class="notes-status">自动保存到本机</span>
        <button class="btn notes-clear">清空</button>
      </div>
      <textarea class="notes-area" placeholder="想写什么就写什么…关闭窗口、重启电脑都不会丢。"></textarea>
    </div>`;
    const area=body.querySelector(".notes-area"),st=body.querySelector(".notes-status");
    try{area.value=localStorage.getItem(KEY)||"";}catch(e){}
    let nt=null;
    area.addEventListener("input",()=>{
      st.textContent="正在保存…";
      clearTimeout(nt);
      nt=setTimeout(()=>{
        try{localStorage.setItem(KEY,area.value);}catch(e){}
        st.textContent="已保存 · "+new Date().toLocaleTimeString("zh-CN",{hour12:false});
      },400);
    });
    body.querySelector(".notes-clear").addEventListener("click",()=>{area.value="";try{localStorage.removeItem(KEY);}catch(e){}st.textContent="已清空";});
  }
  // ---------- 计算器 ----------
  function buildCalc(body){
    body.innerHTML=`<div class="calc-app">
      <div class="calc-disp" id="calc-disp">0</div>
      <div class="calc-grid">
        ${["C","←","%","÷","7","8","9","×","4","5","6","−","1","2","3","+","0",".","⌫","="].map(k=>`<button class="calc-btn${k==="="?' calc-eq':""}" data-k="${k}">${k}</button>`).join("")}
      </div>
    </div>`;
    const disp=body.querySelector(".calc-disp");
    let expr="";
    function show(){disp.textContent=expr||"0";}
    function calc(){
      try{
        const js=expr.replace(/÷/g,"/").replace(/×/g,"*").replace(/−/g,"-").replace(/%/g,"/100");
        if(!/^[-+*/(). 0-9]*$/.test(js))return "?";
        const v=Function('"use strict";return('+js+')')();
        return (typeof v==="number"&&isFinite(v))?String(Math.round(v*1e10)/1e10):"?";
      }catch(e){return"?";}
    }
    body.querySelectorAll(".calc-btn").forEach(b=>b.addEventListener("click",()=>{
      const k=b.dataset.k;
      if(k==="C")expr="";
      else if(k==="←")expr=expr.slice(0,-1);
      else if(k==="⌫")expr=expr.slice(0,-1);
      else if(k==="=")expr=calc();
      else expr+=k;
      show();
    }));
  }
  // ---------- 画板 ----------
  function buildPaint(body){
    body.innerHTML=`<div class="paint-app">
      <div class="paint-tools">
        <span class="swatch on" data-c="#2d7ff9" style="background:#2d7ff9"></span>
        <span class="swatch" data-c="#e5484d" style="background:#e5484d"></span>
        <span class="swatch" data-c="#30a46c" style="background:#30a46c"></span>
        <span class="swatch" data-c="#f5a623" style="background:#f5a623"></span>
        <span class="swatch" data-c="#8e4ec6" style="background:#8e4ec6"></span>
        <span class="swatch" data-c="#1c2530" style="background:#1c2530"></span>
        <input class="paint-size" type="range" min="1" max="30" value="4" title="笔刷大小">
        <button class="btn paint-eraser">橡皮</button>
        <button class="btn paint-clear">清空</button>
        <button class="btn btn-primary paint-save">保存 PNG</button>
      </div>
      <canvas class="paint-canvas" width="1000" height="640"></canvas>
    </div>`;
    const cv=body.querySelector(".paint-canvas"),ctx=cv.getContext("2d");
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cv.width,cv.height);
    let color="#2d7ff9",size=4,drawing=false,last=null;
    body.querySelectorAll(".swatch").forEach(s=>s.addEventListener("click",()=>{
      body.querySelectorAll(".swatch").forEach(x=>x.classList.remove("on"));
      s.classList.add("on");color=s.dataset.c;
    }));
    body.querySelector(".paint-size").addEventListener("input",e=>size=+e.target.value);
    body.querySelector(".paint-eraser").addEventListener("click",()=>{color="#ffffff";body.querySelectorAll(".swatch").forEach(x=>x.classList.remove("on"));});
    body.querySelector(".paint-clear").addEventListener("click",()=>{ctx.fillStyle="#ffffff";ctx.fillRect(0,0,cv.width,cv.height);});
    body.querySelector(".paint-save").addEventListener("click",()=>{
      const a=document.createElement("a");
      a.download="novaos-painting.png";a.href=cv.toDataURL("image/png");a.click();
    });
    function pos(e){const r=cv.getBoundingClientRect();return{x:(e.clientX-r.left)*cv.width/r.width,y:(e.clientY-r.top)*cv.height/r.height};}
    cv.addEventListener("pointerdown",e=>{drawing=true;last=pos(e);cv.setPointerCapture(e.pointerId);});
    cv.addEventListener("pointermove",e=>{
      if(!drawing)return;
      const p=pos(e);
      ctx.strokeStyle=color;ctx.lineWidth=size;ctx.lineCap="round";ctx.lineJoin="round";
      ctx.beginPath();ctx.moveTo(last.x,last.y);ctx.lineTo(p.x,p.y);ctx.stroke();
      last=p;
    });
    ["pointerup","pointercancel","pointerleave"].forEach(ev=>cv.addEventListener(ev,()=>{drawing=false;}));
  }
  // ---------- 贪吃蛇 ----------
  function buildSnake(body){
    body.innerHTML=`<div class="snake-app">
      <div class="snake-hud">
        <span>得分 <b class="sn-score">0</b></span>
        <span>最高 <b class="sn-best">0</b></span>
        <button class="btn btn-primary sn-start">开始 / 空格</button>
      </div>
      <canvas class="sn-cv" width="320" height="320"></canvas>
      <div class="snake-hint">方向键控制 · 吃到食物 +1 · 撞墙或咬到自己就结束</div>
    </div>`;
    const cv=body.querySelector(".sn-cv"),ctx=cv.getContext("2d");
    const N=16,S=20;
    let snake,dir,food,score,timer=null,dead=false;
    let best=0;try{best=+localStorage.getItem("novaos-snake-best")||0;}catch(e){}
    const bestEl=body.querySelector(".sn-best"),scoreEl=body.querySelector(".sn-score");
    bestEl.textContent=best;
    function reset(){snake=[{x:8,y:8},{x:7,y:8},{x:6,y:8}];dir={x:1,y:0};score=0;dead=false;scoreEl.textContent="0";spawnFood();}
    function spawnFood(){do{food={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)};}while(snake&&snake.some(s=>s.x===food.x&&s.y===food.y));}
    function draw(){
      ctx.fillStyle="#101820";ctx.fillRect(0,0,cv.width,cv.height);
      ctx.fillStyle="#f5a623";ctx.beginPath();ctx.arc(food.x*S+S/2,food.y*S+S/2,7,0,7);ctx.fill();
      snake.forEach((s,i)=>{ctx.fillStyle=i===0?"#30a46c":"#2d7ff9";ctx.fillRect(s.x*S+1,s.y*S+1,S-2,S-2);});
      if(dead){ctx.fillStyle="rgba(0,0,0,.6)";ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle="#fff";ctx.font="bold 22px sans-serif";ctx.textAlign="center";ctx.fillText("游戏结束",cv.width/2,cv.height/2-6);ctx.font="13px sans-serif";ctx.fillText("按空格再来一局",cv.width/2,cv.height/2+18);}
    }
    function step(){
      if(dead)return;
      const h={x:snake[0].x+dir.x,y:snake[0].y+dir.y};
      if(h.x<0||h.y<0||h.x>=N||h.y>=N||snake.some(s=>s.x===h.x&&s.y===h.y)){
        dead=true;draw();
        if(score>best){best=score;bestEl.textContent=best;try{localStorage.setItem("novaos-snake-best",String(best));}catch(e){}}
        return;
      }
      snake.unshift(h);
      if(h.x===food.x&&h.y===food.y){score++;scoreEl.textContent=score;spawnFood();}
      else snake.pop();
      draw();
    }
    function toggle(){
      if(timer){clearInterval(timer);timer=null;return;}
      if(dead||!snake)reset();
      timer=setInterval(step,110);
    }
    body.querySelector(".sn-start").addEventListener("click",toggle);
    const handler=e=>{
      const w=openWins.snake;
      if(!w||!w.classList.contains("focused"))return;
      const m={ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0}};
      if(m[e.key]){
        e.preventDefault();
        const d=m[e.key];
        if(snake&&!dead&&!(d.x===-dir.x&&d.y===-dir.y))dir=d;
      }else if(e.key===" "){e.preventDefault();toggle();}
      else if(e.key==="Escape"&&timer){clearInterval(timer);timer=null;}
    };
    document.addEventListener("keydown",handler);
    reset();draw();
  }
  function buildFiles(body){
    body.innerHTML=`<div class="app-pad">
      <h2>文件管理器</h2><div class="subtitle">主目录 · /root</div>
      <p>这台机器的文件都在这里。点击下面的文件即可在终端里打开或运行对应功能。</p>
      <div class="app-grid">
        <button class="app-tile" data-fcmd="ls -l"><span class="app-ico">📄</span>文件列表</button>
        <button class="app-tile" data-fcmd="uname -a"><span class="app-ico">📄</span>系统信息</button>
        <button class="app-tile" data-fcmd="ps"><span class="app-ico">📄</span>进程列表</button>
        <button class="app-tile" data-fcmd="df -h"><span class="app-ico">📄</span>磁盘空间</button>
        <button class="app-tile" data-fcmd="vi note.txt"><span class="app-ico">📝</span>写个笔记</button>
        <button class="app-tile" data-fapp="help"><span class="app-ico">📁</span>使用指南</button>
      </div>
      <div class="callout"><b>小知识</b><br>这些其实是真的 Linux 命令。点一下,命令会打进终端 —— 你也可以自己在终端里敲,效果一样。</div>
    </div>`;
    body.querySelectorAll("[data-fcmd]").forEach(b=>b.addEventListener("click",()=>{openApp("terminal");setTimeout(()=>sendCmd(b.dataset.fcmd,false),200);}));
    body.querySelector("[data-fapp]").addEventListener("click",()=>openApp("help"));
  }
  function buildBrowser(body){
    body.innerHTML=`<div class="app-pad">
      <h2>联网应用 <span class="net-badge" id="net-badge">未连接</span></h2>
      <div class="subtitle">浏览器安全规则允许访问公开 API</div>
      <p>虚拟机通过浏览器代发请求,可以抓取真·互联网内容。点击即抓取,结果显示在终端里。</p>
      <div class="app-grid">
        <button class="app-tile net-tile" data-net="zen"><span class="app-ico">💬</span>每日名言</button>
        <button class="app-tile net-tile" data-net="joke"><span class="app-ico">😄</span>随机笑话</button>
        <button class="app-tile net-tile" data-net="weather"><span class="app-ico">🌤</span>实时天气</button>
        <button class="app-tile net-tile" data-net="ip"><span class="app-ico">📍</span>我的公网IP</button>
        <button class="app-tile net-tile" data-net="repo"><span class="app-ico">⭐</span>GitHub项目</button>
        <button class="app-tile net-tile" data-net="dog"><span class="app-ico">🐕</span>随机小狗</button>
        <button class="app-tile net-tile" data-net="todo"><span class="app-ico">✓</span>待办示例</button>
        <button class="app-tile net-tile" data-net="nethelp"><span class="app-ico">⁉</span>联网说明</button>
      </div>
      <div class="callout"><b>能访问什么?</b><br>只能访问允许跨域(CORS)的公开接口,如 GitHub、天气、笑话等。普通网页(如 baidu.com)抓不了 —— 这是浏览器的安全规则,不是机器坏了。</div>
    </div>`;
    body.querySelectorAll("[data-net]").forEach(b=>b.addEventListener("click",()=>runNet(b.dataset.net)));
    setNet(netReady);
  }
  function buildHelp(body){
    body.innerHTML=`<div class="app-pad" id="help-pad">
      <h2>使用指南</h2><div class="subtitle">NovaOS 快速上手</div>
      <h3>开机与打字</h3>
      <p>这台电脑<b>打开网页就自动开机</b>。首次开机约 2 分钟,之后从本机快照<b>约 10 秒进桌面</b>。<b>点一下画面可以锁定鼠标</b>(按 Esc 释放),按 <b>Ctrl+Alt+S/L/R</b> 存档/读档/重启。</p>
      <h3>左侧 Dock:一套真应用</h3>
      <ol>
        <li><b>🧭 浏览器</b> —— 真网页,可直接逛维基百科、看地图、查天气</li>
        <li><b>📝 记事本</b> —— 写东西自动存本机,重启不丢</li>
        <li><b>🧮 计算器 / 🎨 画板 / 🐍 贪吃蛇</b> —— 闲着没事玩</li>
        <li>底层是 <b>TinyCore 真Linux X11 桌面</b>,点任务栏图标就能在真 Linux 里敲命令</li>
      </ol>
      <h3>联网是怎么回事</h3>
      <p>浏览器给虚拟机插了一张虚拟网卡并自动拿到 IP。你敲的 <code>wget</code> 请求由浏览器代发。受安全规则限制,只能访问开放跨域的公开接口 —— 侧栏 <b>联网应用</b> 里的都是实测能用的。</p>
      <h3>存档</h3>
      <p>点系统菜单(右上角 ▾)→ 保存存档,会把整机状态存进浏览器。下次打开后进入 💾 存档管理 → 读取存档,就能接着玩。想全新开机就不读档。</p>
      <div class="callout"><b>别怕弄坏</b><br>这里随便折腾都不会坏。卡住了点系统菜单 → 重启系统即可。</div>
    </div>`;
  }
  function buildMonitor(body){
    body.innerHTML=`<div class="app-pad">
      <h2>系统监视器</h2><div class="subtitle">实时查看这台机器</div>
      <div class="info-card"><span>系统</span><b>Buildroot Linux 6.8</b></div>
      <div class="info-card"><span>架构</span><b>32-bit x86</b></div>
      <div class="info-card"><span>内存</span><b>64 MB</b></div>
      <div class="info-card"><span>CPU 模拟</span><b>v86 · WebAssembly JIT</b></div>
      <div class="info-card"><span>网络</span><b id="mon-net">检测中…</b></div>
      <h3>一键查看</h3>
      <div class="app-grid">
        <button class="app-tile" data-mcmd="uname -a"><span class="app-ico">🖥</span>系统信息</button>
        <button class="app-tile" data-mcmd="ps"><span class="app-ico">📋</span>进程</button>
        <button class="app-tile" data-mcmd="top"><span class="app-ico">📈</span>资源监视</button>
        <button class="app-tile" data-mcmd="df -h"><span class="app-ico">💽</span>磁盘</button>
      </div>
    </div>`;
    const mn=body.querySelector("#mon-net");if(mn)mn.textContent=netReady?"已连接":"未连接";
    body.querySelectorAll("[data-mcmd]").forEach(b=>b.addEventListener("click",()=>{openApp("terminal");setTimeout(()=>sendCmd(b.dataset.mcmd,false),200);}));
  }
  function buildSave(body){
    body.innerHTML=`<div class="app-pad">
      <h2>存档管理</h2><div class="subtitle">有限缓存 · 本机保存</div>
      <div class="info-card"><span>本机存档</span><b id="save-state-label">无</b></div>
      <div class="info-card"><span>占用空间</span><b id="save-size-label">—</b></div>
      <div class="quota-bar"><div id="quota-fill" class="quota-fill"></div></div>
      <p style="font-size:12px;color:var(--text-faint)">存档存在浏览器里,最多保留一份。删除浏览器数据会清掉存档。</p>
      <div class="save-row">
        <button class="btn btn-primary" id="btn-save2">💾 保存存档</button>
        <button class="btn" id="btn-load2">↺ 读取存档</button>
        <button class="btn btn-danger" id="btn-delete2">删除</button>
      </div>
    </div>`;
    body.querySelector("#btn-save2").addEventListener("click",saveCurrent);
    body.querySelector("#btn-load2").addEventListener("click",loadSave);
    body.querySelector("#btn-delete2").addEventListener("click",removeSave);
    updateSavePanel();
  }
  async function updateSavePanel(){
    const meta=await getSaveMeta();
    const l=document.getElementById("save-state-label"),s=document.getElementById("save-size-label"),q=document.getElementById("quota-fill");
    if(l){if(meta&&meta.size>0){l.textContent=meta.time?new Date(meta.time).toLocaleString("zh-CN",{hour12:false}):"有存档";s.textContent=fmtSize(meta.size);q.style.width=Math.min(100,(meta.size/SAVE_LIMIT)*100)+"%";}else{l.textContent="无";s.textContent="—";q.style.width="0%";}}
  }
  function buildAbout(body){
    body.innerHTML=`<div class="app-pad">
      <h2>关于本机</h2><div class="subtitle">NovaOS · 网页 Linux 桌面</div>
      <div style="text-align:center;margin:10px 0 22px"><div style="font-size:56px">🐧</div></div>
      <p style="text-align:center;color:var(--text-dim)">一台真正跑在浏览器里的 Linux 电脑。<br>底层是 TinyCore X11 真桌面,上面悬浮着浏览器、记事本、画板等一整套日常应用。</p>
      <div class="info-card"><span>系统</span><b>Buildroot Linux 6.8</b></div>
      <div class="info-card"><span>引擎</span><b>v86 (BSD-2)</b></div>
      <div class="info-card"><span>技术</span><b>x86 → WebAssembly JIT</b></div>
      <div class="info-card"><span>网络</span><b>virtio + fetch 后端</b></div>
      <div class="info-card"><span>版本</span><b>${NOVA_VERSION}</b></div>
      <div class="info-card"><span>构建</span><b>${NOVA_BUILD}</b></div>
      <div class="callout" style="margin-top:20px"><b>感谢</b><br>基于 copy/v86 开源项目构建。此快速模式使用网页外壳;默认模式则是真 X11 桌面。</div>
    </div>`;
  }

  // ---------- 窗口管理器 ----------
  function openApp(id){
    const app=APPS[id];if(!app)return;
    if(openWins[id]){
      const w=openWins[id];w.classList.remove("minimized");focusWin(w);
      updateDock();return;
    }
    const w=document.createElement("div");
    w.className="window";w.dataset.app=id;
    const maxW=Math.max(320,el.windows.clientWidth-40),maxH=Math.max(240,el.windows.clientHeight-30);
    w.style.width=Math.min(app.win,maxW)+"px";
    w.style.height=Math.min(app.hei,maxH)+"px";
    w.style.left=Math.min(app.x,maxW-app.win+60)+"px";
    w.style.top=Math.min(app.y,maxH-app.hei+40)+"px";
    w.innerHTML=`<div class="win-bar">
        <div class="win-title"><span class="wt-ico">${app.icon}</span>${app.name}</div>
        <div class="win-ctrls">
          <button class="win-btn win-min" title="最小化"></button>
          <button class="win-btn win-max" title="最大化"></button>
          <button class="win-btn win-close" title="关闭"></button>
        </div>
      </div><div class="win-body"></div>`;
    const body=w.querySelector(".win-body");
    app.build(body);
    el.windows.appendChild(w);
    openWins[id]=w;
    focusWin(w);
    wireWindow(w,id);
    updateDock();
    if(id==="terminal")setTimeout(fitScreen,100);
  }
  function focusWin(w){w.style.zIndex=++zTop;document.querySelectorAll(".window").forEach(x=>x.classList.remove("focused"));w.classList.add("focused");}
  function closeApp(id){const w=openWins[id];if(!w)return;w.remove();delete openWins[id];if(id==="terminal"){/* 虚拟机继续运行,只关窗口 */}updateDock();}
  function wireWindow(w,id){
    const bar=w.querySelector(".win-bar");
    w.addEventListener("mousedown",()=>focusWin(w));
    w.querySelector(".win-close").addEventListener("click",e=>{e.stopPropagation();closeApp(id);});
    w.querySelector(".win-min").addEventListener("click",e=>{e.stopPropagation();w.classList.add("minimized");updateDock();});
    w.querySelector(".win-max").addEventListener("click",e=>{e.stopPropagation();w.classList.toggle("maximized");setTimeout(fitScreen,120);});
    // 拖动
    let drag=null;
    bar.addEventListener("mousedown",e=>{
      if(e.target.closest(".win-btn"))return;
      if(w.classList.contains("maximized"))return;
      drag={sx:e.clientX,sy:e.clientY,lx:w.offsetLeft,ly:w.offsetTop};
      bar.style.cursor="move";e.preventDefault();
    });
    window.addEventListener("mousemove",e=>{
      if(!drag)return;
      w.style.left=Math.max(0,drag.lx+e.clientX-drag.sx)+"px";
      w.style.top=Math.max(0,drag.ly+e.clientY-drag.sy)+"px";
    });
    window.addEventListener("mouseup",()=>{if(drag){drag=null;bar.style.cursor="default";fitScreen();}});
  }

  // ---------- Dock / 桌面图标 / 活动总览 ----------
  function buildDock(){
    el.dock.innerHTML="";
    DOCK_APPS.forEach(id=>{
      const a=APPS[id];
      const b=document.createElement("button");
      b.className="dock-item";b.dataset.app=id;b.title=a.name;b.textContent=a.icon;
      b.addEventListener("click",()=>openApp(id));
      el.dock.appendChild(b);
    });
    const sep=document.createElement("div");sep.className="dock-sep";el.dock.appendChild(sep);
    const power=document.createElement("button");power.className="dock-item";power.title="系统菜单";power.textContent="⏻";
    power.addEventListener("click",()=>{el.powerMenu.hidden=!el.powerMenu.hidden;});
    el.dock.appendChild(power);
    updateDock();
  }
  function updateDock(){
    el.dock.querySelectorAll(".dock-item[data-app]").forEach(b=>{
      const id=b.dataset.app,w=openWins[id];
      b.classList.toggle("running",!!w);
      b.classList.toggle("active",!!w&&!w.classList.contains("minimized"));
    });
  }
  function buildDesktopIcons(){
    el.desktopIcons.innerHTML="";
    DESKTOP_APPS.forEach(id=>{
      const a=APPS[id];
      const b=document.createElement("button");b.className="desk-icon";b.dataset.app=id;
      b.innerHTML=`<span class="desk-ico">${a.icon}</span><span>${a.name}</span>`;
      b.addEventListener("dblclick",()=>openApp(id));
      b.addEventListener("click",()=>openApp(id));
      el.desktopIcons.appendChild(b);
    });
  }
  function buildActivities(){
    el.actApps.innerHTML="";
    Object.entries(APPS).forEach(([id,a])=>{
      const b=document.createElement("button");b.className="act-app";b.dataset.app=id;
      b.innerHTML=`<span class="aa-ico">${a.icon}</span><span>${a.name}</span>`;
      b.addEventListener("click",()=>{toggleActivities(false);openApp(id);});
      el.actApps.appendChild(b);
    });
  }
  function toggleActivities(show){
    const on=show==null?el.activities.hidden:show;
    el.activities.hidden=!on;el.btnActivities.classList.toggle("on",on);
    if(on){el.actSearch.value="";el.actSearch.focus();filterApps("");}
  }
  function filterApps(q){
    el.actApps.querySelectorAll(".act-app").forEach(b=>{
      const a=APPS[b.dataset.app];b.style.display=(a.name.includes(q)||!q)?"flex":"none";
    });
  }

  // ---------- 系统菜单 ----------
  function wirePowerMenu(){
    el.btnPowerMenu.addEventListener("click",e=>{e.stopPropagation();el.powerMenu.hidden=!el.powerMenu.hidden;});
    if(el.novaTools)el.novaTools.addEventListener("click",e=>{e.stopPropagation();el.powerMenu.hidden=!el.powerMenu.hidden;});
    document.addEventListener("click",e=>{if(!el.powerMenu.hidden&&!e.target.closest(".power-menu")&&!e.target.closest("#btn-power-menu")&&!e.target.closest("#nova-tools"))el.powerMenu.hidden=true;});
    el.powerMenu.querySelectorAll("[data-sys]").forEach(b=>b.addEventListener("click",()=>{
      el.powerMenu.hidden=true;
      const s=b.dataset.sys;
      if(s==="about"||s==="help")openApp(s);
      else if(s==="save"){openApp("save");setTimeout(saveCurrent,200);}
      else if(s==="load"){openApp("save");setTimeout(loadSave,200);}
      else if(s==="restart")restart();
      else if(s==="shutdown")shutdown();
    }));
  }

  // ---------- 时钟 ----------
  function tick(){
    const d=new Date();
    el.tbClock.textContent=d.toLocaleTimeString("zh-CN",{hour:"2-digit",minute:"2-digit",hour12:false});
    el.tbDate.textContent=d.toLocaleDateString("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit"});
  }
  setInterval(tick,1000);tick();

  // ---------- 全局键盘 ----------
  document.addEventListener("keydown",e=>{
    if(e.key==="Escape"){if(!el.activities.hidden)toggleActivities(false);el.powerMenu.hidden=true;}
    if(REAL_DESKTOP&&e.ctrlKey&&e.altKey){
      const k=e.key.toLowerCase();
      if(k==="s"){e.preventDefault();saveCurrent();}
      else if(k==="l"){e.preventDefault();loadSave();}
      else if(k==="r"){e.preventDefault();restart();}
    }
  });
  el.btnActivities.addEventListener("click",()=>toggleActivities());
  el.actSearch.addEventListener("input",()=>filterApps(el.actSearch.value.trim()));

  // ---------- 开机动画:内核加载奇观 ----------
  const KERNEL_LINES=[
    "[    0.000000] Linux version 6.12.11-tinycore (gcc 14.2.0) #1 SMP PREEMPT",
    "[    0.000000] Command line: BOOT_IMAGE=/vmlinuz tsc=reliable mitigations=off quiet",
    "[    0.000000] KERNEL supported cpus:",
    "[    0.000000]   Intel GenuineIntel",
    "[    0.000000]   AMD AuthenticAMD",
    "[    0.000000] BIOS-provided physical RAM map:",
    "[    0.000000] BIOS-e820: [mem 0x0000000000000000-0x000000000009fc00] usable",
    "[    0.000000] BIOS-e820: [mem 0x000000000009fc00-0x00000000000a0000] reserved",
    "[    0.000000] BIOS-e820: [mem 0x0000000000100000-0x0000000003fe0000] usable",
    "[    0.000000] DMI: NovaOS Virtual Machine, BIOS SeaBIOS 1.16, x86 emulation",
    "[    0.000000]早期控制台: ttyS0 已就绪",
    "[    0.052184] Kernel command line: tsc=reliable mitigations=off random.trust_cpu=on",
    "[    0.104215] Calibrating delay loop... 2662.33 BogoMIPS (lpj=1331168)",
    "[    0.156402] Dentry cache hash table entries: 8192 (order: 3, 32768 bytes)",
    "[    0.208431] Inode-cache hash table entries: 4096 (order: 2, 16384 bytes)",
    "[    0.260611] Mount-cache hash table entries: 1024 (order: 0, 4096 bytes)",
    "[    0.312650] Mountpoint-cache hash table entries: 1024 (order: 0, 4096 bytes)",
    "[    0.364870] CPU: 32-bit x86 emulation via WebAssembly JIT",
    "[    0.416872] Checking 'hlt' instruction... OK",
    "[    0.469105] devtmpfs: mounted",
    "[    0.521090] pci 0000:00:03.0: [1af4:1041] type 00 class 0x020000",
    "[    0.573311] pci 0000:00:03.0: BAR 0: assigned [mem 0xf0000000-0xf0001fff]",
    "[    0.625311] virtio-pci 0000:00:03.0: enabling device (0000 -> 0003)",
    "[    0.677532] virtio_net virtio0 eth0: renamed from enp0s3",
    "[    0.729533] [   16.661810] vgaarb: loaded",
    "[    0.781754] NET: Registered protocol family 2",
    "[    0.833754] TCP: Hash tables configured (established 2048 bind 2048)",
    "[    0.885976] UDP: Hash tables configured (established 2048 bind 2048)",
    "[    0.937976] NET: Registered protocol family 10",
    "[    0.990198] NET: Registered protocol family 17",
    "[    1.042198] bridge: automatic filtering via arp/ip/ip6tables has been deprecated",
    "[    1.094420] fuse: init (API version 7.37)",
    "[    1.146420] 9p: Installing v9fs 9p2000 file system support",
    "[    1.198641] Serial: 8250/16550 driver, 4 ports, IRQ sharing enabled",
    "[    1.250641] serial8250: ttyS0 at I/O 0x3f8 (irq = 4) is a 16550A",
    "[    1.302862] loop: module loaded",
    "[    1.354863] Freeing unused kernel memory: 1024K",
    "[    1.407084] Run /init as init process",
    "[    1.459085] INIT: version 2.96 booting",
    "[    1.511306] Starting logging: OK",
    "[    1.563307] Mounting proc/sys/devpts ... OK",
    "[    1.615528] Starting network: eth0 ... OK",
    "[    1.667528] udhcpc: started, v1.36.1",
    "[    1.719750] udhcpc: broadcasting discover",
    "[    1.771750] udhcpc: lease of 192.168.86.100 obtained",
    "[    1.823971] NovaOS desktop environment initializing ...",
    "[    1.876192] Loading GNOME-style shell modules ... OK",
    "[    1.928413] Starting window manager ... OK",
    "[    1.980634] Boot sequence complete, handing over to desktop"
  ];

  // 打字机效果:逐字显示文本
  async function typeInto(node,text,speed){
    node.textContent="";
    for(let i=0;i<text.length;i++){
      node.textContent+=text[i];
      await sleep(speed);
    }
  }

  // 系统没启动时继续滚的日志,保证动画一直在给系统留启动时间
  const BOOT_WAIT_LINES=[
    "[boot] userspace is still initializing ...",
    "[boot] mounting virtual filesystems ... done",
    "[boot] starting udev device manager ... done",
    "[boot] bringing up virtio network interface eth0 ... done",
    "[boot] starting display manager ...",
    "[boot] X11 framebuffer is being prepared ...",
    "[boot] loading desktop session ...",
    "[boot] waiting for first frame to be drawn ..."
  ];

  async function runBootAnimation(readyPromise,fast){
    let readyResult=null;
    if(readyPromise)readyPromise.then(r=>{readyResult=r;});
    // 阶段1:内核日志滚动(把系统启动时间包在动画里;快速启动时只做短滚屏)
    el.stageKernel.hidden=false;
    el.bootHint.textContent=(fast?"NovaOS Quick Boot · 从本机快照恢复":"NovaOS Boot Sequence v2.0 · kernel 6.12")+" · "+NOVA_VERSION;
    // 只有完整开机才需要下载 61MB 镜像;快速启动走本机快照,不显示进度条以免卡在 0%
    if(!fast)showBootDl();
    for(let i=0;i<KERNEL_LINES.length;i++){
      const line=KERNEL_LINES[i];
      klog(line, line.includes("OK")||line.includes("obtained")?"ok":(line.includes("Linux version")?"warn":""));
      if(i%7===0)el.bootHint.textContent=(fast?"NovaOS Quick Boot · ":"NovaOS Boot Sequence · kernel ")+Math.round(i/KERNEL_LINES.length*100)+"%";
      await sleep(fast?35:165);
    }
    await sleep(fast?400:1000);
    // 阶段2:ASCII LOGO + Powered by Linux(打字效果)
    el.stageKernel.hidden=true;
    el.stageLogo.hidden=false;
    el.bootHint.textContent=fast?"NovaOS Quick Boot · handshake":"NovaOS Boot Sequence · handshake";
    await typeInto(el.bootAscii,NOVA_ASCII,fast?2:8);
    await sleep(fast?250:500);
    await typeInto(el.bootPowered,"Powered by Linux",fast?25:85);
    el.bootPowered.classList.add("typing");
    await sleep(fast?1500:4200);
    // 阶段3:作者署名
    el.stageLogo.hidden=true;
    el.stageAuthor.hidden=false;
    el.bootHint.textContent="Crafted with care";
    await sleep(fast?2000:5200);
    // 若系统还没好,继续留在署名页滚日志,而不是动画结束后空等
    let n=0;
    while(readyResult===null){
      el.bootHint.textContent="NovaOS Boot Sequence · booting "+new Array((n%4)+2).join(".");
      klog(BOOT_WAIT_LINES[n%BOOT_WAIT_LINES.length]);
      n++;
      await sleep(900);
    }
    if(readyResult===false){klog("[boot] ready timeout, entering desktop anyway");await sleep(1200);}
  }

  // 等系统真正就绪(硬门槛),带超时保护
  function waitForSystem(timeout){
    return new Promise(res=>{
      if(state===STATE.ON){res(true);return;}
      const startT=Date.now();
      const iv=setInterval(()=>{
        if(state===STATE.ON){clearInterval(iv);res(true);}
        else if(Date.now()-startT>timeout){clearInterval(iv);res(false);}
      },150);
    });
  }

  // file:// 直接打开时浏览器会拦截系统镜像下载,给出清晰指引而不是黑屏
  function showFileHelp(){
    const stage=el.stageAuthor;
    if(!stage)return;
    hideBootDl();
    el.stageKernel.hidden=true;el.stageLogo.hidden=true;
    stage.hidden=false;
    el.bootHint.textContent="⚠ 无法启动 · 需要通过 HTTP 打开";
    stage.innerHTML=`<div style="max-width:640px;text-align:left;font-family:inherit">
      <div style="font-size:34px;margin-bottom:14px">🔒</div>
      <div style="font-size:18px;color:#33ff66;margin-bottom:10px">当前是 file:// 直接打开,浏览器安全规则不允许网页虚拟机加载 BIOS / 系统镜像,所以黑屏了。</div>
      <div style="font-size:14px;color:#9fdc9f;line-height:1.9">
        <b style="color:#33ff66">解决方法(二选一):</b><br>
        <b>① 本地预览:</b>在 web-linux 文件夹里运行 <span style="color:#ffe066">python -m http.server 8000</span>,然后浏览器访问 <span style="color:#ffe066">http://localhost:8000</span><br>
        <b>② 直接在线打开:</b>访问 <span style="color:#ffe066">https://hwstudios6666.github.io/hugzhangsblog/play/web-linux/</span>,无需本地起服务
      </div>
      <div style="margin-top:14px;font-size:11px;color:#12632c">NovaOS ${NOVA_VERSION} · build ${NOVA_BUILD}</div>
    </div>`;
  }

  // ---------- 启动流程 ----------
  async function start(){
    // file:// 直接打开时浏览器会拦截系统镜像下载 → 虚拟机起不来,提前给出指引而不是黑屏
    if(location.protocol==="file:"){showFileHelp();return;}
    // 主机应用层:真 X11 模式下悬浮在 Linux 桌面上方;快速模式下就是整个桌面外壳
    buildDock();buildActivities();wirePowerMenu();
    if(REAL_DESKTOP){
      document.body.classList.add("real-desktop");
      el.realScreen.hidden=false;
      el.desktop.hidden=false;   // 透明点击穿透层,承载顶栏/Dock/悬浮窗口
    }else{
      buildDesktopIcons();
      el.desktop.hidden=false;
      openApp("terminal");
    }
    // 快速启动:本机有自动快照就直接恢复(几秒进桌面),没有就完整开机并后台缓存快照
    let fast=false;
    try{const fb=await getSaveMeta(FAST_KEY);fast=!!(fb&&fb.size>0);}catch(e){}
    // 先建好就绪等待,再立刻开机:动画和系统启动完全并行(后台加载)
    const readyPromise=waitForSystem(420000);
    powerOn(fast,fast?FAST_KEY:SAVE_KEY);
    runBootAnimation(readyPromise,fast).then(async()=>{
      await sleep(600);
      if(fast)toast("快速启动完成 · 已从本机快照恢复","ok");
      el.bootScreen.classList.add("out");
      setTimeout(()=>el.bootScreen.hidden=true,750);
    });
  }
  start();
})();
