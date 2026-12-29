// 米游社优化 8.1 · 只处理版区默认项，不改标签顺序、帖子或官方资讯子分类。
(function () {
  "use strict";
  const api = /^https:\/\/bbs-api(?:-ab|-static)?\.miyoushe\.com\/forum\/api\/getDiscussionByGame\/?(?:\?|$)/;
  // 官方可能不在 discussion.forums 中。此表对应启动配置 home_first_forum 中的公开版块。
  const known = {1: 6, 2: 28, 3: 31, 4: 33, 6: 53, 8: 58, 9: 947, 10: 949};
  const log = message => console.log("[米游社·官方 8.1] " + message);

  function number(v) {
    return (typeof v === "string" || typeof v === "number") && /^\d{1,9}$/.test(String(v)) ? Number(v) : null;
  }

  function forumID(game, list) {
    const forums = Array.isArray(list) ? list : [];
    const official = forums.find(f => f && f.name === "官方");
    if (official) {
      if (official.game_id != null && number(official.game_id) !== game) return null;
      return number(official.id) || number(official.forum_id);
    }
    const id = known[game];
    if (!id || forums.some(f => f && number(f.id || f.forum_id) === id)) return null;
    return id;
  }

  function rewrite() {
    let args = typeof $argument === "undefined" ? {} : ($argument || {});
    if (typeof args === "string") args = JSON.parse(args);
    const option = (key, index) => Array.isArray(args) ? args[index] : args[key];
    if (String(option("officialDefault", 0)) === "false" || !api.test($request.url)) return {};
    const choice = number(option("officialTab", 1));
    // 1 是待真机验证的候选值。「官方资讯」的 type=3 仅用于 getNewsList。
    const tab = choice != null && choice <= 3 ? choice : 1;
    const setID = String(option("setOfficialID", 2)) !== "false";
    const raw = $response.body;
    const root = JSON.parse(raw);
    if (!root || (root.retcode != null && Number(root.retcode) !== 0)) return {};
    const d = root.data && root.data.discussion;
    const game = d && number(d.game_id);
    const id = game && forumID(game, d.forums);
    if (!id) return {};

    // 限定单个 discussion 中已存在的数值。出现同名字段时放行，保留其余字节和长整数精度。
    const oldTab = number(d.default_feed_tab);
    const oldID = number(d.default_feed_forum_id);
    if (oldTab == null && oldID == null) return {};
    const changes = {};
    if (oldTab != null && oldTab !== tab) changes.default_feed_tab = tab;
    if (setID && oldID != null && oldID !== id) changes.default_feed_forum_id = id;
    let body = raw;
    for (const key of Object.keys(changes)) {
      const pattern = new RegExp('("' + key + '"\\s*:\\s*)("\\d{1,9}"|\\d{1,9})(?=\\s*[,}])', 'g');
      let hits = 0;
      body = body.replace(pattern, (match, prefix, token) => {
        hits++;
        if (JSON.parse(token) !== d[key]) throw Error("ambiguous");
        return prefix + (typeof d[key] === "string" ? '"' + changes[key] + '"' : changes[key]);
      });
      if (hits !== 1) return {};
    }
    function summary(key, old) {
      if (old == null) return "无";
      return changes[key] == null ? String(old) : old + "→" + changes[key];
    }
    log("游戏=" + game + " 标签=" + summary("default_feed_tab", oldTab) +
        " 版块=" + summary("default_feed_forum_id", oldID));
    return body === raw ? {} : { body };
  }

  let result = {};
  try { result = rewrite(); } catch (_) { log("响应或参数格式异常，已原样放行"); }
  $done(result);
})();
