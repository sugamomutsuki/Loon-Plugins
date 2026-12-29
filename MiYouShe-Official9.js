// 米游社 · 默认选中原生「官方」标签，不增删版块。
(function () {
  "use strict";
  const api = /^https:\/\/bbs-api(?:-ab|-static)?\.miyoushe\.com\/forum\/api\/getDiscussionByGame\/?(?:\?|$)/;
  // 启动配置中包含「官方」入口的游戏。大别野和未知分区原样放行。
  const games = [1, 2, 3, 4, 6, 8, 9, 10];

  function enabled() {
    let args = typeof $argument === "undefined" ? null : $argument;
    if (typeof args === "string") args = JSON.parse(args);
    const value = Array.isArray(args) ? args[0] :
      args && typeof args === "object" ? args.officialDefault : args;
    return value == null || value === true || value === "true" || value === 1 || value === "1";
  }

  function numeric(value) {
    return (typeof value === "number" || typeof value === "string") && /^\d{1,9}$/.test(String(value));
  }

  function rewrite() {
    if (!api.test($request.url) || !enabled()) return {};
    const raw = $response.body;
    const root = JSON.parse(raw);
    if (!root || (root.retcode != null && Number(root.retcode) !== 0)) return {};
    const d = root.data && root.data.discussion;
    if (!d || !numeric(d.game_id) || !games.includes(Number(d.game_id))) return {};
    if (!numeric(d.default_feed_tab) || !numeric(d.default_feed_forum_id)) return {};

    // 5 选择「官方」，0 清除普通版块指定值。仅替换原文中这两个数字，保留长整数精度。
    const defaults = {default_feed_tab: 5, default_feed_forum_id: 0};
    const seen = new Set();
    const body = raw.replace(/("(default_feed_(?:tab|forum_id))"\s*:\s*)("\d{1,9}"|\d{1,9})(?=\s*[,}])/g,
      (match, prefix, key, field) => {
        if (seen.has(key) || JSON.parse(field) !== d[key]) throw Error("ambiguous field");
        seen.add(key);
        return prefix + (typeof d[key] === "string" ? '"' + defaults[key] + '"' : defaults[key]);
      });
    return seen.size === 2 && body !== raw ? {body} : {};
  }

  let result = {};
  try { result = rewrite(); } catch (_) { /* 无法识别的响应原样放行。 */ }
  $done(result);
})();
