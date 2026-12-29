'use strict';
// Synthetic browse messages only. Run with node YouTube/response.test.cjs.
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {Script} = require('node:vm');
const read = name => readFileSync(join(__dirname, name), 'utf8');
const plugin = read('../YouTube.lpx');
const routes = plugin.split('\n').filter(row => row.startsWith('http-response '));
const base = 'https://youtubei.googleapis.com/youtubei/v1/';
const matches = url => routes.filter(row => new RegExp(row.split(' ')[1]).test(url));
assert.match(plugin, /^hide_community_shelves = switch,true,/m);
assert.match(plugin, /^hide_news_shelves = switch,true,/m);
assert(matches(base+'browse')[0].includes('{hide_news_shelves}'));
assert.doesNotMatch(plugin, /news_diagnostic|新闻栏诊断|第\s*2\s*版/);
assert(routes.every(row=>row.includes('response.min.js?v=zh6')));
for (const path of ['browse','browse?prettyPrint=false','search','next','guide','player','get_watch']) {
  const rows = matches(base + path);
  assert.equal(rows.length, 1, path);
  assert.equal(rows[0].includes('{hide_community_shelves}'), /^(browse|next|search)/.test(path));
}
assert(!plugin.includes('NoCommunity'));
const cat = (...parts) => Buffer.concat(parts.map(x => Buffer.from(x)));
const vint = n => {
  const result = [];
  while(n >= 128) { result.push(n % 128 + 128); n = Math.floor(n / 128); }
  return Buffer.from([...result,n]);
};
const field = (id, ...parts) => {
  const payload = cat(...parts);
  return cat(vint(id*8+2),vint(payload.length),payload);
};
const path = (ids, val) => ids.reduceRight((x, k) => field(k,x), val);
const section = (...items) => field(49399797, ...items.map(x => field(1,x)));
const feed = (...items) => field(9,section(...items));
const tab = (...items) => path([9,58173949,1,58174010],cat(field(4,section(...items)),field(11,'FEwhat_to_watch')));
const continuation = (...items) => field(10,section(...items));
const deferred = (...items) => path([9,49399797,32,1],cat(...items.map(x => path([6,1],x))));
const itemGroup = (...items) => field(50195462,...items.map(item => field(1,item)));
const id = field(2,'FEcommunity_page');
const title = field(1,'Example さんのコミュニティ');
const video = field(50630979,field(1,'unrelated'));
const ad = field(55514441,field(1,'sponsored'));
const element = (name, body) => path([153515154,172660663,1,168777401],cat(
  path([3,172035250,1],name+'.eml-fe|123456789abcdef'),field(5,body)));
const post = element('post_base_wrapper', field(33333333,field(1,'ordinary photo')));
const header = element('subscriptions_section_header',field(33333333,id));
const cell = element('post_base_wrapper_slim',field(33333333,field(1,'small')));
const shelf = (head, item) => field(51845067,head,path([5,51431404,1],item));
const community = shelf(cat(title,id),cell);
const shorts = shelf(field(1,'Shorts'),element('shorts_video_cell',field(519005951,field(2,'short'))));
const emlRow = element('horizontal_shelf',field(33333333,id,field(4,cell)));
const mixed = feed(itemGroup(post),community,video,shorts,ad,itemGroup(header));
const noCommunity = feed(itemGroup(post),video,shorts,itemGroup(header));
const noShorts = feed(itemGroup(post),video,itemGroup(header));
const off = {hide_community_shelves:false};
const jsonPost = {backstagePostRenderer:{contentText:{simpleText:'Example さんのコミュニティ'}}};
const jsonShelf = {shelfRenderer:{title:{runs:[{text:'Example '},{text:'さんのコミュニティ'}]},content:{horizontalListRenderer:{items:[jsonPost]}}}};
const jsonVideo = {videoRenderer:{channelHandle:'@blocked'}};
const jsonList = (...items) => JSON.stringify({contents:items});
const jsonMix = jsonList(jsonPost,jsonShelf,jsonVideo,{adSlotRenderer:{}});
const jsonType = 'application/json; charset=utf-8';
for (const filename of ['response.js','response.min.js']) {
  const js = new Script(read(filename),{filename});
  let count = 0;
  function check(name, input, expected, args={}, endpoint='browse', type='application/x-protobuf', status=200, requestBody) {
    let replies = [];
    js.runInNewContext({$loon:'Loon', $argument:{...args}, $done:r=>replies.push(r),
      $request:{url:base+endpoint,method:'POST',headers:{'User-Agent':'com.google.ios.youtube/21.44'},body:requestBody},
      $response:{body:input,headers:{'Content-Type':type},status}, Uint8Array,ArrayBuffer,TextDecoder,TextEncoder
    }, {timeout:2000});
    assert.equal(replies.length,1,name);
    const result = replies[0].body;
    if (expected===null) assert.equal(result,undefined,name);
    else if (typeof expected==='string') assert.equal(result,expected,name);
    else {assert(result instanceof Uint8Array,name); assert.deepEqual(Buffer.from(result),expected,name);}
    count++;
  }
  for (const wrap of [feed,tab,continuation,deferred]) {
    check(wrap.name,wrap(itemGroup(post),community,video),wrap(itemGroup(post),video));
    check(wrap.name+' only',wrap(community),wrap());
  }
  check('no shelf',feed(itemGroup(post,header),video),null);
  check('header link alone',feed(itemGroup(header)),null);
  check('post link and title',feed(itemGroup(element('post_base_wrapper',field(33333333,title,id)))),null);
  check('post with a nested carousel',feed(itemGroup(element('post_base_wrapper',field(33333333,emlRow)))),null);
  check('community link on a card only',feed(shelf(field(1,'Other'),header)),null);
  check('other row with matching video caption',feed(shelf(field(1,'Other'),title)),null);
  check('carousel without community',feed(shelf(field(1,'Posts'),post)),null);
  check('ordinary short posts shelf',feed(itemGroup(element('post_shelf_slim',field(33333333,cell)))),null);
  check('no horizontal list',feed(field(51845067,id,title)),null);
  check('Japanese header only',feed(shelf(title,cell)),feed());
  check('endpoint only with shelf',feed(shelf(id,cell)),feed());
  check('element shelf',feed(emlRow),feed());
  check('shared item group',feed(itemGroup(post,emlRow,header)),feed(itemGroup(post,header)));
  check('standalone group',feed(itemGroup(emlRow)),feed());
  check('feed + ads + shorts kept',mixed,noCommunity);
  check('all filters',mixed,noShorts,{hide_shorts_everywhere:'true'},'browse?prettyPrint=false');
  check('home filter',tab(community,shorts,itemGroup(post)),tab(itemGroup(post)),{hide_home_shorts:true});
  check('off',feed(community),null,off);
  check('off with ads',mixed,feed(itemGroup(post),community,video,shorts,itemGroup(header)),{hide_community_shelves:'false'});
  check('unknown sibling',feed(cat(community,video)),null);
  check('search item',field(4,section(community)),null,{},'search');
  check('next page',field(8,section(community)),null,{},'next');
  check('bad protobuf',cat(feed(community),[255]),null);
  check('wrong type',feed(community),null,{},'browse','text/plain');
  check('error response',feed(community),null,{},'browse','application/x-protobuf',403);
  check('stale channel preferences preserve the video, ads and shelves still filtered',jsonMix,
    jsonList(jsonPost,jsonVideo),{blocked_channels:'@blocked'},'browse',jsonType);
  check('manual channel preferences ignored',jsonList(jsonVideo),null,{blocked_channels:'@blocked'},'browse',jsonType);
  check('manual channel preferences ignored in search',jsonList(jsonVideo),null,{blocked_channels:'@blocked'},'search',jsonType);
  check('JSON bytes',Buffer.from(jsonMix),Buffer.from(jsonList(jsonPost,jsonVideo)),{},'browse',jsonType);
  check('JSON post',jsonList(jsonPost),null,{},'browse',jsonType);
  check('JSON disabled',jsonMix,jsonList(jsonPost,jsonShelf,jsonVideo),off,'browse',jsonType);
  check('JSON nested',jsonList({richSectionRenderer:{content:jsonShelf}}),jsonList(),{},'browse',jsonType);
  check('JSON ID',jsonList({richShelfRenderer:{endpoint:{browseEndpoint:{browseId:'FEcommunity_page'}},contents:[jsonPost]}}),jsonList(),{},'browse',jsonType);
  const bar = (...items)=>path([4,117866661],cat(...items));
  const home = path([1,117501096,10],'pivot-home');
  const buttons = bar(home,path([1,117501096,10],'pivot-shorts'),path([1,318370163,2],'pivot-creation'));
  check('bottom bar',buttons,bar(home),{hide_shorts_tab:true,hide_create_button:true},'guide');
  const player = JSON.stringify({playabilityStatus:{status:'OK'},adPlacements:[{}]});
  check('player ads',player,JSON.stringify({playabilityStatus:{status:'OK'}}),{},'player',jsonType);
  check('player audio',player,JSON.stringify({playabilityStatus:{status:'OK',playableInBackground:true,
    backgroundPlayerRender:{backgroundAbility:{active:true}}}}),{background_playback:true},'player',jsonType);
  check('search retains post but filters ads',jsonMix,jsonList(jsonPost,jsonShelf,jsonVideo),{},'search',jsonType);
  check('browse with unknown fields',cat(field(77,'preserve'),feed(community,video),field(78,'tail')),
    cat(field(77,'preserve'),feed(video),field(78,'tail')));
  const bigPost = element('post_base_wrapper',field(33333333,field(1,Buffer.alloc(750000,69))));
  check('large post keeps original bytes',feed(itemGroup(bigPost),community),feed(itemGroup(bigPost)));
  const every = {hide_shorts_everywhere:true};
  const homeOnly = {hide_home_shorts:true};
  const subscriptions = (...items) => path([9,58173949,1,58174010],cat(field(4,section(...items)),field(11,'FEsubscriptions')));
  const secondary = (...items) => path([10,51779776],cat(...items.map(item=>field(1,item))));
  const shortCell = element('shorts_video_cell',field(519005951,field(2,'sample')));
  const shortsRow = element('shorts_shelf',field(30000002,field(1,shortCell)));
  const horizontal = element('horizontal_shelf',field(30000002,field(1,shortCell),field(2,'FEshorts')));
  const newModel = shelf(field(1,'ショート'),element('shorts_video_cell',field(519005953,field(2,'sample'))));
  const grouped = itemGroup(post,shortsRow,video);
  const manual = field(51845067,field(1,'ショート'),path([5,51431404],cat(field(1,shortCell),field(1,video))));
  for (const wrap of [subscriptions,continuation,deferred,secondary]) {
    check(wrap.name+' global',wrap(itemGroup(post),shorts,video),wrap(itemGroup(post),video),every);
    check(wrap.name+' grouped',wrap(grouped,video),wrap(itemGroup(post,video),video),every);
    check(wrap.name+' home-only',wrap(grouped,shorts),null,homeOnly);
    check(wrap.name+' off',wrap(grouped,shorts),null);
  }
  check('short group only',subscriptions(itemGroup(shorts)),subscriptions(),every);
  check('home-only EML',tab(shortsRow,video),tab(video),homeOnly);
  check('Shorts and community filters',subscriptions(itemGroup(post),community,shortsRow,ad,video),subscriptions(itemGroup(post),video),every);
  check('new cell model',subscriptions(newModel,video),subscriptions(video),every);
  check('horizontal Shorts',subscriptions(horizontal,post),subscriptions(post),every);
  const withMetadata = field(51845067,field(5,field(2,'layout'),path([51431404,1],shortCell)));
  check('horizontal list metadata',subscriptions(withMetadata,post),subscriptions(post),every);
  const mixedShelf = element('horizontal_shelf',field(30000002,field(1,shortCell),field(2,'FEshorts'),field(3,post)));
  check('mixed horizontal shelf',subscriptions(mixedShelf),null,every);
  check('broken row keeps other filters',subscriptions(field(51845067,[255]),ad,video),subscriptions(field(51845067,[255]),video),every);
  check('bottom button independent',buttons,null,every,'guide');
  check('shorts outside group',subscriptions(shortCell,itemGroup(shortCell)),null,every);
  check('mixed row',subscriptions(manual),null,every);
  check('non-Shorts shelf with similar title',subscriptions(shelf(field(1,'ショート'),video)),null,every);
  check('post quoting Shorts layout',feed(itemGroup(element('post_base_wrapper',field(33333333,shortsRow)))),null,every);
  check('off preserves Shorts with ad filtering',feed(itemGroup(post),shortsRow,ad),feed(itemGroup(post),shortsRow));
  check('community off preserves community',feed(community,shortsRow),feed(community),{...every,...off});
  check('search nested shelf',field(4,section(itemGroup(shorts),video)),field(4,section(video)),every,'search');
  check('unrelated next',field(8,section(shorts)),null,every,'next');
  const reel = {reelItemRenderer:{videoId:'sample'}};
  const jsonShorts = {reelShelfRenderer:{items:[reel]}};
  const jsub = (...items)=>JSON.stringify({tabRenderer:{tabIdentifier:'FEsubscriptions',contents:items}});
  const jhome = (...items)=>JSON.stringify({tabRenderer:{tabIdentifier:'FEwhat_to_watch',contents:items}});
  check('subscriptions JSON',jsub(jsonPost,jsonShorts,jsonVideo),jsub(jsonPost,jsonVideo),every,'browse',jsonType);
  check('subscriptions JSON with home toggle only',jsub(jsonShorts),null,homeOnly,'browse',jsonType);
  check('home JSON with home toggle',jhome(jsonShorts,jsonVideo),jhome(jsonVideo),homeOnly,'browse',jsonType);
  check('search JSON',jsonList(jsonShorts,jsonVideo),jsonList(jsonVideo),every,'search',jsonType);
  check('search JSON, home-only',jsonList(jsonShorts),null,homeOnly,'search',jsonType);
  check('next JSON',jsonList(jsonShorts),null,every,'next',jsonType);
  check('individual Shorts result',jsonList(reel),null,every,'search',jsonType);
  check('mixed JSON row',jsub({reelShelfRenderer:{items:[reel,jsonVideo]}}),null,every,'browse',jsonType);
  const rich = {richSectionRenderer:{content:{richShelfRenderer:{contents:[{richItemRenderer:{content:{shortsLockupViewModel:{}}}}]}}}};
  check('nested rich row',jsub(rich,jsonPost),jsub(jsonPost),every,'browse',jsonType);
  check('nested rich row off',jsub(rich,jsonPost),null,{hide_shorts_everywhere:'false'},'browse',jsonType);
  // Only the shelf heading is a news signal. Titles inside a post or a video
  // must survive even when identical to the heading in the Japanese app.
  const newsTitle = 'ニュース速報';
  const news = shelf(field(1,newsTitle),video);
  const titledVideo = field(50630979,field(1,newsTitle));
  const titledPost = element('post_base_wrapper',field(33333333,field(1,newsTitle)));
  const keepNews = {hide_news_shelves:false};
  for (const wrap of [tab,feed,continuation,deferred]) {
    check(wrap.name+' news shelf',wrap(titledVideo,news,itemGroup(titledPost)),wrap(titledVideo,itemGroup(titledPost)));
    check(wrap.name+' news off',wrap(video,news),null,keepNews);
  }
  for (const text of ['Breaking news','突发新闻','重大新聞']) {
    check('news title '+text,feed(shelf(field(2,text),video),video),feed(video),{hide_news_shelves:'true'});
  }
  check('news only',tab(news),tab());
  check('nested news only',tab(itemGroup(news)),tab());
  check('nested news next to a post',tab(itemGroup(post,news,video)),tab(itemGroup(post,video)));
  check('non-news shelf containing news video',feed(shelf(field(1,'Music'),titledVideo)),null);
  check('news title without a row',feed(field(51845067,field(1,newsTitle))),null);
  check('news as part of another title',feed(shelf(field(1,'ニュース速報の作り方'),video)),null);
  check('news filter preserves other switches',tab(community,news,ad,shorts),tab(community,shorts),off);
  check('news off with other filters',feed(news,ad,community,shorts),feed(news),{...every,hide_news_shelves:'false'});
  check('news search',field(4,section(news)),null,{},'search');
  check('news next',field(8,section(news)),null,{},'next');
  const jNewsVideo = {videoRenderer:{title:{simpleText:newsTitle}}};
  const jShelf = text => ({shelfRenderer:{title:{simpleText:text},content:{horizontalListRenderer:{items:[jNewsVideo]}}}});
  const jNews = jShelf(newsTitle);
  const jRichNews = {richSectionRenderer:{content:{richShelfRenderer:{
    title:{runs:[{text:'Breaking '},{text:'news'}]},contents:[{richItemRenderer:{content:jsonVideo}}]
  }}}};
  check('news JSON',jhome(jsonPost,jNews,jNewsVideo),jhome(jsonPost,jNewsVideo),{},'browse',jsonType);
  check('rich news JSON',jsonList(jRichNews,jsonVideo),jsonList(jsonVideo),{},'browse',jsonType);
  check('news JSON bytes',Buffer.from(jhome(jNews)),Buffer.from(jhome()),{},'browse',jsonType);
  check('non-news JSON with matching video',jhome(jShelf('Music')),null,{},'browse',jsonType);
  check('news JSON off',jhome(jNews,jRichNews),null,{hide_news_shelves:'false'},'browse',jsonType);
  check('news JSON query string',jhome(jNews,jsonPost),jhome(jsonPost),{},'browse?prettyPrint=false',jsonType);
  check('news JSON search',jsonList(jNews,jRichNews),null,{},'search',jsonType);
  check('news JSON next',jsonList(jNews,jRichNews),null,{},'next',jsonType);
  const newsModel = (text, component = 'horizontal_shelf', heading = 20) =>
    element(component, path([312131490,20],cat(path([1,heading],text),field(2,titledVideo))));
  const elementNews = newsModel(newsTitle);
  check('element news row',tab(itemGroup(post,elementNews),video),tab(itemGroup(post),video));
  check('element news disabled',tab(elementNews),null,keepNews);
  check('element news accessibility title',feed(newsModel('即時新聞','horizontal_shelf_slots',26)),feed());
  check('shared shelf header',feed(element('horizontal_shelf',path([229393850,1,20],'重大新闻'))),feed());
  check('element row title inside a video',tab(newsModel('Music')),null);
  check('element header inside post',tab(newsModel(newsTitle,'post_base_wrapper')),null);
  check('no isolated header removal',tab(newsModel(newsTitle,'shelf_header')),null);
  check('nested title runs',feed(shelf(path([2,1,1],newsTitle),video)),feed());
  check('unrelated header metadata',feed(shelf(cat(field(1,[15]),path([2,1,1],newsTitle)),video)),feed());
  check('heading includes extra run',feed(shelf(field(2,path([1,1],newsTitle),path([1,1],'の解説')),video)),null);
  check('news unaffected by other options',tab(news,community,shorts),tab(community,shorts),{...off,hide_shorts_everywhere:false});
  check('subscriptions not home',subscriptions(news),null);
  check('subscription JSON not home',jsub(jNews),null,{},'browse',jsonType);
  check('channel request',feed(news),null,{},'browse','application/x-protobuf',200,field(2,'UC1234567890123456789012'));
  check('channel request JSON',jsonList(jNews),null,{},'browse',jsonType,200,JSON.stringify({browseId:'UC1234567890123456789012'}));
  check('news keeps unrelated fields',cat(field(77,'metadata'),tab(news,video),field(70,'tail')),
    cat(field(77,'metadata'),tab(video),field(70,'tail')));
  check('all enabled',tab(itemGroup(post),news,community,shorts,ad,video),tab(itemGroup(post),video),every);
  check('malformed heading keeps other filters',feed(shelf(field(1,[15]),video),ad),feed(shelf(field(1,[15]),video)));
  // Additional synthetic layouts for the news shelf. These are not live captures.
  const deepRow = (key,text) => shelf(cat(field(31,'tracking'),field(key,
    field(13,'metadata'),path([7,1,1,1],text))),video);
  for (const key of [6,8]) {
    check('deep heading '+key,tab(post,deepRow(key,newsTitle),video),tab(post,video));
    check('deep ordinary heading '+key,tab(deepRow(key,'Music')),null);
  }
  const newsRuns = (...runs) => shelf(field(2,...runs.map(text=>path([1,1],text))),video);
  const splitNews = newsRuns('ニュース','速報');
  check('joined news runs',continuation(video,splitNews,post),continuation(video,post));
  check('joined news runs with commentary',tab(newsRuns('ニュース','速報','について')),null);
  const multiHeader = cat(field(20,'Other'),field(26,newsTitle));
  const newsLayout = (layout,heading=field(20,newsTitle),card=video) =>
    path([153515154,172660663,1,168777401],cat(path([3,172035250,1],layout),
      path([5,312131490,20],cat(field(1,heading),field(2,card)))));
  check('second EML header matches',tab(newsLayout('horizontal_shelf.eml-fe|abc',multiHeader)),tab());
  for (const layout of ['horizontal_shelf.eml-fe','horizontal_shelf.e']) {
    check('unhashed '+layout,tab(newsLayout(layout),post),tab(post));
    check('ordinary row '+layout,tab(newsLayout(layout,field(20,'Music'),titledVideo)),null);
  }
  const alternate = (...items) => cat(field(77,'prefix'),path([27,3],section(...items)),field(78,'suffix'));
  check('alternate browse envelope',alternate(video,news,post),alternate(video,post));
  check('alternate envelope grouped',alternate(video,itemGroup(post,news,titledVideo),header),
    alternate(video,itemGroup(post,titledVideo),header));
  check('alternate envelope off',alternate(news,video),null,keepNews);
  check('alternate envelope search',alternate(news,video),null,{},'search');
  check('alternate envelope next',alternate(news,video),null,{},'next');
  check('alternate envelope subscriptions',alternate(news,video),null,{},'browse','application/x-protobuf',200,field(2,'FEsubscriptions'));
  check('post containing a complete news shelf',tab(itemGroup(element('post_base_wrapper',
    field(33333333,field(1,'photo caption'),section(news))))),null);
  check('ordinary shelf first card bears news title',tab(field(51845067,field(1,'Music'),
    path([5,51431404],cat(field(1,titledVideo),field(1,video))))),null);
  check('non-home news in nested group',subscriptions(itemGroup(splitNews,video)),null);
  check('news mixed sibling',tab(cat(news,video)),null);
  // Modelled on published iOS wire layouts. Keep all content synthetic.
  const rowBody = (text,card = titledVideo) => cat(
    field(1, field(19,'menu'), field(20,text), field(26,text)),
    path([5,1],'params'),field(9,card),field(9,video));
  const model = (text,card) => path([312131490,20],rowBody(text,card));
  const outerEML = (name, ...models) => path([153515154,172660663],cat(
    ...models.map(m=>path([1,168777401,5],m)), path([2,183314536,1],name)));
  const iosRow = outerEML('horizontal_shelf.eml-fe|ios',field(33,'metadata'),model(newsTitle));
  const iosFeed = tab(itemGroup(post,iosRow,video),titledVideo);
  const iosKept = tab(itemGroup(post,video),titledVideo);
  const legacy = field(51845067,path([1,4],newsTitle),path([5,57988071,1],video));
  check('iOS outer layout and repeated elements',iosFeed,iosKept);
  check('iOS outer layout disabled',iosFeed,null,keepNews);
  check('iOS legacy simpleText',tab(legacy,titledPost),tab(titledPost));
  check('iOS alternate name',feed(outerEML('horizontal_video_shelf.eml-fe|v2',model(newsTitle)),video),feed(video));
  check('iOS wrapper without layout',feed(outerEML('',model(newsTitle)),video),feed(video));
  check('iOS news title belongs to a video',tab(outerEML('horizontal_shelf.eml-fe',model('Music'))),null);
  check('iOS news title in a post',tab(outerEML('post_base_wrapper.eml-fe|xx',model(newsTitle))),null);
  check('iOS alternate layout disabled on subscriptions',subscriptions(iosRow),null);
  check('iOS unknown envelope',alternate(iosRow,titledVideo),alternate(titledVideo));
  check('iOS continuation',continuation(itemGroup(iosRow),post),continuation(post));
  check('iOS deferred',deferred(iosRow,post),deferred(post));
  check('iOS direct model',path([27,3],cat(model('Music'),model(newsTitle),model('Sports'))),
    path([27,3],cat(model('Music'),model('Sports'))));
  check('iOS keeps metadata',cat(field(777,model(newsTitle)),tab(iosRow,video)),
    cat(field(777,model(newsTitle)),tab(video)));
  check('iOS unrelated model',path([27,3,312131490,20,1,20],newsTitle),null);
  check('iOS unrelated mixed renderers',tab(cat(iosRow,video)),null);
  check('bad top-level wire bytes',cat(iosFeed,[0xff]),null);
  check('iOS missing MIME',iosFeed,iosKept,{},'browse','');
  check('iOS protobuf MIME',iosFeed,iosKept,{},'browse','application/x-google-protobuf; charset=UTF-8');
  check('iOS unknown MIME',iosFeed,null,{},'browse','image/webp');
  check('iOS news with error status',iosFeed,null,{},'browse','application/x-protobuf',500);
  check('iOS case with ads, community, Shorts and regular post',tab(itemGroup(iosRow,post),community,shorts,ad,video),
    tab(itemGroup(post),video),every);
  check('iOS news off with other options',tab(itemGroup(iosRow),community,shorts,ad,video),
    tab(itemGroup(iosRow),video),{...every,...keepNews});
  const partModel = (name, data) => path([1,168777401],cat(path([3,172035250,1],name),field(5,data)));
  const componentRow = (title) => partModel('horizontal_shelf.eml-fe',model(title));
  const composite = (...parts)=>path([153515154,172660663],cat(path([1,158796327],''),...parts.map(p=>field(3,p))));
  const style = partModel('shelf_style.eml-fe',field(70001234,'format'));
  const ownTitle = path([229393850,1,20],newsTitle);
  check('independent style',tab(path([153515154,172660663],cat(style,componentRow(newsTitle)))),tab());
  check('independent heading',tab(outerEML('horizontal_shelf.eml-fe',ownTitle,path([312131490,20,9],video))),tab());
  check('container with other children',feed(composite(componentRow('Music'),componentRow(newsTitle),componentRow('Books'))),
    feed(composite(componentRow('Music'),componentRow('Books'))));
  check('container with only news',feed(composite(componentRow(newsTitle))),feed());
  check('mixed models kept',tab(outerEML('horizontal_shelf.eml-fe',model(newsTitle),model('Music'))),null);
  check('single identically titled post with children kept',tab(path([153515154,172660663],
    cat(partModel('post_base_wrapper.eml-fe',field(40000111,newsTitle)),field(3,componentRow(newsTitle))))),null);
  const token = path([80226972,2],'FEsubscriptions').toString('base64url');
  check('subscriptions continuation token',continuation(news),null,{},'browse','application/x-protobuf',200,field(7,token));
  check('JSON subscriptions token',jsonList(jNews),null,{},'browse',jsonType,200,JSON.stringify({continuation:token}));
  const jHeader = {richShelfRenderer:{header:{shelfHeaderViewModel:{title:{content:newsTitle}}},contents:[jNewsVideo]}};
  check('JSON shelf header',jhome(jHeader,jNewsVideo),jhome(jNewsVideo),{},'browse',jsonType);
  check('JSON shelf header disabled',jhome(jHeader),null,keepNews,'browse',jsonType);
  const {gzipSync,gunzipSync} = require('node:zlib');
  // Independent of the logger, UTF codecs and any third party service.
  const store = new Map(), notices = [], logs = [], reads = [], calls = [];
  function local(raw, options, {type='application/x-protobuf', status=200, endpoint='browse', utils}={}) {
    const replies = [];
    js.runInNewContext({
      $loon:'Loon', $argument:Object.freeze({...options}), $done:r=>replies.push(r),
      $persistentStore:{
        read(key){reads.push(key);return store.get(key);},
        write(value,key){store.set(key,value);return true;}
      },
      $httpClient:{get:(...args)=>calls.push(args)},
      $notification:{post:(...args)=>notices.push(args)},
      $utils:utils, console:{log:s=>logs.push(s)},
      $request:{url:base+endpoint+'?key=private-key',method:'POST',headers:{Authorization:'secret-auth'}},
      $response:{body:raw,headers:{'Content-Type':type},status}, Uint8Array,ArrayBuffer
    }, {timeout:2000});
    assert.equal(replies.length,1);
    return replies[0].body;
  }
  // Previously saved settings must no longer generate notifications.
  const retired = {news_diagnostic:'true',log_enabled:true,quality_research:true,log_level:'调试',
    capture_budget:'16',media_capture_mode:'完整响应',blocked_channels:'@blocked',
    blocked_channels_url:'https://example.invalid/channels.txt',blocked_channels_update:true};
  const gz = gzipSync(iosFeed), utils = {ungzip:data=>gunzipSync(data)};
  assert.deepEqual(Buffer.from(local(gz,{}, {utils})),iosKept);
  assert.equal(local(gz,{}),undefined);
  assert.equal(local(gz,keepNews,{utils}),undefined);
  assert.equal(local(gz,{}, {utils:{ungzip:()=>new Uint8Array(0)}}),undefined);
  assert.deepEqual(Buffer.from(local(iosFeed,{})),iosKept);
  assert.equal(local(iosFeed,retired,{endpoint:'search'}),undefined);
  assert.equal(local(iosFeed,retired,{endpoint:'next'}),undefined);
  assert.equal(local(tab(video),retired),undefined);
  assert.deepEqual(Buffer.from(local(iosFeed,retired)),iosKept);
  assert.equal(local(field(27,field(3,field(56,newsTitle))),retired),undefined);
  assert.equal(local(gz,retired),undefined);
  assert.equal(local(jsonList(jsonVideo),retired,{type:jsonType}),undefined);
  assert.equal(local(jsonMix,retired,{type:jsonType}),jsonList(jsonPost,jsonVideo));
  assert.equal(local(player,retired,{type:jsonType,endpoint:'player'}),
    JSON.stringify({playabilityStatus:{status:'OK'}}));
  assert.equal(calls.length,0);
  assert(!reads.some(key=>/ytads\.(?:logger|channels)\./.test(key)));
  assert.equal(notices.length,0);
  assert.equal(logs.length,0);
  assert.equal(store.size,0);
  console.log(filename,'privacy and gzip checks passed');
  console.log(filename,count,'cases passed');
}
