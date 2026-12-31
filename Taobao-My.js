// 淘宝优化 · 首页活动条、我的淘宝和闪购。Loon 请求及响应脚本 v5。
// 仅处理明确的页面和容器。无日志、无持久化、无网络请求。
(() => {
  'use strict';
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const own = (v,k) => Object.prototype.hasOwnProperty.call(v,k);
  const profile = /^mtop\.taobao\.(?:reborn\.mclaren(?:\.(?:async|pageback)(?:\.stream)?|\.stream)?|volvo\.mytaobao(?:\.get)?)$/i;
  const recommender = /^mtop\.(?:relationrecommend\.(?:newfacerecommend|wirelessrecommend)\.recommend|taobao\.wireless\.home\.awesome\.(?:homepage\.)?recommend)$/i;
  const overseas = /^mtop\.ovs\.compass\.cn\.page\.ultron\.get$/i;
  const myFeed = /^recommend_(?:my_taobao|mytaobao|mytb|mtb)(?:_|$)/i;
  const moduleKey = /^(?:mtb|mytb|mytaobao)?(?:basement(?:tip|config|module|tabs?|feeds?)?|secscreen|guessyoulike|recommend(?:ation)?(?:feeds?|list|card|tab|module|area|block)?|community(?:square|tab|module)?|xproject)(?:module)?(?:[_-]?\d+)?$/i;
  const keepKey = /order|trade|coupon|benefit|header|vip|asset|wallet|express|logistic|service|tool|shortcut|profile|user|favor|footprint|follow|game/i;
  function moduleId(v) {
    if (typeof v === 'string') return v;
    if (!obj(v)) return '';
    return [v.moduleName, v.name, v.key, v.id].find(x => typeof x === 'string') || '';
  }
  function matchModule(key, node) {
    const id = moduleId(node);
    if (keepKey.test(key) || keepKey.test(id)) return false;
    if (moduleKey.test(key) || moduleKey.test(id) || myFeed.test(key)) return true;
    if (!obj(node)) return false;
    const f = obj(node.fields) ? node.fields : node;
    if (obj(f.nativeBasementData) && Array.isArray(f.nativeBasementData.dataList)) return true;
    const tabs = f.tabs || f.tabList || f.dataList;
    if (!Array.isArray(tabs) || tabs.length > 10) return false;
    const titles = tabs.map(t => typeof t === 'string' ? t : t && (t.title || t.tabName || t.name || t.id));
    return (titles.includes('推荐') || titles.includes('feeds')) &&
           (titles.includes('社区广场') || titles.includes('xProject'));
  }
  function cleanProfile(d) {
    let touched = false;
    const removed = new Set();
    function remove(map, key) {
      if (obj(map) && own(map,key)) { delete map[key]; touched = true; }
    }
    for (const map of [d.hierarchyData, d.data]) {
      if (!obj(map)) continue;
      for (const key of Object.keys(map)) {
        if (!matchModule(key,map[key])) continue;
        removed.add(key);
        remove(map,key);
      }
    }
    function prune(rows) {
      if (!Array.isArray(rows)) return rows;
      const kept = [];
      for (const item of rows) {
        if (Array.isArray(item)) {
          const group = prune(item);
          if (group.length || !item.length) kept.push(group);
        } else if (removed.has(moduleId(item)) || matchModule(moduleId(item),item)) {
          touched = true;
        } else {
          kept.push(item);
        }
      }
      return kept;
    }
    if (Array.isArray(d.hierarchy)) d.hierarchy = prune(d.hierarchy);
    if (obj(d.pagebackContext) && Array.isArray(d.pagebackContext.components))
      d.pagebackContext.components = prune(d.pagebackContext.components);
    const tree = d.hierarchy && d.hierarchy.structure;
    if (Array.isArray(tree)) d.hierarchy.structure = prune(tree);
    if (obj(tree)) {
      for (const key of Object.keys(tree)) {
        if (removed.has(key) || moduleKey.test(key)) remove(tree,key);
        else if (Array.isArray(tree[key])) tree[key] = prune(tree[key]);
      }
    }
    for (const k of ['secScreen','basement','basementConfig','recommend','nativeBasementData'])
      remove(d.global,k);
    for (const k of ['nativeBasementData','basementTip','basementConfig','secScreen']) remove(d,k);
    return touched;
  }
  function cleanFeed(d) {
    let touched = false;
    if (!obj(d.containers)) return false;
    for (const [key,c] of Object.entries(d.containers)) {
      if (!myFeed.test(key) || !obj(c)) continue;
      for (const part of [c.base, c.delta, c]) {
        if (!obj(part)) continue;
        for (const list of ['sections','sectionList','insertSections','extSections']) {
          if (Array.isArray(part[list]) && part[list].length) {
            part[list] = [];
            touched = true;
          }
        }
        const page = part.pageParams;
        if (obj(page) && ![true, 'y', 'true', 1, '1'].includes(page.isLastPage)) {
          page.isLastPage = typeof page.isLastPage === 'boolean' ? true : 'y';
          touched = true;
        }
      }
    }
    return touched;
  }
  function cleanOverseas(d) {
    const feeds = d.data && d.data.htaofeeds;
    if (!obj(feeds) || !/mtb_ovs_feeds_container$/i.test(feeds.type || '') || !obj(feeds.fields)) return false;
    if (!Array.isArray(feeds.fields.ultronSubCardVOS)) return false;
    feeds.fields.ultronSubCardVOS = [];
    const structure = d.hierarchy && d.hierarchy.structure;
    if (obj(structure)) {
      for (const key of Object.keys(structure))
        if (/^mytbExtendBlock_\d+$/.test(key) && Array.isArray(structure[key])) structure[key] = [];
    }
    if (obj(d.global) && obj(d.global.echo)) d.global.echo.end = 'true';
    return true;
  }
  // JSON.parse 会舍入部分 16 位以上整数。改动时以原始数字文本写回，保留订单号等字段。
  function editJSON(text, edit, allowArray = false) {
    const raw = [];
    const marker = '__tb_int_raw_';
    if (text.includes(marker)) throw Error('reserved token');
    const guarded = /[0-9]{16}/.test(text) ? text.replace(/"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[Ee][+-]?\d+)?/g, token => {
      if (token[0] === '"') {
        if (token.includes('\\u') && JSON.parse(token).includes(marker)) throw Error('reserved token');
        return token;
      }
      if (token.length < 16) return token;
      raw.push(token);
      return '"' + marker + raw.length + '"';
    }) : text;
    const root = JSON.parse(guarded);
    if (!obj(root) && !(allowArray && Array.isArray(root))) return text;
    if (!edit(root)) return text;
    const json = JSON.stringify(root);
    return raw.length ? json.replace(/"__tb_int_raw_(\d+)"/g, (s,n) => raw[n-1] || s) : json;
  }
  function utf8Size(text) {
    let n = 0;
    for (const c of text) {
      const code = c.codePointAt(0);
      n += code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    }
    return n;
  }
  // 保持 SSE 帧、换行和未知事件不变，仅在改动后同步帧尾的字节数。
  function editBody(text, edit) {
    if (/^\s*\{/.test(text)) return editJSON(text,edit);
    if (!/^data:[ \t]*\{/m.test(text)) return text;
    const chunks = text.split(/(\r?\n\r?\n)/);
    let changed = false;
    for (let i=0; i<chunks.length; i+=2) {
      const block = chunks[i];
      const trailer = /^event:[ \t]*trailer[ \t]*\r?$/im.test(block);
      if (trailer && !changed) continue;
      if ((block.match(/^data:/gm) || []).length > 1) return text;
      const size = trailer ? utf8Size(chunks.slice(0,i).join('')) : 0;
      chunks[i] = block.replace(/^(data:[ \t]*)(\{[^\r\n]*)$/gm, (line,prefix,payload) => {
        const out = editJSON(payload,trailer ? t => {
          if (!own(t,'x-bin-length')) return false;
          t['x-bin-length'] = typeof t['x-bin-length'] === 'number' ? size : String(size);
          return true;
        } : edit);
        if (out === payload) return line;
        changed = true;
        return prefix + out;
      });
    }
    return changed ? chunks.join('') : text;
  }
  // 共享的商品推荐接口只在明确请求单个「我的淘宝」容器时提前结束。
  // 混合容器、无法确认的请求与其他页面继续交给服务器。
  function emptyMineFeed(api, req) {
    if (api.toLowerCase() !== 'mtop.relationrecommend.newfacerecommend.recommend') return {};
    if (!/^https:\/\/guide-acs\.m\.taobao\.com(?::443)?\/gw\/mtop\.relationrecommend\.newfacerecommend\.recommend\/1\.0\/(?:\?|$)/i.test(req.url)) return {};
    if (req.method !== 'POST' || typeof req.body !== 'string' || req.body.length > 262144) return {};
    const query = req.url.split('?')[1] || '';
    if (/(?:^|&)(?:data|container(?:s|Ids?)?)=|recommend_/i.test(query)) return {};
    let payload = req.body.trim();
    if (!payload.startsWith('{')) {
      if (!/^data=[^&]+$/.test(payload)) return {};
      payload = decodeURIComponent(payload.slice(5).replace(/\+/g,' '));
    }
    if (!/recommend_my_taobao/.test(payload)) return {};
    const parsed = JSON.parse(payload);
    if (!obj(parsed) || own(parsed,'containerIds') || own(parsed,'containerList')) return {};
    let id;
    if (own(parsed,'containerId')) {
      if (typeof parsed.containerId !== 'string') return {};
      id = parsed.containerId;
    }
    if (own(parsed,'containers')) {
      const map = typeof parsed.containers === 'string' ? JSON.parse(parsed.containers) : parsed.containers;
      if (!obj(map) || Object.keys(map).length !== 1) return {};
      const key = Object.keys(map)[0];
      if (!obj(map[key]) || (id !== undefined && key !== id)) return {};
      id = key;
    }
    if (id !== 'recommend_my_taobao_main' && id !== 'recommend_my_taobao') return {};
    if ((payload.match(/recommend_[a-z0-9_]+/ig) || []).some(x => x !== id)) return {};
    const containers = { [id]: {base: {
      containerId:id, sections:[], insertSections:[], success:true,
      pageParams:{isLastPage:'y',pageNum:0,pageTotal:0,itemLastCount:0}
    }}};
    return {response:{
      status:200, headers:{'Content-Type':'application/json;charset=UTF-8','Cache-Control':'no-store'},
      body:JSON.stringify({api:api.toLowerCase(),v:'1.0',ret:['SUCCESS::调用成功'],data:{containers}})
    }};
  }
  // 闪购搜索中间页。字段参考 Hey-sayiwanna/Surge-Modules 的 TaobaoFlash。
  // 仅识别专用接口的两种 block，不按商户名称或标题匹配。
  const flashEndpoint = /^https?:\/\/(?:(?:waimai-guide|shopping|mtop)\.ele\.me|(?:(?:trade|guide)-)?acs\.m\.taobao\.com(?:\.gds\.alibabadns\.com)?)(?::443)?\/(?:gw|h5)\/mtop\.relationrecommend\.elemetinyapprecommend\.recommend(?:\/|[?]|$)/i;
  function trimFlashGroup(group) {
    if (!obj(group) || !Array.isArray(group.blocks)) return false;
    const kept = group.blocks.filter(block => !obj(block) ||
      (block.code !== 'SEARCH_HOT_WORDS' && block.code !== 'HOT_BOARDS'));
    if (kept.length === group.blocks.length) return false;
    group.blocks = kept;
    return true;
  }
  function trimFlashResult(result) {
    if (!Array.isArray(result)) return false;
    let changed = false;
    for (const group of result) {
      if (trimFlashGroup(group)) changed = true;
    }
    return changed;
  }
  function trimFlashPacket(packet) {
    if (Array.isArray(packet.ret) && packet.ret.length && !packet.ret.every(x => /^SUCCESS\b/i.test(String(x)))) return false;
    if (packet.api && !/^mtop\.relationrecommend\.elemetinyapprecommend\.recommend$/i.test(packet.api)) return false;
    const data = packet.data;
    if (!obj(data)) return false;
    if (typeof data.result !== 'string') return trimFlashResult(data.result);
    // 有些版本的 result 是内嵌 JSON。沿用长整数保护，不转换其他字段。
    const out = editJSON(data.result, trimFlashResult, true);
    if (out === data.result) return false;
    data.result = out;
    return true;
  }
  function cleanFlashResponse(resp) {
    if (!resp || Number(resp.status || 200) !== 200) return {};
    const body = resp.body;
    if (typeof body !== 'string' || body.length > 4194304 || !/SEARCH_HOT_WORDS|HOT_BOARDS/.test(body)) return {};
    // H5 可有 mtopjsonp 数字回调。仅解析包裹内的 JSON，保留回调和分隔符。
    const wrapper = /^(\s*mtopjsonp\d+\s*\(\s*)(\{[\s\S]*\})(\s*\)\s*;?\s*)$/.exec(body);
    const text = wrapper ? wrapper[2] : body;
    if (!/^\s*\{/.test(text)) return {};
    const out = editJSON(text,trimFlashPacket);
    if (out === text) return {};
    return {body:wrapper ? wrapper[1] + out + wrapper[3] : out};
  }
  // 淘宝内闪购首页的独立悬浮组件和红包提醒。
  // 接口及组件名参考 Hey-sayiwanna/Surge-Modules 中的 TaobaoFlash 与 TaobaoGlobal。
  const homeRoute = /^https?:\/\/(?:waimai-guide|shopping|mtop)\.ele\.me(?::443)?\/(?:gw|h5)\/(mtop\.alsc\.eleme\.miniapp\.(?:collection\.)?homepagev\d+(?:\.static|\.meishi)?)(?:\/|[?]|$)/i;
  const noticeRoute = /^https?:\/\/waimai-guide\.ele\.me(?::443)?\/gw\/mtop\.alsc\.upp\.tbet\.floatrodassetquery(?:\/|[?]|$)/i;
  function isTaobaoChannel(req) {
    const headers = req.headers || {};
    const key = Object.keys(headers).find(k => k.toLowerCase() === 'x-appkey');
    if (key) return String(headers[key]).trim() === '21380790';
    const query = req.url.split('?')[1] || '';
    const appkey = /(?:^|&)appkey=([^&]*)/i.exec(query);
    if (appkey) return appkey[1] === '21380790';
    // 没有显式应用标识时只认闪购专用场景，不读取其他账户信息。
    const onHomepage = homeRoute.test(req.url);
    const named = s => {
      if (typeof s !== 'string' || s.length > 262144) return false;
      for (let i = 0; i < 3; i++) {
        if (/(?:^|&)bizCode=TAOBAO_WAIMAI(?:&|$)|"bizCode"\s*:\s*"TAOBAO_WAIMAI"/.test(s)) return true;
        if (onHomepage && /(?:^|&)sceneCode=tb_miniapp_hourly_delivery(?:_list)?(?:&|$)|"sceneCode"\s*:\s*"tb_miniapp_hourly_delivery(?:_list)?"|"scene"\s*:\s*"tbmini:subsidy:homepage"/.test(s)) return true;
        if (!s.includes('%')) break;
        try { s = decodeURIComponent(s.replace(/\+/g,' ')); } catch (_) { break; }
      }
      return false;
    };
    return named(query) || named(req.body);
  }
  function flashSwitch(name) {
    const value = typeof $argument === 'object' && $argument ? $argument[name] : undefined;
    return value === undefined || value === true || value === 'true';
  }
  // 只响应浮条展示查询，领券、券列表、结算和订单不走这个接口。
  function emptyFlashNotice(req) {
    if (!flashSwitch('hideFlashBar') || !isTaobaoChannel(req)) return {};
    if (req.method && !/^(?:GET|POST)$/i.test(req.method)) return {};
    const resultObj = {status:'SUCCESS',extInfo:{}};
    for (const slot of ['upUnifiedResults','downUnifiedResults','consumeRightSendDTOS',
      'rightSendDTOS','timeOutFreeOrderRightSendDTOS']) resultObj[slot] = [];
    const reply = {
      api:'mtop.alsc.upp.tbet.floatrodassetquery', v:'1.0',
      ret:['SUCCESS::调用成功'], data:{resultObj,systemTimestamp:Date.now(),canRetry:false}
    };
    return {response:{status:200,headers:{'Content-Type':'application/json; charset=utf-8',
      'Cache-Control':'no-store'},body:JSON.stringify(reply)}};
  }
  function trimFlashHome(req, resp, api) {
    const hideFloat = flashSwitch('hideFlashFloat'), hideBar = flashSwitch('hideFlashBar');
    if ((!hideFloat && !hideBar) || !resp || Number(resp.status || 200) !== 200 || !isTaobaoChannel(req)) return {};
    const body = resp.body;
    if (typeof body !== 'string' || body.length > 6291456 ||
        !/frontend_float_template|home_float_redpacket_v1|homepage_redpackage_use_banner_v1|不抽可惜|interact_center|engage-hub|外卖红包待使用/.test(body)) return {};
    const clean = packet => {
      if (!obj(packet.data) || (packet.api && String(packet.api).toLowerCase() !== api.toLowerCase())) return false;
      if (Array.isArray(packet.ret) && !packet.ret.every(x => /^SUCCESS\b/i.test(String(x)))) return false;
      const layout = obj(packet.structure) && !obj(packet.data.structure) ? packet : packet.data;
      const table = obj(layout.data) ? layout.data : null;
      const order = obj(layout.structure) && Array.isArray(layout.structure.root) ? layout.structure.root : null;
      if (!table && !order) return false;
      const drop = new Set();
      if (hideFloat) drop.add('frontend_float_template');
      if (hideBar) {
        drop.add('homepage_redpackage_use_banner_v1');
        drop.add('home_float_redpacket_v1');
      }
      // 对可能复用的浮层，必须另外命中目标文案。普通轮播横幅和购物车不参与匹配。
      if (table) for (const k of ['homepage_floating_template','suspension_template','anonymous_float_template']) {
        if (!obj(table[k])) continue;
        const content = JSON.stringify(table[k]);
        if ((hideFloat && /不抽可惜|interact_center|engage-hub/.test(content)) ||
            (hideBar && content.includes('外卖红包待使用'))) drop.add(k);
      }
      let changed = false;
      if (table) for (const name of drop) {
        if (own(table,name)) { delete table[name]; changed = true; }
      }
      if (order) {
        const kept = order.filter(item => !drop.has(typeof item === 'string' ? item : item && item.code));
        if (kept.length !== order.length) { layout.structure.root = kept; changed = true; }
      }
      return changed;
    };
    const wrapper = /^(\s*mtopjsonp\d+\s*\(\s*)(\{[\s\S]*\})(\s*\)\s*;?\s*)$/.exec(body);
    const raw = wrapper ? wrapper[2] : body;
    const output = editBody(raw,clean);
    if (output === raw) return {};
    return {body:wrapper ? wrapper[1] + output + wrapper[3] : output};
  }
  // 推荐页的活动浮条和页面内的横幅在不同数组中。只改浮层，保留其他弹层及普通 sections。
  const campaignRoute = /^https:\/\/guide-acs\.m\.taobao\.com(?:\.gds\.alibabadns\.com)?(?::443)?\/gw\/(mtop\.taobao\.wireless\.home\.newface\.awesome\.(?:new)?get)\/1\.0\/(?:\?|$)/i;
  function cleanHomeCampaign(packet, api) {
    if (String(packet.api).toLowerCase() !== api.toLowerCase() ||
        !Array.isArray(packet.ret) || !packet.ret.length ||
        !packet.ret.every(x => /^SUCCESS\b/i.test(String(x)))) return false;
    const containers = packet.data && packet.data.containers;
    const home = containers && containers.newface_home_sub;
    if (!obj(home)) return false;
    let changed = false;
    for (const part of [home.base, home.delta]) {
      if (!obj(part) || !Array.isArray(part.homePagePopDatas)) continue;
      const remaining = part.homePagePopDatas.filter(group => {
        if (!obj(group) || group.businessID !== 'Page_Home@float_banner' ||
            !Array.isArray(group.sections)) return true;
        const kept = group.sections.filter(section => {
          if (!obj(section) || (section.sectionBizCode && section.sectionBizCode !== group.businessID)) return true;
          const primary = section.item && section.item[0];
          const smart = primary && primary.smartContent;
          const name = (section.template && section.template.name) || (smart && smart.dxTemplate);
          return name !== 'm_home_campaign_bottom_bar';
        });
        if (kept.length === group.sections.length) return true;
        changed = true;
        group.sections = kept;
        return kept.length > 0;
      });
      // 与无活动时服务端下发的空数组一致。
      if (remaining.length !== part.homePagePopDatas.length) part.homePagePopDatas = remaining;
    }
    return changed;
  }
  function main() {
    const campaign = campaignRoute.exec($request.url);
    if (campaign) {
      if (typeof $response === 'undefined' || !$response || Number($response.status) !== 200 ||
          !isTaobaoChannel($request)) return {};
      const body = $response.body;
      if (typeof body !== 'string' || body.length > 4194304 ||
          !body.includes('m_home_campaign_bottom_bar') || !body.includes('homePagePopDatas')) return {};
      const out = editBody(body, packet => cleanHomeCampaign(packet, campaign[1]));
      return out === body ? {} : {body:out};
    }
    if (noticeRoute.test($request.url))
      return typeof $response === 'undefined' || !$response ? emptyFlashNotice($request) : {};
    const homeMatch = homeRoute.exec($request.url);
    if (homeMatch) return typeof $response === 'undefined' ? {} : trimFlashHome($request,$response,homeMatch[1]);
    if (flashEndpoint.test($request.url))
      return typeof $response === 'undefined' ? {} : cleanFlashResponse($response);
    const match = /^https?:\/\/(?:(?:trade|guide)-)?acs\.m\.taobao\.com(?:\.gds\.alibabadns\.com)?(?::443)?\/gw\/([^/?#]+)\//i.exec($request.url);
    if (!match) return {};
    const api = match[1];
    if (typeof $response === 'undefined' || !$response) return emptyMineFeed(api,$request);
    if ($response.status && Number($response.status)!==200) return {};
    const isMine = profile.test(api), isFeed = recommender.test(api);
    if (!isMine && !isFeed && !overseas.test(api)) return {};
    const body = $response.body;
    if (typeof body !== 'string' || !body || body.length > 4194304) return {};
    if (isFeed && !/recommend_(?:my_taobao|mytaobao|mytb|mtb)/i.test(body)) return {};
    const output = editBody(body,packet => {
      if (Array.isArray(packet.ret) && packet.ret.some(v=>/^FAIL/i.test(String(v)))) return false;
      const data = obj(packet.data) ? packet.data : null;
      if (isMine) {
        let changed = false;
        if (data) changed = cleanProfile(data);
        if (packet.hierarchyData || packet.hierarchy || packet.pagebackContext) changed = cleanProfile(packet) || changed;
        return changed;
      }
      if (!data) return false;
      return isFeed ? cleanFeed(data) : cleanOverseas(data);
    });
    return output !== body ? {body:output} : {};
  }
  let result = {};
  try { result = main(); } catch (_) { /* 无法识别的响应原样返回 */ }
  $done(result);
})();
