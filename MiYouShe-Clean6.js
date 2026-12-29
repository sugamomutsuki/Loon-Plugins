// 米游社优化: 开屏广告 / 默认打开官方
(function () {
  var hideSplash = true, officialDefault = true;
  try {
    var a = $argument;
    if (Array.isArray(a)) {
      hideSplash = a[0] !== false && a[0] !== 'false';
      officialDefault = a[1] !== false && a[1] !== 'false';
    }
  } catch (e) {}
  var url = $request.url;
  function fixConfig(cfg) {
    ['home_first_forum', 'official_forum_position'].forEach(function (k) {
      if (!cfg || !cfg[k]) return;
      try {
        var arr = JSON.parse(cfg[k]);
        arr.forEach(function (e) { e.position = 0; });
        cfg[k] = JSON.stringify(arr);
      } catch (e) {}
    });
  }
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (hideSplash && url.indexOf('getAppSplash') !== -1) {
      data.splashes = [];
      data.has_splash = false;
    }
    if (officialDefault) {
      if (url.indexOf('getDiscussionByGame') !== -1 && data.discussion) {
        var official = {1:6,2:28,3:31,4:33,6:53,8:58,9:947,10:949};
        var fid = official[data.discussion.game_id];
        if (fid) data.discussion.default_feed_forum_id = fid;
        data.discussion.default_feed_tab = 3;
      }
      if (data.resp_map && data.resp_map['/apihub/api/getAppConfig']) {
        var c = data.resp_map['/apihub/api/getAppConfig'].data;
        if (c && c.get_app_config_response) fixConfig(c.get_app_config_response.config);
      }
      if (data.config) fixConfig(data.config);
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
