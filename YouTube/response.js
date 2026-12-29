/**
 * Author: devchristian1337
 * Upstream devchristian1337/loon-plugins @ b887f0db834cd91412dfbc69f7e09ff1f1a0bc1c, MIT.
 * Modified by sugamomutsuki for independent community, news and Shorts shelf filters.
 * See YouTube/LICENSE. The shipped script is YouTube/response.min.js.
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
  if (typeof $argument === "object" && $argument) return Object.assign(Object.create(null), $argument);
  var e = Object.create(null);
  var r = typeof $environment === "object" && $environment ? $environment : {};
  var t =
    typeof r.sourcePath === "string" && r.sourcePath.indexOf("#") >= 0
      ? r.sourcePath.split("#").slice(1).join("#")
      : "";
  var n = [t, r.variables, typeof $argument === "undefined" ? null : $argument];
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
          var d = decodeURIComponent(u[l].slice(0, f));
          if (/^[a-z][a-z0-9_]*$/.test(d) && d !== "constructor" && d !== "prototype")
            e[d] = decodeURIComponent(u[l].slice(f + 1).replace(/\+/g, "%20"));
        } catch (e) {}
      }
    }
  }
  return e;
}
// Normalizes $request/$response across runtimes (Quantumult X exposes bodyBytes).
function ytRuntimeInput(e, r) {
  if (!e || ytRuntimePlatform() !== "Quantumult X") return e;
  var t = Object.create(e);
  Object.defineProperty(t, "body", {
    get: function () {
      var r = e.bodyBytes;
      return r instanceof ArrayBuffer
        ? new Uint8Array(r)
        : ArrayBuffer.isView(r)
          ? new Uint8Array(r.buffer, r.byteOffset, r.byteLength)
          : e.body;
    },
  });
  if (r)
    Object.defineProperty(t, "status", {
      get: function () {
        return Number(e.statusCode || e.status || 200);
      },
    });
  return t;
}
// Persistent storage wrapper ($persistentStore / $prefs).
function ytRuntimeStore() {
  var e = ytRuntimePlatform();
  if (e === "Quantumult X")
    return {
      read: function (e) {
        return $prefs.valueForKey(e);
      },
      write: function (e, r) {
        return e === undefined || e === null
          ? $prefs.removeValueForKey(r)
          : $prefs.setValueForKey(String(e), r);
      },
    };
  if (typeof $persistentStore === "undefined") return undefined;
  if (e !== "Surge") return $persistentStore;
  return {
    read: function (e) {
      return $persistentStore.read(e);
    },
    write: function (e, r) {
      return $persistentStore.write(e === undefined ? null : e, r);
    },
  };
}
function ytRuntimeQxResult(e) {
  var r = Object.assign({}, e);
  if (r.body instanceof ArrayBuffer) {
    r.bodyBytes = r.body;
    delete r.body;
  } else if (ArrayBuffer.isView(r.body)) {
    r.bodyBytes = r.body.buffer.slice(r.body.byteOffset, r.body.byteOffset + r.body.byteLength);
    delete r.body;
  }
  if (typeof r.status === "number") {
    var t = {
      200: "OK",
      303: "See Other",
      404: "Not Found",
      405: "Method Not Allowed",
      409: "Conflict",
      503: "Service Unavailable",
    };
    r.status = "HTTP/1.1 " + r.status + " " + (t[r.status] || "Response");
  }
  delete r.h2_trailers;
  return r;
}
// Calls $done with the runtime-specific result shape.
function ytRuntimeFinish(e, r) {
  e = e || {};
  var t = ytRuntimePlatform();
  if (t !== "Quantumult X") return $done(e);
  if (e.response) {
    if (r.echo_response !== true && r.echo_response !== "true") return $done({});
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
// Runs a handler with (request, response, options, store, done).
function ytRuntimeInvoke(e, r) {
  if (r === undefined) r = ytRuntimeOptions();
  var t = ytRuntimeInput(typeof $request === "undefined" ? undefined : $request, false);
  var n = ytRuntimeInput(typeof $response === "undefined" ? undefined : $response, true);
  var a =
    typeof $done === "function"
      ? function (e) {
          return ytRuntimeFinish(e, r);
        }
      : undefined;
  return e(t, n, r, ytRuntimeStore(), a);
}
// Response handlers, one per endpoint family. The dispatcher at the end of the file picks one by URL.
var ytResponseHandlers = {
  // Feed handler: browse, next and search responses (protobuf for the iOS app, JSON for other clients).
  // Filter sponsored content and optional community, news and Shorts shelves.
  YouTubeFeed: function YouTubeFeed(e, r) {
    return ytRuntimeInvoke(function (e, r, t, n, a) {
      "use strict";
      var o = 3e4;
      var s = 4 * 1024 * 1024;
      var u = 2e4;
      var l = typeof t === "object" && t ? t : {};
      var d = l.hide_home_shorts === true || l.hide_home_shorts === "true";
      // hide_shorts_everywhere: extends the Home Shorts shelf removal to every browse response and to search results.
      var dAll = l.hide_shorts_everywhere === true || l.hide_shorts_everywhere === "true";
      if (dAll) d = true;
      var hideCommunity = l.hide_community_shelves !== false && l.hide_community_shelves !== "false";
      var hideNews = l.hide_news_shelves !== false && l.hide_news_shelves !== "false";
      var c = l.adaptive_feed_ads !== false && l.adaptive_feed_ads !== "false";
      var w = "unknown";
      var S =
        /^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.|music\.)?youtube\.com)\/youtubei\/v1\/(browse|next|search)(?:\?[^#]*)?$/i;
      function utf8Size(e) {
        var r = 0;
        for (var t = 0; t < e.length; t++) {
          var n = e.charCodeAt(t);
          if (n < 128) r++;
          else if (n < 2048) r += 2;
          else if (
            n >= 55296 &&
            n <= 56319 &&
            t + 1 < e.length &&
            e.charCodeAt(t + 1) >= 56320 &&
            e.charCodeAt(t + 1) <= 57343
          ) {
            r += 4;
            t++;
          } else r += 3;
        }
        return r;
      }
      function fail(e) {
        var r = new Error(e);
        r.ytNoAdsCode = e;
        throw r;
      }
      function header(e, r) {
        var t = Object.keys(e || {});
        for (var n = 0; n < t.length; n++) {
          if (t[n].toLowerCase() === r) return String(e[t[n]]).toLowerCase();
        }
        return "";
      }
      function bytesOf(e) {
        if (e instanceof Uint8Array) return e;
        if (e instanceof ArrayBuffer) return new Uint8Array(e);
        if (ArrayBuffer.isView(e)) {
          return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
        }
        return null;
      }
      function read32(e, r) {
        var t = 0;
        var n = 1;
        for (var a = 0; a < 5; a++) {
          if (r.pos >= e.length) fail("truncated-varint");
          var i = e[r.pos++];
          if (a === 4 && i > 15) fail("uint32-overflow");
          t += (i & 127) * n;
          if (!(i & 128)) return t;
          n *= 128;
        }
        fail("invalid-varint");
      }
      function skip64(e, r) {
        for (var t = 0; t < 10; t++) {
          if (r.pos >= e.length) fail("truncated-varint");
          var n = e[r.pos++];
          if (t === 9 && n > 1) fail("uint64-overflow");
          if (!(n & 128)) return;
        }
        fail("invalid-varint");
      }
      // Minimal protobuf reader: returns the list of fields (number, wire type, payload offsets) of one message.
      function parse(e, r, t) {
        if (t) {
          r.fields += t.length;
          if (r.fields > o) {
            r.fields = o + 1;
            fail("field-limit");
          }
          return t;
        }
        var n = { pos: 0 };
        var t = [];
        while (n.pos < e.length) {
          if (++r.fields > o) fail("field-limit");
          var a = n.pos;
          var i = read32(e, n);
          var s = Math.floor(i / 8);
          var u = i % 8;
          if (s < 1 || s > 536870911) fail("invalid-tag");
          var l = n.pos;
          var f = n.pos;
          if (u === 0) skip64(e, n);
          else if (u === 1) n.pos += 8;
          else if (u === 2) {
            var d = read32(e, n);
            f = n.pos;
            if (d > e.length - n.pos) fail("truncated-field");
            n.pos += d;
          } else if (u === 5) n.pos += 4;
          else fail("unsupported-wire-type");
          if (n.pos > e.length) fail("truncated-field");
          t.push({ no: s, wire: u, start: a, tagEnd: l, payloadStart: f, end: n.pos });
        }
        return t;
      }
      function encodeLength(e) {
        var r = [];
        do {
          var t = e % 128;
          e = Math.floor(e / 128);
          r.push(t + (e ? 128 : 0));
        } while (e);
        return new Uint8Array(r);
      }
      function join(e) {
        var r = 0;
        for (var t = 0; t < e.length; t++) r += e[t].length;
        var n = new Uint8Array(r);
        var a = 0;
        for (var i = 0; i < e.length; i++) {
          n.set(e[i], a);
          a += e[i].length;
        }
        return n;
      }
      function replaceChild(e, r, t) {
        return join([e.subarray(r.start, r.tagEnd), encodeLength(t.length), t]);
      }
      var A = {
        browse: { 9: "browseUnion", 10: "continuationUnion" },
        next: { 7: "nextUnion", 8: "continuationUnion" },
        // Search continuation pages (loaded while scrolling) arrive in field 7, the first page in field 4. Added 2026-11-07.
        search: { 4: "browseUnion", 7: "continuationUnion", 10: "continuationUnion" },
        browseUnion: { 49399797: "sectionList", 58173949: "browseColumns", 153515154: "opaqueElement" },
        browseColumns: { 1: "tabUnion" },
        tabUnion: { 58174010: "tab" },
        tab: { 4: "sectionUnion" },
        nextUnion: { 51779735: "nextColumn" },
        nextColumn: { 1: "sectionUnion", 8: "sectionUnion" },
        sectionUnion: { 49399797: "sectionList" },
        continuationUnion: { 49399797: "sectionList", 51779776: "secondaryList" },
        sectionList: { 1: "sectionItem", 32: "deferredUpdate" },
        deferredUpdate: { 1: "deferredItems" },
        deferredItems: { 1: "itemSection", 6: "deferredEntry" },
        // deferredItems field 6 wraps each entry of the deferred Home update (the in-feed ad loaded a few seconds after opening).
        deferredEntry: { 1: "sectionItem" },
        secondaryList: { 1: "secondaryItem" },
        sectionItem: { 50195462: "itemSection" },
        secondaryItem: { 50195462: "itemSection" },
        itemSection: { 1: "contentItem" },
        contentItem: { 153515154: "cardElement" },
      };
      var O = {
        sectionItem: { 424701016: true, 55514441: true },
        secondaryItem: { 424701016: true, 73920376: true },
        contentItem: { 424701016: true, 73920376: true },
      };
      var E = {
        video_display_button_group_layout: {
          model: 491441836,
          command: [19, 8, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        full_width_portrait_image_layout: {
          model: 478840678,
          command: [27, 7, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        full_width_square_image_layout: {
          model: 461080918,
          command: [55, 7, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        full_width_square_image_carousel_layout: {
          model: 33562350,
          command: [5, 5, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        carousel_footered_layout: {
          model: 505359416,
          command: [31, 8, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        video_display_full_buttoned_layout: {
          model: 454362329,
          command: [32, 8, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        video_display_carousel_button_group_layout: {
          model: 33561652,
          command: [14, 8, 10, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        banner_text_icon_buttoned_layout: {
          model: 378585263,
          command: [5, 3, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        fullscreen_engagement_companion: {
          model: 252081505,
          command: [13, 1, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
        engagement_header: {
          model: 403122092,
          command: [5, 2, 4, 169495254, 138681778, 2, 138681066, 3, 449330433],
        },
      };
      function child(e, r, t, n) {
        n = n || parse(e, t);
        var a = null;
        for (var i = 0; i < n.length; i++) {
          if (n[i].no !== r) continue;
          if (a || n[i].wire !== 2) fail("eml-single-message-mismatch");
          a = n[i];
        }
        return a ? e.subarray(a.payloadStart, a.end) : null;
      }
      function ascii(e) {
        if (!e || e.length > 160) return "";
        var r = "";
        for (var t = 0; t < e.length; t++) {
          if (e[t] < 32 || e[t] > 126) return "";
          r += String.fromCharCode(e[t]);
        }
        return r;
      }
      function containsASCII(e, r) {
        if (!e || e.length < r.length) return false;
        var t = [];
        for (var n = 0; n < r.length; n++) t.push(r.charCodeAt(n));
        for (var a = 0; a <= e.length - t.length; a++) {
          var i = true;
          for (var o = 0; o < t.length; o++) {
            if (e[a + o] !== t[o]) {
              i = false;
              break;
            }
          }
          if (i) return true;
        }
        return false;
      }
      function hasAdCommand(e, r, t, n) {
        var a = parse(e, n);
        if (t === r.length) {
          var i = false;
          a.forEach(function (r) {
            // The command container keeps skip_ad_on_block in field 8, or since app 21.44 (2026-11-07) in field 57 wrapped in one more message (57 -> 1). Both are accepted.
            if (r.no !== 8 && r.no !== 57) return;
            if (r.wire !== 2) fail("eml-command-schema-mismatch");
            var t = e.subarray(r.payloadStart, r.end);
            if (r.no === 57) {
              t = child(t, 1, n);
              if (!t) return;
            }
            var a = child(t, 1, n),
              o = child(t, 2, n);
            if (a && ascii(a) === "skip_ad_on_block" && o !== null) i = true;
          });
          return i;
        }
        var o = false;
        a.forEach(function (a) {
          if (a.no !== r[t]) return;
          if (a.wire !== 2) fail("eml-command-schema-mismatch");
          if (hasAdCommand(e.subarray(a.payloadStart, a.end), r, t + 1, n)) o = true;
        });
        return o;
      }
      function classifyElement(e, r) {
        var t = parse(e, r),
          n = child(e, 172660663, r, t);
        if (
          !n ||
          parse(e, r, t).some(function (e) {
            return e.no >= 1e6 && e.no !== 172660663;
          })
        )
          return { ad: false, divider: false };
        var a = parse(n, r);
        if (
          // Multi-component rows are not single ad elements. Trying to
          // read field 1 as a singleton would abort the entire feed.
          a.filter(function (e) { return e.no === 1; }).length > 1 ||
          a.some(function (e) {
            return e.no === 3;
          })
        )
          return { ad: false, divider: false };
        var i = child(n, 1, r, parse(n, r, a));
        if (!i) return { ad: false, divider: false };
        var o = parse(i, r),
          s = child(i, 168777401, r, o);
        if (!s) return { ad: false, divider: false };
        var u = child(s, 3, r);
        if (!u) return { ad: false, divider: false };
        var l = parse(u, r),
          f = child(u, 172035250, r, l);
        if (!f) return { ad: false, divider: false };
        var d = ascii(child(f, 1, r));
        // The hash after eml-fe| is usually 16 hex digits, but leading zeros are dropped (15 digits seen on 2026-11-07).
        var c = /^([a-z_]+)\.eml-fe\|[0-9a-f]{1,16}$/.exec(d);
        if (!c) return { ad: false, divider: false };
        var p = c[1],
          v = E[p];
        if (!v && p !== "cell_divider") return { ad: false, divider: false };
        var g = child(s, 5, r);
        if (!g) return { ad: false, divider: false };
        var h = parse(g, r);
        if (parse(i, r, o).length !== 1 || parse(u, r, l).length !== 1 || h.length !== 1)
          return { ad: false, divider: false };
        var y = v ? v.model : 347043917,
          m = h[0];
        if (m.no !== y) return { ad: false, divider: false };
        if (m.wire !== 2) fail("eml-model-schema-mismatch");
        if (!v) return { ad: false, divider: true };
        return { ad: hasAdCommand(g.subarray(m.payloadStart, m.end), v.command, 0, r), divider: false };
      }
      function watchNextAdAction(e, r) {
        var t = child(e, 361588638, r);
        if (!t) return false;
        var n = child(t, 2, r);
        if (!n) return false;
        var a = child(n, 153515154, r);
        if (!a) return false;
        return classifyElement(a, r).ad;
      }
      function watchNextAdCompanion(e, r, t) {
        var n = e;
        for (var a = 0; a < r.length; a++) {
          n = child(n, r[a], t);
          if (!n) return false;
        }
        var i = child(n, 153515154, t);
        return !!i && classifyElement(i, t).ad;
      }
      function watchNextAdOverlay(e, r) {
        var t = parse(e, r);
        if (t.length !== 1 || t[0].no !== 62960614 || t[0].wire !== 2) return false;
        var n = e.subarray(t[0].payloadStart, t[0].end);
        return (
          containsASCII(n, "googleadservices.com/pagead/") ||
          containsASCII(n, "youtube.com/pagead/") ||
          containsASCII(n, "yt-ads-web-view-id")
        );
      }
      function continuationBrowseId(e, r) {
        if (typeof e !== "string" || e.length > 16384) return "";
        try {
          e = decodeURIComponent(e).replace(/-/g, "+").replace(/_/g, "/");
          if (!/^[A-Za-z0-9+/]*={0,2}$/.test(e) || e.length % 4 === 1) return "";
          var t = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
          var n = [],
            a = 0,
            i = 0;
          for (var o = 0; o < e.length && e[o] !== "="; o++) {
            a = (a << 6) | t.indexOf(e[o]);
            i += 6;
            if (i >= 8) {
              i -= 8;
              n.push((a >>> i) & 255);
            }
          }
          var s = child(new Uint8Array(n), 80226972, r);
          return s ? ascii(child(s, 2, r)) : "";
        } catch (e) {
          if (e.ytNoAdsCode === "field-limit") throw e;
          return "";
        }
      }
      // True when a continuation response belongs to the Home feed (FEwhat_to_watch).
      function protoHomeContinuation(e, r, t) {
        var n = [];
        r.forEach(function (r) {
          if (r.no !== 2 || r.wire !== 2) return;
          var a = e.subarray(r.payloadStart, r.end);
          [52047593, 60487319].forEach(function (e) {
            var r = child(a, e, t);
            if (r) {
              var i = child(r, 1, t);
              if (i) n.push(continuationBrowseId(asciiToken(i), t));
            }
          });
        });
        return (
          n.length > 0 &&
          n.every(function (e) {
            return e === "FEwhat_to_watch";
          })
        );
      }
      function asciiToken(e) {
        if (!e || e.length > 16384) return "";
        var r = "";
        for (var t = 0; t < e.length; t++) {
          if (e[t] < 32 || e[t] > 126) return "";
          r += String.fromCharCode(e[t]);
        }
        return r;
      }
      function shortsCell(e, r) {
        var t = parse(e, r);
        if (
          t.some(function (e) {
            return e.no >= 1e6 && e.no !== 153515154;
          })
        )
          return false;
        var n = child(e, 153515154, r);
        if (
          !n ||
          parse(n, r).some(function (e) {
            return e.no >= 1e6 && e.no !== 172660663;
          })
        )
          return false;
        var a = child(n, 172660663, r);
        if (
          !a ||
          parse(a, r).some(function (e) {
            return e.no === 3;
          })
        )
          return false;
        var i = child(a, 1, r);
        if (!i || parse(i, r).length !== 1) return false;
        var o = child(i, 168777401, r);
        if (!o) return false;
        var s = child(o, 3, r),
          u = child(o, 5, r);
        if (!s || !u || parse(s, r).length !== 1) return false;
        var l = child(s, 172035250, r);
        if (!l || !/^shorts_video_cell\.eml-fe\|[0-9a-f]{1,16}$/i.test(ascii(child(l, 1, r))))
          return false;
        // The model extension may change independently of the cell layout.
        // Only accept a single model underneath an identified Shorts cell.
        var f = parse(u, r);
        return f.length === 1 && f[0].no >= 1e6 && f[0].wire === 2;
      }
      // Structural check of a Shorts shelf: a section whose items are all shorts_video_cell layouts.
      function shortsShelf(e, r) {
        var t = child(e, 5, r);
        if (!t) return false;
        var fields = parse(t, r);
        if (fields.some(function (field) {
          return field.no >= 1e6 && field.no !== 51431404;
        })) return false;
        var n = child(t, 51431404, r, fields);
        if (!n) return false;
        var a = parse(n, r),
          i = 0,
          o = true;
        a.forEach(function (e) {
          if (e.no !== 1) return;
          i++;
          if (e.wire !== 2 || !shortsCell(n.subarray(e.payloadStart, e.end), r)) o = false;
        });
        return i > 0 && o;
      }
      function inShortsScope(home) {
        return dAll ? (w === "browse" || w === "search") : (d && w === "browse" && home);
      }
      // Subscriptions may send the entire row as an element. Check its
      // own layout, never a matching string inside a post or video title.
      function isShortsRow(bytes, renderer, budget) {
        try {
          if (renderer === 51845067) return shortsShelf(bytes, budget);
          if (renderer !== 153515154 || !containsASCII(bytes, "shorts_")) return false;
          var root = child(bytes, 172660663, budget);
          var item = root && child(root, 1, budget);
          var component = item && child(item, 168777401, budget);
          if (!component) return false;
          var descriptor = child(component, 3, budget);
          var template = descriptor && child(descriptor, 172035250, budget);
          var name = template && ascii(child(template, 1, budget));
          var model = child(component, 5, budget);
          if (!name || !model || !model.length) return false;
          if (/^shorts_shelf(?:_v[0-9]+)?\.eml-fe\|[0-9a-f]{1,16}$/i.test(name)) return true;
          if (!/^horizontal_shelf(?:_slots)?\.eml-fe\|[0-9a-f]{1,16}$/i.test(name)) return false;
          return containsASCII(model, "\x08FEshorts") &&
            containsASCII(model, "shorts_video_cell.eml-fe|") &&
            !containsASCII(model, "video_lockup.") &&
            !containsASCII(model, "video_lockup_with_attachment.") &&
            !containsASCII(model, "post_base_wrapper.") &&
            !containsASCII(model, "post_base_wrapper_slim.");
        } catch (err) {
          if (err.ytNoAdsCode === "field-limit") throw err;
          return false;
        }
      }
      // A channel post and the "Visit Community" button may both link to the
      // community. Require a shelf, and never filter on post_base_wrapper.
      var communitySuffix = encodeURIComponent("さんのコミュニティ").replace(/%([0-9A-F]{2})/g,
        function (_, pair) { return String.fromCharCode(parseInt(pair, 16)); });
      function communitySignal(bytes) {
        // Look for the exact length-delimited browse ID rather than a URL or
        // an occurrence of "community" in user-written text.
        return containsASCII(bytes, "\x10FEcommunity_page") || containsASCII(bytes, communitySuffix);
      }
      function communityShelf(bytes, renderer) {
        if (renderer === 51845067) {
          try {
            var budget = { fields: 0 };
            var fields = parse(bytes, budget);
            var contents = child(bytes, 5, budget, fields);
            var row = contents && child(contents, 51431404, budget);
            // Only inspect the shelf header and action, not titles or
            // links inside individual posts, Shorts or videos in the row.
            if (row && row.length) return fields.some(function (part) {
              return part.wire === 2 && part.no !== 5 &&
                communitySignal(bytes.subarray(part.start, part.end));
            });
          } catch (_) { return false; }
        }
        if (!communitySignal(bytes) || containsASCII(bytes, "subscriptions_section_header.")) return false;
        if (renderer === 153515154) {
          // A single post may have a nested media carousel. Its own
          // layout, when available, takes priority over the contents.
          try {
            var limits = { fields: 0 }, layout = bytes;
            var route = [172660663, 1, 168777401, 3, 172035250, 1];
            for (var idx = 0; layout && idx < route.length; idx++)
              layout = child(layout, route[idx], limits);
            if (/^(?:post_base_wrapper(?:_slim)?|posts_lockup|images_post_root|text_post_root|video_lockup)\./.test(ascii(layout)))
              return false;
          } catch (_) { return false; }
        }
        // Some app versions use a single EML element for the whole row.
        // Isolated post renderers (including image galleries) are kept.
        return containsASCII(bytes, "horizontal_shelf.") ||
          containsASCII(bytes, "horizontal_shelf_slots.") ||
          containsASCII(bytes, "post_shelf.") ||
          containsASCII(bytes, "post_shelf_slim.") ||
          containsASCII(bytes, "mixed_content_shelf.") ||
          containsASCII(bytes, "community_shelf.") ||
          (containsASCII(bytes, "\x10FEcommunity_page") && containsASCII(bytes, "post_base_wrapper_slim.") &&
            containsASCII(bytes, communitySuffix));
      }
      // A matching word in a video title, thumbnail, post or channel name
      // is not a signal. Only inspect the heading of the shelf itself.
      function newsTitle(label) {
        return typeof label === "string" && label.length <= 96 &&
          /^(?:ニュース速報|トップニュース|最新ニュース|重大新闻|重大新聞|突发新闻|突發新聞|即时新闻|即時新聞|热门新闻|頭條新聞|头条新闻|breaking news|top news|latest news)$/i
            .test(label.replace(/[\u200e\u200f\u200b\ufeff]/g, "").trim().replace(/\s+/g, " "));
      }
      function newsFeedId(id) {
        // Continuations and deferred updates may omit the browse ID.
        return typeof id !== "string" || !/^(?:FE|UC)/.test(id) || id === "FEwhat_to_watch";
      }
      // A text run may have formatting or navigation fields beside the
      // text. Join siblings before comparing so a partial title can't match.
      function newsString(bytes) {
        if (!bytes || !bytes.length || bytes.length > 192) return "";
        var encoded = "";
        for (var i = 0; i < bytes.length; i++) {
          if (bytes[i] < 32 || bytes[i] === 127) return "";
          encoded += "%" + ("0" + bytes[i].toString(16)).slice(-2);
        }
        try { return decodeURIComponent(encoded); } catch (_) { return ""; }
      }
      function newsLabels(bytes, budget, depth) {
        if (!bytes || !bytes.length || bytes.length > 16384 || depth > 7) return [];
        var text = newsString(bytes);
        if (text) return [text];
        var parts;
        try { parts = parse(bytes, budget); } catch (_) { return []; }
        var groups = Object.create(null), labels = [];
        parts.forEach(function (part) {
          if (part.wire !== 2 || part.no > 32) return;
          (groups[part.no] || (groups[part.no] = [])).push(part);
        });
        Object.keys(groups).forEach(function (id) {
          var items = groups[id];
          if (items.length > 32) return;
          var joined = "";
          for (var i = 0; i < items.length; i++) {
            var part = items[i], content = bytes.subarray(part.payloadStart, part.end);
            var runs = newsLabels(content, budget, depth + 1);
            if (items.length === 1) { labels = labels.concat(runs); return; }
            if (runs.length !== 1) return;
            joined += runs[0];
            if (joined.length > 96) return;
          }
          if (joined) labels.push(joined);
        });
        return labels;
      }
      function newsBytesMatch(bytes, budget) {
        return newsLabels(bytes, budget, 0).some(newsTitle);
      }
      function newsAt(data, route, budget) {
        for (var i = 0; data && i < route.length; i++) data = child(data, route[i], budget);
        return data;
      }
      function newsHeading(header, budget) {
        if (!header) return false;
        // The accessibility label is independent of the styled heading.
        var fields = parse(header, budget);
        return fields.some(function (field) {
          return field.wire === 2 && (field.no === 20 || field.no === 26) &&
            newsBytesMatch(header.subarray(field.payloadStart, field.end), budget);
        });
      }
      function nativeNews(bytes, budget) {
        var fields = parse(bytes, budget);
        var content = child(bytes, 5, budget, fields);
        if (!content) return false;
        var row = child(content, 51431404, budget) || child(content, 57988071, budget);
        if (!row || !parse(row, budget).some(function (field) {
          return field.wire === 2 && field.no === 1 && field.end > field.payloadStart;
        })) return false;
        // Exclude the list, navigation commands and tracking data.
        return fields.some(function (part) {
          if (part.wire !== 2 || [1, 2, 4, 6, 8].indexOf(part.no) < 0) return false;
          return newsBytesMatch(bytes.subarray(part.payloadStart, part.end), budget);
        });
      }
      function modernNews(bytes, budget, knownLayout) {
        var entry = child(bytes, 20, budget);
        if (!entry) return false;
        var fields = parse(entry, budget);
        // Without an identified shelf layout require actual cards as
        // well as the heading. The cards themselves are never searched.
        if (!knownLayout && !fields.some(function (field) {
          return field.no === 9 && field.wire === 2 && field.end > field.payloadStart;
        })) return false;
        return newsHeading(child(entry, 1, budget, fields), budget);
      }
      function isRowName(name) {
        return /^(?:horizontal_(?:video_)?shelf(?:_slots|_content)?|mixed_content_shelf|breaking_news_shelf|news_shelf)(?:\.(?:e|eml(?:-js)?-fe))?(?:\|.*)?$/i.test(name);
      }
      // The iOS renderer can name its layout on the outer element and
      // put its model in any one of several repeated field-1 components.
      function elementNews(root, budget) {
        var outer = ascii(newsAt(root, [2, 183314536, 1], budget));
        if (outer && !isRowName(outer)) return false;
        var components = parse(root, budget), rows = 0, headings = 0, matched = false;
        if (!outer && components.some(function (f) { return f.no === 3; })) return false;
        for (var i = 0; i < components.length; i++) {
          var part = components[i];
          if (part.wire !== 2 || part.no !== 1) continue;
          var component = child(root.subarray(part.payloadStart, part.end), 168777401, budget);
          if (!component) continue;
          var inner = ascii(newsAt(component, [3, 172035250, 1], budget));
          var model = child(component, 5, budget);
          if (!model) continue;
          var shelf = child(model, 312131490, budget);
          var heading = newsAt(model, [229393850, 1], budget);
          if (!shelf && !heading) {
            if (!outer && /^(?:post_|video_lockup|lockup\.)/.test(inner)) return false;
            continue;
          }
          var layout = outer || inner;
          if (layout && !isRowName(layout)) return false;
          if (shelf) rows++;
          if (heading) headings++;
          if ((shelf && modernNews(shelf, budget, !!layout)) ||
              (layout && newsHeading(heading, budget))) matched = true;
        }
        return rows <= 1 && headings <= 1 && matched;
      }
      // A container can own several independent child elements. Do
      // not discard its neighbouring rows along with a matched child.
      function newsElementChange(data, budget, tally) {
        var fields = parse(data, budget);
        var root = child(data, 172660663, budget, fields);
        if (!root) return data;
        if (elementNews(root, budget)) {
          tally.count++;
          return null;
        }
        if (!newsAt(root, [1, 158796327], budget) ||
            newsAt(root, [1, 168777401], budget)) return data;
        var children = parse(root, budget), kept = [], removed = 0, others = 0;
        children.forEach(function (part) {
          if (part.no === 3 && part.wire === 2) {
            if (elementNews(root.subarray(part.payloadStart, part.end), budget)) {
              removed++;
              return;
            }
            others++;
          }
          kept.push(root.subarray(part.start, part.end));
        });
        if (!removed) return data;
        tally.count += removed;
        if (!others) return null;
        return join(fields.map(function (field) {
          return field.no === 172660663 ? replaceChild(data, field, join(kept)) :
            data.subarray(field.start, field.end);
        }));
      }
      // Scan for encoded shelf tags only. A match here is a fast path
      // into the parser, never a reason to remove a field.
      function offsetOf(bytes, needle) {
        for (var at = bytes.indexOf(needle[0]); at >= 0 && at + needle.length <= bytes.length;
            at = bytes.indexOf(needle[0], at + 1)) {
          var j = 1;
          while (j < needle.length && bytes[at + j] === needle[j]) j++;
          if (j === needle.length) return at;
        }
        return -1;
      }
      function cleanNewsProto(input) {
        var tags = [51845067, 312131490, 229393850].map(function (id) {
          return encodeLength(id * 8 + 2);
        });
        var budget = { fields: 0 }, tally = { count: 0 };
        function candidate(bytes) {
          return tags.some(function (tag) { return offsetOf(bytes, tag) >= 0; });
        }
        // Keep unrecognised envelopes intact. Only rebuild the ancestors
        // of a verified row. A null result removes one list entry.
        function walk(bytes, kind, depth) {
          if (depth > 28 || bytes.length < 6 || !candidate(bytes)) return bytes;
          var fields;
          try { fields = parse(bytes, budget); } catch (_) { return bytes; }
          if (kind === "tab" && fields.some(function (f) {
            return f.no === 11 && f.wire === 2 && !newsFeedId(ascii(bytes.subarray(f.payloadStart, f.end)));
          })) return bytes;
          var item = /^(?:sectionItem|secondaryItem|contentItem)$/.test(kind);
          if (item && fields.filter(function (f) { return f.no >= 1e6; }).length > 1) return bytes;
          var outputs = [], start = 0, removed = 0;
          for (var k = 0; k < fields.length; k++) {
            var f = fields[k], id = f.no;
            if (f.wire !== 2 || f.end === f.payloadStart) continue;
            var data = bytes.subarray(f.payloadStart, f.end), result = data;
            var next = (A[kind] || {})[id];
            try {
              if (id === 51845067 || id === 312131490 || id === 153515154) {
                if (id === 153515154 && !candidate(data)) continue;
                if (id === 153515154) result = newsElementChange(data, budget, tally);
                else if (id === 51845067 ? nativeNews(data, budget) : modernNews(data, budget, false)) {
                  result = null;
                  tally.count++;
                }
              } else {
                // Never search inside the contents of an unrelated card,
                // model, framework update or playback command.
                if ((item && id !== 50195462) || (kind === "browse" && (id === 1 || id === 777)) ||
                    (kind === "sectionList" && id !== 1 && id !== 32) ||
                    (kind === "itemSection" && id !== 1) ||
                    id === 50630979 || id === 232954548 || id === 413471385 ||
                    id === 519005951 || id === 229393850) continue;
                if (id === 49399797) next = "sectionList";
                if (id === 51779776) next = "secondaryList";
                if (id === 50195462) next = "itemSection";
                if (id === 58174010) next = "tab";
                result = walk(data, next || "wrapper", depth + 1);
              }
            } catch (_) { continue; }
            if (result === data) continue;
            outputs.push(bytes.subarray(start, f.start));
            start = f.end;
            if (result === null) {
              if (item || (kind === "deferredEntry" && id === 1)) return null;
              if (kind === "itemSection" && id === 1) removed++;
            } else outputs.push(replaceChild(bytes, f, result));
          }
          if (!start) return bytes;
          if (removed && fields.every(function (f) { return f.no === 1 || f.no === 4 || f.no === 8; }) &&
              removed === fields.filter(function (f) { return f.no === 1; }).length) return null;
          outputs.push(bytes.subarray(start));
          return join(outputs);
        }
        var body = walk(input, "browse", 0);
        return { body: body, news: body === input ? 0 : tally.count };
      }
      function cleanProto(e, r, t, n, a) {
        if (n > 32) fail("protobuf-depth-limit");
        var i = parse(e, t),
          o = A[r] || {},
          s = O[r] || {};
        var u = [],
          l = 0,
          g = 0,
          communities = 0,
          m = 0,
          b = false,
          S = false;
        if (d && w === "browse") {
          if (r === "tab") a = ascii(child(e, 11, t)) === "FEwhat_to_watch";
          if (r === "sectionList" && !a) a = protoHomeContinuation(e, i, t);
        }
        var k = 0,
          x = 0,
          _ = false,
          E = false;
        i.forEach(function (e) {
          if (s[e.no]) {
            if (e.wire !== 2) fail("feed-ad-schema-mismatch");
            b = true;
          }
        });
        if (
          b &&
          i.some(function (e) {
            return e.no >= 1e6 && !s[e.no];
          })
        )
          fail("feed-mixed-renderer");
        i.forEach(function (b) {
          if (s[b.no]) {
            l++;
            S = true;
            return;
          }
          if (
            r === "next" &&
            b.no === 15 &&
            b.wire === 2 &&
            watchNextAdAction(e.subarray(b.payloadStart, b.end), t)
          ) {
            l++;
            return;
          }
          if (
            r === "next" &&
            b.no === 14 &&
            b.wire === 2 &&
            watchNextAdOverlay(e.subarray(b.payloadStart, b.end), t)
          ) {
            l++;
            return;
          }
          if (
            r === "next" &&
            b.wire === 2 &&
            ((b.no === 37 &&
              watchNextAdCompanion(e.subarray(b.payloadStart, b.end), [253885845, 1], t)) ||
              (b.no === 42 &&
                watchNextAdCompanion(
                  e.subarray(b.payloadStart, b.end),
                  [357104971, 2, 361256913, 1, 138681066, 2, 194605894, 1],
                  t,
                )))
          ) {
            l++;
            return;
          }
          if (
            hideCommunity && w === "browse" &&
            (r === "sectionItem" || r === "contentItem") &&
            b.wire === 2 && b.no >= 1e6 && b.no !== 50195462 &&
            !i.some(function (other) { return other !== b && other.no >= 1e6; }) &&
            communityShelf(e.subarray(b.payloadStart, b.end), b.no)
          ) {
            communities++;
            S = true;
            return;
          }
          if (
            inShortsScope(a) && b.wire === 2 &&
            (r === "sectionItem" || r === "contentItem" || r === "secondaryItem") &&
            (b.no === 51845067 || b.no === 153515154) &&
            !i.some(function (other) { return other !== b && other.no >= 1e6; }) &&
            isShortsRow(e.subarray(b.payloadStart, b.end), b.no, t)
          ) {
            g++;
            S = true;
            return;
          }
          var A = o[b.no];
          if (!A) {
            u.push(e.subarray(b.start, b.end));
            return;
          }
          if (b.wire !== 2) fail("feed-envelope-schema-mismatch");
          if (A === "opaqueElement") {
            u.push(e.subarray(b.start, b.end));
            return;
          }
          var O;
          if (A === "cardElement") {
            var C = e.subarray(b.payloadStart, b.end);
            var T = classifyElement(C, t);
            if (!T.ad && c && C.length >= 1e3 && containsASCII(C, "pagead")) {
              T.ad = true;
            }
            if (
              T.ad &&
              i.some(function (e) {
                return e.no >= 1e6 && e.no !== 153515154;
              })
            )
              fail("feed-mixed-renderer");
            if (T.ad) {
              l++;
              S = true;
              return;
            }
            E = T.divider && i.length === 1;
            u.push(e.subarray(b.start, b.end));
            return;
          }
          O = cleanProto(e.subarray(b.payloadStart, b.end), A, t, n + 1, a);
          l += O.removed;
          g += O.shorts;
          communities += O.communities;
          m += O.dividers;
          if (
            ((r === "sectionList" ||
              r === "secondaryList" ||
              r === "itemSection" ||
              r === "deferredItems") &&
              b.no === 1) ||
            (r === "deferredItems" && b.no === 6)
          ) {
            k++;
            if (O.drop) {
              _ = O.removed > 0;
              return;
            }
            if ((r !== "itemSection" || w === "search") && _ && O.divider) {
              m++;
              _ = false;
              return;
            }
            _ = false;
            x++;
            if (r === "itemSection") E = k === 1 && O.divider;
          }
          if (r === "sectionItem" || r === "secondaryItem") {
            if (O.drop) {
              if (
                i.some(function (e) {
                  return e.no >= 1e6 && e.no !== 50195462;
                })
              )
                fail("feed-mixed-renderer");
              S = true;
            }
            E = O.divider && i.length === 1;
          }
          if (r === "deferredEntry" && b.no === 1 && O.drop) S = true;
          u.push(
            O.removed || O.shorts || O.communities || O.dividers
              ? replaceChild(e, b, O.body)
              : e.subarray(b.start, b.end),
          );
        });
        if (r === "itemSection") {
          var C = i.every(function (e) {
            return e.no === 1 || e.no === 4 || e.no === 8;
          });
          S = (l > 0 || communities > 0 || g > 0) && k > 0 && x === 0 && C;
          E = E && k === 1 && C;
        }
        return {
          body: l || g || communities || m ? join(u) : e,
          removed: l,
          shorts: g,
          communities: communities,
          dividers: m,
          drop: S,
          divider: E,
        };
      }
      var T = [
        "adSlotRenderer",
        "adPlacementRenderer",
        "inFeedAdLayoutRenderer",
        "displayAdRenderer",
        "promotedVideoRenderer",
        "promotedSparklesWebRenderer",
        "promotedSparklesTextSearchRenderer",
        "compactPromotedItemRenderer",
        "compactPromotedVideoRenderer",
        "gridPromotedVideoRenderer",
        "searchPyvRenderer",
        "carouselAdRenderer",
        "companionAdRenderer",
      ];
      function object(e) {
        return !!e && typeof e === "object" && !Array.isArray(e);
      }
      function adCard(e, r) {
        if (!object(e) || r > 8) return false;
        var t = Object.keys(e),
          n = false;
        t.forEach(function (r) {
          if (T.indexOf(r) >= 0 && object(e[r])) n = true;
        });
        if (n) {
          if (
            t.some(function (e) {
              return /(?:Renderer|ViewModel)$/.test(e) && T.indexOf(e) < 0;
            })
          )
            fail("feed-mixed-renderer");
          return true;
        }
        if (object(e.richItemRenderer) && adCard(e.richItemRenderer.content, r + 1)) {
          if (
            t.some(function (e) {
              return e !== "richItemRenderer" && /(?:Renderer|ViewModel)$/.test(e);
            })
          )
            fail("feed-mixed-renderer");
          return true;
        }
        return false;
      }
      // JSON variant of the Home detection, used for non-protobuf clients.
      function jsonHome(e) {
        if (!object(e)) return false;
        if (e.targetId === "browse-feedFEwhat_to_watch") return true;
        var r = [],
          t = e.endpoint && e.endpoint.browseEndpoint;
        if (typeof e.tabIdentifier === "string") r.push(e.tabIdentifier);
        if (t && typeof t.browseId === "string") r.push(t.browseId);
        if (Array.isArray(e.continuations))
          e.continuations.forEach(function (e) {
            if (!object(e)) return;
            ["nextContinuationData", "reloadContinuationData"].forEach(function (t) {
              if (object(e[t])) r.push(continuationBrowseId(e[t].continuation, { fields: 0 }));
            });
          });
        return (
          r.length > 0 &&
          r.every(function (e) {
            return e === "FEwhat_to_watch";
          })
        );
      }
      function requestHome() {
        if (!d || w !== "browse") return false;
        try {
          var r = e.body,
            t = bytesOf(r),
            n = { fields: 0 };
          if (typeof r === "string") {
            if (r.length > s) return false;
            var a = JSON.parse(r);
            return (
              a.browseId === "FEwhat_to_watch" ||
              (!a.browseId && continuationBrowseId(a.continuation, n) === "FEwhat_to_watch")
            );
          }
          if (!t || t.length > s) return false;
          var i = child(t, 2, n);
          if (i) return ascii(i) === "FEwhat_to_watch";
          return continuationBrowseId(asciiToken(child(t, 7, n)), n) === "FEwhat_to_watch";
        } catch (e) {
          return false;
        }
      }
      function jsonShortsCard(e, r) {
        if (!object(e) || r > 8) return false;
        var t = Object.keys(e),
          n = t.filter(function (e) {
            return /(?:Renderer|ViewModel)$/.test(e);
          });
        if (n.length !== 1) return false;
        var a = n[0],
          i = e[a];
        if (!object(i)) return false;
        if (a === "richSectionRenderer" || a === "richItemRenderer")
          return jsonShortsCard(i.content, r + 1);
        if (a === "itemSectionRenderer") {
          return (
            Object.keys(i).every(function (e) {
              return ["contents", "trackingParams", "sectionIdentifier", "targetId"].indexOf(e) >= 0;
            }) &&
            Array.isArray(i.contents) &&
            i.contents.length > 0 &&
            i.contents.every(function (e) {
              return jsonShortsCard(e, r + 1);
            })
          );
        }
        function shortsItem(e, r) {
          if (!object(e) || r > 8) return false;
          var t = Object.keys(e).filter(function (e) {
            return /(?:Renderer|ViewModel)$/.test(e);
          });
          if (t.length !== 1) return false;
          if (t[0] === "richItemRenderer" && object(e.richItemRenderer))
            return shortsItem(e.richItemRenderer.content, r + 1);
          return (t[0] === "reelItemRenderer" || t[0] === "shortsLockupViewModel") && object(e[t[0]]);
        }
        var o;
        if (a === "reelShelfRenderer") o = i.items;
        else if (a === "richShelfRenderer" && (!i.icon || i.icon.iconType === "YOUTUBE_SHORTS_BRAND_24"))
          o = i.contents;
        else if (
          a === "shelfRenderer" &&
          i.content &&
          object(i.content.horizontalListRenderer) &&
          Object.keys(i.content).length === 1
        )
          o = i.content.horizontalListRenderer.items;
        return (
          Array.isArray(o) &&
          o.length > 0 &&
          o.every(function (e) {
            return shortsItem(e, 0);
          })
        );
      }
      function classifyShelfJSON(card, depth, allowNews) {
        if (!object(card) || depth > 6) return false;
        var kinds = Object.keys(card).filter(function (name) {
          return /(?:Renderer|ViewModel)$/.test(name);
        });
        if (kinds.length !== 1) return false;
        var kind = kinds[0], shelf = card[kind];
        if (!object(shelf)) return false;
        if (kind === "richSectionRenderer" || kind === "richItemRenderer")
          return classifyShelfJSON(shelf.content, depth + 1, allowNews);
        if (kind === "itemSectionRenderer")
          return Array.isArray(shelf.contents) && shelf.contents.length === 1 &&
            classifyShelfJSON(shelf.contents[0], depth + 1, allowNews);
        var row = shelf.content && shelf.content.horizontalListRenderer;
        if (!(kind === "shelfRenderer" && row && Array.isArray(row.items) && row.items.length) &&
            !(kind === "richShelfRenderer" && Array.isArray(shelf.contents) && shelf.contents.length))
          return false;
        var header = shelf.header && (shelf.header.shelfHeaderRenderer || shelf.header.shelfHeaderViewModel);
        var title = shelf.title || (allowNews && header && header.title) || {};
        var runs = Array.isArray(title.runs) ? title.runs : [];
        var label = typeof title === "string" ? title : title.simpleText || title.content ||
          runs.map(function (run) { return (run && run.text) || ""; }).join("");
        if (allowNews && newsTitle(label)) return "news";
        if (!hideCommunity) return false;
        function communityLink(link) {
          return !!(link && link.browseEndpoint && link.browseEndpoint.browseId === "FEcommunity_page");
        }
        var community = communityLink(shelf.endpoint) || communityLink(shelf.navigationEndpoint) ||
          runs.some(function (run) { return run && communityLink(run.navigationEndpoint); }) ||
          (typeof label === "string" && /さんのコミュニティ\s*$/.test(label));
        return community ? "community" : false;
      }
      function cleanJSON(e, allowNews) {
        var r = JSON.parse(e),
          communities = 0,
          news = 0,
          t = 0,
          n = 0,
          i = 0;
        var s = d && w === "browse";
        function walk(e, r, l, newsEnabled) {
          if (!e || typeof e !== "object") return;
          if (++t > u || r > 64) fail("json-limit");
          if (Array.isArray(e)) {
            e.forEach(function (e) {
              walk(e, r + 1, l, newsEnabled);
            });
            return;
          }
          if (s && jsonHome(e)) l = true;
          if (newsEnabled && e.tabIdentifier) newsEnabled = newsFeedId(e.tabIdentifier);
          Object.keys(e).forEach(function (t) {
            var u = e[t];
            if (
              (t === "contents" || t === "continuationItems" || t === "results" || t === "items") &&
              Array.isArray(u)
            ) {
              e[t] = u.filter(function (e) {
                if (w === "browse" && (hideCommunity || newsEnabled)) {
                  var shelf = classifyShelfJSON(e, 0, newsEnabled);
                  if (shelf) {
                    if (shelf === "news") news++;
                    else communities++;
                    return false;
                  }
                }
                if (adCard(e, 0)) {
                  n++;
                  return false;
                }
                if (inShortsScope(l) && jsonShortsCard(e, 0)) {
                  i++;
                  return false;
                }
                return true;
              });
              u = e[t];
            }
            walk(u, r + 1, t === "tabRenderer" ? s && jsonHome(u) : l, newsEnabled);
          });
        }
        walk(r, 0, requestHome(), allowNews);
        return {
          body: n || i || communities || news ? JSON.stringify(r) : e,
          communities: communities,
          news: news,
          removed: n,
          shorts: i,
        };
      }
      function newsEnabledForRequest() {
        if (!hideNews || w !== "browse") return false;
        try {
          var budget = { fields: 0 };
          if (typeof e.body === "string" && e.body.length <= s) {
            var info = JSON.parse(e.body);
            return newsFeedId(info.browseId || continuationBrowseId(info.continuation, budget));
          }
          var data = bytesOf(e.body);
          if (data && data.length <= s) {
            var id = ascii(child(data, 2, budget));
            return newsFeedId(id || continuationBrowseId(asciiToken(child(data, 7, budget)), budget));
          }
        } catch (_) {}
        return true;
      }
      function feedChanged(result) {
        return result.removed || result.shorts || result.communities || result.news;
      }
      function run() {
        var t = S.exec(typeof e !== "undefined" ? e.url || "" : "");
        if (!t || typeof r === "undefined") return {};
        w = t[1].toLowerCase();
        if (r.status !== undefined && Number(r.status) !== 200) {
          return {};
        }
        var n = header(r.headers, "content-type").split(";")[0].trim();
        var a = r.body,
          i = bytesOf(a);
        if (typeof a !== "string" && !i) {
          return {};
        }
        if ((i ? i.length : utf8Size(a)) > s) {
          return {};
        }
        if (!(i ? i.length : a.length)) {
          return {};
        }
        var allowNews = newsEnabledForRequest();
        if (i && i[0] === 31 && i[1] === 139) {
          if (!allowNews || typeof $utils === "undefined" || typeof $utils.ungzip !== "function" ||
              i.length < 18 || i[2] !== 8) {
            return {};
          }
          var len = i.length, decodedSize = i[len - 4] + i[len - 3] * 256 +
            i[len - 2] * 65536 + i[len - 1] * 16777216;
          if (!decodedSize || decodedSize > s) return {};
          i = bytesOf($utils.ungzip(i.slice()));
          if (!i || i.length !== decodedSize) return {};
        }
        var o = /^(?:application\/(?:json|[\w.+-]+\+json)|text\/json)$/.test(n),
          u;
        if (o || (!n && typeof a === "string")) {
          var l = a;
          if (i) {
            if (typeof TextDecoder !== "function") {
              return {};
            }
            l = new TextDecoder("utf-8", { fatal: true }).decode(i);
          }
          u = cleanJSON(l, allowNews);
          if (feedChanged(u) && i) {
            if (typeof TextEncoder !== "function") {
              return {};
            }
            u.body = new TextEncoder().encode(u.body);
          }
        } else {
          if (
            !i ||
            (!/^(?:application\/(?:x-protobuf|protobuf|vnd\.google\.protobuf|octet-stream))$/.test(n) &&
              !(allowNews && (!n || n === "application/x-google-protobuf")))
          ) {
            return {};
          }
          // Keep the general feed filters and the targeted news pass
          // independent if a renderer is newer than one of the parsers.
          var rows = { body: i, news: 0 };
          if (allowNews) {
            try { rows = cleanNewsProto(i); } catch (_) {}
          }
          try {
            u = cleanProto(rows.body, w, { fields: 0 }, 0, requestHome());
          } catch (err) {
            if (!rows.news) throw err;
            u = { body: rows.body, removed: 0 };
          }
          u.news = rows.news;
        }
        return feedChanged(u) ? { body: u.body } : {};
      }
      var result = {};
      try { result = run(); } catch (_) {}
      a(result);
    }, e);
  },
  // Playback handler: player, get_watch and reel_watch_sequence responses. Strips ad placements and enables background playback.
  YouTubePlayback: function YouTubePlayback(e, r) {
    return ytRuntimeInvoke(function (e, r, t, n, a) {
      (function () {
        "use strict";
        var i = typeof e !== "undefined" ? String(e.url || "") : "";
        var o = typeof r !== "undefined";
        if (o && /\/youtubei\/v1\/(?:player|get_watch)(?:\?[^#]*)?$/i.test(i)) {
          (function () {
            "use strict";
            var o = 3e4;
            var s = typeof t === "object" && t ? t : {};
            var l = s.background_playback === true || s.background_playback === "true";
            var f = "unknown";
            var d = 2 * 1024 * 1024;
            var c = 2e4;
            var p =
              /^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.|music\.)?youtube\.com)\/youtubei\/v1\/(player|get_watch)(?:\?[^#]*)?$/i;
            function fail(e) {
              var r = new Error(e);
              r.ytNoAdsCode = e;
              throw r;
            }
            function header(e, r) {
              var t = Object.keys(e || {});
              for (var n = 0; n < t.length; n++) {
                if (t[n].toLowerCase() === r) return String(e[t[n]]).toLowerCase();
              }
              return "";
            }
            function bytesOf(e) {
              if (e instanceof Uint8Array) return e;
              if (e instanceof ArrayBuffer) return new Uint8Array(e);
              if (ArrayBuffer.isView(e)) {
                return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
              }
              return null;
            }
            function read32(e, r) {
              var t = 0;
              var n = 1;
              for (var a = 0; a < 5; a++) {
                if (r.pos >= e.length) fail("truncated-varint");
                var i = e[r.pos++];
                if (a === 4 && i > 15) fail("uint32-overflow");
                t += (i & 127) * n;
                if (!(i & 128)) return t;
                n *= 128;
              }
              fail("invalid-varint");
            }
            function skip64(e, r) {
              for (var t = 0; t < 10; t++) {
                if (r.pos >= e.length) fail("truncated-varint");
                var n = e[r.pos++];
                if (t === 9 && n > 1) fail("uint64-overflow");
                if (!(n & 128)) return;
              }
              fail("invalid-varint");
            }
            function parse(e, r) {
              var t = { pos: 0 };
              var n = [];
              while (t.pos < e.length) {
                if (++r.fields > o) fail("field-limit");
                var a = t.pos;
                var i = read32(e, t);
                var s = Math.floor(i / 8);
                var u = i % 8;
                if (s < 1 || s > 536870911) fail("invalid-tag");
                var l = t.pos;
                var f = t.pos;
                if (u === 0) skip64(e, t);
                else if (u === 1) t.pos += 8;
                else if (u === 2) {
                  var d = read32(e, t);
                  f = t.pos;
                  if (d > e.length - t.pos) fail("truncated-field");
                  t.pos += d;
                } else if (u === 5) t.pos += 4;
                else fail("unsupported-wire-type");
                if (t.pos > e.length) fail("truncated-field");
                n.push({ no: s, wire: u, start: a, tagEnd: l, payloadStart: f, end: t.pos });
              }
              return n;
            }
            function encodeLength(e) {
              var r = [];
              do {
                var t = e % 128;
                e = Math.floor(e / 128);
                r.push(t + (e ? 128 : 0));
              } while (e);
              return new Uint8Array(r);
            }
            function encodeField(e, r, t) {
              return join([encodeLength(e * 8 + r), r === 2 ? encodeLength(t.length) : new Uint8Array(0), t]);
            }
            function join(e) {
              var r = 0;
              for (var t = 0; t < e.length; t++) r += e[t].length;
              var n = new Uint8Array(r);
              var a = 0;
              for (var i = 0; i < e.length; i++) {
                n.set(e[i], a);
                a += e[i].length;
              }
              return n;
            }
            function replaceChild(e, r, t) {
              return join([e.subarray(r.start, r.tagEnd), encodeLength(t.length), t]);
            }
            function varintIsTrue(e, r) {
              for (var t = r.tagEnd; t < r.end; t++) {
                if ((e[t] & 127) !== 0) return true;
              }
              return false;
            }
            function enableNestedBoolean(e, r) {
              var t = parse(e, { fields: 0 });
              var n = encodeField(r, 2, new Uint8Array([8, 1]));
              var a = [],
                i = false,
                o = false;
              for (var s = 0; s < t.length; s++) {
                var u = t[s];
                if (u.no !== r) {
                  a.push(e.subarray(u.start, u.end));
                  continue;
                }
                if (u.wire !== 2) fail("background-schema-mismatch");
                i = true;
                var l = e.subarray(u.payloadStart, u.end);
                var f = parse(l, { fields: 0 });
                var d = [],
                  c = false;
                for (var p = 0; p < f.length; p++) {
                  var v = f[p];
                  if (v.no === 1) {
                    if (v.wire !== 0) fail("background-schema-mismatch");
                    if (varintIsTrue(l, v)) c = true;
                    continue;
                  }
                  d.push(l.subarray(v.start, v.end));
                }
                d.push(new Uint8Array([8, 1]));
                var g = join(d);
                a.push(encodeField(r, 2, g));
                if (
                  !c ||
                  f.filter(function (e) {
                    return e.no === 1;
                  }).length !== 1
                )
                  o = true;
              }
              if (!i) {
                a.push(n);
                o = true;
              }
              return { body: o ? join(a) : e, changed: o };
            }
            function enableBackground(e, r) {
              var t = [];
              for (var n = 0; n < r.length; n++) {
                if (r[n].no !== 4) continue;
                if (r[n].wire !== 0) fail("background-schema-mismatch");
                t.push(n);
              }
              var a = new Uint8Array([32, 1]);
              var i = !(t.length === 1 && varintIsTrue(e, r[t[0]]));
              var o = [];
              for (var s = 0; s < r.length; s++) {
                if (r[s].no === 4) {
                  if (s === t[0]) o.push(a);
                } else {
                  o.push(e.subarray(r[s].start, r[s].end));
                }
              }
              if (!t.length) o.push(a);
              var u = i ? join(o) : e;
              var l = parse(u, { fields: 0 });
              var f = false,
                d = false,
                c = [];
              for (var p = 0; p < l.length; p++) {
                var v = l[p];
                if (v.no !== 11) {
                  c.push(u.subarray(v.start, v.end));
                  continue;
                }
                if (v.wire !== 2) fail("background-schema-mismatch");
                f = true;
                var g = enableNestedBoolean(u.subarray(v.payloadStart, v.end), 64657230);
                d = d || g.changed;
                c.push(g.changed ? encodeField(11, 2, g.body) : u.subarray(v.start, v.end));
              }
              if (!f) {
                c.push(encodeField(11, 2, encodeField(64657230, 2, new Uint8Array([8, 1]))));
                d = true;
              }
              return { body: i || d ? join(c) : e, background: i || d ? 1 : 0 };
            }
            function cleanTracking(e, r) {
              var t = parse(e, r),
                n = [],
                a = 0;
              for (var i = 0; i < t.length; i++) {
                var o = t[i];
                if (o.no === 18) {
                  if (o.wire !== 2) fail("tracking-schema-mismatch");
                  a++;
                } else n.push(e.subarray(o.start, o.end));
              }
              return { body: a ? join(n) : e, removed: a };
            }
            function cleanPlayer(e, r) {
              var t = parse(e, r);
              var o = false;
              var s = [],
                u = [];
              for (var f = 0; f < t.length; f++) {
                var d = t[f];
                if (d.no === 2) {
                  if (d.wire !== 2) fail("player-schema-mismatch");
                  var c = parse(e.subarray(d.payloadStart, d.end), r);
                  for (var p = 0; p < c.length; p++) {
                    if (c[p].no === 1 && c[p].wire !== 0) fail("status-schema-mismatch");
                  }
                  if (l) s[f] = enableBackground(e.subarray(d.payloadStart, d.end), c);
                  o = true;
                }
                if ((d.no === 7 || d.no === 68) && d.wire !== 2) fail("ad-schema-mismatch");
                if (d.no === 9) {
                  if (d.wire !== 2) fail("tracking-schema-mismatch");
                  u[f] = cleanTracking(e.subarray(d.payloadStart, d.end), r);
                }
              }
              if (!o) return { body: e, removed: 0, background: 0 };
              var v = [];
              var g = 0;
              var y = 0;
              for (var m = 0; m < t.length; m++) {
                var b = t[m];
                if (b.no === 7 || b.no === 68) g++;
                else if (u[m] && u[m].removed) {
                  v.push(replaceChild(e, b, u[m].body));
                  g += u[m].removed;
                } else if (s[m] && s[m].background) {
                  v.push(replaceChild(e, b, s[m].body));
                  y += s[m].background;
                } else v.push(e.subarray(b.start, b.end));
              }
              return { body: g || y ? join(v) : e, removed: g, background: y };
            }
            function cleanWatch(e, r, t) {
              var n = parse(e, r);
              var a = t === 0 ? 1 : 2;
              var i = [];
              var o = 0;
              var u = 0;
              for (var l = 0; l < n.length; l++) {
                var f = n[l];
                if (f.no !== a) {
                  i.push(e.subarray(f.start, f.end));
                  continue;
                }
                if (f.wire !== 2) fail("watch-schema-mismatch");
                var d = e.subarray(f.payloadStart, f.end);
                var c = t === 0 ? cleanWatch(d, r, 1) : cleanPlayer(d, r);
                o += c.removed;
                u += c.background;
                i.push(c.removed || c.background ? replaceChild(e, f, c.body) : e.subarray(f.start, f.end));
              }
              return { body: o || u ? join(i) : e, removed: o, background: u };
            }
            function cleanJSON(e) {
              var r = JSON.parse(e);
              if (!r || typeof r !== "object") return { body: e, removed: 0, background: 0 };
              var t = [{ value: r, depth: 0, player: f === "player", backgroundTarget: f === "player" }];
              var n = 0;
              var a = 0;
              var o = 0;
              function enqueue(e, r, a, i) {
                if (n + t.length >= c || r > 64) fail("json-limit");
                t.push({ value: e, depth: r, player: a, backgroundTarget: i });
              }
              while (t.length) {
                var s = t.pop();
                var u = s.value;
                if (++n > c || s.depth > 64) fail("json-limit");
                if (Array.isArray(u)) {
                  for (var d = 0; d < u.length; d++) {
                    if (u[d] && typeof u[d] === "object") {
                      enqueue(u[d], s.depth + 1, s.player, s.backgroundTarget);
                    }
                  }
                  continue;
                }
                var p =
                  s.player ||
                  Object.prototype.hasOwnProperty.call(u, "playabilityStatus") ||
                  Object.prototype.hasOwnProperty.call(u, "streamingData");
                if (p) {
                  var v = ["adPlacements", "adSlots", "playerAds", "adBreakHeartbeatParams", "adParams"];
                  for (var g = 0; g < v.length; g++) {
                    if (Object.prototype.hasOwnProperty.call(u, v[g])) {
                      delete u[v[g]];
                      a++;
                    }
                  }
                  if (
                    u.playbackTracking &&
                    typeof u.playbackTracking === "object" &&
                    Object.prototype.hasOwnProperty.call(u.playbackTracking, "pageadViewthroughconversion")
                  ) {
                    delete u.playbackTracking.pageadViewthroughconversion;
                    a++;
                  }
                  if (
                    u.playerConfig &&
                    typeof u.playerConfig === "object" &&
                    !Array.isArray(u.playerConfig)
                  ) {
                    var h = ["adPlacementConfig", "adSignalsConfig"];
                    for (var y = 0; y < h.length; y++) {
                      if (Object.prototype.hasOwnProperty.call(u.playerConfig, h[y])) {
                        delete u.playerConfig[h[y]];
                        a++;
                      }
                    }
                  }
                }
                if (
                  l &&
                  s.backgroundTarget &&
                  u.playabilityStatus &&
                  typeof u.playabilityStatus === "object" &&
                  !Array.isArray(u.playabilityStatus)
                ) {
                  var m = false;
                  if (u.playabilityStatus.playableInBackground !== true) {
                    u.playabilityStatus.playableInBackground = true;
                    m = true;
                  }
                  var b = u.playabilityStatus.backgroundPlayerRender;
                  if (!b || !b.backgroundAbility || b.backgroundAbility.active !== true) {
                    u.playabilityStatus.backgroundPlayerRender = { backgroundAbility: { active: true } };
                    m = true;
                  }
                  if (m) o++;
                }
                var w = Object.keys(u);
                for (var S = 0; S < w.length; S++) {
                  var k = w[S];
                  var x = u[k];
                  if (x && typeof x === "object") {
                    var _ = k === "playerResponse" || k === "player";
                    enqueue(x, s.depth + 1, _, _);
                  }
                }
              }
              return { body: a || o ? JSON.stringify(r) : e, removed: a, background: o };
            }
            function run() {
              var t = p.exec(typeof e !== "undefined" ? e.url || "" : "");
              if (!t || typeof r === "undefined") return {};
              f = t[1].toLowerCase();
              var n = r.status;
              if (n !== undefined && Number(n) !== 200) {
                return {};
              }
              var a = header(r.headers, "content-type").split(";")[0].trim();
              if (a === "application/vnd.yt-ump") {
                return {};
              }
              var i = r.body;
              var o = bytesOf(i);
              if (typeof i !== "string" && !o) {
                return {};
              }
              if ((o ? o.length : i.length) > d) {
                return {};
              }
              if (!(o ? o.length : i.length)) {
                return {};
              }
              if (o && o[0] === 31 && o[1] === 139) {
                return {};
              }
              var s = /^(?:application\/(?:json|[\w.+-]+\+json)|text\/json)$/.test(a);
              var u;
              if (typeof i === "string" || s) {
                var l = i;
                if (o) {
                  if (typeof TextDecoder !== "function") {
                    return {};
                  }
                  l = new TextDecoder("utf-8", { fatal: true }).decode(o);
                }
                u = cleanJSON(l);
                if ((u.removed || u.background) && o) {
                  if (typeof TextEncoder !== "function") {
                    return {};
                  }
                  u.body = new TextEncoder().encode(u.body);
                }
              } else {
                if (
                  a &&
                  !/^(?:application\/(?:x-protobuf|protobuf|vnd\.google\.protobuf|octet-stream))$/.test(a)
                ) {
                  return {};
                }
                var c = { fields: 0 };
                u = f === "player" ? cleanPlayer(o, c) : cleanWatch(o, c, 0);
              }
              return u.removed || u.background ? { body: u.body } : {};
            }
            var y = {};
            try {
              y = run();
            } catch (_) {}
            a(y);
          })();
        } else if (o && /\/youtubei\/v1\/reel\/reel_watch_sequence(?:\?[^#]*)?$/i.test(i)) {
          (function () {
            "use strict";
            var o = 3e4;
            var s = typeof t === "object" && t ? t : {};
            var l = s.remove_shorts_ads !== false && s.remove_shorts_ads !== "false";
            var d = 2 * 1024 * 1024;
            var c = 2e4;
            var p =
              /^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.|music\.)?youtube\.com)\/youtubei\/v1\/reel\/reel_watch_sequence(?:\?[^#]*)?$/i;
            function fail(e) {
              var r = new Error(e);
              r.ytNoAdsCode = e;
              throw r;
            }
            function header(e, r) {
              var t = Object.keys(e || {});
              for (var n = 0; n < t.length; n++) {
                if (t[n].toLowerCase() === r) return String(e[t[n]]).toLowerCase();
              }
              return "";
            }
            function bytesOf(e) {
              if (e instanceof Uint8Array) return e;
              if (e instanceof ArrayBuffer) return new Uint8Array(e);
              if (ArrayBuffer.isView(e)) {
                return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
              }
              return null;
            }
            function read32(e, r) {
              var t = 0;
              var n = 1;
              for (var a = 0; a < 5; a++) {
                if (r.pos >= e.length) fail("truncated-varint");
                var i = e[r.pos++];
                if (a === 4 && i > 15) fail("uint32-overflow");
                t += (i & 127) * n;
                if (!(i & 128)) return t;
                n *= 128;
              }
              fail("invalid-varint");
            }
            function skip64(e, r) {
              for (var t = 0; t < 10; t++) {
                if (r.pos >= e.length) fail("truncated-varint");
                var n = e[r.pos++];
                if (t === 9 && n > 1) fail("uint64-overflow");
                if (!(n & 128)) return;
              }
              fail("invalid-varint");
            }
            function parse(e, r) {
              var t = { pos: 0 };
              var n = [];
              while (t.pos < e.length) {
                if (++r.fields > o) fail("field-limit");
                var a = t.pos;
                var i = read32(e, t);
                var s = Math.floor(i / 8);
                var u = i % 8;
                if (s < 1 || s > 536870911) fail("invalid-tag");
                var l = t.pos;
                var f = t.pos;
                if (u === 0) skip64(e, t);
                else if (u === 1) t.pos += 8;
                else if (u === 2) {
                  var d = read32(e, t);
                  f = t.pos;
                  if (d > e.length - t.pos) fail("truncated-field");
                  t.pos += d;
                } else if (u === 5) t.pos += 4;
                else fail("unsupported-wire-type");
                if (t.pos > e.length) fail("truncated-field");
                n.push({ no: s, wire: u, start: a, tagEnd: l, payloadStart: f, end: t.pos });
              }
              return n;
            }
            function join(e) {
              var r = 0;
              for (var t = 0; t < e.length; t++) r += e[t].length;
              var n = new Uint8Array(r);
              var a = 0;
              for (var i = 0; i < e.length; i++) {
                n.set(e[i], a);
                a += e[i].length;
              }
              return n;
            }
            function varintIsTrue(e, r) {
              for (var t = r.tagEnd; t < r.end; t++) {
                if ((e[t] & 127) !== 0) return true;
              }
              return false;
            }
            function oneMessage(e, r, t) {
              var n = parse(e, t),
                a = [];
              for (var i = 0; i < n.length; i++) if (n[i].no === r) a.push(n[i]);
              if (a.length !== 1 || a[0].wire !== 2) return null;
              return e.subarray(a[0].payloadStart, a[0].end);
            }
            function protobufAdEntry(e, r) {
              var t = oneMessage(e, 1, r);
              if (!t) return false;
              var n = oneMessage(t, 139608561, r);
              if (!n) return false;
              var a = oneMessage(n, 16, r);
              if (!a) return false;
              var i = parse(a, r),
                o = false;
              for (var s = 0; s < i.length; s++) {
                if (i[s].no !== 1) continue;
                if (i[s].wire !== 0) fail("shorts-ad-schema-mismatch");
                if (varintIsTrue(a, i[s])) o = true;
              }
              return o;
            }
            function cleanProto(e, r) {
              var t = parse(e, r),
                n = [],
                a = 0;
              for (var o = 0; o < t.length; o++) {
                var s = t[o];
                if (s.no !== 2) {
                  n.push(e.subarray(s.start, s.end));
                  continue;
                }
                if (s.wire !== 2) fail("shorts-entry-schema-mismatch");
                if (protobufAdEntry(e.subarray(s.payloadStart, s.end), r)) a++;
                else n.push(e.subarray(s.start, s.end));
              }
              return { body: a ? join(n) : e, removed: a };
            }
            function object(e) {
              return !!e && typeof e === "object" && !Array.isArray(e);
            }
            function jsonAdEntry(e) {
              var r = e && e.command && e.command.reelWatchEndpoint;
              return object(r) && object(r.adClientParams) && r.adClientParams.isAd === true;
            }
            function cleanJSON(e) {
              var r = JSON.parse(e),
                t = [r],
                n = 0,
                a = 0;
              while (t.length) {
                var o = t.pop();
                if (!o || typeof o !== "object") continue;
                if (++n > c) fail("json-limit");
                if (Array.isArray(o)) {
                  for (var s = 0; s < o.length; s++) t.push(o[s]);
                  continue;
                }
                var u = Object.keys(o);
                for (var l = 0; l < u.length; l++) {
                  var f = u[l],
                    d = o[f];
                  if (f === "entries" && Array.isArray(d)) {
                    o[f] = d.filter(function (e) {
                      if (jsonAdEntry(e)) {
                        a++;
                        return false;
                      }
                      return true;
                    });
                    d = o[f];
                  }
                  if (d && typeof d === "object") t.push(d);
                }
              }
              return { body: a ? JSON.stringify(r) : e, removed: a };
            }
            function run() {
              var t = p.exec(typeof e !== "undefined" ? e.url || "" : "");
              if (!t || typeof r === "undefined" || !l) return {};
              if (r.status !== undefined && Number(r.status) !== 200) {
                return {};
              }
              var n = header(r.headers, "content-type").split(";")[0].trim();
              var a = r.body,
                i = bytesOf(a);
              if (typeof a !== "string" && !i) {
                return {};
              }
              if ((i ? i.length : a.length) > d) {
                return {};
              }
              if (!(i ? i.length : a.length)) {
                return {};
              }
              if (i && i[0] === 31 && i[1] === 139) {
                return {};
              }
              var o = /^(?:application\/(?:json|[\w.+-]+\+json)|text\/json)$/.test(n),
                s;
              if (typeof a === "string" || o) {
                var u = a;
                if (i) {
                  if (typeof TextDecoder !== "function") {
                    return {};
                  }
                  u = new TextDecoder("utf-8", { fatal: true }).decode(i);
                }
                s = cleanJSON(u);
                if (s.removed && i) {
                  if (typeof TextEncoder !== "function") {
                    return {};
                  }
                  s.body = new TextEncoder().encode(s.body);
                }
              } else {
                if (
                  !i ||
                  !/^(?:application\/(?:x-protobuf|protobuf|vnd\.google\.protobuf|octet-stream))$/.test(n)
                ) {
                  return {};
                }
                s = cleanProto(i, { fields: 0 });
              }
              return s.removed ? { body: s.body } : {};
            }
            var y = {};
            try {
              y = run();
            } catch (_) {}
            a(y);
          })();
        } else {
          a({});
        }
      })();
    }, e);
  },
  // Config handler: caches the Onesie config from config/log_event responses.
  YouTubeConfig: function YouTubeConfig(e, r) {
    return ytRuntimeInvoke(function (e, r, t, n, a) {
      (function () {
        "use strict";
        var o = typeof e !== "undefined" ? String(e.url || "") : "";
        if (/\/youtubei\/v1\/(?:config|log_event)(?:\?[^#]*)?$/i.test(o)) {
          (function () {
            "use strict";
            var u = "ytads.onesie.youtube.v1";
            var d = 2097152;
            var c = 3e4;
            var g =
              /^https:\/\/(?:youtubei(?:-att)?\.googleapis\.com|(?:www\.|m\.)?youtube\.com)\/youtubei\/v1\/(config|log_event)(?:\?[^#]*)?$/i;
            function fail(e) {
              var r = new Error(e);
              r.ytNoAdsCode = e;
              throw r;
            }
            function bytesOf(e) {
              if (e instanceof Uint8Array) return e;
              if (e instanceof ArrayBuffer) return new Uint8Array(e);
              if (ArrayBuffer.isView(e)) return new Uint8Array(e.buffer, e.byteOffset, e.byteLength);
              return null;
            }
            function header(e, r) {
              var t = Object.keys(e || {}),
                n = r.toLowerCase();
              for (var a = 0; a < t.length; a++) if (t[a].toLowerCase() === n) return String(e[t[a]] || "");
              return "";
            }
            function isYouTubeApp() {
              var r = header(typeof e !== "undefined" ? e.headers : {}, "user-agent");
              return /(?:^|\s)com\.google\.ios\.youtube\//i.test(r) && !/youtubemusic/i.test(r);
            }
            function readVarint(e, r) {
              var t = 0,
                n = 1,
                a = 0;
              while (r.pos < e.length && a++ < 10) {
                var i = e[r.pos++];
                t += (i & 127) * n;
                if (!Number.isSafeInteger(t)) fail("unsafe-varint");
                if (i < 128) return t;
                n *= 128;
              }
              fail("invalid-varint");
            }
            function parse(e, r) {
              var t = { pos: 0 },
                n = [];
              while (t.pos < e.length) {
                if (++r.fields > c) fail("field-limit");
                var a = t.pos,
                  i = readVarint(e, t),
                  o = Math.floor(i / 8),
                  s = i & 7;
                if (!o) fail("invalid-tag");
                var u = t.pos,
                  l = t.pos,
                  f = null;
                if (s === 0) {
                  f = readVarint(e, t);
                  l = t.pos;
                } else if (s === 1) {
                  t.pos += 8;
                  l = t.pos;
                } else if (s === 2) {
                  var d = readVarint(e, t);
                  if (!Number.isSafeInteger(d) || d < 0 || d > e.length - t.pos) fail("truncated-field");
                  u = t.pos;
                  t.pos += d;
                  l = t.pos;
                } else if (s === 5) {
                  t.pos += 4;
                  l = t.pos;
                } else fail("unsupported-wire");
                if (t.pos > e.length) fail("truncated-field");
                n.push({ no: o, wire: s, start: a, end: t.pos, dataStart: u, dataEnd: l, value: f });
              }
              return n;
            }
            function only(e, r, t) {
              var n = null;
              for (var a = 0; a < e.length; a++)
                if (e[a].no === r && e[a].wire === t) {
                  if (n) fail("duplicate-schema-field");
                  n = e[a];
                }
              return n;
            }
            function descend(e, r, t) {
              var n = only(parse(e, t), r, 2);
              return n ? e.subarray(n.dataStart, n.dataEnd) : null;
            }
            function base64(e) {
              var r = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/",
                t = "";
              for (var n = 0; n < e.length; n += 3) {
                var a = e[n],
                  i = n + 1 < e.length ? e[n + 1] : 0,
                  o = n + 2 < e.length ? e[n + 2] : 0;
                t +=
                  r[a >> 2] +
                  r[((a & 3) << 4) | (i >> 4)] +
                  (n + 1 < e.length ? r[((i & 15) << 2) | (o >> 6)] : "=") +
                  (n + 2 < e.length ? r[o & 63] : "=");
              }
              return t;
            }
            function extractConfig(e) {
              var r = bytesOf(e);
              if (!r || !r.length || r.length > d) fail("unsupported-body");
              var t = { fields: 0 },
                n = r;
              var a = [1, 16, 7, 138536474, 146311580];
              for (var i = 0; i < a.length; i++) {
                n = descend(n, a[i], t);
                if (!n) return null;
              }
              var o = parse(n, t);
              var s = only(o, 1, 2),
                u = only(o, 2, 2);
              if (!s || !u || s.dataEnd === s.dataStart || u.dataEnd === u.dataStart)
                fail("incomplete-onesie-config");
              if (s.dataEnd - s.dataStart > 1024 || u.dataEnd - u.dataStart > 1024)
                fail("oversized-onesie-key");
              var l = only(o, 3, 0),
                f = only(o, 30, 0);
              var c = l && l.value > 0 && l.value <= 604800 ? l.value : 3600;
              var p = Date.now();
              return {
                schema: 1,
                platform: "youtube",
                clientKey: base64(n.subarray(s.dataStart, s.dataEnd)),
                encryptKey: base64(n.subarray(u.dataStart, u.dataEnd)),
                capturedAt: p,
                expiresAt: p + c * 1e3,
                lifetimeSeconds: c,
                useHotConfig: !!(f && f.value),
              };
            }
            function readState() {
              if (typeof n === "undefined") return null;
              try {
                var e = n.read(u),
                  r = e && e.length <= 8192 ? JSON.parse(e) : null;
                if (
                  !r ||
                  r.schema !== 1 ||
                  r.platform !== "youtube" ||
                  typeof r.clientKey !== "string" ||
                  typeof r.encryptKey !== "string"
                )
                  return null;
                if (
                  !r.clientKey.length ||
                  !r.encryptKey.length ||
                  r.clientKey.length > 1368 ||
                  r.encryptKey.length > 1368
                )
                  return null;
                if (!Number.isFinite(r.expiresAt) || r.expiresAt <= Date.now()) {
                  n.write(undefined, u);
                  return null;
                }
                return r;
              } catch (e) {
                return null;
              }
            }
            function writeState(e) {
              if (typeof n === "undefined") return false;
              var r = JSON.stringify(e);
              return r.length <= 8192 && n.write(r, u) === true;
            }
            function filteredHeaders(e, r) {
              var t = {},
                n = false;
              Object.keys(e || {}).forEach(function (a) {
                var i = a.toLowerCase();
                if (i === "content-encoding" || (r && i === "x-youtube-hot-hash-data")) n = true;
                else t[a] = e[a];
              });
              return { headers: t, changed: n };
            }
            var h = {};
            var y = typeof e !== "undefined" ? g.exec(e.url || "") : null;
            var m = y ? y[1].toLowerCase() : "unknown";
            if (y && isYouTubeApp()) {
              try {
                if (typeof r === "undefined" && m === "log_event") {
                  var b = readState(),
                    w = filteredHeaders(e.headers, !b);
                  if (w.changed) h = { headers: w.headers };
                } else if (
                  typeof r !== "undefined" &&
                  Number(r.status || 200) >= 200 &&
                  Number(r.status || 200) < 300
                ) {
                  var S = extractConfig(r.body);
                  if (S && !writeState(S)) fail("config-store-failed");
                }
              } catch (e) {
                h = {};
              }
            }
            a(h);
          })();
        } else {
          a({});
        }
      })();
    }, e);
  },
};
// Guide handler: the bottom bar of the iOS app. Removes the Shorts tab (pivot-shorts) and the Create button
// (pivot-creation) from the pivot bar when the matching switch is on; everything else is kept byte for byte.
ytResponseHandlers.YouTubeGuide = function YouTubeGuide(e) {
  return ytRuntimeInvoke(function (e, r, t, n, a) {
    var i = t && typeof t === "object" ? t : {};
    function flag(e) {
      return e === true || e === "true";
    }
    var o = [];
    if (flag(i.hide_shorts_tab)) o.push("pivot-shorts");
    if (flag(i.hide_create_button)) o.push("pivot-creation");
    var s = e && e.headers ? e.headers : {};
    var u = "";
    for (var l in s)
      if (Object.prototype.hasOwnProperty.call(s, l) && String(l).toLowerCase() === "user-agent") {
        u = String(s[l] || "");
        break;
      }
    var f = /(?:^|\s)com\.google\.ios\.youtube\//i.test(u) && !/youtubemusic/i.test(u);
    if (!o.length || !f || !r || Number(r.status || 200) < 200 || Number(r.status || 200) >= 300)
      return a({});
    var d = r.body;
    if (typeof d === "string") return a({});
    if (d instanceof ArrayBuffer) d = new Uint8Array(d);
    else if (ArrayBuffer.isView(d) && !(d instanceof Uint8Array))
      d = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
    if (!(d instanceof Uint8Array) || !d.length || d.length > 4194304) return a({});
    function readVarint(e, r) {
      var t = 0,
        n = 1,
        a = 0;
      while (r.pos < e.length && a++ < 10) {
        var i = e[r.pos++];
        t += (i & 127) * n;
        if (!Number.isSafeInteger(t)) throw Error("unsafe-varint");
        if (i < 128) return t;
        n *= 128;
      }
      throw Error("invalid-varint");
    }
    function fields(e) {
      var r = { pos: 0 },
        t = [];
      while (r.pos < e.length) {
        var n = r.pos,
          a = readVarint(e, r),
          i = Math.floor(a / 8),
          o = a % 8,
          s = null;
        if (o === 0) readVarint(e, r);
        else if (o === 1) r.pos += 8;
        else if (o === 5) r.pos += 4;
        else if (o === 2) {
          var u = readVarint(e, r);
          if (r.pos + u > e.length) throw Error("truncated");
          s = e.subarray(r.pos, r.pos + u);
          r.pos += u;
        } else throw Error("wire-type");
        if (r.pos > e.length) throw Error("truncated");
        t.push({ no: i, wire: o, raw: e.subarray(n, r.pos), value: s });
      }
      return t;
    }
    function encodeVarint(e) {
      var r = [];
      do {
        var t = e % 128;
        e = Math.floor(e / 128);
        r.push(e ? t | 128 : t);
      } while (e);
      return r;
    }
    function concat(e) {
      var r = 0;
      for (var t = 0; t < e.length; t++) r += e[t].length;
      var n = new Uint8Array(r),
        a = 0;
      for (var i = 0; i < e.length; i++) {
        n.set(e[i], a);
        a += e[i].length;
      }
      return n;
    }
    function field(e, r) {
      return concat([Uint8Array.from(encodeVarint(e * 8 + 2)), Uint8Array.from(encodeVarint(r.length)), r]);
    }
    function text(e) {
      var r = "";
      for (var t = 0; t < e.length; t++) r += String.fromCharCode(e[t]);
      return r;
    }
    // Reads the target id of a pivot bar item: pivotBarItemRenderer field 10 or creation button field 2.
    function targetId(e) {
      var r = fields(e);
      for (var t = 0; t < r.length; t++) {
        if (r[t].wire !== 2) continue;
        var n = r[t].no === 117501096 ? 10 : r[t].no === 318370163 ? 2 : 0;
        if (!n) continue;
        var a = fields(r[t].value);
        for (var i = 0; i < a.length; i++)
          if (a[i].no === n && a[i].wire === 2 && a[i].value.length < 64) return text(a[i].value);
      }
      return "";
    }
    var c = 0;
    // Drops the items whose target id is in the removal list and rebuilds the pivot bar message.
    function pivotBar(e) {
      var r = fields(e),
        t = [],
        n = false;
      for (var a = 0; a < r.length; a++) {
        var i = r[a];
        if (i.no === 1 && i.wire === 2 && o.indexOf(targetId(i.value)) >= 0) {
          n = true;
          c++;
          continue;
        }
        t.push(i.raw);
      }
      return n ? concat(t) : null;
    }
    // Top-level fields 4 and 6 carry the pivot bar (117866661); the rest of the response is copied unchanged.
    function root(e) {
      var r = fields(e),
        t = [],
        n = false;
      for (var a = 0; a < r.length; a++) {
        var i = r[a];
        if ((i.no === 4 || i.no === 6) && i.wire === 2) {
          var o2 = fields(i.value);
          if (o2.length === 1 && o2[0].no === 117866661 && o2[0].wire === 2) {
            var s = pivotBar(o2[0].value);
            if (s) {
              n = true;
              t.push(field(i.no, field(117866661, s)));
              continue;
            }
          }
        }
        t.push(i.raw);
      }
      return n ? concat(t) : null;
    }
    var p = null;
    try {
      p = root(d);
    } catch (e) {
      p = null;
    }
    if (!p) return a({});
    return a({ body: p });
  }, e);
};
// Dispatcher: picks the handler from the request URL.
if (typeof $done === "function")
  (function () {
    if (typeof $response === "undefined") return $done({});
    var e = typeof $request !== "undefined" ? String($request.url || "") : "";
    var t = ytRuntimeOptions();
    if (/\/youtubei\/v1\/(?:config|log_event)(?:\?[^#]*)?$/i.test(e))
      return ytResponseHandlers.YouTubeConfig(t);
    if (/\/youtubei\/v1\/guide(?:\?[^#]*)?$/i.test(e)) return ytResponseHandlers.YouTubeGuide(t);
    if (/\/youtubei\/v1\/(?:browse|next|search)(?:\?[^#]*)?$/i.test(e))
      return ytResponseHandlers.YouTubeFeed(t);
    if (/\/youtubei\/v1\/(?:player|get_watch|reel\/reel_watch_sequence)(?:\?[^#]*)?$/i.test(e))
      return ytResponseHandlers.YouTubePlayback(t);
    return $done({});
  })();
