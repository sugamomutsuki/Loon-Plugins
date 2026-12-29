'use strict';
// Offline checks for the controls shown by Loon and the values consumed by the scripts.
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const read = name => readFileSync(join(__dirname, name), 'utf8');
const plugin = read('../YouTube.lpx');
assert(!/[\u3040-\u30ff]/u.test(plugin));
const args = plugin.split('[Argument]')[1].split('[Rule]')[0].trim().split('\n');
assert.deepEqual(args.map(line => line.split(' = ')[0]), [
  'background_playback','playback_region','translation_enabled','translation_target',
  'hide_community_shelves','hide_news_shelves','hide_home_shorts','hide_shorts_everywhere',
  'hide_shorts_tab','hide_create_button'
]);
assert(args.every(line => /,tag=[^,]*[一-龥].*,desc=.*[一-龥]/u.test(line)));
const scripts = plugin.split('[Script]')[1].split('[Mitm]')[0];
const tags = scripts.match(/tag=[^\n]+/g);
assert.equal(tags.length,7);
assert.doesNotMatch(plugin,/blocked_channels|log_enabled|log_level|capture_budget|quality_research|media_capture_mode|屏蔽频道|屏蔽列表|日志|采样/);
assert.doesNotMatch(scripts,/^cron\s|youtube-logs|googlevideo|videoplayback|initplayback/m);
const requestRules = scripts.split('\n').filter(row=>row.startsWith('http-request '));
assert.equal(requestRules.length,3);
assert(requestRules.every(row=>row.includes('request.min.js?v=zh2')));
assert(tags.every(tag => /[一-龥]/u.test(tag)));
const expected = {
  playback_region:['original','CN','HK','TW','US','JP','KR','SG','GB','DE','RU'],
  translation_target:['zh-CN','en-US']
};
function choices(key) {
  return JSON.parse('[' + args.find(s => s.startsWith(key+' = select,')).split('select,')[1].split(',tag=')[0] + ']');
}
for (const suffix of ['.js','.min.js']) {
  const req = new Script(read('request'+suffix));
  const ctx = {$loon:'Loon', TextEncoder, TextDecoder};
  req.runInNewContext(ctx);
  for (const [key, values] of Object.entries(expected)) {
    const names = choices(key);
    assert.equal(names.length,values.length);
    for (const [i, value] of values.entries()) {
      for (const option of [names[i], value]) {
        ctx.$argument = Object.freeze({[key]:option,translation_enabled:false});
        const normalized = ctx.ytRuntimeOptions();
        assert.equal(normalized[key],value);
        assert.equal(normalized.translation_enabled,false);
      }
    }
  }
  const storage = new Map();
  const notices = [], calls = [], accesses = [], logs = [];
  function run(args, url, method='GET', body) {
    const replies = [];
    req.runInNewContext({
      $loon:'Loon', $argument:args, $done:reply=>replies.push(reply),
      $persistentStore:{
        read(key){accesses.push(key);return storage.get(key);},
        write(value,key){accesses.push(key);storage.set(key,value);return true;}
      },
      $httpClient:{get:(...args)=>calls.push(args)},
      console:{log:s=>logs.push(s)},
      $notification:{post(...notice){notices.push(notice);}},
      $request:url ? {url,method,headers:{'Content-Type':'application/json'},body}:undefined,TextEncoder,TextDecoder
    }, {timeout:2000});
    assert.equal(replies.length,1);
    return replies[0];
  }
  const player='https://youtubei.googleapis.com/youtubei/v1/player';
  const body=JSON.stringify({context:{client:{gl:'CA'}}});
  for (const [idx,region] of choices('playback_region').entries()){
    const result=run({playback_region:region},player,'POST',body);
    assert.equal(JSON.parse(result.body||body).context.client.gl,idx===0?'CA':expected.playback_region[idx]);
  }
  const url='https://www.youtube.com/api/timedtext?lang=ja';
  for(const [target,lang] of [['简体中文','zh-Hans'],['美式英语','en'],['zh-CN','zh-Hans'],['en-US','en']])
    assert.equal(run({translation_target:target,translation_enabled:true},url).url,url+'&tlang='+lang);
  assert.equal(run({translation_enabled:false,translation_target:'简体中文'},url).url,undefined);
  // Simulate Loon retaining old preferences while updating the plugin.
  const stale = {
    blocked_channels:'@blocked',blocked_channels_url:'https://example.invalid/channels.txt',
    blocked_channels_update:true,log_enabled:true,log_level:'调试',capture_budget:'16',
    media_capture_mode:'完整响应',quality_research:true
  };
  for (const oldUrl of [undefined,'http://youtube-logs.invalid/','http://youtube-logs.invalid/export',
    'https://r1.googlevideo.com/videoplayback?video=fixture','https://youtubei.googleapis.com/youtubei/v1/browse']) {
    const reply = run(stale,oldUrl);
    assert.equal(reply?.response,undefined);
    assert.equal(reply?.content,undefined);
  }
  const result = run({...stale,playback_region:'日本'},player,'POST',body);
  assert.equal(JSON.parse(result.body).context.client.gl,'JP');
  assert.equal(calls.length,0);
  assert.equal(logs.length,0);
  assert.equal(notices.length,0);
  assert(!accesses.some(key=>/ytads\.(?:logger|channels)\./.test(key)));
  console.log(suffix,'界面、选项映射、播放地区、字幕和旧设置兼容性检查通过');
}
