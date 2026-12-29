# YouTube 优化

[在 Loon 中安装](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsugamomutsuki%2FLoon-Plugins%2Fmain%2FYouTube.lpx) · [订阅地址](https://raw.githubusercontent.com/sugamomutsuki/Loon-Plugins/main/YouTube.lpx)

1. 停用原版插件和旧版 YouTube-NoCommunity.plugin，避免多条脚本处理同一条信息流。
2. 导入这一版并启用。需要 Loon 3.5.1 (983) 或更新版本和已信任的 MitM 证书。
3. 在插件设置中选择所需功能，保存后重新打开 YouTube 并刷新首页或订阅页。

| 选项 | 作用 | 默认 |
|---|---|---|
| 后台播放 | 切换应用或锁屏后继续播放普通视频的声音 | 关闭 |
| 播放请求地区 | 修改播放请求中的地区参数，保留当前代理节点 | 跟随原设置 |
| 字幕翻译 | 翻译视频已有的字幕 | 关闭 |
| 字幕目标语言 | 开启字幕翻译后使用的语言 | 简体中文 |
| 隐藏频道社区推荐栏 | 隐藏横向社区推荐栏，保留频道主发布的普通图文动态和单独的「访问社区」按钮 | 开启 |
| 隐藏新闻推荐栏 | 隐藏首页的「重大新闻」等横向推荐栏，保留单条新闻视频和搜索结果 | 开启 |
| 隐藏首页短视频推荐栏 | 仅适用于首页 | 关闭 |
| 隐藏所有页面的短视频推荐栏 | 隐藏首页、订阅页、频道首页和搜索结果中的成组推荐，保留单条短视频和频道的短视频标签 | 关闭 |
| 隐藏底栏短视频按钮 | 单独控制底栏的短视频入口 | 关闭 |
| 隐藏底栏发布按钮 | 隐藏底栏的「＋」按钮 | 关闭 |

若要去掉订阅页的整排短视频，请开启「隐藏所有页面的短视频推荐栏」。无需同时开启首页选项。

已经安装整合版的用户可直接在 Loon 中更新插件。已设置的地区、字幕语言和界面开关使用原有参数名。界面语言不会改变日文栏目的识别规则。

测试数据由脚本构造，覆盖常见的 Protobuf 与 JSON 信息流结构。新布局或无法识别的响应可能保留推荐栏。仓库不含用户抓包。

## 维护

基于 [devchristian1337/loon-plugins](https://github.com/devchristian1337/loon-plugins/tree/b887f0db834cd91412dfbc69f7e09ff1f1a0bc1c) 的 2026-11-07 版插件，沿用 [MIT 许可](LICENSE)。请求脚本兼容中文选项和旧版参数值。新闻和社区推荐栏过滤均在原有的信息流响应脚本中运行。此版本独立维护，上游更新不会自动合入。

在仓库根目录使用 Terser 5.44.1 和 `node YouTube/build.cjs` 重新生成压缩脚本，再运行 `node YouTube/response.test.cjs` 和 `node YouTube/locale.test.cjs` 检查源码和发布版本。
