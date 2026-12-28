// AcFun 优化：动态页默认打开视频页
(function () {
  var done = function (body) { $done(body ? { body: body } : {}); };
  var obj;
  try { obj = JSON.parse($response.body); } catch (e) { return done(); }
  if (!obj || typeof obj !== 'object') return done();
  var opt = { dynamicVideo: true, blankSelection: true, blankSearchWords: true, hideSignIn: true, blankSearchPage: true };
  try {
    if (typeof $argument === 'object' && $argument) {
      for (var k in $argument) opt[k] = $argument[k];
    } else if (typeof $argument === 'string' && $argument) {
      $argument.split(',').forEach(function (pair) {
        var kv = pair.split('=');
        if (kv.length === 2) opt[kv[0].trim()] = kv[1].trim() !== 'false';
      });
    }
  } catch (e) {}
  var url = ($request && $request.url) || '';
  if (url.indexOf('/selection/feed') !== -1) {
    if (!opt.blankSelection) return done();
    if (Array.isArray(obj.body) && obj.body.length) {
      var g = obj.body[0] || {};
      obj.body = [{ schema: g.schema || 'monkey_mountain', title: '', bodyContents: [] }];
      if ('pcursor' in obj) obj.pcursor = 'no_more';
      if ('isNew' in obj) obj.isNew = false;
      return done(JSON.stringify(obj));
    }
    var emptied = false;
    ['body', 'data', 'list', 'feeds', 'feedList', 'items', 'result'].forEach(function (k) {
      if (Array.isArray(obj[k]) && obj[k].length) { obj[k] = []; emptied = true; }
      else if (obj[k] && typeof obj[k] === 'object') {
        ['list', 'feeds', 'feedList', 'items', 'data'].forEach(function (k2) {
          if (Array.isArray(obj[k][k2]) && obj[k][k2].length) { obj[k][k2] = []; emptied = true; }
        });
      }
    });
    return done(emptied ? JSON.stringify(obj) : null);
  }
  if (url.indexOf('/search/recommend') !== -1 && url.indexOf('/search/recommend/resource') === -1) {
    if (!opt.blankSearchWords) return done();
    var cleared = false;
    (function wipe(o, depth) {
      if (!o || typeof o !== 'object' || depth > 4) return;
      Object.keys(o).forEach(function (k) {
        var v = o[k];
        if (typeof v === 'string' && /word|keyword|title|name|text|placeholder/i.test(k) && v) { o[k] = ''; cleared = true; }
        else if (Array.isArray(v) && v.length && typeof v[0] === 'string') { o[k] = []; cleared = true; }
        else wipe(v, depth + 1);
      });
    })(obj, 0);
    return done(cleared ? JSON.stringify(obj) : null);
  }
  if (url.indexOf('/user/hasSignedIn') !== -1) {
    if (!opt.hideSignIn) return done();
    obj.hasSignedIn = true;
    if ('msg' in obj) obj.msg = '';
    return done(JSON.stringify(obj));
  }
  if (url.indexOf('/search/recommend/resource') !== -1) {
    if (!opt.blankSearchPage) return done();
    delete obj.resourceReco;
    if (Array.isArray(obj.recommend)) obj.recommend = [];
    return done(JSON.stringify(obj));
  }
  if (!opt.dynamicVideo) return done();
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
