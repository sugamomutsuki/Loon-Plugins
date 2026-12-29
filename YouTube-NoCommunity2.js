// Loon · YouTube iOS · 去除 Community 帖子、Shorts、信息流广告与游戏
// 仅修改返回到客户端的 browse 响应。无网络请求，不保存数据。
(function () {
  "use strict";

  const path = /^https:\/\/youtubei\.googleapis\.com\/youtubei\/v1\/(browse|get_watch|next)$/;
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

  function contains(bytes, needle) {
    // needle 为 UTF-8 字节数组
    outer: for (let i = 0; i + needle.length <= bytes.length; i++) {
      for (let j = 0; j < needle.length; j++) {
        if (bytes[i + j] !== needle[j]) continue outer;
      }
      return true;
    }
    return false;
  }
  const utf8 = (s) => {
    const out = [];
    for (const ch of s) {
      const c = ch.codePointAt(0);
      if (c < 128) out.push(c);
      else if (c < 2048) out.push(192 | c >> 6, 128 | c & 63);
      else out.push(224 | c >> 12, 128 | c >> 6 & 63, 128 | c & 63);
    }
    return out;
  };
  const CHARGE = utf8("充電"), CHARGE2 = utf8("充电"), ACTIVITY = utf8("活动");

  const MARKERS = [
    ["hideCommunity", utf8("post_base_wrapper")],
    ["hideCommunity", utf8("FEcommunity_page")],
    ["hideCommunity", utf8("posts_lockup")],
    ["hideCommunity", utf8("images_post_root")],
    ["hideShorts", utf8("shorts_shelf")],
    ["hideShorts", utf8("shorts_video_cell")],
    ["hideAd", utf8("video_display_")],
    ["hideAd", utf8("image_layout")],
    ["hideGames", utf8("playable")],
  ];

  function dropItem(item) {
    for (const [option, marker] of MARKERS) {
      if (options[option] !== false && contains(item, marker)) return true;
    }
    return false;
  }

  // 信息流容器字段 49399797 的字段1为条目列表；其位置随页面/续载变化，
  // 因此递归查找。其他大字段尝试递归，解析失败则原样保留。
  function cleanFields(bytes, depth) {
    const parts = [];
    let changed = false;
    visit(bytes, (tag, start, value, end) => {
      const payload = bytes.subarray(value, end);
      if ((tag & 7) === 2 && tag === (49399797 << 3 | 2)) {
        const cleaned = rebuild(payload, 1 << 3 | 2, (item) =>
          dropItem(item) ? false : null);
        if (cleaned) {
          parts.push(varint(tag), varint(cleaned.length), cleaned);
          changed = true;
          return;
        }
      } else if ((tag & 7) === 2 && payload.length > 200 && depth < 8) {
        let cleaned = null;
        try { cleaned = cleanFields(payload, depth + 1); } catch (_) { cleaned = null; }
        if (cleaned) {
          parts.push(varint(tag), varint(cleaned.length), cleaned);
          changed = true;
          return;
        }
      }
      parts.push(bytes.subarray(start, end));
    });
    return changed ? join(parts, 0) : null;
  }

  function clean(pb) {
    return cleanFields(pb, 0);
  }

  let result = null;
  try {
    if ($request.method === "POST" && path.test($request.url) &&
        Number($response.status) === 200 && $response.body instanceof Uint8Array) {
      let pb = $response.body;
      if (pb[0] === 31 && pb[1] === 139 && typeof $utils !== "undefined" &&
          typeof $utils.ungzip === "function") pb = $utils.ungzip(pb.slice());
      result = clean(pb);
    }
  } catch (_) {
    console.log("[YouTube-NoCommunity] 数据格式异常，已保留原响应。");
  }
  $done(result ? {body: result} : {});
})();
