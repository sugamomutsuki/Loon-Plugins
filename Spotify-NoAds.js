// Loon · Spotify iOS · 清空赞助卡片广告
// 仅修改返回到客户端的 ads 响应。无网络请求，不保存数据。
(function () {
  "use strict";
  try {
    const body = JSON.parse($response.body);
    if (body && body.pod && Array.isArray(body.pod["embedded-npv"])) {
      body.pod["embedded-npv"] = [];
      $done({body: JSON.stringify(body)});
      return;
    }
  } catch (_) {}
  $done({});
})();
