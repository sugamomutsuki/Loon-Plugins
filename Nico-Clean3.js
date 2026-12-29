// ニコニコ動画: 首页清理
(function () {
  var hideShort = true, hideFloating = true;
  try {
    var a = $argument;
    if (Array.isArray(a)) {
      hideShort = a[0] !== false && a[0] !== 'false';
      hideFloating = a[1] !== false && a[1] !== 'false';
    }
  } catch (e) {}
  var url = $request.url;
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (hideFloating && url.indexOf('frames.json') !== -1 && data.frames) {
      data.frames.forEach(function (f) {
        if (f.name === 'nicoapp-top-floating') f.items = [];
      });
    }
    if (hideShort && url.indexOf('/v1/recommend') !== -1 && data.recipe && /short/.test(data.recipe.id || '')) {
      data.items = [];
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
