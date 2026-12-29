// 米游社优化: 开屏广告 / 青少年弹窗 (adapted from kelee miHoYoBBS_remove_ads)
(function () {
  var url = $request.url;
  try {
    var obj = JSON.parse($response.body);
    var data = obj && obj.data;
    if (!data) { $done({}); return; }
    if (url.indexOf('getAppSplash') !== -1) {
      data.splashes = [];
      data.has_splash = false;
    } else if (url.indexOf('getAppStartupData') !== -1 && data.resp_map) {
      delete data.resp_map['/teenager/api/info'];
      var cfg = data.resp_map['/apihub/api/getAppConfig'];
      if (cfg && cfg.data && cfg.data.get_app_config_response && cfg.data.get_app_config_response.config) {
        delete cfg.data.get_app_config_response.config.is_show_teenager_mode_btn;
        delete cfg.data.get_app_config_response.config.teenager_popup_freq_type;
      }
    } else if (url.indexOf('getAppConfig') !== -1 && data.config) {
      data.config.teenager_popup_freq_type = 0;
      data.config.is_show_teenager_mode_btn = 0;
    } else if (url.indexOf('/teenager/api/info') !== -1) {
      data.is_enabled = false;
      data.is_teenager = false;
      data.is_force = false;
    }
    $done({ body: JSON.stringify(obj) });
  } catch (e) { $done({}); }
})();
