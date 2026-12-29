// HoYoLAB: 进入游戏页默认打开公式频道
(function () {
  try {
    var obj = JSON.parse($response.body);
    var games = obj && obj.data && obj.data.game_list;
    if (games) {
      games.forEach(function (g) {
        var official = (g.channels || []).filter(function (c) { return c.type === 'official'; })[0];
        if (official) g.focus_channel_id = parseInt(official.id, 10);
      });
      $done({ body: JSON.stringify(obj) });
      return;
    }
  } catch (e) {}
  $done({});
})();
