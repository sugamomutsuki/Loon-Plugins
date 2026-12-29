// 米游社 8.4 · 仅在首页分区响应中尝试指定「官方」，保留原始内容请求。
(function () {
  "use strict";
  const api = /^https:\/\/bbs-api(?:-ab|-static)?\.miyoushe\.com\/forum\/api\/getDiscussionByGame\/?(?:\?|$)/;
  const officialIDs = {1:6, 2:28, 3:31, 4:33, 6:53, 8:58, 9:947, 10:949};
  const log = message => console.log("[米游社·官方 8.4] " + message);

  function number(v) {
    return (typeof v === "string" || typeof v === "number") && /^\d{1,9}$/.test(String(v)) ? Number(v) : null;
  }

  // 公开版块列表中「官方」的 src_type 为 2，show_type 为 3。
  // 不复用普通版块的图标、分类、帖子或链接。只在 B / C 下补缺失的条目。
  function officialEntry(game, id, visible) {
    return {
      id, game_id: game, name: "官方", des: "", order: 0, visible,
      src_type: 2, show_type: 3, view_type: 1, default_tab: game >= 9 ? 0 : 1,
      create_type: game === 1 ? 1 : 0, post_limit: 1, max_top: 3,
      post_order: game >= 9 ? "" : [1, 6, 8].includes(game) ? "create" : "reply",
      reply_type: game >= 8 ? 0 : 1, edit_post: game >= 8 ? 0 : 1,
      icon: "", icon_pure: "", header_image: "", read_me: "",
      post_num: 0, today_post: 0, forum_cate: [], video_cate: []
    };
  }

  // 只改原文中唯一的目标字段，避免重新序列化长整数或改动帖子。
  function setNumber(raw, d, key, value) {
    const pattern = new RegExp('("' + key + '"\\s*:\\s*)("\\d{1,9}"|\\d{1,9})(?=\\s*[,}])', 'g');
    let count = 0;
    const result = raw.replace(pattern, (match, prefix, field) => {
      if (JSON.parse(field) !== d[key]) throw Error("ambiguous field");
      count++;
      return prefix + (typeof d[key] === "string" ? '"' + value + '"' : value);
    });
    if (count !== 1) throw Error("field count");
    return result;
  }

  function rewrite() {
    let args = typeof $argument === "undefined" ? {} : ($argument || {});
    if (typeof args === "string") args = JSON.parse(args);
    const option = (key, index) => Array.isArray(args) ? args[index] : args[key];
    if (String(option("officialDefault", 0)) === "false" || !api.test($request.url)) return {};
    const label = option("officialMode", 1);
    const plan = label == null ? "A" : String(label).trim().charAt(0);
    if (!/^[ABC]$/.test(plan)) return {};
    const raw = $response.body;
    const root = JSON.parse(raw);
    if (!root || (root.retcode != null && Number(root.retcode) !== 0)) return {};
    const d = root.data && root.data.discussion;
    if (!d || number(d.default_feed_tab) == null || number(d.default_feed_forum_id) == null) return {};
    const game = number(d.game_id);
    const id = officialIDs[game];
    if (!id) return {};
    // A 单独验证原生入口 5。B / C 使用已在酒馆验证的「4 + 列表内 ID」。
    const native = plan === "A";
    let body = setNumber(raw, d, "default_feed_tab", native ? 5 : 4);
    body = setNumber(body, d, "default_feed_forum_id", native ? 0 : id);
    let added = false;
    if (!native) {
      const list = d.forums;
      if (!Array.isArray(list) || !list.length || list.some(f =>
          !f || !number(f.id) || (f.game_id != null && number(f.game_id) !== game))) return {};
      const existing = list.filter(f => number(f.id) === id || f.name === "官方");
      if (existing.length) {
        if (existing.length !== 1 || number(existing[0].id) !== id || existing[0].name !== "官方") return {};
      } else {
        const entry = officialEntry(game, id, plan === "B" ? 1 : 0);
        let hits = 0;
        body = body.replace(/"forums"\s*:\s*\[/g, prefix => {
          hits++;
          return prefix + JSON.stringify(entry) + ",";
        });
        if (hits !== 1) return {};
        const check = JSON.parse(body).data.discussion.forums;
        if (check.length !== list.length + 1 || check[0].id !== id) return {};
        added = true;
      }
    }
    log("方案=" + plan + " 游戏=" + game + " 标签=" + (native ? 5 : 4) +
        " 版块=" + (native ? 0 : id) + " 补入=" + (added ? "是" : "否"));
    return body === raw ? {} : { body };
  }

  let result = {};
  try { result = rewrite(); } catch (_) { log("格式异常，已原样放行"); }
  $done(result);
})();
