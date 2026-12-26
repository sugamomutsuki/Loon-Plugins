// Loon · 哔哩哔哩 iOS · 视频页净化
// 去除充电按钮、活动标签、激励计划入口、视频提及与相关推荐中的直播卡片。
// 仅修改返回到客户端的响应。无网络请求，不保存数据。
(function () {
  "use strict";

  const base = /^https:\/\/grpc\.biliapi\.net\/bilibili\.app\.viewunite\.v1\.View\/(View|AIRelateAsync|RelatesFeed)$/;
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

  function fieldType(bytes) {
    let type = null;
    visit(bytes, (tag, start, value, end) => {
      if (tag === (1 << 3 | 0)) {
        let x = 0, shift = 0;
        for (let i = value; i < end; i++) { x += (bytes[i] & 127) * Math.pow(128, shift++); }
        type = x;
      }
    });
    return type;
  }

  // 简介页模块列表：5.1（简介 tab）.2（模块容器）.2（模块，字段1为类型）
  function cleanModule(mod) {
    const type = fieldType(mod);
    if (type === 37 && options.hideIncentive !== false) return false; // 激励计划/频道入口
    if (type === 3 && options.hideActivity !== false) {
      // 标题模块：字段5为标题信息，其中字段1是活动标签
      return rebuild(mod, 5 << 3 | 2, (title) =>
        rebuild(title, 1 << 3 | 2, (act) => contains(act, ACTIVITY) ? false : null));
    }
    return null;
  }

  function cleanView(pb) {
    let out = pb;
    if (options.hideCharge !== false) {
      out = rebuild(out, 3 << 3 | 2, (m) =>
        (contains(m, CHARGE) || contains(m, CHARGE2)) ? false : null) || out;
    }
    out = rebuild(out, 5 << 3 | 2, (tabs) =>
      rebuild(tabs, 1 << 3 | 2, (tab) =>
        rebuild(tab, 2 << 3 | 2, (box) =>
          rebuild(box, 2 << 3 | 2, cleanModule)))) || out;
    return out === pb ? null : out;
  }

  // 相关推荐条目：字段1为类型，1=视频，6=直播；只保留视频
  function cleanRelateItem(item) {
    if (options.hideLive === false) return null;
    return fieldType(item) === 1 ? null : false;
  }

  const AD_DTO = utf8("bilibili.ad.v1");

  function cleanAIRelate(pb) {
    // 顶层字段1是广告横幅模块（bilibili.ad.v1.*），本脚本会顶掉其他
    // 插件对该接口的处理，所以广告也要在这里删。
    let out = pb;
    if (options.hideAd !== false) {
      out = rebuild(out, 1 << 3 | 2, (m) => contains(m, AD_DTO) ? false : null) || out;
    }
    // 2.1 为模块列表：含字段53的是「视频提及」，含字段22的是相关推荐
    out = rebuild(out, 2 << 3 | 2, (box) =>
      rebuild(box, 1 << 3 | 2, (mod) => {
        let hasMention = false, hasRelates = false;
        visit(mod, (tag) => {
          if (tag === (53 << 3 | 2)) hasMention = true;
          if (tag === (22 << 3 | 2)) hasRelates = true;
        });
        if (hasMention && options.hideMention !== false) return false;
        if (hasRelates) {
          return rebuild(mod, 22 << 3 | 2, (list) =>
            rebuild(list, 1 << 3 | 2, cleanRelateItem));
        }
        return null;
      })) || out;
    return out === pb ? null : out;
  }

  function cleanRelatesFeed(pb) {
    return rebuild(pb, 1 << 3 | 2, cleanRelateItem);
  }

  function filter(frame, endpoint) {
    if (!(frame instanceof Uint8Array) || frame.length < 5 || frame[0] > 1) return null;
    const size = new DataView(frame.buffer, frame.byteOffset, 5).getUint32(1, false);
    if (!size || size !== frame.length - 5) return null;
    let pb = frame.subarray(5);
    if (frame[0] === 1) {
      if (pb[0] !== 31 || pb[1] !== 139 || typeof $utils === "undefined" ||
          typeof $utils.ungzip !== "function") return null;
      pb = $utils.ungzip(frame.slice(5));
    }
    const cleaned = endpoint === "View" ? cleanView(pb)
      : endpoint === "AIRelateAsync" ? cleanAIRelate(pb)
      : cleanRelatesFeed(pb);
    if (!cleaned) return null;
    const output = join([cleaned], 5);
    new DataView(output.buffer).setUint32(1, output.length - 5, false);
    return output;
  }

  function processResponse() {
    const m = base.exec($request.url);
    if ($request.method !== "POST" || !m || Number($response.status) !== 200) return null;
    const status = header($response.h2_trailers, "grpc-status") || header($response.headers, "grpc-status");
    if (status && status !== "0") return null;
    return filter($response.body, m[1]);
  }

  let result = null;
  try {
    result = processResponse();
  } catch (_) {
    console.log("[BiliView-Clean] 视频页数据格式异常，已保留原响应。");
  }
  $done(result ? {body: result} : {});
})();
