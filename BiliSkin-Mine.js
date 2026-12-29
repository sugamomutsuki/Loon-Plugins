// BiliSkin 1.1.0 | Loon | iPhone
// SPDX-License-Identifier: Apache-2.0
// This separate adapter uses the iPhone catalog from Biliverse/Enhanced v0.6.4
// by VirgilClyne. Modified for Loon: read saved menu choices locally, drop
// iPad and unrelated routes, and point the existing wardrobe button to BiliSkin.
// https://github.com/Biliverse/Enhanced/blob/v0.6.4/src/class/Mine.mjs
// https://github.com/Biliverse/Enhanced/blob/v0.6.4/src/function/database.mjs
// Apache 2.0 license included below. No network requests or preference writes.
(function () {
  "use strict";
  const picker = "bilibili://web/general?url=" + encodeURIComponent("https://app.bilibili.com/bili-skin/");
  const dashboard = "https://app.bilibili.com/settings/";
  const biliverse = "bilibili://web/general?url=" + encodeURIComponent(dashboard);
  const object = x => x && typeof x==="object" && !Array.isArray(x);
  function parseObject(x) {
    if (typeof x==="string" && x.trim()) x=JSON.parse(x);
    return object(x) ? x : {};
  }
  function selection(v) {
    if (typeof v==="string") {
      v=v.trim();
      if (v.startsWith("[")) v=JSON.parse(v);
      else v=v.split(",");
    }
    if (!Array.isArray(v)) v=v==null ? [] : [v];
    return new Set(v.map(x=>String(x).trim()).filter(Boolean));
  }
  function menuSettings() {
    const saved=parseObject($persistentStore.read("Biliverse"));
    const settings=parseObject(parseObject(saved.Enhanced).Settings);
    const mine=parseObject(settings.Mine);
    const defaults={Switch:true,Shortcuts:[494,495,4001,3084],CreatorCenter:[],Recommend:[400,402,3994,403],More:[4021,4022,1028]};
    for (const k of Object.keys(defaults)) {
      if (mine[k]!==undefined) defaults[k]=mine[k];
      else if (settings["Mine."+k]!==undefined) defaults[k]=settings["Mine."+k];
    }
    return defaults;
  }
  function catalog() {
    return [
      {
        items: [
          {
            id: 494,
            title: "离线缓存",
            uri: "bilibili://user_center/download",
            biz_key: "offline",
            icon: "http://i0.hdslb.com/bfs/archive/5fc84565ab73e716d20cd2f65e0e1de9495d56f8.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 495,
            title: "历史记录",
            uri: "bilibili://user_center/history",
            biz_key: "history",
            icon: "http://i0.hdslb.com/bfs/archive/8385323c6acde52e9cd52514ae13c8b9481c1a16.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 4001,
            title: "我的收藏",
            uri: "bilibili://user_center/favourite?version=2",
            biz_key: "fav",
            icon: "http://i0.hdslb.com/bfs/archive/d79b19d983067a1b91614e830a7100c05204a821.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 3084,
            title: "稍后再看",
            uri: "bilibili://user_center/watch_later_v2",
            biz_key: "watch_later",
            icon: "http://i0.hdslb.com/bfs/archive/63bb768caa02a68cb566a838f6f2415f0d1d02d6.png",
            need_login: 1,
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 396,
            title: "离线缓存",
            icon: "http://i0.hdslb.com/bfs/archive/5fc84565ab73e716d20cd2f65e0e1de9495d56f8.png",
            common_op_item: {},
            uri: "bilibili://user_center/download",
          },
          {
            id: 397,
            title: "历史记录",
            icon: "http://i0.hdslb.com/bfs/archive/8385323c6acde52e9cd52514ae13c8b9481c1a16.png",
            common_op_item: {},
            uri: "bilibili://user_center/history",
          },
          {
            id: 398,
            title: "我的收藏",
            icon: "http://i0.hdslb.com/bfs/archive/d79b19d983067a1b91614e830a7100c05204a821.png",
            common_op_item: {},
            uri: "bilibili://user_center/favourite",
          },
          {
            id: 399,
            title: "稍后再看",
            icon: "http://i0.hdslb.com/bfs/archive/63bb768caa02a68cb566a838f6f2415f0d1d02d6.png",
            need_login: 1,
            uri: "bilibili://user_center/watch_later",
            common_op_item: {},
          },
        ],
        style: 1,
        button: {},
      },
      {
        up_title: "创作中心",
        title: "创作中心",
        items: [
          {
            id: 171,
            title: "创作中心",
            uri: "bilibili://uper/homevc",
            icon: "http://i0.hdslb.com/bfs/archive/d3aad2d07538d2d43805f1fa14a412d7a45cc861.png",
            need_login: 1,
            global_red_dot: 1,
            display: 1,
            is_up_anchor: true,
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 172,
            title: "稿件管理",
            uri: "bilibili://uper/user_center/archive_list",
            icon: "http://i0.hdslb.com/bfs/archive/97acb2d8dec09b296a38f7f7093d651947d13b91.png",
            need_login: 1,
            global_red_dot: 1,
            display: 1,
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 533,
            title: "数据中心",
            uri: "https://member.bilibili.com/york/data-center?navhide=1&from=profile",
            icon: "http://i0.hdslb.com/bfs/feed-admin/367204ba56004b1a78211ba27eefbf5b4cc53a35.png",
            need_login: 1,
            global_red_dot: 1,
            display: 1,
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 174,
            title: "有奖活动",
            uri: "https://www.bilibili.com/blackboard/era/reward-activity-list-page.html#/",
            icon: "http://i0.hdslb.com/bfs/archive/7f4fa86d99bf3814bf10f8ee5d6c8c9db6e931c8.png",
            need_login: 1,
            red_dot: 1,
            global_red_dot: 1,
            display: 1,
            is_up_anchor: true,
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 3991,
            title: "创作中心",
            uri: "bilibili://uper/homevc",
            icon: "http://i0.hdslb.com/bfs/archive/d3aad2d07538d2d43805f1fa14a412d7a45cc861.png",
            display: 1,
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 3992,
            title: "稿件管理",
            uri: "bilibili://uper/user_center/archive_list",
            icon: "http://i0.hdslb.com/bfs/archive/97acb2d8dec09b296a38f7f7093d651947d13b91.png",
            display: 1,
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: "533original",
            title: "任务中心",
            uri: "https://member.bilibili.com/york/mission-center?navhide=1",
            icon: "http://i0.hdslb.com/bfs/archive/ae18624fd2a7bdda6d95ca606d5e4cf2647bfa4d.png",
            need_login: 1,
            global_red_dot: 1,
            display: 1,
          },
          {
            id: 707,
            title: "主播中心",
            icon: "http://i0.hdslb.com/bfs/feed-admin/48e17ccd0ce0cfc9c7826422d5e47ce98f064c2a.png",
            need_login: 1,
            uri: "https://live.bilibili.com/p/html/live-app-anchor-center/index.html?is_live_webview=1#/",
            display: 1,
          },
          {
            id: 708,
            title: "主播活动",
            icon: "http://i0.hdslb.com/bfs/feed-admin/5bc5a1aa8dd4bc5d6f5222d29ebaca9ef9ce37de.png",
            need_login: 1,
            uri: "https://live.bilibili.com/activity/live-activity-full/activity_center/mobile.html?is_live_webview=1",
            display: 1,
          },
          {
            id: 709,
            title: "开播福利",
            icon: "https://i0.hdslb.com/bfs/legacy/97a52b64cbd8c099d6520c6be57006c954ec0f5c.png",
            need_login: 1,
            uri: "https://live.bilibili.com/p/html/live-anchor-galaxy/task_center/?source_event=16&week_live_btn=1&is_live_full_webview=1#/",
            display: 1,
          },
          {
            id: 710,
            title: "我的直播",
            icon: "http://i0.hdslb.com/bfs/feed-admin/a9be4fa50ea4772142c1fc7992cde28294d63021.png",
            need_login: 1,
            uri: "https://live.bilibili.com/p/html/live-app-center/index.html?is_live_webview=1&foreground=pink&background=white",
            display: 1,
          },
        ],
        style: 1,
        button: {
          icon: "http://i0.hdslb.com/bfs/archive/205f47675eaaca7912111e0e9b1ac94cb985901f.png",
          style: 1,
          url: "bilibili://uper/user_center/archive_selection",
          text: "有奖发布",
        },
        type: 1,
        be_up_title: "发布你的第一个视频",
        tip_icon: "https://i0.hdslb.com/bfs/legacy/758e797b35c08b9b0e0a77cfa9e6040b5be366bf.png",
        tip_title: "领限定头像挂件，赢活动奖金",
      },
      {
        title: "推荐服务",
        items: [
          {
            id: 400,
            title: "我的课程",
            icon: "http://i0.hdslb.com/bfs/archive/aa3a13c287e4d54a62b75917dd9970a3cde472e1.png",
            common_op_item: {},
            uri: "https://m.bilibili.com/cheese/mine?navhide=1&native.theme=1&night=0&spm_id_from=main.my-information.0.0.pv&csource=Me_myclass",
          },
          {
            id: 401,
            title: "看视频免流量",
            icon: "http://i0.hdslb.com/bfs/archive/393dd15a4f0a149e016cd81b55bd8bd6fe40882c.png",
            common_op_item: {},
            uri: "bilibili://user_center/free_traffic",
          },
          {
            id: 402,
            title: "个性装扮",
            icon: "http://i0.hdslb.com/bfs/archive/0bcad10661b50f583969b5a188c12e5f0731628c.png",
            common_op_item: {},
            uri: "https://www.bilibili.com/h5/mall/home?navhide=1&f_source=shop",
          },
          {
            id: 3994,
            title: "我的钱包",
            uri: "bilibili://bilipay/mine_wallet",
            icon: "http://i0.hdslb.com/bfs/archive/f416634e361824e74a855332b6ff14e2e7c2e082.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 403,
            title: "游戏中心",
            icon: "http://i0.hdslb.com/bfs/archive/873e3c16783fe660b111c02ebc4c50279cb5db57.png",
            common_op_item: {},
            uri: "bilibili://game_center/user?sourceFrom=100003",
          },
          {
            id: 404,
            title: "我的钱包",
            icon: "http://i0.hdslb.com/bfs/archive/f416634e361824e74a855332b6ff14e2e7c2e082.png",
            need_login: 1,
            common_op_item: {},
            uri: "bilibili://bilipay/mine_wallet",
          },
          {
            id: 406,
            title: "直播中心",
            icon: "http://i0.hdslb.com/bfs/archive/1db5791746a0112890b77a0236baf263d71ecb27.png",
            common_op_item: {},
            uri: "bilibili://user_center/live_center",
          },
          {
            id: 423,
            title: "邀好友赚红包",
            icon: "http://i0.hdslb.com/bfs/archive/de39fc8899204a4e5abaab68fa4bd604068ce124.png",
            common_op_item: {},
            uri: "https://www.bilibili.com/blackboard/redpack/activity-8SX5lYqUj.html?from=wode",
            red_dot_for_new: true,
          },
          {
            id: 514,
            title: "社区中心",
            icon: "http://i0.hdslb.com/bfs/archive/551a39b7539e64d3b15775295c4b2e13e5513b43.png",
            need_login: 1,
            uri: "https://www.bilibili.com/blackboard/dynamic/169422",
            common_op_item: {},
          },
          {
            id: 544,
            title: "创作中心",
            icon: "http://i0.hdslb.com/bfs/archive/a879489af0406067c39940316396ae63aeefe088.png",
            need_login: 1,
            uri: "bilibili://upper/homevc",
            common_op_item: {},
          },
          {
            id: 622,
            title: "会员购中心",
            icon: "http://i0.hdslb.com/bfs/archive/19c794f01def1a267b894be84427d6a8f67081a9.png",
            common_op_item: {},
            uri: "bilibili://mall/mine?msource=mine",
          },
          {
            id: 924,
            title: "哔哩哔哩公益",
            icon: "http://i0.hdslb.com/bfs/feed-admin/a943016e8bef03222998b4760818894ba2bd5c80.png",
            common_op_item: {},
            uri: "https://love.bilibili.com/h5/?navhide=1&c=1",
          },
          {
            id: 990,
            title: "能量加油站",
            icon: "http://i0.hdslb.com/bfs/feed-admin/6acb0cb1f719703c62eb443ba6cf3abfc51164ab.png",
            common_op_item: {},
            uri: "https://www.bilibili.com/blackboard/dynamic/306424",
          },
        ],
        style: 1,
        button: {},
      },
      {
        title: "更多服务",
        items: [
          {
            id: 4021,
            title: "联系客服",
            uri: "bilibili://user_center/feedback",
            icon: "http://i0.hdslb.com/bfs/archive/7ca840cf1d887a45ee1ef441ab57845bf26ef5fa.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 4022,
            title: "设置",
            uri: "bilibili://user_center/setting",
            icon: "http://i0.hdslb.com/bfs/archive/e932404f2ee62e075a772920019e9fbdb4b5656a.png",
            common_op_item: {},
            corner_pixel: 0,
            biz_type: 0,
          },
          {
            id: 407,
            title: "联系客服",
            icon: "http://i0.hdslb.com/bfs/archive/7ca840cf1d887a45ee1ef441ab57845bf26ef5fa.png",
            common_op_item: {},
            uri: "bilibili://user_center/feedback",
          },
          {
            id: 410,
            title: "设置",
            icon: "http://i0.hdslb.com/bfs/archive/e932404f2ee62e075a772920019e9fbdb4b5656a.png",
            common_op_item: {},
            uri: "bilibili://user_center/setting",
          },
          {
            id: 741,
            title: "我的钱包",
            icon: "http://i0.hdslb.com/bfs/archive/f416634e361824e74a855332b6ff14e2e7c2e082.png",
            need_login: 1,
            uri: "bilibili://bilipay/mine_wallet",
            common_op_item: {},
          },
          {
            id: 742,
            title: "稿件管理",
            icon: "http://i0.hdslb.com/bfs/archive/97acb2d8dec09b296a38f7f7093d651947d13b91.png",
            need_login: 1,
            uri: "bilibili://uper//user_center/manuscript-list/",
            common_op_item: {},
          },
          {
            id: 812,
            title: "听视频",
            icon: "http://i0.hdslb.com/bfs/feed-admin/97276c5df099e516946682edf4ef10dc6b18c7dc.png",
            common_op_item: {},
            uri: "bilibili://podcast",
            red_dot_for_new: true,
          },
          {
            id: 950,
            title: "青少年模式",
            icon: "http://i0.hdslb.com/bfs/archive/68acfd37a735411ad56b59b3253acc33f94f7046.png",
            common_op_item: {},
            uri: "bilibili://user_center/teenagersmode",
          },
          {
            id: 964,
            title: "青少年守护",
            icon: "http://i0.hdslb.com/bfs/feed-admin/90f5920ac351da19c6451757ad71704fcea8192b.png",
            common_op_item: {},
            uri: "https://www.bilibili.com/h5/teenagers/home?navhide=1",
          },
          {
            id: 1028,
            title: "我的NFT",
            icon: "http://i0.hdslb.com/bfs/feed-admin/569a9178aa707f2f2494e34bb6eb1d9d14bd9a7b.png",
            need_login: 1,
            uri: "https://www.bilibili.com/h5/pangu/gat?navhide=1",
            common_op_item: {},
          },
        ],
        style: 2,
        button: {},
      },
    ];
  }
  function enhancedLayout(data,mode) {
    const settings=mode==="Enhanced 原始布局" ? {Switch:false} : menuSettings();
    const customized=!/^(false|0|off)$/i.test(String(settings.Switch).trim());
    const groups=["Shortcuts","CreatorCenter","Recommend","More"];
    const templates=catalog();
    let sections=data.sections_v2;
    if (customized) {
      sections=templates.map((template,index)=>{
        const keep=selection(settings[groups[index]]);
        return {...template,items:template.items.filter(item=>keep.has(String(item.id)))};
      }).filter(group=>group.items.length);
    }
    // Loon runs one response script per response. Reproduce Enhanced's own
    // preference link once, without adding a skin row or replacing Settings.
    for (const section of sections) {
      if (!object(section) || !Array.isArray(section.items)) continue;
      section.items=section.items.filter(row=>{
        if (!object(row)) return true;
        const uri=typeof row.uri==="string" ? row.uri : "";
        return row.id!==129515498 && uri!==biliverse && ![dashboard,"https://biliverse.github.io/settings/"].includes(uri.split(/[?#]/)[0]);
      });
    }
    let more=sections.find(s=>object(s) && s.title==="更多服务");
    if (!more) {
      more={...templates[3],items:[]};
      sections.push(more);
    }
    if (!Array.isArray(more.items)) more.items=[];
    const at=more.items.findIndex(r=>r && r.uri==="bilibili://user_center/setting");
    more.items.splice(at===-1 ? more.items.length : at+1,0,{
      id:129515498,title:"Biliverse 哔哩万象",
      icon:"https://biliverse.github.io/settings/assets/Biliverse_subject.png",
      uri:biliverse,common_op_item:{}
    });
    data.sections_v2=sections;
  }
  function handle() {
    const arg=typeof $argument!=="undefined" && object($argument) ? $argument : {};
    const mode=arg.mineMode || "仅改装扮按钮";
    if (mode==="不接管我的页" || arg.skinOn===false) return {};
    const url=new URL($request.url);
    if (!/^https?:$/.test(url.protocol) || !/^app\.(?:bilibili\.com|biliapi\.(?:net|com))$/.test(url.hostname) ||
        url.pathname!=="/x/v2/account/mine") return {};
    if ($response.status!=null && Number($response.status)!==200) return {};
    const obj=JSON.parse($response.body);
    if (!object(obj) || obj.code!==0 || !object(obj.data)) return {};
    const data=obj.data;
    let changed=false;
    if (object(data.mall_home) && typeof data.mall_home.uri==="string" && data.mall_home.uri!==picker) {
      data.mall_home.uri=picker;
      changed=true;
    }
    // Enhanced v0.6.4 only matches these two hosts, with a query string.
    if ((mode==="跟随 Enhanced" || mode==="Enhanced 原始布局") && url.hostname!=="app.biliapi.com" &&
        $request.url.includes("?") && Array.isArray(data.sections_v2)) {
      try {
        enhancedLayout(data,mode);
        changed=true;
      } catch (_) { /* A malformed preference must never block the page. */ }
    }
    return changed ? {body:JSON.stringify(obj)} : {};
  }
  let result={};
  try { result=handle(); } catch (_) {}
  $done(result);
})();

/*
                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/
