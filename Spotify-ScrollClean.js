// Loon · Spotify iOS · 去除播放页广告卡片
// 仅修改返回到客户端的 scrollsita 响应。无网络请求，不保存数据。
(function () {
  "use strict";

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

  const NPV = utf8("npv-scroll");

  let result = null;
  try {
    if ($response.body instanceof Uint8Array) {
      result = rebuild($response.body, 1 << 3 | 2, (box) =>
        rebuild(box, 1 << 3 | 2, (section) =>
          contains(section, NPV) ? false : null));
    }
  } catch (_) {}
  $done(result ? {body: result} : {});
})();
