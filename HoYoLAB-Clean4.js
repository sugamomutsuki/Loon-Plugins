// HoYoLAB: 游戏页默认官方频道 + 首页默认活动
(function () {
  var officialDefault = true, eventsDefault = true;
  try {
    var a = $argument;
    if (Array.isArray(a)) {
      officialDefault = a[0] !== false && a[0] !== 'false';
      eventsDefault = a[1] !== false && a[1] !== 'false';
    } else if (a && typeof a === 'object') {
      officialDefault = a.officialDefault !== false && a.officialDefault !== 'false';
      eventsDefault = a.eventsDefault !== false && a.eventsDefault !== 'false';
    }
  } catch (e) {}
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (officialDefault && data.game_list) {
      data.game_list.forEach(function (g) {
        var official = (g.channels || []).filter(function (c) { return c.type === 'official'; })[0];
        if (official) g.focus_channel_id = parseInt(official.id, 10);
      });
    }
    if (eventsDefault && data.initial_home_tab !== undefined) {
      data.initial_home_tab = 'events';
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
