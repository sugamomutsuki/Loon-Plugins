// 中国移动去广告：三条 jq 规则的等价脚本（原 ddgksf2013 ChinaMobileAds.conf）
(function () {
  var done = function (body) { $done(body ? { body: body } : {}); };
  var url = ($request && $request.url) || '';
  var obj;
  try { obj = JSON.parse($response.body); } catch (e) { return done(); }
  if (!obj || typeof obj !== 'object') return done();
  var changed = false;
  if (url.indexOf('/AdInfoFilter/getAdInfos') !== -1) {
    if (Array.isArray(obj.body)) {
      var before = obj.body.length;
      obj.body = obj.body.filter(function (x) { return !x || x.adPosId !== 66283; });
      changed = obj.body.length !== before;
    }
  } else if (url.indexOf('/wallet/v1/floor/banner') !== -1) {
    if (Array.isArray(obj.list) && obj.list.length) { obj.list = []; changed = true; }
  } else if (url.indexOf('/wallet/v1/cornerContentQuery') !== -1) {
    if (Array.isArray(obj.list)) {
      var b2 = obj.list.length;
      obj.list = obj.list.filter(function (x) {
        return !(x && typeof x.angularContent === 'string' && x.angularContent !== '');
      });
      changed = obj.list.length !== b2;
    }
  }
  done(changed ? JSON.stringify(obj) : null);
})();
