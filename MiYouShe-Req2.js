// 米游社优化: 搜索栏热搜/资讯拦截
(function () {
  try {
    var a = $argument;
    if (Array.isArray(a) && (a[0] === false || a[0] === 'false')) { $done({}); return; }
  } catch (e) {}
  $done({ response: { status: 200, headers: { 'Content-Type': 'application/json' }, body: '{}' } });
})();
