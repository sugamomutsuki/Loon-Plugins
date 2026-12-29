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
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (hideSplash && url.indexOf('getAppSplash') !== -1) {
      data.splashes = [];
      data.has_splash = false;
    }
    if (officialDefault && url.indexOf('getDiscussionByGame') !== -1 && data.discussion) {
      var official = {1:6,2:28,3:31,4:33,6:53,8:58,9:947,10:949};
      var fid = official[data.discussion.game_id];
      if (fid) data.discussion.default_feed_forum_id = fid;
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
