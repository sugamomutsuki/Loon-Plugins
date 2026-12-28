// YouTube 自动翻译字幕修复：拦截 timedtext 的 tlang 请求，
// 取原字幕后用 Google 翻译（免密钥，分批）翻成中文返回 json3。
(function () {
  var args = {};
  try { if (typeof $argument === 'object') args = $argument;
    else String($argument || '').split(',').forEach(function (kv) { var i = kv.indexOf('='); if (i > 0) args[kv.slice(0, i).trim()] = kv.slice(i + 1).trim(); });
  } catch (e) {}
  var key = (args.deeplKey || '').trim();
  if (key && key.slice(-3) !== ':fx') key += ':fx';
  var url = $request.url;
  if (!/[?&]tlang=/.test(url)) { $done({}); return; }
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
      var t = ev.segs.map(function (s) { return s.utf8 || ''; }).join('').replace(/\n/g, ' ').trim();
      if (t) { texts.push(t); idx.push(i); }
    });
    if (!texts.length) { $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: data } }); return; }
    var batches = [];
    for (var i = 0; i < texts.length; i += 50) batches.push(texts.slice(i, i + 50));
    var results = new Array(texts.length);
    var pending = batches.length, offset = 0;
    batches.forEach(function (batch) {
      var start = offset; offset += batch.length;
      var body = batch.map(function (t) { return 'text=' + encodeURIComponent(t); }).join('&') + '&target_lang=ZH';
      $httpClient.post({
        url: 'https://api-free.deepl.com/v2/translate',
        headers: { 'Authorization': 'DeepL-Auth-Key ' + key, 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      }, function (e2, r2, d2) {
        try {
          var tr = JSON.parse(d2).translations || [];
          tr.forEach(function (t, j) { results[start + j] = t.text; });
        } catch (e3) {}
        if (--pending === 0) {
          idx.forEach(function (evIdx, j) {
            if (results[j]) events[evIdx].segs = [{ utf8: results[j] }];
          });
          $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(json) } });
        }
      });
    });
  });
})();
