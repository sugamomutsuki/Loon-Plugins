// ニコニコ動画: 首页清理
(function () {
  var url = $request.url;
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (url.indexOf('frames.json') !== -1 && data.frames) {
      data.frames.forEach(function (f) {
        if (f.name === 'nicoapp-top-floating') f.items = [];
      });
    }
    if (url.indexOf('/v1/recommend') !== -1 && data.recipe && /short/.test(data.recipe.id || '')) {
      data.items = [];
    }
    if (url.indexOf('nicotop/stage') !== -1) { data.vision = null; }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
