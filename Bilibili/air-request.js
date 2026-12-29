// Bilibili 1.0.0 for Loon | sugamomutsuki
(function(req, original, raw, complete) {
  const keys=["DM.Airborne","airChapters"];
  const supplied = Object.create(null);
  if (Array.isArray(raw)) raw.forEach((v,i) => {
    if (v && typeof v === 'object') Object.assign(supplied,v);
    else supplied[keys[i]]=v;
  });
  else if (raw && typeof raw === 'object') Object.assign(supplied,raw);
  else if (typeof raw === 'string') for (const part of raw.split(/[&,]/)) {
    const p=part.indexOf('=');
    if (p>0) supplied[part.slice(0,p).trim()]=part.slice(p+1).trim();
  }
  function opt(k, def=true) {
    const v = supplied[k] ?? k.split('.').reduce((a,key)=>a?.[key],supplied);
    if(v==null)return def;
    return !/^(0|false|off|no)$/i.test(String(v).trim());
  }
  const airOptions={airDanmaku:opt("DM.Airborne"),airChapters:opt("airChapters")};
  let finished = false;
  function finish(patch) {
    if (!finished) { finished=true; complete(patch || {}); }
  }
// Loon: call on binary request and response. The caller owns $done.
// Wire layouts: kokoryh/Sparkle proto/bilibili/{app/view*,community/service/dm}.
// Only adds user-selectable chapters and timestamped danmaku. No playback commands.
async function biliAirborne(req, res, options) {
  "use strict";
  const empty = new Uint8Array(0);
  function header(headers, key) {
    for (const k of Object.keys(headers || {})) if (k.toLowerCase() === key) return String(headers[k]);
    return "";
  }
  function join(parts) {
    const b = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
    let at = 0;
    for (const p of parts) { b.set(p, at); at += p.length; }
    return b;
  }
  function vint(n) {
    if (!Number.isSafeInteger(n) || n < 0) throw Error();
    const out = [];
    do { out.push((n % 128) | (n >= 128 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    return Uint8Array.from(out);
  }
  const num = (i, n) => join([vint(i * 8), vint(n)]);
  const msg = (i, b) => join([vint(i * 8 + 2), vint(b.length), b]);
  const str = (i, s) => msg(i, Uint8Array.from(encodeURIComponent(s).replace(/%([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))), c => c.charCodeAt(0)));
  // Bytes outside the targeted fields are carried through without re-encoding.
  function fields(b) {
    let at = 0;
    function next() {
      let v = 0;
      for (let k = 0; k < 10 && at < b.length; k++) {
        const r = b[at++];
        if (k === 9 && r > 1) throw Error();
        v += (r & 127) * Math.pow(128, k);
        if (r < 128) return v;
      }
      throw Error();
    }
    const out = [];
    while (at < b.length) {
      const start = at, tag = next(), wire = tag % 8;
      if (tag < 8 || tag > 4294967295 || out.length > 30000) throw Error();
      let value;
      if (wire === 0) value = next();
      else if (wire === 1) at += 8;
      else if (wire === 5) at += 4;
      else if (wire === 2) {
        const n = next();
        if (n > b.length - at) throw Error();
        value = b.subarray(at, at + n);
        at += n;
      } else throw Error();
      if (at > b.length) throw Error();
      out.push({ tag, value, raw: b.subarray(start, at) });
    }
    return out;
  }
  function one(fs, tag, otherwise) {
    const a = fs.filter(f => f.tag === tag);
    if (a.length > 1) throw Error();
    return a.length ? a[0].value : otherwise;
  }
  function decode(b) {
    if (b instanceof ArrayBuffer) b = new Uint8Array(b);
    if (!(b instanceof Uint8Array) || b.length < 5 || b[0] > 1 ||
        new DataView(b.buffer, b.byteOffset, 5).getUint32(1) !== b.length - 5) throw Error();
    const p = b[0] ? $utils.ungzip(b.slice(5)) : b.subarray(5);
    if (!(p instanceof Uint8Array) || p.length > 12 * 1024 * 1024) throw Error();
    return fields(p);
  }
  function frame(b) {
    const out = new Uint8Array(5 + b.length);
    new DataView(out.buffer).setUint32(1, b.length);
    out.set(b, 5);
    return out;
  }
  // Public Bilibili video identifier conversion.
  function bv(aid) {
    const alphabet = "FcwAPNKTMug3GV5Lj7EJnHpWsx4tb8haYeviqBz6rkCy12mUSDQX9RdoZf";
    let n = (BigInt(aid) | (1n << 51n)) ^ 23442827791579n;
    const chars = Array.from("BV1000000000");
    for (let i = 11; i > 2; i--, n /= 58n) chars[i] = alphabet[Number(n % 58n)];
    [chars[3], chars[9]] = [chars[9], chars[3]];
    [chars[4], chars[7]] = [chars[7], chars[4]];
    return chars.join("");
  }
  function requestInfo(body, dm) {
    const f = decode(body), aid = one(f, 8), cid = one(f, 16);
    if (!Number.isSafeInteger(aid) || aid <= 0 || aid >= 2 ** 51 ||
        !Number.isSafeInteger(cid) || cid <= 0 || (dm && one(f, 24) !== 1)) throw Error();
    const index = dm ? one(f, 32, 1) : 1;
    if (!Number.isSafeInteger(index) || index < 0 || index > 6000) throw Error();
    const start = dm ? one(f, 48, 0) : 0, stop = dm ? one(f, 56, 0) : 0;
    const byTime = dm && one(f, 64, 0) === 1 && stop > start && stop <= 2147483647;
    const offset = Math.max(0, index - 1) * 360000;
    return { video: bv(aid), cid, range: byTime ? [start, stop] : [offset, offset + 360000] };
  }
  // Fixed-size TTL stores. Retain no URLs, account IDs, headers, BVIDs or CIDs.
  function token(s) {
    let h = 2166136261, j = 5381;
    for (let k = 0; k < s.length; k++) {
      h = Math.imul(h ^ s.charCodeAt(k), 16777619);
      j = Math.imul(j, 33) ^ s.charCodeAt(k);
    }
    return (h >>> 0).toString(36) + "." + (j >>> 0).toString(36);
  }
  function cache(bucket, key, ttl, val) {
    try {
      const now = Date.now(), slot = "Bili.Air.v1." + bucket;
      let rows = JSON.parse($persistentStore.read(slot) || "[]");
      if (!Array.isArray(rows)) rows = [];
      const live = rows.filter(r => Array.isArray(r) && r[1] > now);
      const existing = live.find(r => r[0] === key);
      if (ttl != null || live.length !== rows.length) {
        const next = ttl == null ? live : live.filter(r => r[0] !== key);
        if (ttl > 0) next.unshift([key, now + ttl, val]);
        $persistentStore.write(JSON.stringify(next.slice(0, 24)), slot);
      }
      return existing && existing[2];
    } catch (_) { return null; }
  }
  function merge(a) {
    const out = [];
    for (const [s, e] of a.sort((x, y) => x[0] - y[0])) {
      const prev = out[out.length - 1];
      if (prev && prev[1] >= s) prev[1] = Math.max(prev[1], e);
      else out.push([s, e]);
    }
    return out;
  }
  function parse(data, cid) {
    if (typeof data !== "string" || data.length > 262144) throw Error();
    const list = JSON.parse(data);
    if (!Array.isArray(list) || list.length > 1024) throw Error();
    let duration = 0;
    const pairs = [];
    for (const x of list) {
      if (!x || x.actionType !== "skip" || x.category !== "sponsor" ||
          (x.cid != null && String(x.cid) !== String(cid)) || !Array.isArray(x.segment)) continue;
      const [s, e] = x.segment;
      if (!Number.isFinite(s) || !Number.isFinite(e) || s < 0 || e <= s || e > 2000000) continue;
      if (Number.isFinite(x.videoDuration) && x.videoDuration > 0 && x.videoDuration <= 2000000) {
        if (e > x.videoDuration + 1) continue;
        duration = Math.max(duration, Math.ceil(x.videoDuration));
      }
      pairs.push([s, e]);
    }
    const cuts = merge(pairs).filter(([s, e]) => e - s >= 5).slice(0, 64);
    return { duration, cuts };
  }
  async function get(info) {
    const key = token(info.video + "/" + info.cid);
    const hit = cache("segments", key);
    if (hit) return hit;
    const path = "/api/skipSegments?videoID=" + info.video + "&cid=" + info.cid + "&category=sponsor&actionType=skip";
    for (const base of ["https://bsb.prts.cc", "https://bsb.mugendaimewtype.com"]) {
      try {
        const response = await new Promise((resolve, reject) =>
          $httpClient.get({ url: base + path, headers: { Accept: "application/json" },
            timeout: 1000, insecure: false, "auto-cookie": false, "auto-redirect": false },
          (err, r, body) => err || !r ? reject(Error()) : resolve({ status: Number(r.status), body })));
        if (response.status !== 200) continue;
        const value = parse(response.body, info.cid);
        cache("segments", key, value.cuts.length ? 600000 : 90000, value);
        return value;
      } catch (_) { /* Invalid/unavailable primary may be retried once. */ }
    }
    const miss = { cuts: [] };
    cache("segments", key, 15000, miss);
    return miss;
  }
  function addDm(f, cuts, range, cid) {
    if (one(f, 16, 0) !== 0) return null;
    const added = [], actions = new Set();
    for (const x of f) {
      if (x.tag !== 10) continue;
      const act = one(fields(x.value), 82, empty);
      if (act.length && act.length < 64) actions.add(String.fromCharCode(...act));
    }
    for (const [s, e] of cuts) {
      if (e - s < 8) continue;
      const at = Math.floor(s * 1000) + 2000, end = Math.floor(e * 1000);
      if (at < range[0] || at >= range[1] || end <= at) continue;
      const action = "airborne:" + end;
      if (actions.has(action)) continue;
      const id = 10000000000 + end;
      const label = Math.floor(end / 60000) + ":" + String(Math.floor(end / 1000) % 60).padStart(2, "0");
      added.push(msg(1, join([num(1, id), num(2, at), num(3, 5), num(4, 36), num(5, 16777215),
        str(7, "广告结束 " + label + " · 点击空降"), num(8, Math.floor(Date.now() / 1000)),
        num(9, 11), str(10, action), str(12, String(id)), num(13, 1310724), num(25, 1), cid ? num(26, cid) : empty, num(27, 1)])));
    }
    return added.length ? join([...f.map(x => x.raw), ...added]) : null;
  }
  function replace(f, tag, item) {
    return join([...f.filter(x => x.tag !== tag).map(x => x.raw), item]);
  }
  function chapters(fs, data, modern) {
    const guide = modern ? fields(one(fs, 10, empty)) : null;
    const view = modern ? fields(one(guide, 18, empty)) : fs;
    const point = modern ? 1 : 4, perm = modern ? 3 : 6;
    const existing = view.filter(x => x.tag === point * 8 + 2);
    if (existing.length > 512) return null;
    const items = existing.map(x => {
      const f = fields(x.value);
      return { f, from: one(f, 16, 0), to: one(f, 24, 0) };
    });
    // Do not discard chapter titles, covers, or future fields. Non-interval
    // markers (such as single timestamps) cannot be safely split.
    let prev = 0;
    for (const p of items) {
      if (p.from < prev || p.to <= p.from || p.to > 2000000) return null;
      prev = p.to;
    }
    const duration = Math.max(data.duration || 0, prev);
    if (!duration || duration > 2000000) return null;
    const cuts = merge(data.cuts.map(([s, e]) => [Math.floor(s), Math.min(duration, Math.ceil(e))])
      .filter(([s, e]) => s < e));
    if (!cuts.length) return null;
    const bounds = new Set([0, duration]);
    for (const [s, e] of cuts) { bounds.add(s); bounds.add(e); }
    for (const p of items) { bounds.add(p.from); bounds.add(p.to); }
    const times = [...bounds].sort((a,b) => a - b);
    const result = view.filter(x => x.tag !== point * 8 + 2 && x.tag !== perm * 8).map(x => x.raw);
    for (let i = 1; i < times.length; i++) {
      const s = times[i - 1], e = times[i];
      const ad = cuts.some(([a, b]) => s >= a && e <= b);
      const orig = items.find(p => p.from <= s && p.to >= e);
      const keep = orig ? orig.f.filter(x => x.tag !== 16 && x.tag !== 24 &&
        (!ad || (x.tag !== 8 && x.tag !== 34))).map(x => x.raw) : [];
      if (ad || !orig) keep.push(num(1, 2), str(4, ad ? "广告" : "正片"));
      result.push(msg(point, join([num(2, s), num(3, e), ...keep])));
    }
    const updated = join([...result, num(perm, 1)]);
    return modern ? replace(fs, 10, msg(1, replace(guide, 18, msg(2, updated)))) : updated;
  }
  try {
    const m = /^https:\/\/(?:grpc|app)\.bili(?:bili\.com|api\.net)\/bilibili\.(community\.service\.dm\.v1\.DM\/DmSegMobile|app\.view(unite)?\.v1\.View\/ViewProgress)$/.exec(req.url);
    if (!m || (req.method && req.method !== "POST")) return {};
    const dm = m[1][0] === "c";
    if ((dm ? options.airDanmaku : options.airChapters) !== true) return {};
    const id = req.id || header(req.headers, "x-bili-trace-id") || header(req.headers, "x-request-id");
    const link = id ? token(m[1] + "#" + id) : "";
    const body = req.bodyBytes || req.body;
    // Use the response phase on builds exposing the original request there.
    // Learn this per endpoint. Otherwise a cold miss can only be linked by
    // prefetching without ever writing a raw video identifier to disk.
    const route = dm ? "dm" : m[2] ? "phone" : "pad";
    if (!res) {
      // A response script may lack the request body. Associate only the
      // anonymized cache key and chunk time bounds with the individual request.
      if (link) {
        const info = requestInfo(body, dm);
        const key = token(info.video + "/" + info.cid);
        if (!cache("capability", route) && !cache("segments", key)) await get(info);
        cache("pending", link, 30000, [key, info.range]);
      }
      return {};
    }
    const pending = link && cache("pending", link, 0);
    if (Number(res.status || 200) !== 200 ||
        [res.headers, res.h2_trailers].some(h => !["", "0"].includes(header(h, "grpc-status")))) return {};
    const f = decode(res.body || res.bodyBytes);
    if (dm && one(f, 16, 0) !== 0) return {};
    let data, range, cid;
    if (body && body.byteLength) {
      const info = requestInfo(body, dm);
      if (!cache("capability", route)) cache("capability", route, 1800000, true);
      data = await get(info);
      range = info.range;
      cid = info.cid;
    } else if (pending) {
      if (cache("capability", route)) cache("capability", route, 0);
      data = cache("segments", pending[0]);
      range = pending[1];
    }
    if (!data || !data.cuts.length) return {};
    const patched = dm ? addDm(f, data.cuts, range, cid) : chapters(f, data, !!m[2]);
    return patched ? { body: frame(patched) } : {};
  } catch (_) { return {}; }
}

  biliAirborne(req,null,airOptions).then(finish,()=>finish({}));
})($request,null,typeof $argument!=="undefined"?$argument:{},$done);
