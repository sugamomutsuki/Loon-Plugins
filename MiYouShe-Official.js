// 米游社优化 · 首页默认官方（v8 测试）
// 只改已下发的默认值。官方版块 ID 和启动标签编号是两个不同的字段。
(function () {
  "use strict";

  const knownForums = {1: 6, 2: 28, 3: 31, 4: 33, 6: 53, 8: 58, 9: 947, 10: 949};
  const api = /^https:\/\/bbs-api(?:-ab|-static)?\.miyoushe\.com\/(forum\/api\/getDiscussionByGame|apihub\/api\/(?:getAppStartupData|getGameList|home\/new))\/?(?:\?|$)/;
  let options = typeof $argument === "undefined" ? {} : ($argument || {});
  if (typeof options === "string") {
    try { options = JSON.parse(options) || {}; } catch (_) { options = {}; }
  }
  const enabled = Array.isArray(options) ? options[0] : options.officialDefault;
  const choice = Array.isArray(options) ? options[1] : options.officialTab;
  const tab = /^[0-3]$/.test(String(choice)) ? Number(choice) : 2;

  function positive(value) {
    return /^[1-9]\d{0,8}$/.test(String(value)) ? Number(value) : 0;
  }

  function officialForum(item, game) {
    const forums = Array.isArray(item.forums) ? item.forums : [];
    const official = forums.find(f => f && f.name === "官方");
    if (official) {
      if (official.game_id != null && positive(official.game_id) !== game) return 0;
      return positive(official.id) || positive(official.forum_id);
    }
    // 有些版本只列普通版块，把「官方」单独渲染。大别野没有对应的官方版块。
    const id = knownForums[game];
    if (!id || forums.some(f => f && positive(f.id || f.forum_id) === id)) return 0;
    return id;
  }

  function patch() {
    if (String(enabled) === "false") return {};
    const match = api.exec($request.url);
    if (!match) return {};
    const tag = "[米游社·官方] " + match[1].split("/").pop() + " ";
    const raw = $response.body;
    if (typeof raw !== "string" || !raw) return {};
    if (!raw.includes('"default_feed_')) {
      console.log(tag + "没有默认标签字段");
      return {};
    }

    // 先按 JSON 结构定位，再仅替换原文里的默认数字，避免重新序列化帖子 ID 等长整数。
    const fields = [];
    const root = JSON.parse(raw, function (key, value) {
      if ((key === "default_feed_tab" || key === "default_feed_forum_id") && numeric(value)) {
        fields.push({ item: this, key, value });
      }
      return value;
    });
    if (!root || !root.data || (root.retcode != null && Number(root.retcode) !== 0)) return {};

    function numeric(v) {
      return (typeof v === "number" || typeof v === "string") && /^\d{1,9}$/.test(String(v));
    }
    function set(item, key, next) {
      const old = item[key];
      if (!numeric(old)) return "无";
      if (next == null || Number(old) === next) return String(old);
      item[key] = typeof old === "string" ? String(next) : next;
      return old + "→" + next;
    }
    let found = false;
    function visit(item, depth) {
      if (!item || typeof item !== "object" || depth > 8) return;
      if (Array.isArray(item)) {
        item.forEach(entry => visit(entry, depth + 1));
        return;
      }
      if (item.retcode != null && Number(item.retcode) !== 0) return;
      const game = positive(item.game_id);
      if (game && (numeric(item.default_feed_tab) || numeric(item.default_feed_forum_id))) {
        found = true;
        const id = officialForum(item, game);
        const ft = set(item, "default_feed_tab", id ? tab : null);
        const ff = set(item, "default_feed_forum_id", id || null);
        console.log(tag + "游戏=" + game + " 标签=" + ft + " 版块=" + ff +
          (id ? "" : " 未识别官方版块"));
      }
      // 启动聚合接口可能包含独立接口的数据。不要遍历帖子、内容卡片和用户资料。
      for (const key of ["data", "discussion", "list", "game_list", "get_discussion_by_game_response",
                         "get_game_list_response", "get_home_new_response"]) {
        if (item[key]) visit(item[key], depth + 1);
      }
      if (item.resp_map) {
        for (const path of Object.keys(item.resp_map)) {
          if (/^\/?(forum\/api\/getDiscussionByGame|apihub\/api\/(getGameList|home\/new))(\?|$)/.test(path)) {
            visit(item.resp_map[path], depth + 1);
          }
        }
      }
    }

    visit(root.data, 0);
    if (!found) console.log(tag + "没有可识别的游戏默认项");
    if (!fields.some(f => f.item[f.key] !== f.value)) return {};
    let i = 0;
    const body = raw.replace(/("(default_feed_(?:tab|forum_id))"\s*:\s*)("\d{1,9}"|\d{1,9})(?=\s*[,}])/g,
      (full, prefix, key, token) => {
        const f = fields[i++];
        if (!f || f.key !== key || f.value !== JSON.parse(token)) throw Error("format");
        return prefix + JSON.stringify(f.item[key]);
      });
    return i === fields.length ? {body} : {};
  }

  let result = {};
  try { result = patch(); } catch (_) { console.log("[米游社·官方] 响应格式异常，已原样放行"); }
  $done(result);
})();
