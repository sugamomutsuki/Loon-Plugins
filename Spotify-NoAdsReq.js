// Loon · Spotify iOS · 拦截赞助卡片广告请求
// 直接返回空广告列表，不发出真实请求，不保存数据。
(function () {
  "use strict";
  $done({response: {status: 200, headers: {"Content-Type": "application/json"}, body: '{"pod":{"embedded-npv":[]}}'}});
})();
