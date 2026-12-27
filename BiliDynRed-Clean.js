// Loon · 哔哩哔哩 iOS · 动态页去掉更新计数
// DynRed 响应为 gzip 压缩的 protobuf，字段 5 是 JSON 配置，含 update_num/corner_text。
(function () {
  "use strict";
  try {
    const body = $response.body;
    if (!(body instanceof Uint8Array) || body.length < 6) return $done({});
    const flag = body[0];
    const len = (body[1] << 24) | (body[2] << 16) | (body[3] << 8) | body[4];
    if (len !== body.length - 5) return $done({});
    let pb = body.subarray(5);
    if (flag === 1) pb = $utils.ungzip(pb);
    // 字节级替换 JSON 中的计数，避免解析整个 protobuf
    let text = "";
    for (let i = 0; i < pb.length; i++) text += String.fromCharCode(pb[i]);
    const cleaned = text
      .replace(/"update_num":\d+/g, '"update_num":0')
      .replace(/"corner_text":"\d+"/g, '"corner_text":""')
      .replace(/"corner_type":\d+/g, '"corner_type":0')
      .replace(/\d+(?=\xe6\x9d\xa1\xe6\x9b\xb4\xe6\x96\xb0)/g, "0");
    if (cleaned === text) return $done({});
    const out = new Uint8Array(cleaned.length);
    for (let i = 0; i < cleaned.length; i++) out[i] = cleaned.charCodeAt(i) & 255;
    const payload = flag === 1 ? $utils.gzip(out) : out;
    const framed = new Uint8Array(payload.length + 5);
    framed[0] = flag;
    framed[1] = (payload.length >>> 24) & 255;
    framed[2] = (payload.length >>> 16) & 255;
    framed[3] = (payload.length >>> 8) & 255;
    framed[4] = payload.length & 255;
    framed.set(payload, 5);
    $done({body: framed});
  } catch (_) {
    $done({});
  }
})();
