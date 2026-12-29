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
assert.equal(args.length,17);
assert(args.every(line => /,tag=[^,]*[一-龥].*,desc=.*[一-龥]/u.test(line)));
const tags = plugin.split('[Script]')[1].match(/tag=[^\n]+/g);
assert.equal(tags.length,12);
assert(tags.every(tag => /[一-龥]/u.test(tag)));
const expected = {
  playback_region:['original','CN','HK','TW','US','JP','KR','SG','GB','DE','RU'],
  translation_target:['zh-CN','en-US'], media_capture_mode:['headers','full'],
  log_level:['info','debug','warn','error'], capture_budget:['32','16','64']
};
function choices(key) {
  return JSON.parse('[' + args.find(s => s.startsWith(key+' = select,')).split('select,')[1].split(',tag=')[0] + ']');
}
assert(plugin.includes('== "完整响应"') && plugin.includes('== "full"'));
for (const suffix of ['.js','.min.js']) {
  for (const script of ['request','response']) {
    const ctx = {$loon:'Loon', TextEncoder, TextDecoder};
    new Script(read(script+suffix)).runInNewContext(ctx);
    for (const [key, values] of Object.entries(expected)) {
      const names = choices(key);
      assert.equal(names.length,values.length);
      for (const [i, value] of values.entries()) {
        for (const option of [names[i], value]) {
          ctx.$argument = Object.freeze({[key]:option,blocked_channels:'日本 调试',hide_community_shelves:false});
          const normalized = ctx.ytRuntimeOptions();
          assert.equal(normalized[key],value);
          assert.equal(normalized.blocked_channels,'日本 调试');
          assert.equal(normalized.hide_community_shelves,false);
        }
      }
    }
  }
  const req = new Script(read('request'+suffix));
  const storage = new Map();
  const notices = [];
  function run(args, url, method='GET', body) {
    const replies = [];
    req.runInNewContext({
      $loon:'Loon', $argument:args, $done:reply=>replies.push(reply),
      $persistentStore:{read:key=>storage.get(key),write(value,key){storage.set(key,value);return true;}},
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
  assert.match(run({blocked_channels_url:''}).content,/远程列表/);
  const log = 'http://youtube-logs.invalid/';
  const config = {log_enabled:true,log_level:'警告',media_capture_mode:'完整响应',quality_research:true};
  const page = run(config,log).response;
  assert.equal(page.status,200);
  for(const text of ['lang="zh-CN"','暂停记录','警告','完整响应','画质采样','下载日志','隐私与记录范围']) assert(page.body.includes(text),text);
  const exp = run(config,log+'export').response.body;
  assert(exp.includes('保存日志文件'));
  for (const html of [page.body,exp]) new Script(html.match(/<script>([\s\S]+)<\/script>/)[1]);
  assert.match(run({log_enabled:false},log).response.body,/请先在插件中开启/);
  run({log_enabled:true},player,'POST',body);
  assert(notices.some(n=>n[0]==='YouTube 日志' && n[1].includes('开启')));
  console.log(suffix,'界面、选项映射、新旧值、播放地区、字幕、通知和日志页均通过检查');
}
