// Loon · Spotify 播放页清理
// 合并 Spotify-ScrollClean.js 和 devchristian1337 的 spot-NoScrollAd.js（见同目录 LICENSE）。
(function () {
  "use strict";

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
      throw new Error("字段值无效");
    }
    function skipInt() {
      for (let j = 0; j < 10 && p < bytes.length; j++) {
        const b = bytes[p++];
        if (j === 9 && b > 1) break;
        if (b < 128) return;
      }
      throw new Error("整数无效");
    }
    while (p < bytes.length) {
      const start = p;
      const tag = uint32();
      if (tag < 8) throw new Error("字段编号无效");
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
        default: throw new Error("不支持的字段类型");
      }
      if (p > bytes.length) throw new Error("字段不完整");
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

  // 只拼接修改过的字段和其余连续原始字节。整条消息校验通过后才返回修改。
  function rewrite(bytes, change) {
    let cursor = 0;
    const parts = [];
    visit(bytes, (tag, start, payload, end) => {
      if ((tag & 7) !== 2) return;
      const replacement = change(tag >>> 3, bytes.subarray(payload, end));
      if (!replacement) return;
      if (start > cursor) parts.push(bytes.subarray(cursor, start));
      if (!replacement.remove) {
        parts.push(varint(replacement.id * 8 + 2), varint(replacement.data.length), replacement.data);
      }
      cursor = end;
    });
    if (!cursor) return null;
    if (cursor < bytes.length) parts.push(bytes.subarray(cursor));
    const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let offset = 0;
    for (const part of parts) {
      out.set(part, offset);
      offset += part.length;
    }
    return out;
  }

  const marker = "npv-scroll";
  function hasMarker(bytes) {
    outer: for (let i = 0; i <= bytes.length - marker.length; i++) {
      for (let j = 0; j < marker.length; j++) {
        if (bytes[i + j] !== marker.charCodeAt(j)) continue outer;
      }
      return true;
    }
    return false;
  }

  // 字段 1 内的重复字段 1 是卡片列表。仅移除含指定标记的卡片。
  function cleanCards(bytes) {
    return rewrite(bytes, (id, box) => {
      if (id !== 1 || !hasMarker(box)) return null;
      try {
        const data = rewrite(box, (number, card) =>
          number === 1 && hasMarker(card) ? { remove: true } : null);
        return data ? { id, data } : null;
      } catch (_) {
        return null;  // 此字段是普通字节串或无法识别的结构。
      }
    });
  }

  // 仅在原插件指定的播放页接口隐藏第一个字段 30。逐层重算消息长度。
  function hideAd(bytes, depth) {
    let found = false;
    return rewrite(bytes, (id, payload) => {
      if (found) return null;
      if (id === 30) {
        found = true;
        return { id: 1000, data: payload };
      }
      if (depth >= 3) return null;
      try {
        const data = hideAd(payload, depth + 1);
        if (data) {
          found = true;
          return { id, data };
        }
      } catch (_) {
        // 字符串和普通字节串无需解析。
      }
      return null;
    });
  }

  function handle() {
    const url = String($request.url || "");
    if (!/^https:\/\/(?:spclient\.wg|[\w-]+-spclient)\.spotify\.com(?::443)?\/scrollsita\//.test(url)) return {};
    const body = $response.body;
    const bytes = body instanceof Uint8Array ? body : body instanceof ArrayBuffer ? new Uint8Array(body) : null;
    if (!bytes || !bytes.length || bytes.length > 1048576) return {};
    let out = cleanCards(bytes);
    if (/^https:\/\/[^/?#]+\/scrollsita\/v\d+\/scroll\/spotify/.test(url)) {
      out = hideAd(out || bytes, 0) || out;
    }
    return out ? { body: out } : {};
  }

  let result = {};
  try { result = handle(); } catch (_) {}
  $done(result);
})();
