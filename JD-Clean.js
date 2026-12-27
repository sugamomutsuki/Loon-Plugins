// 京东优化：我的页楼层清理 + 底栏「逛」移除
// 接口为 api.m.jd.com/client.action，functionId 已加密，按响应内容特征识别：
// - 我的页 personinfoBusiness：others.floors[]，按 refId 过滤楼层
// - 底栏配置：result.navigationOrder + result.modeMap.*.navigationAll[]
// 其余响应原样放行（fail-open）。
(function () {
  'use strict';
  var opts = { hideAssets: true, hideCard: true, hideRecommend: true, hideFindTab: true };
  try {
    if (typeof $argument === 'object' && $argument) {
      for (var k in opts) if (k in $argument) opts[k] = !!$argument[k] && $argument[k] !== 'false';
    } else if (typeof $argument === 'string') {
      $argument.split(',').forEach(function (p) {
        var kv = p.split('='); if (kv.length === 2 && kv[0].trim() in opts) opts[kv[0].trim()] = kv[1].trim() !== 'false';
      });
    }
  } catch (e) {}

  function done(body) { $done(body === undefined ? {} : { body: body }); }

  var raw = $response && $response.body;
  if (!raw || typeof raw !== 'string') return done();
  var isB64 = false, text = raw;
  if (raw.charAt(0) !== '{') {
    try { text = atob(raw.replace(/\s/g, '')); isB64 = true; } catch (e) { return done(); }
    // atob 得到的是 Latin1 字节串，转回 UTF-8
    try { text = decodeURIComponent(escape(text)); } catch (e) {}
  }
  var obj;
  try { obj = JSON.parse(text); } catch (e) { return done(); }
  var changed = false;

  // 我的页楼层
  var floors = obj && obj.others && obj.others.floors;
  if (Array.isArray(floors) && floors.length && floors[0] && ('refId' in floors[0] || 'mId' in floors[0])) {
    var drop = {};
    if (opts.hideAssets) drop['simpleAssetsFloorTN'] = true;      // 优惠券/京豆/红包/购物卡资产卡
    if (opts.hideCard) drop['simpleCardFloorTN'] = true;          // 钱包/京东服务/互动游戏
    if (opts.hideRecommend) drop['recommendfloor'] = true;        // 推荐商品流
    var kept = floors.filter(function (f) { return !drop[f && f.refId] && !drop[f && f.mId]; });
    if (kept.length !== floors.length) { obj.others.floors = kept; changed = true; }
  }

  // 底栏「逛」(functionId=find)
  var result = obj && obj.result;
  if (opts.hideFindTab && result && typeof result.navigationOrder === 'string' && result.modeMap) {
    var order = result.navigationOrder.split(',').filter(function (s) { return s && s !== 'find'; });
    if (order.join(',') !== result.navigationOrder) { result.navigationOrder = order.join(','); changed = true; }
    Object.keys(result.modeMap).forEach(function (mode) {
      var nav = result.modeMap[mode] && result.modeMap[mode].navigationAll;
      if (!Array.isArray(nav)) return;
      var keptNav = nav.filter(function (n) { return n && n.functionId !== 'find' && n.lableName !== '逛'; });
      if (keptNav.length !== nav.length) {
        keptNav.forEach(function (n, i) { n.position = i + 1; });
        result.modeMap[mode].navigationAll = keptNav; changed = true;
      }
    });
  }


  // ---- 合并 kelee「京东」原有处理（同一 client.action 地址只跑一个脚本，避免顶掉）----
  // 开屏广告 start
  if (Array.isArray(obj.images) && 'showTimesDaily' in obj) {
    if (obj.images.length) { obj.images = []; changed = true; }
    if (obj.showTimesDaily !== 0) { obj.showTimesDaily = 0; changed = true; }
  }
  // 首页 welcomeHome：底部通栏/悬浮/顶部动图/资质规则/消费券/logo 楼层 + 二楼
  if (Array.isArray(obj.floorList)) {
    var dropTypes = { bottomXview:1, float:1, photoCeiling:1, ruleFloat:1, searchIcon:1, topRotate:1, tabBarAtmosphere:1, xview:1, popWindow:1 };
    var keptFloors = obj.floorList.filter(function (f) { return f && !dropTypes[f.type] && !dropTypes[f.mId]; });
    if (keptFloors.length !== obj.floorList.length) { obj.floorList = keptFloors; changed = true; }
    if (Array.isArray(obj.webViewFloorList) && obj.webViewFloorList.length) { obj.webViewFloorList = []; changed = true; }
  }
  // 通用 floors（我的页旧版/订单页/物流页）：kelee 原有楼层过滤
  var dropMId = { bigSaleFloor:1, buyOften:1, newAttentionCard:1, newBigSaleFloor:1, newStyleAttentionCard:1,
    newsFloor:1, noticeFloor:1, bannerFloor:1, bpDynamicFloor:1, plusFloor:1, banner:1, jdDeliveryBanner:1 };
  if (opts.hideRecommend) dropMId['recommendfloor'] = 1;
  [obj.floors, obj.others && obj.others.floors].forEach(function (list) {
    if (!Array.isArray(list)) return;
    for (var i = list.length - 1; i >= 0; i--) {
      var f = list[i];
      if (f && dropMId[f.mId]) { list.splice(i, 1); changed = true; continue; }
      if (f && f.mId === 'basefloorinfo' && f.data) {
        ['commonPopup','commonPopup_dynamic','floatLayer'].forEach(function (k) {
          if (k in f.data) { delete f.data[k]; changed = true; }
        });
        ['commonTips','commonWindows'].forEach(function (k) {
          if (Array.isArray(f.data[k]) && f.data[k].length) { f.data[k] = []; changed = true; }
        });
      }
    }
  });
  if (obj.bannerInfo) { delete obj.bannerInfo; changed = true; }
  if (result && (result.iconInfo || result.roofTop)) {
    delete result.iconInfo; delete result.roofTop; changed = true;
  }


  // basicConfig：强制底栏拉最新配置、禁用本地备份底栏（否则删掉的「逛」仍从备份渲染）
  var cfg = obj && obj.data;
  if (cfg && cfg.JDTabBar) {
    if (cfg.JDTabBar.ConfigCenter && cfg.JDTabBar.ConfigCenter.needRequest !== '1') {
      cfg.JDTabBar.ConfigCenter.needRequest = '1'; changed = true;
    }
    if (cfg.JDTabBar.TabbarConfig && cfg.JDTabBar.TabbarConfig.enableBackup !== '0') {
      cfg.JDTabBar.TabbarConfig.enableBackup = '0'; changed = true;
    }

    // 关闭 HTTPDNS 直连 IP 与端到端加密，让核心接口走明文网关被脚本处理
    if (cfg.JDHttpToolKit) {
      var tk = cfg.JDHttpToolKit;
      if (tk.httpdns) { tk.httpdns.httpdns = '0'; tk.httpdns.dnsvip = ''; changed = true; }
      if (tk.dnsvipV6) { tk.dnsvipV6.dnsvip_v6 = ''; changed = true; }
    }
    if (cfg.JDFoundationConfig) {
      var fc = cfg.JDFoundationConfig;
      if (fc.NetworkConfig) { fc.NetworkConfig.encryptTransmission = '0'; fc.NetworkConfig.encryptFailedThreshold = 1; changed = true; }
      if (fc.PhcEngineConfig) { fc.PhcEngineConfig.phcEngineConfig = '0'; changed = true; }
    }
    if (cfg.JDReact && cfg.JDReact.JDReactDNS) { cfg.JDReact.JDReactDNS.switch = '0'; changed = true; }
    if (cfg.JDCart && cfg.JDCart.requestEncryption) { cfg.JDCart.requestEncryption.isRequestBodyEncrypt = '0'; changed = true; }
    if (cfg.JDSearch && cfg.JDSearch.couponEncryptBodySwitcher) { cfg.JDSearch.couponEncryptBodySwitcher.shouldOpenEncrypt = '0'; changed = true; }
    if (cfg.JDMyJd && cfg.JDMyJd.recommendPreloadSwitchV15110 && cfg.JDMyJd.recommendPreloadSwitchV15110.value !== '0') {
      cfg.JDMyJd.recommendPreloadSwitchV15110.value = '0'; changed = true;
    }
  }

  if (!changed) return done();
  var out = JSON.stringify(obj);
  if (isB64) { try { out = btoa(unescape(encodeURIComponent(out))); } catch (e) { return done(); } }
  done(out);
})();
