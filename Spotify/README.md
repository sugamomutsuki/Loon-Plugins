# Spotify 优化

将 [Spotify.lpx](https://raw.githubusercontent.com/sugamomutsuki/Loon-Plugins/main/Spotify.lpx) 的链接复制到 Loon 的插件列表中添加。先停用原版 `Spotify.lpx` 和旧版 `Spotify-NoAds.plugin`，避免重复处理同一请求。需 Loon 3.5.1（983）或更新版本，开启脚本、重写和 MitM。启用后重新登录 Spotify 以应用完整配置。

| 选项 | 默认 | 作用 |
| --- | --- | --- |
| 隐藏播放页的发现内容 | 开 | 隐藏「正在播放」页面的发现推荐 |
| 隐藏会员信息 | 开 | 仅隐藏设置中的会员信息，不改变账号订阅状态 |
| 隐藏 AI DJ | 开 | 隐藏 AI DJ 入口 |
| 隐藏首页播客推荐 | 关 | 开启后移除首页的播客和视频单集推荐，保留播客筛选按钮和已关注的节目 |

合并版保留原插件的客户端配置处理，音质不支持「极高」。实际效果取决于 Spotify 版本与服务端返回的数据。

## 合并方式

- 赞助卡片接口单独返回空列表，并保留响应清理脚本。其余广告接口继续按原规则拦截。
- 播放页仅执行一次 [scroll.js](./scroll.js)，同时处理带有 `npv-scroll` 标记的卡片和播放页广告字段。
- 首页、搜索页、事件上报和配置处理继续引用[原版 Spotify 插件](https://github.com/devchristian1337/loon-plugins/blob/main/Plugins/Spotify.lpx)的远程脚本。合并版的规则与播放页脚本单独维护。
- 保留 [Spotify-NoAds.plugin](../Spotify-NoAds.plugin) 及其脚本，原有订阅可继续单独使用。

原版作者 devchristian1337，许可见 [LICENSE](./LICENSE)。
