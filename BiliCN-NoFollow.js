// Loon · 哔哩哔哩 iOS 中国版 9.24.0 · 动态视频页
// 仅修改返回到客户端的 DynVideoReply。无网络请求，不保存数据。
(function () {
  "use strict";

  const path = /^https:\/\/grpc\.biliapi\.net\/bilibili\.app\.dynamic\.v2\.Dynamic\/DynVideo$/;
  const client = /\bbili-(?:universal|overseas)\/[0-9]+\s+os\/ios\b/i;
  const options = (typeof $argument === "object" && $argument) || {};

  function header(headers, name) {
    for (const key of Object.keys(headers || {})) {
      if (key.toLowerCase() === name) return String(headers[key]);
    }
    return "";
  }

  // 只解析字段边界。未知字段和 64 位整数保留原始字节。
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

  // DynamicItem.card_type = 15 是广告。普通番剧更新、投稿及翻页信息均保留。
  function isAd(item) {
    let ad = false;
    visit(item, (tag, start, value, end) => {
      if (tag === 8) ad = end === value + 1 && item[value] === 15;
    });
    return ad;
  }

  const bijian = [0xe5,0xbf,0x85,0xe5,0x89,0xaa]; // 必剪
  function contains(bytes, needle) {
    outer: for (let i = 0; i + needle.length <= bytes.length; i++) {
      for (let j = 0; j < needle.length; j++) if (bytes[i+j] !== needle[j]) continue outer;
      return true;
    }
    return false;
  }
  function cleanModules(item) {
    const parts = []; let changed = false;
    visit(item, (tag, start, value, end) => {
      if (tag === 26) { // field 3: 模块
        let drop = false;
        visit(item.subarray(value, end), (t2) => {
          if ((t2 === 34 || t2 === 98) && options.hideComment !== false) drop = true; // field 4 评论摘要 / field 12 点赞摘要
          if (t2 === 58 && options.hideBijian !== false) drop = true; // field 7 必剪/热门等推广条
          if (t2 === 186 && options.hideTopic !== false) drop = true; // field 23 话题标签
        });
        if (drop) { changed = true; return; }
      }
      parts.push(item.subarray(start, end));
    });
    return changed ? join(parts, 0) : null;
  }

  function cleanCards(list) {
    const kept = [];
    let last = 0;
    visit(list, (tag, start, value, end) => {
      if (tag === 10 && isAd(list.subarray(value, end))) {
        kept.push(list.subarray(last, start));
        last = end;
      } else if (tag === 10 && (options.hideComment !== false || options.hideBijian !== false)) {
        const cleaned = cleanModules(list.subarray(value, end));
        if (cleaned) {
          kept.push(list.subarray(last, start), new Uint8Array([10]), varint(cleaned.length), cleaned);
          last = end;
        }
      }
    });
    if (!last) return null;
    kept.push(list.subarray(last));
    return join(kept, 0);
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

    const parts = [];
    let changed = false;
    visit(pb, (tag, start, value, end) => {
      // DynVideoReply 的第 3 项是追番栏，第 2 项是最常访问，第 1 项是动态内容。
      if (tag === 26 || (tag === 18 && options.hideRecent === true)) {
        changed = true;
        return;
      }
      if (tag === 10) {
        const filtered = cleanCards(pb.subarray(value, end));
        if (filtered) {
          parts.push(new Uint8Array([10]), varint(filtered.length), filtered);
          changed = true;
          return;
        }
      }
      parts.push(pb.subarray(start, end));
    });
    if (!changed) return null;
    // 使用未压缩的单条 gRPC 消息，重新计算大端长度。
    const output = join(parts, 5);
    new DataView(output.buffer).setUint32(1, output.length - 5, false);
    return output;
  }

  function processResponse() {
    if ($request.method !== "POST" || !path.test($request.url) ||
        !client.test(header($request.headers, "user-agent")) || Number($response.status) !== 200) return null;
    const status = header($response.h2_trailers, "grpc-status") || header($response.headers, "grpc-status");
    if (status && status !== "0") return null;
    return filter($response.body);
  }

  let result = null;
  try {
    result = processResponse();
  } catch (_) {
    console.log("[BiliCN-NoFollow] 动态数据格式异常，已保留原响应。");
  }
  $done(result ? {body: result} : {});
})();
