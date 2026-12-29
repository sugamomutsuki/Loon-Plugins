// HoYoLAB: 游戏页默认公式频道 + 首页默认イベント
(function () {
  var args = {};
  try {
    if (typeof $argument === 'object') args = $argument;
    else String($argument || '').split(',').forEach(function (kv) {
      var i = kv.indexOf('='); if (i > 0) args[kv.slice(0, i).trim()] = kv.slice(i + 1).trim();
    });
  } catch (e) {}
  function on(k) { return args[k] === undefined || args[k] === true || args[k] === 'true'; }
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (on('officialDefault') && data.game_list) {
      data.game_list.forEach(function (g) {
        var official = (g.channels || []).filter(function (c) { return c.type === 'official'; })[0];
        if (official) g.focus_channel_id = parseInt(official.id, 10);
      });
    }
    if (on('eventsDefault') && data.initial_home_tab !== undefined) {
      data.initial_home_tab = 'events';
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
