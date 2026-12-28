// YouTube 自动翻译字幕修复：拦截 timedtext 的 tlang 请求，
// 取原字幕后用 Google 翻译（免密钥，分批）翻成中文返回 json3。
(function () {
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
    var SEP = '\n@@@\n';
    var batches = [], cur = [], curLen = 0;
    texts.forEach(function (t) {
      if (cur.length >= 30 || curLen + t.length > 1500) { batches.push(cur); cur = []; curLen = 0; }
      cur.push(t); curLen += t.length + 5;
    });
    if (cur.length) batches.push(cur);
    var results = new Array(texts.length);
    var pending = batches.length, offset = 0;
    batches.forEach(function (batch) {
      var start = offset; offset += batch.length;
      var u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=' +
        encodeURIComponent(batch.join(SEP));
      $httpClient.get({ url: u }, function (e2, r2, d2) {
        try {
          var arr = JSON.parse(d2);
          var joined = arr[0].map(function (x) { return x[0]; }).join('');
          var parts = joined.split(/@@@/);
          parts.forEach(function (p, j) { if (j < batch.length) results[start + j] = p.trim(); });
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
