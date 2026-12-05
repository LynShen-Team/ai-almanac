/* Loop embed: <div data-ai-almanac="price|status|plan" data-key="…" data-lang="en|zh" data-theme="light|dark"></div> */
(function(){
var src=(document.currentScript&&document.currentScript.src)||'https://loop.firmiana.si/embed/v1/embed.js';
var card=new URL('card.html',src).href,n=0;
function mount(el){if(el.__aa)return;el.__aa=1;var kind=el.getAttribute('data-ai-almanac'),key=el.getAttribute('data-key');if(!kind||!key)return;
var id='aa'+(++n),q=new URLSearchParams();q.set(kind,key);q.set('id',id);
['lang','theme'].forEach(function(a){var v=el.getAttribute('data-'+a);if(v)q.set(a,v)});
var f=document.createElement('iframe');f.src=card+'?'+q;f.title='Loop';f.loading='lazy';f.setAttribute('data-aa',id);
f.style.cssText='border:0;width:100%;max-width:420px;height:150px;display:block;color-scheme:normal;background:transparent';
f.setAttribute('allowtransparency','true');el.appendChild(f)}
addEventListener('message',function(e){var d=e.data;if(!d||d.aiAlmanac!=='height')return;var f=document.querySelector('iframe[data-aa="'+d.id+'"]');if(f)f.style.height=d.h+'px'});
function scan(){[].forEach.call(document.querySelectorAll('[data-ai-almanac]'),mount)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
})();
