// BiliSkin for Loon 1.0.0 — 2026-12-29
// SPDX-License-Identifier: AGPL-3.0-only
// Skin field reference: nekosayax/bilibiliEx (AGPL-3.0)
// https://github.com/nekosayax/bilibiliEx/tree/e2c8630d8cc5e832d3adbb29eab1e5a45b2e1be0
// License: https://www.gnu.org/licenses/agpl-3.0.txt
// Local display only. No account changes. Does not share bilibiliEx settings.
(function () {
  "use strict";
  const key = "BiliSkin.Local.v1";
  const root = "/bili-skin/";
  const isReply = typeof $response !== "undefined" && !!$response;
  const isObject = x => !!x && typeof x === "object" && !Array.isArray(x);
  const id = x => Number.isSafeInteger(Number(x)) && Number(x) > 0 ? Number(x) : 0;
  const str = x => typeof x === "string" ? x : "";
  const list = x => Array.isArray(x) ? x : x ? [x] : [];
  let sent = false;
  function finish(value) {
    if (sent) return;
    sent = true;
    $done(value);
  }
  function reply(status, data) {
    const html = typeof data === "string";
    const headers = {
      "Content-Type": (html ? "text/html" : "application/json") + "; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src https://*.hdslb.com https://*.biliimg.com https://*.bilibili.com; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
    };
    finish({response:{status,headers,body:html ? data : JSON.stringify(data)}});
  }
  const fail = (message, status=400) => reply(status,{error:message});
  function asset(input) {
    const s = str(input).trim().replace(/^(?:http:)?\/\//i,"https://");
    if (!/^https:\/\/(?:[a-z0-9-]+\.)+(?:hdslb\.com|biliimg\.com|bilibili\.com)\//i.test(s)) return "";
    return s;
  }
  function saved() {
    try {
      const state = JSON.parse($persistentStore.read(key) || "null");
      return state && id(state.suit) && id(state.skin.id) && asset(state.skin.package_url) && isObject(state.skin.data) ? state : null;
    } catch (_) { return null; }
  }
  function badge(s) {
    return s ? {id:s.suit, name:s.name, mode:s.skin.data.color_mode} : null;
  }
  function save(state) {
    if (!$persistentStore.write(state ? JSON.stringify(state) : null, key)) return fail("未能保存，请重试",500);
    reply(200,{current:badge(state)});
  }
  function applySkin(url) {
    if (!/^app\.(?:bilibili\.com|biliapi\.(?:net|com))$/.test(url.hostname) ||
        url.pathname !== "/x/resource/show/skin") return finish({});
    if ($response.status != null && Number($response.status)!==200) return finish({});
    const choice = saved();
    if (!choice) return finish({});
    const body = JSON.parse($response.body);
    if (!isObject(body) || body.code !== 0 || !isObject(body.data)) return finish({});
    // Avoid a conflicting default theme. Keep the original loading animation and all unrelated fields.
    delete body.data.common_equip;
    body.data.user_equip = choice.skin;
    finish({body:JSON.stringify(body)});
  }

  function fetchCatalog(path, receive) {
    $httpClient.get({
      url:"https://api.bilibili.com/x/garb/" + path,
      headers:{"User-Agent":"Mozilla/5.0","Accept":"application/json"},
      timeout:15000
    },(err,res,text)=>{
      if (err || !res || Number(res.status)!==200) return fail("暂时无法连接装扮商城",502);
      try {
        const api = JSON.parse(text);
        if (!api || api.code!==0 || !isObject(api.data)) return fail("装扮商城暂时不可用，请稍后重试",502);
        receive(api.data);
      } catch (_) { fail("装扮数据不完整，请稍后重试",502); }
    });
  }
  function catalog(params) {
    const q = (params.get("q") || "").trim().slice(0,80);
    const page = id(params.get("page")) || 1;
    const group = params.get("group") || "0", sort = params.get("sort") || "0";
    const anchor = params.get("anchor") || "";
    if (page>500 || !/^[0-8]$/.test(group) || !/^[0-2]$/.test(sort) || anchor.length>1024) return fail("筛选条件无效");
    const dataPath = q
      ? "v2/mall/home/search?key_word="+encodeURIComponent(q)+"&ps=20&pn="+page
      : "vas/goods/list?biz_type=1&ps=20&group_id_v2="+group+"&sort_type="+sort+"&anchor_id="+encodeURIComponent(anchor);
    fetchCatalog(dataPath, data=>{
      const rows = Array.isArray(data.list) ? data.list : [];
      const items = [];
      for(const row of rows) {
        if (!row || !id(row.item_id) || !str(row.name) || (q && Number(row.part_id)!==6)) continue;
        items.push({id:id(row.item_id),name:row.name,cover:asset(row.cover || (row.properties && row.properties.image_cover))});
      }
      const next = data.anchor_id == null ? "" : String(data.anchor_id);
      reply(200,{items,anchor:next,more:q ? rows.length>0 && page<500 : Number(data.has_more)===1 && !!next && next!==anchor});
    });
  }
  function theme(item) {
    if (!item || !id(item.item_id) || !isObject(item.properties)) return null;
    const p = item.properties, pkg = asset(p.package_url);
    if (!pkg) return null;
    const colors = {
      color_mode:p.color_mode==="dark"?"dark":"light",
      color:str(p.color), color_second_page:str(p.color_second_page), side_bg_color:"",
      tail_color:str(p.tail_color), tail_color_selected:str(p.tail_color_selected),
      tail_icon_ani:false, tail_icon_ani_mode:"once", tail_icon_mode:str(p.tail_icon_mode)||"img",
      head_myself_mp4_play:str(p.head_myself_mp4_play),
      pub_btn_shade_color_top:"", pub_btn_shade_color_bottom:"", pub_btn_plus_color:""
    };
    return {id:id(item.item_id), name:str(item.name), ver:Number(p.ver)||0,
      preview:asset(p.image_preview),package_url:pkg, package_md5:str(p.package_md5), data:colors};
  }
  function details(suit, mode) {
    if (!suit || (mode !== undefined && mode!=="light" && mode!=="dark")) return fail("请选择有效的皮肤版本");
    fetchCatalog("v2/mall/suit/detail?item_id="+suit,data=>{
      if (data.item_id != null && id(data.item_id)!==suit) return fail("套装信息不匹配，请重试",502);
      const skins = list(data.suit_items && data.suit_items.skin).map(theme).filter(Boolean);
      if (!skins.length) return fail("这套装扮没有可用的界面皮肤",404);
      const name = str(data.name) || skins[0].name || "皮肤 "+suit;
      if (mode===undefined) {
        const variants = skins.map(t=>({mode:t.data.color_mode,preview:t.preview}));
        return reply(200,{name,variants});
      }
      const skin = skins.find(t=>t.data.color_mode===mode);
      if (!skin) return fail("所选版本已不可用，请重新选择");
      save({suit,name,skin});
    });
  }
  function local(req,url) {
    const path = url.pathname.slice(root.length);
    const method = str(req.method).toUpperCase();
    if (url.origin!=="https://app.bilibili.com" || !url.pathname.startsWith(root)) return finish({});
    if (method==="GET") {
      if (!path) return reply(200,skinPage());
      if (path==="current") return reply(200,{current:badge(saved())});
      if (path==="list") return catalog(url.searchParams);
      if (path==="detail") return details(id(url.searchParams.get("id")));
    }
    if (method==="POST" && (path==="apply" || path==="reset")) {
      const headers = {};
      for (const k of Object.keys(req.headers || {})) headers[k.toLowerCase()]=req.headers[k];
      if (headers["x-bili-skin"]!=="1" || !/^application\/json(?:;|$)/i.test(headers["content-type"]||"") ||
          (headers.origin && headers.origin!==url.origin)) return fail("请从本机选肤页操作",403);
      if (path==="reset") return save(null);
      let choice;
      try { choice=JSON.parse(req.body); } catch (_) {}
      if (!isObject(choice) || !choice.mode) return fail("选项无效");
      return details(id(choice.id),choice.mode);
    }
    fail("找不到页面",404);
  }
  try {
    const url = new URL($request.url);
    if (isReply) applySkin(url);
    else local($request,url);
  } catch (_) {
    if (isReply) finish({});
    else fail("操作失败，请重新打开选肤页",500);
  }
})();

function skinPage() {
  return `<!doctype html>
<html lang="zh-Hans"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="light dark"><title>哔哩哔哩个性装扮</title>
<style>
:root{--paper:#f2f2f7;--panel:#fff;--ink:#18191d;--muted:#676972;--accent:#0068dc;--soft:#e3eeff;--line:#dedee4;--shadow:#191d300c}
@media(prefers-color-scheme:dark){:root{--paper:#08080a;--panel:#1c1c1e;--ink:#f5f5f7;--muted:#aeafb7;--accent:#61aaff;--soft:#133350;--line:#37373b;--shadow:#0003}}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
[hidden]{display:none!important}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.42 -apple-system,BlinkMacSystemFont,"PingFang SC",sans-serif}
main{max-width:860px;padding:calc(18px + env(safe-area-inset-top)) 16px calc(36px + env(safe-area-inset-bottom));margin:auto}
h1{font-size:29px;line-height:1.25;letter-spacing:-.6px;margin:0 0 16px}h2{margin:0;font-size:20px}
button,input,select{font:inherit;color:inherit;border:0;background:none;margin:0;padding:0}
button,select{cursor:pointer;touch-action:manipulation;color:var(--accent);font-weight:550}
button:active{opacity:.64}button:disabled{opacity:.5;cursor:default}
.row,.bar,.search,.modes,.actions{display:flex;align-items:center;gap:10px}
.row{background:var(--panel);padding:13px 15px;border-radius:18px;box-shadow:0 2px 10px var(--shadow)}
.fill{flex:1;min-width:0}.clip{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
small,#status,#notice{color:var(--muted);font-size:13px}#current{font-size:17px;margin-top:2px}
#reset{font-size:14px;min-height:40px;flex-shrink:0}
#notice{margin:9px 5px 18px}#notice.saved{color:var(--accent);font-weight:550}
.search{background:var(--panel);border-radius:13px;padding:0 13px;color:var(--muted);height:44px}
.search input{color:var(--ink);outline:none;min-width:0;flex:1;appearance:none;-webkit-appearance:none}
.search:focus-within{box-shadow:0 0 0 2px var(--accent)}
nav{display:flex;overflow-x:auto;gap:8px;padding:15px 0 5px;scrollbar-width:none}
nav::-webkit-scrollbar{display:none}nav button,.modes button{border-radius:24px;font-size:14px;padding:8px 15px;flex-shrink:0;color:var(--ink);background:var(--panel)}
nav button[aria-pressed=true],.modes button[aria-pressed=true],.primary{background:#0072e8;color:white}
.bar{justify-content:space-between;min-height:54px}.bar select{font-size:14px;padding:8px 0;max-width:45%}
#grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 12px}
@media(min-width:590px){#grid{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(min-width:780px){#grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
.tile{position:relative;border-radius:17px;background:var(--panel);overflow:hidden;width:100%;min-width:0;text-align:left;color:var(--ink);box-shadow:0 3px 10px var(--shadow)}
.art{display:block;position:relative;background:var(--soft);padding-top:133.33%;overflow:hidden}
.art img{position:absolute;inset:0;left:0;top:0;width:100%;height:100%;object-fit:cover}
.art:before{content:"暂无封面";position:absolute;top:46%;width:100%;text-align:center;font-size:13px;color:var(--muted)}
.tile .clip{padding:11px 12px;font-size:15px}
.tile[aria-current=true]{box-shadow:0 0 0 2px var(--accent)}
.tile[aria-current=true]:after{content:"使用中";position:absolute;top:9px;left:9px;border-radius:99px;background:#006ce3;color:white;font-size:12px;padding:4px 9px}
footer{text-align:center;padding:24px 0}#more{display:block;margin:5px auto;min-height:40px}
#overlay{position:fixed;z-index:2;inset:0;top:0;left:0;right:0;bottom:0;background:#080d1e66;display:flex;align-items:flex-end;justify-content:center}
.sheet{box-shadow:0 -5px 45px #0001;background:var(--panel);width:100%;max-width:520px;padding:21px 20px calc(18px + env(safe-area-inset-bottom));border-radius:25px 25px 0 0;max-height:90%;overflow:auto}
.sheet h2{overflow-wrap:anywhere}.sheet .row{padding:0;box-shadow:none;gap:16px}
#thumb{width:80px;border-radius:12px;flex-shrink:0;overflow:hidden}.modes{margin-top:12px;gap:6px}.modes button{background:var(--paper);padding:8px 14px}
#message{color:var(--muted);font-size:14px;margin:16px 0 0}.actions{margin-top:18px}.actions button{height:46px;border-radius:99px;flex:1}
#cancel{background:var(--paper)}body.modal{overflow:hidden}
</style></head>
<body><main>
<h1>个性装扮</h1>
<div class="row"><div class="fill"><small>本机皮肤</small><strong class="clip" id="current">读取中…</strong></div><button id="reset" disabled>恢复默认</button></div>
<p id="notice" role="status">只更换界面皮肤，加载动画和进度条保持原样。</p>
<form id="search" class="search" role="search">
<svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="10" cy="10" r="7.4"/><path d="M15.5 15.5 21 21"/></svg>
<input id="q" type="search" placeholder="搜索皮肤名称" aria-label="搜索皮肤名称" maxlength="80" enterkeyhint="search" autocomplete="off">
<button type="submit">搜索</button></form>
<nav id="categories" aria-label="分类"></nav>
<div class="bar"><h2 id="heading">全部皮肤</h2><select id="sort" aria-label="排序"><option value="0">综合排序</option><option value="1">销量优先</option><option value="2">最新上架</option></select><button hidden id="back">取消搜索</button></div>
<div id="grid"></div><footer><span id="status" role="status"></span><button hidden id="more">加载更多</button></footer>
</main>
<div hidden id="overlay"><section class="sheet" role="dialog" aria-modal="true" aria-labelledby="picked">
<div class="row"><div id="thumb" hidden><div class="art"></div></div><div class="fill"><h2 id="picked"></h2><div class="modes" id="modes"></div></div></div>
<p role="status" id="message"></p>
<div class="actions"><button id="cancel">取消</button><button class="primary" id="confirm">使用皮肤</button></div>
</section></div>
<script>
"use strict";
const el = id => document.getElementById(id);
const names = ["全部","游戏","虚拟","原创","动画","影视综","自有IP","赛事","娱乐"];
const label = mode => mode==="dark" ? "深色" : "浅色";
let current=null, selection=null, group=0, state=null, busy=false, version=0;
async function call(path,data) {
  const opt={cache:"no-store",credentials:"omit"};
  if (data) {
    opt.method="POST";
    opt.headers={"Content-Type":"application/json","X-Bili-Skin":"1"};
    opt.body=JSON.stringify(data);
  }
  let r,j;
  try {r=await fetch("/bili-skin/"+path,opt);j=await r.json();}
  catch(e){throw Error("无法连接选肤页，请检查 Loon 插件和网络");}
  if (!r.ok || j.error) throw Error(j.error||"暂时无法获取数据");
  return j;
}
function mark() {
  for(const btn of el("grid").children) btn.setAttribute("aria-current",String(!!current && current.id===Number(btn.dataset.id)));
}
function showCurrent(value) {
  current=value;
  el("current").textContent=current?current.name+" · "+label(current.mode):"跟随哔哩哔哩";
  el("reset").disabled=!current;
  mark();
}
function cover(box,url) {
  box.textContent="";
  if (!url) return;
  const img=new Image();
  img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";img.onerror=()=>img.remove();
  img.src=url;box.appendChild(img);
}
function tile(item) {
  const b=document.createElement("button");
  b.className="tile";b.dataset.id=item.id;
  const box=document.createElement("span"),title=document.createElement("span");
  box.className="art";title.className="clip";title.textContent=item.name;
  cover(box,item.cover);b.append(box,title);b.onclick=()=>pick(item);el("grid").appendChild(b);
}
async function load() {
  const s=state;
  if (s.busy || s.done) return;
  s.busy=true;el("more").hidden=true;el("status").textContent="加载中…";
  const params=new URLSearchParams({q:s.q,page:String(s.page),group:String(group),sort:el("sort").value,anchor:s.anchor});
  try {
    const j=await call("list?"+params);
    if (state!==s) return;
    const before=s.ids.size;
    for (const item of j.items) if (!s.ids.has(item.id)) {s.ids.add(item.id);tile(item);}
    mark();
    if (!s.q) s.anchors.add(s.anchor);
    s.done=!j.more || (s.q ? (s.ids.size===before && j.items.length>0) : s.anchors.has(j.anchor));
    s.anchor=j.anchor;s.page++;
    el("status").textContent=s.done?(s.ids.size?"已显示全部结果":"没有找到皮肤，试试其他关键词"):"";
    el("more").textContent="加载更多";el("more").hidden=s.done;
  } catch(e) {
    if (state!==s) return;
    el("status").textContent=e.message;el("more").textContent="重新加载";el("more").hidden=false;
  } finally {s.busy=false;}
}
function start(q) {
  state={q,page:1,anchor:"",ids:new Set(),anchors:new Set()};
  el("grid").textContent="";
  el("categories").hidden=el("sort").hidden=!!q;el("back").hidden=!q;
  el("heading").textContent=q?"搜索结果":group?names[group]+"皮肤":"全部皮肤";
  Array.from(el("categories").children).forEach((b,i)=>b.setAttribute("aria-pressed",String(i===group)));
  load();
}
names.forEach((name,i)=>{
  const b=document.createElement("button"); b.textContent=name;
  b.onclick=()=>{group=i;el("q").value="";start("");};el("categories").appendChild(b);
});
el("search").onsubmit=e=>{e.preventDefault();el("q").blur();start(el("q").value.trim());};
el("q").oninput=()=>{if (!el("q").value && state.q) start("");};
el("back").onclick=()=>{el("q").value="";start("");};
el("sort").onchange=()=>start("");
el("more").onclick=load;
function closeSheet() {
  if (busy) return;
  selection=null;el("overlay").hidden=true;document.body.classList.remove("modal");
}
function choose(v) {
  selection.mode=v.mode;
  for(const b of el("modes").children) b.setAttribute("aria-pressed",String(b.dataset.mode===v.mode));
  const url=v.preview || selection.item.cover;
  el("thumb").hidden=!url;
  cover(el("thumb").firstElementChild,url);
}
async function pick(item) {
  const task=selection={item};
  document.body.classList.add("modal");el("overlay").hidden=false;
  el("thumb").hidden=true;el("modes").textContent="";
  el("picked").textContent=item?item.name:"恢复默认皮肤？";
  el("confirm").disabled=!!item;
  el("confirm").textContent=item?"使用皮肤":"确认恢复";
  el("message").textContent=item?"正在读取皮肤版本…":"清除本机选择，重新使用哔哩哔哩返回的皮肤。";
  if (!item) return;
  try {
    const j=await call("detail?id="+item.id);
    if (selection!==task) return;
    const modes=j.variants.filter((v,i,a)=>i===a.findIndex(x=>x.mode===v.mode));
    if (!modes.length) throw Error("这套装扮没有界面皮肤");
    for (const v of modes) {
      const b=document.createElement("button");b.textContent=label(v.mode);b.dataset.mode=v.mode;
      b.onclick=()=>{if (!busy) choose(v);};el("modes").appendChild(b);
    }
    const preferred=current && current.id===item.id ? current.mode : matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
    choose(modes.find(v=>v.mode===preferred)||modes[0]);
    el("confirm").disabled=false;el("message").textContent="仅在本机显示。保存后请完全退出并重新打开哔哩哔哩。";
  } catch(e) {if (selection===task) el("message").textContent=e.message;}
}
el("cancel").onclick=closeSheet;
el("overlay").onclick=e=>{if(e.target===el("overlay"))closeSheet();};
document.addEventListener("keydown",e=>{if(e.key==="Escape")closeSheet();});
el("reset").onclick=()=>pick(null);
el("confirm").onclick=async()=>{
  if (!selection || busy) return;
  const task=selection;
  busy=true;el("confirm").disabled=el("cancel").disabled=true;
  el("message").textContent="正在保存…";
  try {
    const j=task.item?await call("apply",{id:task.item.id,mode:task.mode}):await call("reset",{});
    version++;showCurrent(j.current);busy=false;closeSheet();
    el("notice").textContent=(current?"已保存":"已恢复默认")+"，请完全退出并重新打开哔哩哔哩。";
    el("notice").className="saved";window.scrollTo(0,0);
  }catch(e){el("message").textContent=e.message;}
  finally {busy=false;el("confirm").disabled=el("cancel").disabled=false;}
};
function refresh() {
  const serial=version;
  call("current").then(j=>{if(serial===version && !busy) showCurrent(j.current);}).catch(e=>{if(serial===version)el("current").textContent=e.message;});
}
window.addEventListener("pageshow",e=>{if(e.persisted)refresh();});
refresh();start("");
</script></body></html>`;
}
