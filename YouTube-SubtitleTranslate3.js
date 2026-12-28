// YouTube 自动翻译字幕修复：拦截 timedtext 请求，
// 若带 tlang（翻译）参数，先取原字幕，再用 DeepL 翻译后返回 json3。
// argument: deeplKey=xxx,targetLang=ZH
(function () {
  var args = {};
  try {
    if (typeof $argument === 'object') args = $argument;
    else String($argument || '').split(',').forEach(function (kv) {
      var i = kv.indexOf('='); if (i > 0) args[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
    });
  } catch (e) {}
  var key = (args.deeplKey || '').trim();
  if (key && key.slice(-3) !== ':fx') key += ':fx';
  var target = (args.targetLang || 'ZH').toUpperCase();
  var url = $request.url;
  var m = url.match(/[?&]tlang=([^&]+)/);
  if (!m || !key) { $done({}); return; }
  var origUrl = url.replace(/([?&])tlang=[^&]+&?/, '$1').replace(/[?&]$/, '');
  if (!/[?&]fmt=/.test(origUrl)) origUrl += (origUrl.indexOf('?') >= 0 ? '&' : '?') + 'fmt=json3';
  else origUrl = origUrl.replace(/([?&]fmt=)[^&]+/, '$1json3');

  $httpClient.get({ url: origUrl, headers: $request.headers }, function (err, resp, data) {
    if (err || !data) { $done({}); return; }
    var json;
    try { json = JSON.parse(data); } catch (e) { $done({}); return; }
    var events = json.events || [];
    var texts = [], idx = [];
    events.forEach(function (ev, i) {
      if (!ev.segs) return;
      var t = ev.segs.map(function (s) { return s.utf8 || ''; }).join('').trim();
      if (t) { texts.push(t); idx.push(i); }
    });
    if (!texts.length) { $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: data } }); return; }
    // DeepL 每批最多 50 条
    var batches = [];
    for (var i = 0; i < texts.length; i += 50) batches.push(texts.slice(i, i + 50));
    var results = new Array(texts.length);
    var doneCount = 0;
    batches.forEach(function (batch, bi) {
      var body = batch.map(function (t) { return 'text=' + encodeURIComponent(t); }).join('&') +
        '&target_lang=' + encodeURIComponent(target);
      $httpClient.post({
        url: 'https://api-free.deepl.com/v2/translate',
        headers: { 'Authorization': 'DeepL-Auth-Key ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      }, function (e2, r2, d2) {
        try {
          var tr = JSON.parse(d2).translations || [];
          tr.forEach(function (t, j) { results[bi * 50 + j] = t.text; });
        } catch (e3) {}
        if (++doneCount === batches.length) {
          idx.forEach(function (evIdx, k) {
            if (results[k]) events[evIdx].segs = [{ utf8: results[k] }];
          });
          $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) } });
        }
      });
    });
  });
})();
