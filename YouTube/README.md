# YouTube · 社区精简

[在 Loon 中安装](https://www.nsloon.com/openloon/import?plugin=https%3A%2F%2Fraw.githubusercontent.com%2Fsugamomutsuki%2FLoon-Plugins%2Fmain%2FYouTube.lpx) · [订阅地址](https://raw.githubusercontent.com/sugamomutsuki/Loon-Plugins/main/YouTube.lpx)

1. 停用原版 YouTube.lpx 和旧版「YouTube 优化」插件，避免多条响应脚本匹配同一条信息流。
2. 导入这一版并启用。需要 Loon 3.5.1 (983) 或更新版本和已信任的 MitM 证书。
3. 「隐藏社区推荐栏」默认开启。更改设置后，重新打开 YouTube 并刷新首页或订阅页。

新增过滤只在 browse 中运行。它结合横向栏目结构、社区目标 ID 或日文栏目标题识别社区推荐，不单凭普通帖子或「访问社区」链接隐藏内容。它与原版广告、Shorts 和频道屏蔽共用同一条响应脚本。原版其他选项保留默认值，用户已有的插件设置可能需要在这一版重新选择。

测试数据由脚本构造，覆盖常见的 Protobuf 与 JSON 信息流结构。新布局或无法识别的响应可能保留推荐栏。仓库不含用户抓包。

## 维护

基于 [devchristian1337/loon-plugins](https://github.com/devchristian1337/loon-plugins/tree/b887f0db834cd91412dfbc69f7e09ff1f1a0bc1c) 的 2026-11-07 版插件，沿用 [MIT 许可](LICENSE)。请求脚本直接沿用上游构建产物。只有响应脚本增加了社区推荐栏过滤。此分支独立维护，上游更新不会自动合入。

在仓库根目录运行 `node YouTube/response.test.cjs` 可同时检查源文件和发布脚本。更新 `response.js` 后使用 Terser 5.44.1 和 `node YouTube/build.cjs` 重新生成压缩脚本，再运行测试。
