// Loon · 哔哩哔哩 iOS · 搜索结果去评论摘要与相关搜索
// 仅修改返回到客户端的 SearchAll 响应。无网络请求，不保存数据。
(function () {
  "use strict";

  const path = /^https:\/\/grpc\.biliapi\.net\/bilibili\.polymer\.app\.search\.v1\.Search\/SearchAll$/;
  const options = {};
  if (typeof $argument === "object" && $argument) Object.assign(options, $argument);
  if (typeof $argument === "string") {
    for (const pair of $argument.split(",")) {
      const i = pair.indexOf("=");
      if (i > 0) options[pair.slice(0, i).trim()] = pair.slice(i + 1).trim() !== "false";
    }
  }

  function header(headers, name) {
    for (const key of Object.keys(headers || {})) {
      if (key.toLowerCase() === name) return String(headers[key]);
    }
    return "";
  }

  // 只解析字段边界。未知字段保留原始字节。
  function visit(bytes, handle) {
    let p = 0;
    function uint32() {
      let x = 0;
      for (let j = 0; j < 5 && p < bytes.length; j++) {
        const b = bytes[p++];
        if (j === 4 && b > 15) break;
        x += (b & 127) * Math.pow(128, j);
        if (b < 128) return x;
      }
      throw new Error("invalid uint32");
    }
    function skipInt() {
      for (let j = 0; j < 10 && p < bytes.length; j++) {
        const b = bytes[p++];
        if (j === 9 && b > 1) break;
        if (b < 128) return;
      }
      throw new Error("invalid varint");
    }
    while (p < bytes.length) {
      const start = p;
      const tag = uint32();
      if (tag < 8) throw new Error("invalid tag");
      let payload = p;
      switch (tag & 7) {
        case 0: skipInt(); break;
        case 1: p += 8; break;
        case 2: {
          const size = uint32();
          payload = p;
          p += size;
          break;
        }
        case 5: p += 4; break;
        default: throw new Error("unknown wire type");
      }
      if (p > bytes.length) throw new Error("truncated field");
      handle(tag, start, payload, p);
    }
  }

  function varint(value) {
    const result = [];
    while (value >= 128) {
      result.push((value & 127) | 128);
      value = Math.floor(value / 128);
    }
    result.push(value);
    return new Uint8Array(result);
  }

  function join(parts, head) {
    const size = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(head + size);
    let i = head;
    for (const part of parts) {
      out.set(part, i);
      i += part.length;
    }
    return out;
  }

  function rebuild(bytes, tagWanted, transform) {
    const parts = [];
    let changed = false;
    visit(bytes, (tag, start, value, end) => {
      if (tag === tagWanted) {
        const next = transform(bytes.subarray(value, end));
        if (next === false) { changed = true; return; }        // 删除整个字段
        if (next) {
          parts.push(varint(tag), varint(next.length), next);
          changed = true;
          return;
        }
      }
      parts.push(bytes.subarray(start, end));
    });
    return changed ? join(parts, 0) : null;
  }

  function text(bytes) {
    let out = "";
    for (let i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  // 视频卡片在字段 37，评论摘要是其中的字段 17。
  function cleanVideo(item) {
    if (options.hideComment === false) return null;
    return rebuild(item, 37 << 3 | 2, (video) =>
      rebuild(video, 17 << 3 | 2, () => false));
  }

  function cleanItem(item) {
    let type = "";
    visit(item, (tag, start, value, end) => {
      if (tag === (4 << 3 | 2)) type = text(item.subarray(value, end));
    });
    if (type === "related_search" && options.hideRelated !== false) return false;
    // 广告卡片类型形如 picture_ad / picture_ad_147 / video_ad。
    // 本脚本会顶掉其他插件对 SearchAll 的处理，所以广告也要在这里删。
    if (options.hideAd !== false && /_ad(_\d+)?$/.test(type)) return false;
    if (type === "video") return cleanVideo(item);
    return null;
  }

  function filter(frame) {
    if (!(frame instanceof Uint8Array) || frame.length < 5 || frame[0] > 1) return null;
    const size = new DataView(frame.buffer, frame.byteOffset, 5).getUint32(1, false);
    if (!size || size !== frame.length - 5) return null;
    let pb = frame.subarray(5);
    if (frame[0] === 1) {
      if (pb[0] !== 31 || pb[1] !== 139 || typeof $utils === "undefined" ||
          typeof $utils.ungzip !== "function") return null;
      pb = $utils.ungzip(frame.slice(5));
    }
    // 搜索结果列表是顶层字段 4。
    const cleaned = rebuild(pb, 4 << 3 | 2, cleanItem);
    if (!cleaned) return null;
    const output = join([cleaned], 5);
    new DataView(output.buffer).setUint32(1, output.length - 5, false);
    return output;
  }

  function processResponse() {
    if ($request.method !== "POST" || !path.test($request.url) ||
        Number($response.status) !== 200) return null;
    const status = header($response.h2_trailers, "grpc-status") || header($response.headers, "grpc-status");
    if (status && status !== "0") return null;
    return filter($response.body);
  }

  let result = null;
  try {
    result = processResponse();
  } catch (_) {
    console.log("[BiliSearch-NoComment] 搜索数据格式异常，已保留原响应。");
  }
  $done(result ? {body: result} : {});
})();
