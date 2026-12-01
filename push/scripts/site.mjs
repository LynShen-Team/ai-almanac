// The subscribe page, one per language. Pre-rendered; the script only switches channel fields and sends the form
// to the push service at <section>/api/.
import { SITE_URL, REPO_URL, PUBLIC_CHANNEL } from './lib.mjs';

const KINDS = ['feishu', 'dingtalk', 'wecom', 'telegram', 'discord', 'webhook'];

const S = {
  en: {
    lang: 'en',
    title: 'Push · Loop',
    h1: 'Push',
    lede: 'New models, price changes, retirements, major outages and livestreams, posted to your own group or channel.',
    desc: 'Get Loop changes in Feishu, DingTalk, WeCom, Telegram, Discord or any webhook: new models, price changes, retirements and major outages.',
    updated: 'Updated',
    navSub: 'Subscribe',
    navRecent: 'Recent',
    navData: 'Data and self-hosting',
    kinds: { feishu: 'Feishu', dingtalk: 'DingTalk', wecom: 'WeCom', telegram: 'Telegram', discord: 'Discord', webhook: 'Webhook' },
    channel: 'Where to',
    url: 'Webhook URL',
    ph: {
      feishu: 'https://open.feishu.cn/open-apis/bot/v2/hook/…',
      dingtalk: 'https://oapi.dingtalk.com/robot/send?access_token=…',
      wecom: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=…',
      discord: 'https://discord.com/api/webhooks/…',
      webhook: 'https://your-server.example/hook',
    },
    token: 'Bot token',
    tokenPh: '123456:ABC…',
    chat: 'Chat ID',
    chatPh: '@channel or -100…',
    secret: 'Signing secret',
    optional: 'optional',
    secretHint: { feishu: 'Only if the bot uses signature check.', dingtalk: 'Only if the bot uses “Additional signature”.', webhook: 'Leave empty and one is made for you.' },
    events: 'Events',
    types: { new: 'New', price: 'Price change', retire: 'Retirement', outage: 'Major outage', live: 'Livestream' },
    vendors: 'Vendors',
    allVendors: 'All',
    pick: 'Choose',
    picked: (n) => (n ? `${n} chosen` : 'none chosen'),
    submit: 'Send a test and subscribe',
    soon: 'Opening soon.',
    sending: 'Sending a test message…',
    privacy: 'Only the address and your choices are kept, encrypted. Every message carries an unsubscribe link.',
    ok: 'Subscribed. A test message was just posted there.',
    secretOnce: 'Signing secret, shown only once:',
    unsub: 'Unsubscribe link:',
    err: {
      bad_url: 'That address does not look right. Paste the full webhook URL the bot gave you.',
      bad_kind: 'Choose where to post.',
      bad_bot_token: 'The bot token does not look right.',
      bad_chat_id: 'The chat ID does not look right: @channel or a number such as -1001234567890.',
      bad_types: 'Choose at least one event.',
      bad_vendors: 'Choose at least one vendor, or All.',
      too_long: 'A field is too long.',
      exists: 'This address is already subscribed.',
      too_many: 'Too many tries. Try again in an hour.',
      full: 'Subscriptions are full for now.',
      test_rate_limited: 'The platform is rate limiting this bot. Try again in a minute.',
      unreachable: 'Could not reach that address.',
      test_failed: 'The test message was refused.',
      origin: 'Open this page from the site and try again.',
      server: 'The service is not available right now.',
      network: 'The service is not available right now.',
    },
    hints: {
      dingtalk_310000: 'DingTalk: the keyword or signature does not match. Add the keyword “Loop”, or fill in the right secret.',
      feishu_19021: 'Feishu: the signature check failed. Check the secret.',
      feishu_19024: 'Feishu: the keyword does not match. Add the keyword “Loop”.',
      wecom_93000: 'WeCom: this webhook does not exist.',
    },
    howH: 'Getting the address',
    how: {
      feishu: ['In the group, open Settings › Group bots › Add bot › Custom bot.', 'Copy the webhook URL. If you turn on signature check, copy the secret too.'],
      dingtalk: ['In the group, open Settings › Bots › Add bot › Custom.', 'Under security choose “Additional signature” and copy the secret, or set the keyword “Loop”.', 'Copy the webhook URL.'],
      wecom: ['In the group chat, open the menu › Add group bot › New.', 'Copy the webhook URL.'],
      telegram: ['Make a bot with @BotFather and copy its token.', 'Add the bot to your group, or make it an admin of your channel.', 'Chat ID: @channelname, or the group’s number (starts with -100).'],
      discord: ['Channel settings › Integrations › Webhooks › New webhook.', 'Copy the webhook URL.'],
      webhook: ['Any https address. Each event comes as a JSON POST.', 'Check X-Almanac-Signature: sha256= HMAC-SHA256 of timestamp + "." + body, keyed with your secret; the timestamp is in X-Almanac-Timestamp.'],
    },
    publicCh: 'Or follow the public Telegram channel with every event:',
    recentH: 'Recent events',
    recentNote: 'The last 30 days. Each one links to the official source.',
    none: 'No events yet.',
    dataH: 'Data and self-hosting',
    dataRows: [
      ['Change feed (JSON)', 'v1/events.json'],
      ['Change feed (Atom)', 'v1/events.xml'],
      ['JSON Schema', 'v1/events.schema.json'],
    ],
    method: [
      'Prices and plans are compared with the previous build of the site; a difference is an event.',
      'Major outage: the provider marked it critical, or major with the API affected, on its own status page.',
      'Retirements come from official deprecation notices.',
      'The push service is open source, one small Go binary with SQLite. Run your own from <a href="REPO/tree/main/push/server">push/server</a>.',
    ],
    license: 'Code MIT · Data CC BY 4.0',
    source: 'Source on GitHub',
  },
  zh: {
    lang: 'zh-CN',
    title: '订阅推送 · Loop',
    h1: '订阅推送',
    lede: '上新、调价、下架、重大故障和直播开播，发到你自己的群和频道。',
    desc: '把 Loop 的变化推到飞书、钉钉、企业微信、Telegram、Discord 或任意 Webhook：上新、调价、下架、重大故障。',
    updated: '更新于',
    navSub: '订阅',
    navRecent: '最近事件',
    navData: '数据与自建',
    kinds: { feishu: '飞书', dingtalk: '钉钉', wecom: '企业微信', telegram: 'Telegram', discord: 'Discord', webhook: 'Webhook' },
    channel: '推到哪里',
    url: 'Webhook 地址',
    ph: {
      feishu: 'https://open.feishu.cn/open-apis/bot/v2/hook/…',
      dingtalk: 'https://oapi.dingtalk.com/robot/send?access_token=…',
      wecom: 'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=…',
      discord: 'https://discord.com/api/webhooks/…',
      webhook: 'https://你的服务器/hook',
    },
    token: 'Bot Token',
    tokenPh: '123456:ABC…',
    chat: 'Chat ID',
    chatPh: '@频道名 或 -100…',
    secret: '加签密钥',
    optional: '可不填',
    secretHint: { feishu: '机器人开了「签名校验」才需要。', dingtalk: '机器人安全设置选了「加签」才需要。', webhook: '不填就自动生成一个。' },
    events: '事件',
    types: { new: '上新', price: '调价', retire: '下架', outage: '重大故障', live: '直播开播' },
    vendors: '厂商',
    allVendors: '全部',
    pick: '自选',
    picked: (n) => (n ? `已选 ${n} 家` : '还没选'),
    submit: '发测试消息并订阅',
    soon: '即将开放。',
    sending: '正在发测试消息…',
    privacy: '只保存地址和你的选择，地址加密存放。每条推送都带退订链接。',
    ok: '订阅好了，群里应该已经收到一条测试消息。',
    secretOnce: '签名密钥，只显示这一次：',
    unsub: '退订链接：',
    err: {
      bad_url: '地址格式不对，请粘贴机器人给的完整 Webhook 地址。',
      bad_kind: '先选推到哪里。',
      bad_bot_token: 'Bot Token 格式不对。',
      bad_chat_id: 'Chat ID 格式不对：填 @频道名，或 -1001234567890 这样的数字。',
      bad_types: '至少选一种事件。',
      bad_vendors: '至少选一家厂商，或者选全部。',
      too_long: '有一项太长了。',
      exists: '这个地址已经订阅过了。',
      too_many: '提交太频繁，一小时后再试。',
      full: '订阅名额暂时满了。',
      test_rate_limited: '平台对这个机器人限流了，过一分钟再试。',
      unreachable: '连不上这个地址。',
      test_failed: '测试消息被拒收了。',
      origin: '请从网站页面提交。',
      server: '服务暂时不可用。',
      network: '服务暂时不可用。',
    },
    hints: {
      dingtalk_310000: '钉钉：关键词或加签不对。安全设置加关键词「Loop」，或填对加签密钥。',
      feishu_19021: '飞书：签名校验没通过，检查加签密钥。',
      feishu_19024: '飞书：关键词不符，安全设置加关键词「Loop」。',
      wecom_93000: '企业微信：这个 Webhook 地址不存在。',
    },
    howH: '地址从哪里拿',
    how: {
      feishu: ['群设置 › 群机器人 › 添加机器人 › 自定义机器人。', '复制 Webhook 地址。开了「签名校验」的话，把密钥也复制下来。'],
      dingtalk: ['群设置 › 机器人 › 添加机器人 › 自定义。', '安全设置选「加签」并复制密钥，或者加关键词「Loop」。', '复制 Webhook 地址。'],
      wecom: ['群聊右上角 › 添加群机器人 › 新创建一个机器人。', '复制 Webhook 地址。'],
      telegram: ['找 @BotFather 建一个 bot，复制它的 Token。', '把 bot 拉进群，或设为频道管理员。', 'Chat ID 填 @频道名，或群的数字 ID（-100 开头）。'],
      discord: ['频道设置 › 整合 › Webhook › 新 Webhook。', '复制 Webhook 网址。'],
      webhook: ['任意 https 地址，每个事件一条 JSON POST。', '验签：X-Almanac-Signature 是 sha256= 加上用密钥对「时间戳 + "." + 正文」算的 HMAC-SHA256，时间戳在 X-Almanac-Timestamp。'],
    },
    publicCh: '也可以直接关注公共 Telegram 频道，所有事件都会发：',
    recentH: '最近事件',
    recentNote: '近 30 天。每条都链到官方来源。',
    none: '还没有事件。',
    dataH: '数据与自建',
    dataRows: [
      ['变更 Feed（JSON）', 'v1/events.json'],
      ['变更 Feed（Atom）', 'v1/events.xml'],
      ['JSON Schema', 'v1/events.schema.json'],
    ],
    method: [
      '价格和套餐跟网站上一版对比，有不同就是一条事件。',
      '重大故障：厂商在自己的状态页标为严重，或标为较重且影响 API。',
      '下架取自官方停用公告。',
      '推送服务开源，一个 Go 小程序加 SQLite，自己部署看 <a href="REPO/tree/main/push/server">push/server</a>。',
    ],
    license: '代码 MIT · 数据 CC BY 4.0',
    source: 'GitHub 源码',
  },
};

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSS = `*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;color:var(--aa-ink);font:15px/1.55 var(--aa-sans);-webkit-font-smoothing:antialiased}
a{color:inherit;text-decoration:none}a:hover{text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--aa-rule-2)}
.wrap{width:min(var(--aa-maxw),100% - 2 * var(--aa-gutter));margin-inline:auto}
.phead{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:10px 40px;padding:clamp(28px,5vh,48px) 0 18px}
h1{font:600 clamp(30px,4vw,44px)/1.08 var(--aa-serif);margin:0 0 8px;letter-spacing:-.015em}
.lede{color:var(--aa-ink-2);margin:0;max-width:36em}
.pmeta{display:flex;flex-direction:column;align-items:flex-end;gap:8px}
.sub{display:flex;gap:4px;font-size:13.5px;flex-wrap:wrap}
.sub a{color:var(--aa-ink-2);padding:6px 12px;border-radius:999px;border:1px solid var(--aa-rule);background:var(--aa-card);transition:color .2s,border-color .2s,transform .2s var(--aa-ease)}
.sub a:hover{color:var(--aa-ink);border-color:var(--aa-rule-2);transform:translateY(-1px);text-decoration:none}
.meta{color:var(--aa-ink-3);font-size:13px;margin:0}
section{padding:18px 0 6px}
h2{font:600 22px/1.2 var(--aa-serif);margin:0 0 6px}
.note{color:var(--aa-ink-3);font-size:13px;margin:0 0 14px;max-width:60em}
.card{background:var(--aa-card);border:1px solid var(--aa-rule);border-radius:14px;box-shadow:var(--aa-shadow)}
.grid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:16px;align-items:start}
form{padding:22px 24px 20px;display:flex;flex-direction:column;gap:18px}
.f{display:flex;flex-direction:column;gap:7px;min-width:0}
.f[hidden],.two[hidden]{display:none}
.lab{font-size:13px;font-weight:600;color:var(--aa-ink-2);display:flex;gap:8px;align-items:baseline}
.lab small{font-weight:400;color:var(--aa-ink-3)}
.seg{display:flex;flex-wrap:wrap;gap:4px}
.seg label,.chips label{position:relative;cursor:pointer}
.seg input,.chips input{position:absolute;opacity:0;pointer-events:none}
.seg span,.chips span{display:inline-block;font-size:13.5px;color:var(--aa-ink-2);background:var(--aa-bg);border:1px solid var(--aa-rule);border-radius:999px;padding:6px 14px;transition:color .2s,border-color .2s,background-color .25s var(--aa-ease)}
.chips span{font-size:13px;padding:4px 11px}
.seg label:hover span,.chips label:hover span{color:var(--aa-ink);border-color:var(--aa-rule-2)}
.seg input:checked+span,.chips input:checked+span{background:var(--aa-ink);color:var(--aa-bg);border-color:var(--aa-ink)}
.seg input:focus-visible+span,.chips input:focus-visible+span{outline:2px solid var(--aa-s-a);outline-offset:2px}
.chips{display:flex;flex-wrap:wrap;gap:5px}
.vbox{max-height:168px;overflow:auto;padding:10px;border:1px solid var(--aa-rule);border-radius:10px;background:var(--aa-bg);scrollbar-width:thin}
.vbox[hidden]{display:none}
.vbox .chips span{background:var(--aa-card)}
input.t{width:100%;font:13.5px var(--aa-mono);color:var(--aa-ink);background:var(--aa-bg);border:1px solid var(--aa-rule);border-radius:10px;padding:9px 12px;outline:none;transition:border-color .2s}
input.t:focus{border-color:var(--aa-ink-3)}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.hint{font-size:12.5px;color:var(--aa-ink-3);margin:0}
.go{display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding-top:4px;border-top:1px solid var(--aa-rule);padding-top:16px}
button.b{font:600 14px var(--aa-sans);color:var(--aa-bg);background:var(--aa-ink);border:0;border-radius:999px;padding:10px 22px;cursor:pointer;transition:transform .25s var(--aa-ease),opacity .2s}
button.b:hover{transform:translateY(-1px)}
button.b:disabled{opacity:.45;cursor:not-allowed;transform:none}
.go .hint{flex:1;min-width:200px}
.out{font-size:13.5px;margin:0;padding:12px 14px;border-radius:10px;border:1px solid var(--aa-rule);animation:rise .45s var(--aa-ease) both}
.out[hidden]{display:none}
.out.ok{border-color:color-mix(in srgb,var(--aa-ok) 45%,transparent);background:color-mix(in srgb,var(--aa-ok) 8%,transparent)}
.out.bad{border-color:color-mix(in srgb,var(--aa-st2) 45%,transparent);background:color-mix(in srgb,var(--aa-st2) 7%,transparent)}
.out code{display:block;margin-top:6px;font:12.5px var(--aa-mono);word-break:break-all;color:var(--aa-ink)}
.how{padding:20px 22px}
.how h3{font:600 17px/1.2 var(--aa-serif);margin:0 0 10px}
.how ol{margin:0;padding-left:20px;color:var(--aa-ink-2);font-size:13.5px;display:flex;flex-direction:column;gap:6px}
.how ol[hidden]{display:none}
.how .pub{margin:16px 0 0;padding-top:14px;border-top:1px solid var(--aa-rule);font-size:13px;color:var(--aa-ink-3)}
.how .pub a{color:var(--aa-ink);text-decoration:underline;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}
.ev{list-style:none;margin:0;padding:4px 18px;max-height:520px;overflow:auto;scrollbar-width:thin}
.ev li{display:grid;grid-template-columns:92px 84px minmax(0,1fr);gap:12px;align-items:baseline;padding:10px 0;border-bottom:1px solid var(--aa-rule)}
.ev li:last-child{border-bottom:0}
.ev time{color:var(--aa-ink-3);font-size:12.5px;font-variant-numeric:tabular-nums}
.tag{justify-self:start;font-size:12px;font-weight:600;padding:1px 9px;border-radius:999px;border:1px solid currentColor;white-space:nowrap}
.tag.new{color:var(--aa-s-a)}.tag.price{color:var(--aa-s-b)}.tag.retire{color:var(--aa-ink-3)}.tag.outage{color:var(--aa-st3)}.tag.live{color:var(--aa-ok)}
.ev .x{min-width:0}
.ev .v{color:var(--aa-ink-3);font-size:12.5px;margin-right:6px}
.ev .tt{font-weight:550}
.ev .s{display:block;color:var(--aa-ink-2);font-size:13px}
.empty{color:var(--aa-ink-3);padding:18px;margin:0}
.fold>summary{list-style:none;cursor:pointer;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;font:600 17px/1.2 var(--aa-serif)}
.fold>summary::-webkit-details-marker{display:none}
.fold>summary small{font:400 13px var(--aa-sans);color:var(--aa-ink-3);margin-left:8px}
.chev{width:8px;height:8px;border-right:1.5px solid var(--aa-ink-3);border-bottom:1.5px solid var(--aa-ink-3);transform:rotate(45deg);margin-top:-4px;transition:transform .35s var(--aa-ease)}
.fold[open]>summary .chev{transform:rotate(-135deg);margin-top:4px}
.fold .fin{padding:0 18px 16px}
table.data{border-collapse:collapse;width:100%;font-size:13.5px}
table.data td{padding:8px 12px 8px 0;border-top:1px solid var(--aa-rule);vertical-align:top}
table.data code{font:12.5px var(--aa-mono);word-break:break-all}
ul.method{margin:12px 0 0;padding-left:18px;color:var(--aa-ink-2);font-size:13.5px}
ul.method a{text-decoration:underline;text-decoration-color:var(--aa-rule-2);text-underline-offset:3px}
footer{margin-top:36px;border-top:1px solid var(--aa-rule);padding:18px 0 36px;color:var(--aa-ink-3);font-size:13px}
footer .wrap{display:flex;gap:6px 22px;flex-wrap:wrap}
.rise{animation:rise .7s var(--aa-ease) both;animation-delay:calc(var(--i,0) * 70ms)}
.swap{animation:rise .45s var(--aa-ease) both}
@keyframes rise{from{opacity:0;transform:translateY(14px)}}
@media (max-width:900px){.grid{grid-template-columns:1fr}}
@media (max-width:760px){.pmeta{align-items:flex-start}form{padding:18px 16px}.two{grid-template-columns:1fr}.ev{padding:4px 12px}.ev li{grid-template-columns:auto minmax(0,1fr);row-gap:4px}.ev .x{grid-column:1/-1}table.data tr{display:block;padding:8px 0;border-top:1px solid var(--aa-rule)}table.data td{display:block;padding:2px 0;border:0}}
@media (prefers-reduced-motion:reduce){.rise,.swap,.out{animation:none}button.b,.chev{transition:none}}`;

function js(L) {
  const msg = JSON.stringify({ err: L.err, hints: L.hints, ok: L.ok, secretOnce: L.secretOnce, unsub: L.unsub, sending: L.sending, ph: L.ph, picked: L.picked(0).replace('0', '{n}'), pickedNone: L.picked(0), secretHint: L.secretHint }).replace(/</g, '\\u003c');
  return `(()=>{const M=${msg},f=document.getElementById('pf');if(!f)return;const $=s=>f.querySelector(s),out=document.getElementById('pout');
const kind=()=>f.kind.value;
const show=()=>{const k=kind();f.querySelectorAll('[data-k]').forEach(el=>{el.hidden=!el.dataset.k.split(' ').includes(k)});$('#purl').placeholder=M.ph[k]||'';$('#psh').textContent=M.secretHint[k]||'';
document.querySelectorAll('.how ol').forEach(o=>{const on=o.dataset.for===k;if(on&&o.hidden){o.hidden=false;o.classList.remove('swap');void o.offsetWidth;o.classList.add('swap')}else if(!on)o.hidden=true})};
f.addEventListener('change',e=>{if(e.target.name==='kind')show();if(e.target.name==='vall'){$('.vbox').hidden=f.vall.value==='all';cnt()}if(e.target.name==='vendor')cnt()});
const cnt=()=>{const n=f.querySelectorAll('input[name=vendor]:checked').length;$('.vn').textContent=f.vall.value==='all'?'':n?M.picked.replace('{n}',n):M.pickedNone};
show();cnt();
fetch(f.action.replace(/subscribe$/,'options'),{cache:'no-store'}).then(r=>r.ok?r.json():null).then(j=>{if(j&&j.kinds){$('button.b').disabled=false;document.getElementById('psoon').hidden=true;document.getElementById('ppriv').hidden=false}}).catch(()=>{});
f.addEventListener('submit',async e=>{e.preventDefault();const k=kind(),b=$('button.b');
const body={kind:k,types:[...f.querySelectorAll('input[name=type]:checked')].map(i=>i.value),vendors:f.vall.value==='all'?[]:[...f.querySelectorAll('input[name=vendor]:checked')].map(i=>i.value),lang:document.documentElement.lang.startsWith('zh')?'zh':'en',website:f.website.value};
if(f.vall.value!=='all'&&!body.vendors.length)return say('bad',M.err.bad_vendors);
if(k==='telegram'){body.bot_token=f.bot.value.trim();body.chat_id=f.chat.value.trim()}else{body.url=f.url.value.trim()}
if(k==='feishu'||k==='dingtalk'||k==='webhook')body.secret=f.secret.value.trim();
b.disabled=true;say('',M.sending);
try{const r=await fetch(f.action,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});let j={};try{j=await r.json()}catch{}
if(r.ok&&j.ok){say('ok',M.ok,j);f.url.value='';f.secret.value='';f.bot.value=''}else{const h=j.detail&&M.hints[j.detail];say('bad',(M.err[j.error]||M.err.server)+(h?' '+h:j.detail&&j.error==='test_failed'?' ('+j.detail+')':''))}}
catch{say('bad',M.err.network)}finally{b.disabled=false}});
function say(cls,text,j){out.hidden=false;out.className='out '+cls;out.textContent=text;if(j&&j.secret){const p=document.createElement('div');p.textContent=M.secretOnce;const c=document.createElement('code');c.textContent=j.secret;p.append(c);out.append(p)}
if(j&&j.unsubscribe_url){const p=document.createElement('div');p.textContent=M.unsub;const c=document.createElement('code');c.textContent=j.unsubscribe_url;p.append(c);out.append(p)}out.style.animation='none';void out.offsetWidth;out.style.animation=''}
document.querySelectorAll('time[data-l]').forEach(t=>{const d=new Date(t.getAttribute('datetime'));if(isNaN(d))return;t.title=new Intl.DateTimeFormat(document.documentElement.lang,{dateStyle:'medium',timeStyle:'short'}).format(d);t.textContent=new Intl.DateTimeFormat(document.documentElement.lang,{month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(d)})})();`;
}

export function renderPage(feed, lang) {
  const L = S[lang];
  const base = lang === 'en' ? '' : '../';
  const url = lang === 'en' ? SITE_URL : SITE_URL + 'zh/';
  const vname = (v) => (lang === 'zh' ? v.name_zh : v.name);
  const seg = KINDS.map((k, i) => `<label><input type="radio" name="kind" value="${k}"${i === 0 ? ' checked' : ''}><span>${esc(L.kinds[k])}</span></label>`).join('');
  const types = feed.types.map((t) => `<label><input type="checkbox" name="type" value="${t.id}" checked><span>${esc(L.types[t.id])}</span></label>`).join('');
  const vendors = feed.vendors.map((v) => `<label><input type="checkbox" name="vendor" value="${esc(v.id)}"><span>${esc(vname(v))}</span></label>`).join('');
  const how = KINDS.map((k, i) => `<ol data-for="${k}"${i ? ' hidden' : ''}>${L.how[k].map((s) => `<li>${esc(s)}</li>`).join('')}</ol>`).join('');
  const recent = feed.events.filter((e) => e.phase !== 'resolved').slice(0, 40).map((e) => `<li><time datetime="${e.time}" data-l>${e.time.slice(5, 16).replace('T', ' ')}</time><span class="tag ${e.type}">${esc(L.types[e.type])}</span><span class="x"><span class="v">${esc(e.vendor_name[lang])}</span><a class="tt" href="${esc(e.url)}" rel="noopener">${esc(e.title[lang])}</a>${e.summary ? `<span class="s">${esc(e.summary[lang])}</span>` : ''}</span></li>`).join('');
  const dataRows = L.dataRows.map(([label, path]) => `<tr><td>${label}</td><td><a href="${base}${path}"><code>${SITE_URL}${path}</code></a></td></tr>`).join('');
  const ld = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    name: lang === 'en' ? 'Loop change feed' : 'Loop 变更 Feed',
    description: L.desc,
    url,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    isAccessibleForFree: true,
    dateModified: feed.generated_at,
    creator: { '@type': 'Organization', name: 'LynShen-Team' },
    distribution: [{ '@type': 'DataDownload', encodingFormat: 'application/json', contentUrl: SITE_URL + 'v1/events.json' }],
  }).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="${L.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title)}</title>
<meta name="description" content="${esc(L.desc)}">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE_URL}">
<link rel="alternate" hreflang="zh-CN" href="${SITE_URL}zh/">
<link rel="alternate" type="application/json" href="${SITE_URL}v1/events.json">
<link rel="alternate" type="application/atom+xml" href="${SITE_URL}v1/events.xml">
<meta property="og:title" content="${esc(L.title)}">
<meta property="og:description" content="${esc(L.desc)}">
<meta property="og:url" content="${url}">
<meta name="color-scheme" content="light dark">
<script type="application/ld+json">${ld}</script>
<style>${CSS}</style>
</head>
<body>
<main class="wrap">
<div class="phead"><div class="rise"><h1>${L.h1}</h1><p class="lede">${L.lede}</p></div><div class="pmeta rise" style="--i:1"><nav class="sub" aria-label="${L.h1}"><a href="#subscribe">${L.navSub}</a><a href="#recent">${L.navRecent}</a><a href="#data">${L.navData}</a></nav><p class="meta">${L.updated} <time datetime="${feed.generated_at}" data-l>${feed.generated_at.slice(0, 16).replace('T', ' ')} UTC</time></p></div></div>
<section id="subscribe" class="grid rise" style="--i:2">
<form id="pf" class="card" action="${base}api/subscribe" method="post" novalidate>
<div class="f"><span class="lab">${L.channel}</span><div class="seg" role="radiogroup">${seg}</div></div>
<div class="f" data-k="feishu dingtalk wecom discord webhook"><label class="lab" for="purl">${L.url}</label><input class="t" id="purl" name="url" type="url" inputmode="url" autocomplete="off" spellcheck="false"></div>
<div class="two" data-k="telegram" hidden><div class="f"><label class="lab" for="pbot">${L.token}</label><input class="t" id="pbot" name="bot" autocomplete="off" spellcheck="false" placeholder="${esc(L.tokenPh)}"></div><div class="f"><label class="lab" for="pchat">${L.chat}</label><input class="t" id="pchat" name="chat" autocomplete="off" spellcheck="false" placeholder="${esc(L.chatPh)}"></div></div>
<div class="f" data-k="feishu dingtalk webhook"><label class="lab" for="psec">${L.secret}<small>${L.optional}</small></label><input class="t" id="psec" name="secret" autocomplete="off" spellcheck="false"><p class="hint" id="psh"></p></div>
<div class="f"><span class="lab">${L.events}</span><div class="chips">${types}</div></div>
<div class="f"><span class="lab">${L.vendors}<small class="vn"></small></span><div class="seg"><label><input type="radio" name="vall" value="all" checked><span>${L.allVendors}</span></label><label><input type="radio" name="vall" value="pick"><span>${L.pick}</span></label></div><div class="vbox" hidden><div class="chips">${vendors}</div></div></div>
<input name="website" tabindex="-1" autocomplete="off" aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px">
<div class="go"><button class="b" type="submit" disabled>${L.submit}</button><p class="hint" id="psoon">${L.soon}</p><p class="hint" id="ppriv" hidden>${L.privacy}</p></div>
<p id="pout" class="out" role="status" aria-live="polite" hidden></p>
</form>
<aside class="how card"><h3>${L.howH}</h3>${how}${PUBLIC_CHANNEL ? `<p class="pub">${L.publicCh} <a href="${esc(PUBLIC_CHANNEL)}" rel="noopener">${esc(PUBLIC_CHANNEL.replace(/^https:\/\//, ''))}</a></p>` : ''}</aside>
</section>
<section id="recent"><h2>${L.recentH}</h2><p class="note">${L.recentNote}</p><div class="card">${recent ? `<ul class="ev">${recent}</ul>` : `<p class="empty">${L.none}</p>`}</div></section>
<section id="data"><details class="fold card"><summary><span>${L.dataH}<small>JSON · Atom · Go</small></span><span class="chev"></span></summary><div class="fin"><table class="data">${dataRows}</table><ul class="method">${L.method.map((m) => `<li>${m.replace('REPO', REPO_URL)}</li>`).join('')}</ul></div></details></section>
</main>
<footer><div class="wrap"><span>${L.license}</span><a href="${REPO_URL}">${L.source}</a><span>Made by LynShen-Team</span></div></footer>
<script>${js(L)}</script>
</body>
</html>
`;
}
