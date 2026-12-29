/**
 * Author: devchristian1337
 * Upstream devchristian1337/loon-plugins @ b887f0db834cd91412dfbc69f7e09ff1f1a0bc1c, MIT.
 * Chinese interface and selector compatibility by sugamomutsuki.
 * See YouTube/LICENSE. The shipped script is YouTube/request.min.js.
 */
// Runtime detection: Loon, Quantumult X, Surge, Stash or plain JavaScript.
function ytRuntimePlatform() {
  if (typeof $loon !== "undefined") return "Loon";
  if (typeof $prefs !== "undefined" && typeof $task !== "undefined") return "Quantumult X";
  if (
    typeof $environment === "object" &&
    $environment &&
    ($environment["surge-version"] || $environment["surge-build"])
  )
    return "Surge";
  if (
    typeof $environment === "object" &&
    $environment &&
    ($environment["stash-version"] || $environment["stash-build"])
  )
    return "Stash";
  return "native";
}
// Reads the plugin arguments ($argument object, query string or JSON) into a plain options object.
function ytRuntimeOptions() {
  if (typeof $argument === "object" && $argument) return ytLocalizedOptions($argument);
  var e = Object.create(null);
  var t = typeof $environment === "object" && $environment ? $environment : {};
  var r =
    typeof t.sourcePath === "string" && t.sourcePath.indexOf("#") >= 0
      ? t.sourcePath.split("#").slice(1).join("#")
      : "";
  var n = [r, t.variables, typeof $argument === "undefined" ? null : $argument];
  for (var a = 0; a < n.length; a++) {
    var i = n[a];
    if (typeof i === "string" && i.trim().charAt(0) === "{") {
      try {
        i = JSON.parse(i);
      } catch (e) {
        i = null;
      }
    }
    if (i && typeof i === "object" && !Array.isArray(i)) {
      var o = Object.keys(i);
      for (var s = 0; s < o.length; s++) {
        if (/^[a-z][a-z0-9_]*$/.test(o[s]) && o[s] !== "constructor" && o[s] !== "prototype")
          e[o[s]] = i[o[s]];
      }
    } else if (typeof i === "string" && i.length <= 8192) {
      var u = i.split("&");
      for (var l = 0; l < u.length; l++) {
        var f = u[l].indexOf("=");
        if (f < 1) continue;
        try {
          var c = decodeURIComponent(u[l].slice(0, f));
          if (/^[a-z][a-z0-9_]*$/.test(c) && c !== "constructor" && c !== "prototype")
            e[c] = decodeURIComponent(u[l].slice(f + 1).replace(/\+/g, "%20"));
        } catch (e) {}
      }
    }
  }
  return ytLocalizedOptions(e);
}
// Loon passes the text displayed in a selector to the script. Accept the
// Chinese labels and leave older values, free text and booleans unchanged.
function ytLocalizedOptions(options) {
  var values = {
    playback_region: {
      "跟随原设置": "original", "中国大陆": "CN", "中国香港": "HK", "中国台湾": "TW",
      "美国": "US", "日本": "JP", "韩国": "KR", "新加坡": "SG", "英国": "GB",
      "德国": "DE", "俄罗斯": "RU"
    },
    translation_target: { "简体中文": "zh-CN", "美式英语": "en-US" }
  };
  var result = Object.assign(Object.create(null), options);
  Object.keys(values).forEach(function (key) {
    var choices = values[key], selected = result[key];
    if (typeof selected === "string" && Object.prototype.hasOwnProperty.call(choices, selected))
      result[key] = choices[selected];
  });
  return result;
}
// Normalizes $request across runtimes (Quantumult X exposes bodyBytes).
function ytRuntimeInput(e) {
  if (!e || ytRuntimePlatform() !== "Quantumult X") return e;
  var r = Object.create(e);
  Object.defineProperty(r, "body", {
    get: function () {
      var t = e.bodyBytes;
      return t instanceof ArrayBuffer
        ? new Uint8Array(t)
        : ArrayBuffer.isView(t)
          ? new Uint8Array(t.buffer, t.byteOffset, t.byteLength)
          : e.body;
    },
  });
  return r;
}
// Persistent storage wrapper ($persistentStore / $prefs).
function ytRuntimeStore() {
  var e = ytRuntimePlatform();
  if (e === "Quantumult X")
    return {
      read: function (e) {
        return $prefs.valueForKey(e);
      },
      write: function (e, t) {
        return e === undefined || e === null
          ? $prefs.removeValueForKey(t)
          : $prefs.setValueForKey(String(e), t);
      },
    };
  if (typeof $persistentStore === "undefined") return undefined;
  if (e !== "Surge") return $persistentStore;
  return {
    read: function (e) {
      return $persistentStore.read(e);
    },
    write: function (e, t) {
      return $persistentStore.write(e === undefined ? null : e, t);
    },
  };
}
function ytRuntimeQxResult(e) {
  var t = Object.assign({}, e);
  if (t.body instanceof ArrayBuffer) {
    t.bodyBytes = t.body;
    delete t.body;
  } else if (ArrayBuffer.isView(t.body)) {
    t.bodyBytes = t.body.buffer.slice(t.body.byteOffset, t.body.byteOffset + t.body.byteLength);
    delete t.body;
  }
  if (typeof t.status === "number") {
    var r = {
      200: "OK",
      303: "See Other",
      404: "Not Found",
      405: "Method Not Allowed",
      409: "Conflict",
      503: "Service Unavailable",
    };
    t.status = "HTTP/1.1 " + t.status + " " + (r[t.status] || "Response");
  }
  delete t.h2_trailers;
  return t;
}
// Calls $done with the runtime-specific result shape.
function ytRuntimeFinish(e, t) {
  e = e || {};
  var r = ytRuntimePlatform();
  if (r !== "Quantumult X") return $done(e);
  if (e.response) {
    if (t.echo_response !== true && t.echo_response !== "true") return $done({});
    return $done(ytRuntimeQxResult(e.response));
  }
  var o = ytRuntimeQxResult(e);
  if (o.url) {
    var s = /^(https?:\/\/[^/?#]+)(\/[^#]*)?$/.exec(String($request.url || ""));
    var u = /^(https?:\/\/[^/?#]+)(\/[^#]*)?$/.exec(o.url);
    if (!s || !u || s[1].toLowerCase() !== u[1].toLowerCase()) return $done({});
    o.path = u[2] || "/";
    delete o.url;
  }
  $done(o);
}

// Invoke the selected handler with a normalized request and result callback.
function ytRuntimeInvoke(handler, options) {
  var request = ytRuntimeInput($request);
  return handler(request, options, function (result) {
    return ytRuntimeFinish(result, options);
  });
}

var ytRequestHandlers = {
  // This endpoint carries the app's playback configuration. A missing or
  // expired cache entry requests fresh configuration through the headers.
  YouTubeConfig: function YouTubeConfig(options) {
    return ytRuntimeInvoke(function (request, options, done) {
      "use strict";
      var store = ytRuntimeStore();
      var key = "ytads.onesie.youtube.v1";
      function header(e, t) {
        var r = Object.keys(e || {}),
          n = t.toLowerCase();
        for (var a = 0; a < r.length; a++) if (r[a].toLowerCase() === n) return String(e[r[a]] || "");
        return "";
      }
      function isYouTubeApp() {
        var t = header(request.headers, "user-agent");
        return /(?:^|\s)com\.google\.ios\.youtube\//i.test(t) && !/youtubemusic/i.test(t);
      }
      function readState() {
        if (typeof store === "undefined") return null;
        try {
          var e = store.read(key),
            t = e && e.length <= 8192 ? JSON.parse(e) : null;
          if (
            !t ||
            t.schema !== 1 ||
            t.platform !== "youtube" ||
            typeof t.clientKey !== "string" ||
            typeof t.encryptKey !== "string"
          )
            return null;
          if (
            !t.clientKey.length ||
            !t.encryptKey.length ||
            t.clientKey.length > 1368 ||
            t.encryptKey.length > 1368
          )
            return null;
          if (!Number.isFinite(t.expiresAt) || t.expiresAt <= Date.now()) {
            store.write(undefined, key);
            return null;
          }
          return t;
        } catch (e) {
          return null;
        }
      }
      function filteredHeaders(e, t) {
        var r = {},
          n = false;
        Object.keys(e || {}).forEach(function (a) {
          var i = a.toLowerCase();
          if (i === "content-encoding" || (t && i === "x-youtube-hot-hash-data")) n = true;
          else r[a] = e[a];
        });
        return { headers: r, changed: n };
      }

      if (!isYouTubeApp()) return done({});
      var filtered = filteredHeaders(request.headers, !readState());
      done(filtered.changed ? { headers: filtered.headers } : {});
    }, options);
  },

  // The in-stream ad break endpoint returns an empty protobuf message.
  YouTubeAdBreak: function YouTubeAdBreak(options) {
    if (options.block_ad_break === false || options.block_ad_break === "false") return $done({});
    return ytRuntimeFinish({
      response: {
        status: 200,
        headers: { "Content-Type": "application/x-protobuf", "Cache-Control": "no-store" },
        body: new Uint8Array(0),
      },
    }, options);
  },

  // Process the player's ad signals and optional playback region.
  YouTubePlayback: function YouTubePlayback(options) {
    return ytRuntimeInvoke(function (request, options, done) {
      "use strict";
      if (options.suppress_player_ads === false || options.suppress_player_ads === "false" ||
          request.body === undefined || request.body === null) return done({});
      var maxBytes = 2097152;
      var maxFields = 30000;
      function bytesOf(e) {
        if (e instanceof Uint8Array) return e;
        if (e instanceof ArrayBuffer) return new Uint8Array(e);
        if (ArrayBuffer.isView(e)) return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
        return null;
      }
      function fail(e) {
        throw new Error(e);
      }
      function readVarint(e, t) {
        var r = 0,
          n = 1,
          a = 0;
        while (t.pos < e.length && a++ < 10) {
          var i = e[t.pos++];
          if (n <= 9007199254740991) r += (i & 127) * n;
          if (i < 128) return r;
          n *= 128;
        }
        fail("invalid-varint");
      }
      function parse(e, t) {
        var r = { pos: 0 },
          n = [];
        while (r.pos < e.length) {
          if (++t.fields > maxFields) fail("field-limit");
          var a = r.pos,
            i = readVarint(e, r),
            o = Math.floor(i / 8),
            s = i & 7;
          if (!o) fail("invalid-tag");
          var u = r.pos,
            l = r.pos;
          if (s === 0) {
            readVarint(e, r);
            l = r.pos;
          } else if (s === 1) {
            r.pos += 8;
            l = r.pos;
          } else if (s === 2) {
            var f = readVarint(e, r);
            if (!Number.isSafeInteger(f) || f < 0 || f > e.length - r.pos) fail("truncated-field");
            u = r.pos;
            r.pos += f;
            l = r.pos;
          } else if (s === 5) {
            r.pos += 4;
            l = r.pos;
          } else fail("unsupported-wire");
          if (r.pos > e.length) fail("truncated-field");
          n.push({ no: o, wire: s, start: a, end: r.pos, dataStart: u, dataEnd: l });
        }
        return n;
      }
      function varint(e) {
        var t = [];
        do {
          var r = e % 128;
          e = Math.floor(e / 128);
          t.push(r + (e ? 128 : 0));
        } while (e);
        return new Uint8Array(t);
      }
      function concat(e) {
        var t = 0,
          r,
          n = 0;
        for (r = 0; r < e.length; r++) t += e[r].length;
        var a = new Uint8Array(t);
        for (r = 0; r < e.length; r++) {
          a.set(e[r], n);
          n += e[r].length;
        }
        return a;
      }
      function message(e, t) {
        return concat([varint(e * 8 + 2), varint(t.length), t]);
      }
      function scalar(e, t) {
        return concat([varint(e * 8), varint(t)]);
      }
      function raw(e, t) {
        return e.subarray(t.start, t.end);
      }
      function selectedRegion() {
        var e = String(options.playback_region || "original").toUpperCase();
        return ["CN", "HK", "TW", "US", "JP", "KR", "SG", "GB", "DE", "RU"].indexOf(e) >= 0 ? e : "";
      }
      function regionClient(e, t) {
        var n = selectedRegion();
        if (!n) return { body: e, changed: false };
        var a = parse(e, t),
          i = [],
          o = false,
          s = false;
        for (var u = 0; u < a.length; u++) {
          var l = a[u];
          if (l.no === 2) {
            if (o || l.wire !== 2) fail("region-schema-mismatch");
            o = true;
            var f = e.subarray(l.dataStart, l.dataEnd);
            if (f.length !== 2 || f[0] !== n.charCodeAt(0) || f[1] !== n.charCodeAt(1)) {
              i.push(message(2, new Uint8Array([n.charCodeAt(0), n.charCodeAt(1)])));
              s = true;
            } else i.push(raw(e, l));
          } else i.push(raw(e, l));
        }
        if (!o) {
          i.push(message(2, new Uint8Array([n.charCodeAt(0), n.charCodeAt(1)])));
          s = true;
        }
        return { body: s ? concat(i) : e, changed: s };
      }
      function regionContext(e, t) {
        if (!selectedRegion()) return { body: e, changed: false };
        var n = parse(e, t),
          a = [],
          i = false,
          o = false;
        for (var s = 0; s < n.length; s++) {
          var u = n[s];
          if (u.no === 1) {
            if (i || u.wire !== 2) fail("region-context-schema-mismatch");
            i = true;
            var l = regionClient(e.subarray(u.dataStart, u.dataEnd), t);
            a.push(l.changed ? message(1, l.body) : raw(e, u));
            o = o || l.changed;
          } else a.push(raw(e, u));
        }
        return { body: o ? concat(a) : e, changed: o };
      }
      function regionJson(e) {
        var r = selectedRegion();
        if (!r || !e || !e.client || typeof e.client !== "object" || Array.isArray(e.client))
          return false;
        if (e.client.gl === r) return false;
        e.client.gl = r;
        return true;
      }
      function cleanContext(e, t) {
        var n = regionContext(e, t);
        e = n.body;
        var a = parse(e, t),
          i = [],
          o = n.changed;
        for (var s = 0; s < a.length; s++) {
          if (a[s].no === 9 && a[s].wire === 2) {
            o = true;
          } else i.push(raw(e, a[s]));
        }
        return { body: o ? concat(i) : e, changed: o };
      }
      function cleanContentPlayback(e, t) {
        var n = parse(e, t),
          a = [],
          i = false,
          o = false;
        for (var s = 0; s < n.length; s++) {
          var u = n[s];
          if ((u.no === 12 && u.wire === 2) || (u.no === 25 && u.wire === 2)) {
            i = true;
          } else if (u.no === 50 && u.wire === 0) {
            if (!o) a.push(scalar(50, 1));
            o = true;
            i = true;
          } else a.push(raw(e, u));
        }
        if (!o) {
          a.push(scalar(50, 1));
          i = true;
        }
        return { body: i ? concat(a) : e, changed: i };
      }
      function cleanPlaybackContext(e, t) {
        var n = parse(e, t),
          a = [],
          i = false;
        for (var o = 0; o < n.length; o++) {
          var s = n[o];
          if (s.no === 1 && s.wire === 2) {
            var u = cleanContentPlayback(e.subarray(s.dataStart, s.dataEnd), t);
            if (u.changed) {
              a.push(message(1, u.body));
              i = true;
            } else a.push(raw(e, s));
          } else a.push(raw(e, s));
        }
        return { body: i ? concat(a) : e, changed: i };
      }
      function cleanPlayer(e, t) {
        var n = parse(e, t),
          a = [],
          i = false;
        for (var o = 0; o < n.length; o++) {
          var s = n[o],
            u = null;
          if (s.no === 1 && s.wire === 2) u = cleanContext(e.subarray(s.dataStart, s.dataEnd), t);
          else if (s.no === 4 && s.wire === 2)
            u = cleanPlaybackContext(e.subarray(s.dataStart, s.dataEnd), t);
          if (u && u.changed) {
            a.push(message(s.no, u.body));
            i = true;
          } else a.push(raw(e, s));
        }
        return { body: i ? concat(a) : e, changed: i };
      }
      function cleanGetWatch(e, t) {
        var n = parse(e, t),
          a = [],
          i = false;
        for (var o = 0; o < n.length; o++) {
          var s = n[o],
            u = null;
          if (s.no === 1 && s.wire === 2) u = cleanContext(e.subarray(s.dataStart, s.dataEnd), t);
          else if (s.no === 2 && s.wire === 2)
            u = cleanPlayer(e.subarray(s.dataStart, s.dataEnd), t);
          if (u && u.changed) {
            a.push(message(s.no, u.body));
            i = true;
          } else a.push(raw(e, s));
        }
        return { body: i ? concat(a) : e, changed: i };
      }
      function cleanJson(e, t) {
        function context(e) {
          regionJson(e);
          if (e && typeof e === "object" && Object.prototype.hasOwnProperty.call(e, "adSignalsInfo")) {
            delete e.adSignalsInfo;
          }
        }
        function player(e) {
          if (!e || typeof e !== "object") return;
          context(e.context);
          var t = e.playbackContext && e.playbackContext.contentPlaybackContext;
          if (t && typeof t === "object") {
            for (var n = 0; n < 2; n++) {
              var a = n ? "forceAdParameters" : "adParams";
              if (Object.prototype.hasOwnProperty.call(t, a)) {
                delete t[a];
              }
            }
            if (t.isInlinePlaybackNoAd !== true) {
              t.isInlinePlaybackNoAd = true;
            }
          }
        }
        if (t === "get_watch") {
          context(e.context);
          player(e.playerRequest);
        } else player(e);
      }
      function outputHeaders(e) {
        var t = {},
          r = e || {};
        Object.keys(r).forEach(function (e) {
          var n = e.toLowerCase();
          if (n !== "content-encoding" && n !== "content-length") t[e] = r[e];
        });
        return t;
      }

      var result = {};
      try {
        var endpoint = /\/get_watch$/i.test(request.url.split("?")[0]) ? "get_watch" : "player";
        var headers = request.headers || {};
        var type = String(headers["Content-Type"] || headers["content-type"] || "").toLowerCase();
        var body = request.body;
        if (typeof body === "string" && (type.indexOf("json") >= 0 || /^\s*[\[{]/.test(body))) {
          var data = JSON.parse(body);
          var before = JSON.stringify(data);
          cleanJson(data, endpoint);
          var after = JSON.stringify(data);
          if (after !== before) result = { headers: outputHeaders(headers), body: after };
        } else {
          var bytes = bytesOf(body);
          if (!bytes || !bytes.length || bytes.length > maxBytes) fail("unsupported-body");
          var clean = endpoint === "get_watch" ? cleanGetWatch : cleanPlayer;
          var modified = clean(bytes, { fields: 0 });
          if (modified.changed) result = { headers: outputHeaders(headers), body: modified.body };
        }
      } catch (_) {
        result = {};
      }
      done(result);
    }, options);
  },

  // Translate existing subtitles only when the user requests a target language.
  YouTubeTranslation: function YouTubeTranslation(options) {
    return ytRuntimeInvoke(function (request, options, done) {
      function ytTranslationTarget(e) {
        if (typeof e !== "string") return null;
        var t = e.trim().toLowerCase();
        return t === "zh-cn" ? "zh-CN" : t === "en-us" ? "en-US" : null;
      }
      function ytTranslationQueryValue(e, t) {
        for (var r = 0; r < e.length; r++) {
          var n = e[r].indexOf("=");
          var a = n < 0 ? e[r] : e[r].slice(0, n);
          if (a.toLowerCase() !== t) continue;
          try {
            return decodeURIComponent(n < 0 ? "" : e[r].slice(n + 1).replace(/\+/g, "%20"));
          } catch (e) {
            return null;
          }
        }
        return null;
      }
      function ytTranslationRewriteUrl(e, t) {
        if (!/^https:\/\/(?:www\.|m\.)?youtube\.com\/api\/timedtext\?[^#]+$/i.test(e)) return null;
        var r = e.indexOf("?"),
          n = e.slice(0, r),
          a = e.slice(r + 1).split("&");
        var i = ytTranslationQueryValue(a, "lang");
        if (!i || !/^[a-z]{2,3}(?:-[a-z0-9]{2,8})*$/i.test(i)) return null;
        var o = ytTranslationQueryValue(a, "sparams");
        if (o && /(?:^|,)tlang(?:,|$)/i.test(o)) return null;
        var s = i.toLowerCase();
        var u = t === "zh-CN" ? s === "zh-cn" || s === "zh-hans" : s === "en" || s === "en-us";
        var l = t === "zh-CN" ? "zh-Hans" : "en";
        var f = false;
        for (var c = 0; c < a.length; c++) {
          var d = a[c].indexOf("="),
            p = d < 0 ? a[c] : a[c].slice(0, d);
          if (p.toLowerCase() !== "tlang") continue;
          if (f) return null;
          if (u) {
            a.splice(c, 1);
            c--;
          } else a[c] = p + "=" + encodeURIComponent(l);
          f = true;
        }
        if (!f && !u) a.push("tlang=" + encodeURIComponent(l));
        var g = n + "?" + a.join("&");
        return g === e ? null : g;
      }

      var enabled = options.translation_enabled === true || options.translation_enabled === "true";
      var target = enabled && ytTranslationTarget(options.translation_target);
      if (!target || String(request.method || "").toUpperCase() !== "GET") return done({});
      var url = ytTranslationRewriteUrl(String(request.url || ""), target);
      done(url ? { url: url } : {});
    }, options);
  },
};

// Dispatch only the endpoints needed for playback and subtitles.
if (typeof $done === "function")
  (function () {
    if (typeof $response !== "undefined" || typeof $request === "undefined" || !$request)
      return $done({});
    var url = String($request.url || "");
    if (/\/api\/timedtext\?[^#]+$/i.test(url))
      return ytRequestHandlers.YouTubeTranslation(ytRuntimeOptions());
    if (/^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.)?youtube\.com)\/youtubei\/v1\/log_event(?:\?[^#]*)?$/i.test(url))
      return ytRequestHandlers.YouTubeConfig(ytRuntimeOptions());
    if (/^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.|music\.)?youtube\.com)\/youtubei\/v1\/player\/ad_break(?:\?[^#]*)?$/i.test(url))
      return ytRequestHandlers.YouTubeAdBreak(ytRuntimeOptions());
    if (/\/youtubei\/v1\/(?:player|get_watch)(?:\?[^#]*)?$/i.test(url))
      return ytRequestHandlers.YouTubePlayback(ytRuntimeOptions());
    return $done({});
  })();
