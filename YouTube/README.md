# YouTube 去广告与社区精简

[在 Loon 中安装](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsugamomutsuki%2FLoon-Plugins%2Fmain%2FYouTube.lpx) · [订阅地址](https://raw.githubusercontent.com/sugamomutsuki/Loon-Plugins/main/YouTube.lpx)

1. 停用原版 YouTube.lpx 和旧版「YouTube 优化」插件，避免多条响应脚本匹配同一条信息流。
2. 导入这一版并启用。需要 Loon 3.5.1 (983) 或更新版本和已信任的 MitM 证书。
3. 在插件设置中选择所需功能，保存后重新打开 YouTube 并刷新首页或订阅页。

| 选项 | 作用 | 默认 |
|---|---|---|
| 隐藏频道社区推荐栏 | 隐藏横向社区推荐栏，保留频道主发布的普通图文动态和单独的「访问社区」按钮 | 开启 |
| 隐藏新闻推荐栏 | 隐藏首页的「重大新闻」等横向推荐栏，保留单条新闻视频和搜索结果 | 开启 |
| 隐藏首页短视频推荐栏 | 仅适用于首页 | 关闭 |
| 隐藏所有页面的短视频推荐栏 | 包含订阅页、首页、频道页和搜索结果，保留单独出现的短视频 | 关闭 |
| 隐藏底栏短视频按钮 | 单独控制底栏的短视频入口 | 关闭 |

若要去掉订阅页的整排短视频，请开启「隐藏所有页面的短视频推荐栏」。无需同时开启首页选项。

已经安装整合版的用户可直接在 Loon 中更新插件。设置、脚本名称、通知和日志页面已改为简体中文，原有默认值不变。脚本兼容旧版选项值。若 Loon 更新后重置了下拉菜单，请重新选择之前使用的地区、字幕语言和日志选项。界面语言不会改变日文栏目的识别规则。

测试数据由脚本构造，覆盖常见的 Protobuf 与 JSON 信息流结构。新布局或无法识别的响应可能保留推荐栏。仓库不含用户抓包。

## 维护

基于 [devchristian1337/loon-plugins](https://github.com/devchristian1337/loon-plugins/tree/b887f0db834cd91412dfbc69f7e09ff1f1a0bc1c) 的 2026-11-07 版插件，沿用 [MIT 许可](LICENSE)。请求和响应脚本会把中文选项转换成原版参数值。新闻和社区推荐栏过滤均在原有的信息流响应脚本中运行。此版本独立维护，上游更新不会自动合入。

在仓库根目录使用 Terser 5.44.1 和 `node YouTube/build.cjs` 重新生成压缩脚本，再运行 `node YouTube/response.test.cjs` 和 `node YouTube/locale.test.cjs` 检查源码和发布版本。
