// AcFun 优化：动态页默认打开视频页
(function () {
  var done = function (body) { $done(body ? { body: body } : {}); };
  var obj;
  try { obj = JSON.parse($response.body); } catch (e) { return done(); }
  if (!obj || typeof obj !== 'object') return done();
  var changed = false;
  // system/startup
  if ('followFeedDefaultEnterDougaTab' in obj && obj.followFeedDefaultEnterDougaTab !== true) {
    obj.followFeedDefaultEnterDougaTab = true; changed = true;
  }
  // abTest/config
  var cfg = obj.config;
  if (cfg && typeof cfg === 'object') {
    if ('enableVideoTabDefault' in cfg && cfg.enableVideoTabDefault !== true) {
      cfg.enableVideoTabDefault = true; changed = true;
    }
    if ('Dynamic_default_tab' in cfg && cfg.Dynamic_default_tab !== true) {
      cfg.Dynamic_default_tab = true; changed = true;
    }
  }
  done(changed ? JSON.stringify(obj) : null);
})();
