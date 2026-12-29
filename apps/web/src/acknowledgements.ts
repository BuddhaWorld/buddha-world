import credits from '../../../content/production/acknowledgements.json';
import './acknowledgements.css';

const escape=(value:string)=>value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!));
const links=(items:{title:string;url:string}[])=>`<div class="credit-links">${items.filter(item=>item.url.startsWith('https://')).map(item=>`<a href="${escape(item.url)}" target="_blank" rel="noopener noreferrer">${escape(item.title)}<span aria-hidden="true"> ↗</span></a>`).join('')}</div>`;
const roleName=(id:string)=>credits.voiceRoles.find(role=>role.id===id)?.name??id;

export function acknowledgementsMarkup(){
 const presets=credits.voiceRoles.filter(role=>role.source==='minimax-preset');
 const tools=(status:string)=>credits.tools.filter(tool=>tool.status===status).map(tool=>`<li class="credit-tool"><h4>${escape(tool.name)}</h4><p>${escape(tool.usage)}</p>${links([{title:'工具来源',url:tool.url}])}</li>`).join('');
 return `<article class="credits" lang="zh-Hans">
 <p class="credit-intro">${escape(credits.intro)}</p>
 <nav class="credit-nav" aria-label="鸣谢分类"><button data-credit-jump="voices">声线与表演</button><button data-credit-jump="tools">人工智能工具</button><button data-credit-jump="materials">经文与素材</button></nav>
 <section id="credit-voices" tabindex="-1"><h3>声线与表演</h3><p class="credit-disclosure">${escape(credits.disclosure)}</p>
 <div class="credit-voice-grid">${credits.voiceSources.map(source=>`<section class="credit-card"><p class="credit-kicker">${escape(source.title)}</p><h4>${escape(source.voiceArtist)}<small>老师 · 原剧配音</small></h4><p class="credit-performer">原剧表演 · ${escape(source.performer)}老师</p><p>${escape(source.description)}</p><p class="credit-roles">用于：${source.roles.map(roleName).map(escape).join('、')}</p>${links(source.links)}</section>`).join('')}</div>
 <h4 class="credit-subtitle">每位人物的预设声线</h4><p>${escape(credits.presetThanks)}</p>
 <div class="credit-table-wrap"><table class="credit-table"><caption>MiniMax 人物声线对应表</caption><thead><tr><th scope="col">人物</th><th scope="col">预设声线</th><th scope="col">表演方向</th></tr></thead><tbody>${presets.map(role=>`<tr data-credit-role="${escape(role.id)}"><th scope="row">${escape(role.name)}</th><td>${escape(role.preset!.replace('Chinese (Mandarin)_',''))}</td><td>${escape(role.style)}</td></tr>`).join('')}</tbody></table></div>
 <p class="credit-footnote">以上均为服务中的中文普通话预设；名称保留原文，便于查阅。原剧参考声线已在上方单列。</p>
 <div class="credit-other">${credits.otherVoices.map(item=>`<section><h4>${escape(item.title)}</h4><p>${escape(item.description)}</p></section>`).join('')}</div></section>
 <section id="credit-tools" tabindex="-1"><h3>人工智能工具</h3><p>按项目实际制作记录列出用途，区分当前素材、辅助检查与已归档试验。</p><ul class="credit-tool-grid">${tools('current')}${tools('assist')}</ul>
 <details class="credit-archive"><summary>早期三维试验 · 已归档</summary><p>以下工具用于制作过程中的试验。当前法会人物采用二维绘像。</p><ul class="credit-tool-grid">${tools('archive')}</ul></details></section>
 <section id="credit-materials" tabindex="-1"><h3>经文、素材与开源工具</h3><div class="credit-materials">${credits.materials.map(item=>`<section><h4>${escape(item.title)}</h4><p>${escape(item.description)}</p>${links(item.links)}</section>`).join('')}</div></section>
 <p class="credit-footer">感谢每一位创作者。制作记录更新于二〇二六年十二月十二日。</p></article>`;
}

export function bindAcknowledgements(element:HTMLElement){
 element.querySelectorAll<HTMLButtonElement>('[data-credit-jump]').forEach(button=>button.onclick=()=>{
  const section=element.querySelector<HTMLElement>('#credit-'+button.dataset.creditJump);
  section?.scrollIntoView({block:'start'});section?.focus({preventScroll:true});
 });
}
