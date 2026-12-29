// 米游社: 去除开屏广告
(function () {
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
