// 米游社 8.3 · 固定启动类型 4，测试第二个字段如何选择首页标签。
(function () {
  "use strict";
  const api = /^https:\/\/bbs-api(?:-ab|-static)?\.miyoushe\.com\/forum\/api\/getDiscussionByGame\/?(?:\?|$)/;
  // 根据 getGameList 的 has_wiki 和 home_first_forum.position 推算「官方」的位置。
  // 这是假设，需用真机验证。没有官方入口的分区保持原样。
  const wiki = {1:true, 2:true, 3:false, 4:true, 6:false, 8:false, 9:false, 10:false};
  const log = message => console.log("[米游社·官方 8.3] " + message);

  function number(v) {
    return (typeof v === "string" || typeof v === "number") && /^\d{1,9}$/.test(String(v)) ? Number(v) : null;
  }

  function target(d, plan) {
    const game = number(d.game_id);
    if (wiki[game] == null) return null;
    if (plan === "B") {
      // 仅对原神做对照，避免在其他分区打开无关版块。
      if (game !== 2 || !Array.isArray(d.forums)) return null;
      const tavern = d.forums.find(f => f && f.name === "酒馆" && number(f.id) === 26);
      if (!tavern || (tavern.game_id != null && number(tavern.game_id) !== game)) return null;
      return number(tavern.id);
    }
    const index = wiki[game] ? 2 : 1;
    if (plan === "A") return index;
    if (plan === "C") return index + 1;
    return null;
  }

  function rewrite() {
    let args = typeof $argument === "undefined" ? {} : ($argument || {});
    if (typeof args === "string") args = JSON.parse(args);
    const option = (key, index) => Array.isArray(args) ? args[index] : args[key];
    if (String(option("officialDefault", 0)) === "false" || !api.test($request.url)) return {};
    const label = option("positionTest", 1);
    const plan = label == null ? "A" : String(label).trim().charAt(0);
    const raw = $response.body;
    const root = JSON.parse(raw);
    if (!root || (root.retcode != null && Number(root.retcode) !== 0)) return {};
    const d = root.data && root.data.discussion;
    if (!d || number(d.default_feed_tab) == null || number(d.default_feed_forum_id) == null) return {};
    const id = target(d, plan);
    if (id == null) return {};

    // 只替换两处已有的值，不改版块列表、内容请求、其他字段和长整数。
    const values = {default_feed_tab:4, default_feed_forum_id:id};
    let body = raw;
    for (const key of Object.keys(values)) {
      const pattern = new RegExp('("' + key + '"\\s*:\\s*)("\\d{1,9}"|\\d{1,9})(?=\\s*[,}])', 'g');
      let hits = 0;
      body = body.replace(pattern, (match, prefix, field) => {
        hits++;
        if (JSON.parse(field) !== d[key]) throw Error("ambiguous");
        return prefix + (typeof d[key] === "string" ? '"' + values[key] + '"' : values[key]);
      });
      if (hits !== 1) return {};
    }
    log("方案=" + plan + " 游戏=" + number(d.game_id) + " 标签=" + d.default_feed_tab +
        "→4 版块=" + d.default_feed_forum_id + "→" + id);
    return body === raw ? {} : { body };
  }
  let result = {};
  try { result = rewrite(); } catch (_) { log("格式异常，已原样放行"); }
  $done(result);
})();
