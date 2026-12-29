// 米游社优化: 去除开屏广告
(function () {
  try {
    var a = $argument;
    if (Array.isArray(a) && (a[0] === false || a[0] === 'false')) { $done({}); return; }
  } catch (e) {}
  try {
    var obj = JSON.parse($response.body);
    if (obj && obj.data) {
      obj.data.splashes = [];
      obj.data.has_splash = false;
      $done({ body: JSON.stringify(obj) });
      return;
    }
  } catch (e) {}
  $done({});
})();
