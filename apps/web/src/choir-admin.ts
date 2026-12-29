import './choir-admin.css';

type Recording={id:string;piece:string;role:'author'|'participant';status:'pending'|'included'|'withdrawn'|'missing';createdAt:string;durationMs:number;audioAvailable:boolean;consented:boolean};
type Draft={id:string;renderMode?:string;piece:string;sources:string[];people:number;authorIncluded:boolean;durationMs:number;createdAt:string;available:boolean;published:boolean;reason?:string};
type Mix={piece:string;renderMode?:string;sources:string[];people:number;authorIncluded:boolean;durationMs:number;createdAt:string;draftId?:string};
type Library={localOnly:boolean;directory:string;records:Recording[];drafts:Draft[];mixes:Mix[];unreadable:number;job:null|{id:string;piece:string;status:'processing'|'ready'|'failed';draftId?:string;message?:string}};
const titles:Record<string,string>={opening:'开经偈',dedication:'回向偈',body:'净身业真言',speech:'净口业真言',mind:'净意业真言',purification:'净三业真言',land:'安土地真言'};
const statuses={pending:'待整理',included:'已加入合声',withdrawn:'已撤回',missing:'文件缺失'};
const root=document.querySelector<HTMLDivElement>('#admin-app')!;
root.innerHTML=`<header class="admin-header"><a class="brand" href="/?法会=地藏经"><img src="/lotus.svg" alt="" width="32" height="32"><span>佛经世界<span class="brand-sub">共诵音源管理</span></span></a><nav aria-label="管理导航"><span class="local-badge">仅在本机</span><a href="/?法会=地藏经&参会=1">返回法会 <span aria-hidden="true">↗</span></a></nav></header>
<main class="admin-main"><section class="intro"><div><p class="eyebrow">让后来赴会的人，也听见这一声</p><h1>把善念，汇入大众共诵。</h1><p>每一份提交，先在这里听见。选好音源、试听合声，再将它加入法会。</p></div><button id="refresh" class="outline">刷新音源库</button></section>
<div id="notice" class="notice" role="status" aria-live="polite">正在连接本机音源库…</div>
<section id="summary" class="summary" aria-label="音源概况"></section>
<div class="workflow" aria-label="整理步骤"><span><b>一</b> 试听收到的录音</span><i aria-hidden="true">→</i><span><b>二</b> 勾选并生成试听稿</span><i aria-hidden="true">→</i><span><b>三</b> 确认后加入法会</span></div>
<div class="workspace"><section class="panel library-panel" aria-labelledby="library-title"><div class="panel-heading"><div><p class="eyebrow">收到的声音</p><h2 id="library-title">音源库</h2></div><span id="record-count" class="quiet"></span></div>
<div class="filters"><label>诵念内容<select id="piece"><option value="opening">开经偈</option><option value="dedication">回向偈</option></select></label><label>整理状态<select id="filter"><option value="all">全部状态</option><option value="pending">待整理</option><option value="included">已加入合声</option><option value="withdrawn">已撤回</option><option value="missing">文件缺失</option></select></label></div>
<div id="recordings" class="recordings"><p class="empty">正在读取已提交的录音…</p></div><label class="duet-option"><input id="include-guide" type="checkbox" disabled><span>作者领诵，并加入一条合成伴诵<small>选择开经偈的作者录音后可用；其他真人音源也可一同加入。</small></span></label><div class="selection-bar"><div><strong id="selected-count">已选 0 份</strong><span>每次选择同一段落，最多三十二份。</span></div><div class="selection-actions"><button id="clear-selection" class="text-button" disabled>清空选择</button><button id="generate" class="primary" disabled>生成合声试听稿</button></div></div>
<p class="panel-footnote">请先试听原音。整理会调整整段时长和音量，字句仍可能错位；发布前请仔细听一遍。</p></section>
<aside class="review-column"><section class="panel" aria-labelledby="draft-title"><div class="panel-heading"><div><p class="eyebrow">先听，再让大众听见</p><h2 id="draft-title">合声试听稿</h2></div><span id="draft-count" class="quiet"></span></div><div id="job" role="status" aria-live="polite"></div><div id="drafts"></div></section><section class="panel published-panel" aria-labelledby="published-title"><div class="panel-heading"><div><p class="eyebrow">此刻的共诵</p><h2 id="published-title">法会正在使用</h2></div></div><div id="published"></div></section></aside></div>
<details class="storage"><summary>录音保存在哪里？</summary><p>提交成功的录音与授权记录保存在下方本机目录。录完但尚未点击提交的声音，不会出现在这里；请在录音面板提交，或先下载保存。</p><code id="storage-path">连接后显示</code><p>请备份整个音源目录。当前只连接本机；上线收集其他人的录音时，需要接入有持久存储的后台。</p></details>
<footer>原音只供本机管理与整理；只有你明确发布的合声会加入法会。录音撤回后，相关试听稿与合声将停止提供。</footer></main>
<dialog id="confirm-dialog"><form method="dialog"><button class="dialog-close" aria-label="关闭确认窗口" value="cancel">×</button></form><div id="confirm-body"></div><div class="dialog-actions"><button id="confirm-cancel" class="outline">取消</button><button id="confirm-action" class="primary">确认</button></div><p id="confirm-error" class="dialog-error" role="alert"></p></dialog>`;
const q=<T extends HTMLElement=HTMLElement>(selector:string)=>root.querySelector<T>(selector)!;
const escape=(value:unknown)=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const title=(piece:string)=>titles[piece]??'诵念';
const duration=(ms:number)=>`${(ms/1000).toFixed(1)} 秒`;
const date=(value:string)=>new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value));
const api='/api/choir/admin';
let data:Library|undefined,connected=false,loading=false,mutating=false,piece='opening',filter='all',poll:ReturnType<typeof setTimeout>|undefined;
let rendered='',lastJobError='',notification='';
const selected=new Set<string>(),heard=new Set<string>();
const dialog=q<HTMLDialogElement>('#confirm-dialog');
async function request<T>(url:string,body?:unknown):Promise<T>{
  let response:Response;
  try{response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000),...(body!==undefined?{method:'POST',headers:{'Content-Type':'application/json','X-Choir-Admin':'1'},body:JSON.stringify(body)}:{})});}
  catch{throw Error('未能连接本机音源库。请确认本地服务正在运行，然后刷新重试。');}
  const value=await response.json().catch(()=>null);
  if(!response.ok||!value)throw Error(value?.message??'本机服务暂时无法完成这项操作，请重试。');
  return value as T;
}
function notify(message:string,error=false){notification=message;q('#notice').textContent=message;q('#notice').classList.toggle('error',error);}
const usable=(r:Recording)=>r.audioAvailable&&r.consented&&r.status!=='withdrawn';
function updateActions(){
  const duet=q<HTMLInputElement>('#include-guide');duet.disabled=piece!=='opening'||!data?.records.some(r=>selected.has(r.id)&&r.role==='author')||mutating;if(duet.disabled)duet.checked=false;
  q('#selected-count').textContent=`已选 ${selected.size} 份`;
  q<HTMLButtonElement>('#generate').disabled=!connected||mutating||data?.job?.status==='processing'||!selected.size;
  q<HTMLButtonElement>('#clear-selection').disabled=!selected.size||mutating;
  q<HTMLButtonElement>('#refresh').disabled=loading||mutating;
  for(const element of root.querySelectorAll<HTMLButtonElement>('[data-publish]'))element.disabled=!connected||mutating;
}
function audio(src:string,label:string,id?:string){return `<audio controls preload="none" aria-label="${escape(label)}" ${id?`data-draft-audio="${escape(id)}"`:''} src="${escape(src)}"></audio>`;}
function render(){
  if(!data)return;
  const rows=data.records.filter(r=>r.piece===piece&&(filter==='all'||r.status===filter));
  for(const id of selected)if(!data.records.some(r=>r.id===id&&r.piece===piece&&usable(r)))selected.delete(id);
  q('#summary').innerHTML=[['收到的录音',data.records.filter(r=>r.audioAvailable).length,'份声音，已保存到本机'],['等待整理',data.records.filter(r=>r.status==='pending').length,'份录音，还未加入合声'],['正在使用',data.mixes.length,'段合声，陪伴大众聆听']].map(([name,count,note])=>`<div class="stat"><span>${name}</span><strong>${count}<small>${name==='正在使用'?'段':'份'}</small></strong><p>${note}</p></div>`).join('');
  q('#record-count').textContent=`${rows.length} 份`;
  q('#storage-path').textContent=data.directory;
  for(const extra of Object.keys(titles).filter(key=>!['opening','dedication'].includes(key)&&data!.records.some(r=>r.piece===key))){if(!q<HTMLSelectElement>('#piece').querySelector(`option[value="${extra}"]`))q('#piece').insertAdjacentHTML('beforeend',`<option value="${extra}">${title(extra)}（历史录音）</option>`);}
  q('#recordings').innerHTML=rows.length?rows.map((r,index)=>`<article class="record-card ${r.status==='withdrawn'?'unavailable':''}" data-record="${r.id}"><div class="record-heading"><label class="record-choice"><input type="checkbox" data-select="${r.id}" aria-label="选择第${index+1}份${title(r.piece)}录音" ${selected.has(r.id)?'checked':''} ${usable(r)&&connected?'':'disabled'}><span class="voice-mark" aria-hidden="true">声</span><span><strong>${title(r.piece)}<span class="role">${r.role==='author'?'作者本人':'参会者'}</span></strong><span class="record-meta">${escape(date(r.createdAt))} · ${duration(r.durationMs)}</span></span></label><span class="status status-${r.status}">${statuses[r.status]}</span></div>
  ${usable(r)?audio(`${api}/recordings/${r.id}/audio`,`试听第${index+1}份录音`):`<p class="unavailable-note">${r.status==='withdrawn'?'录音者已撤回，原音不再提供。':r.audioAvailable?'这份录音缺少当前用途授权，暂不能用于合声。':'未找到原音文件，请检查保存目录或备份。'}</p>`}
  <div class="record-bottom"><span>编号 ${r.id.slice(0,8)}${r.consented?' · 已同意合声用途':''}</span>${usable(r)?`<div><a href="${api}/recordings/${r.id}/audio?download=1" download>下载原音</a><button class="text-button" data-role="${r.id}">${r.role==='author'?'取消作者标记':'标为我的声音'}</button></div>`:''}</div></article>`).join(''):`<div class="empty"><span aria-hidden="true">❋</span><h3>${filter==='all'?'还没有这段录音':'没有符合条件的录音'}</h3><p>${filter==='all'?'在法会录音面板完成跟念、试听并同意提交后，声音就会出现在这里。':'可以切换状态，查看其他录音。'}</p>${filter==='all'?'<a class="outline" href="/?法会=地藏经&参会=1">前往法会录音</a>':''}</div>`;
  const drafts=data.drafts.filter(d=>d.piece===piece);
  q('#draft-count').textContent=`${drafts.length} 份`;
  q('#job').innerHTML=data.job?.status==='processing'?`<div class="job-running">正在整理${title(data.job.piece)}…<span>你可以继续查看录音。完成后试听稿会出现在这里。</span></div>`:'';
  q('#drafts').innerHTML=drafts.length?drafts.map((d,i)=>`<article class="draft-card" data-draft="${d.id}"><div class="draft-heading"><h3>${title(d.piece)} · ${i===0?'最新试听稿':'试听稿'}</h3><span class="status ${d.published?'status-included':''}">${d.published?'正在使用':d.available?'待试听':'已停用'}</span></div><p class="quiet">${d.people} 份真人录音${d.renderMode==='author-duet'?' + 一条合成伴诵':''} · ${duration(d.durationMs)}${d.authorIncluded?' · 含作者声音':''}</p><p class="quiet">生成于 ${escape(date(d.createdAt))}</p>${d.available?audio(`${api}/drafts/${d.id}/audio`,'试听真人合声',d.id):`<p class="unavailable-note">${escape(d.reason)}</p>`}${d.available?`<div class="draft-actions"><a href="${api}/drafts/${d.id}/audio?download=1" download>下载试听稿</a>${d.published?'':`<button class="primary" data-publish="${d.id}">试听并确认发布</button>`}</div>`:''}</article>`).join(''):'<div class="empty compact"><span aria-hidden="true">♫</span><h3>等待第一份合声</h3><p>勾选左侧音源，生成一份试听稿。<br>生成后不会立即加入法会。</p></div>';
  if(drafts.some(d=>d.available))q('#drafts').insertAdjacentHTML('beforeend','<p class="panel-footnote">作者领诵稿已含一条合成伴诵，发布后直接播放整段；其他试听稿为真人声部，法会中会叠加在原有领诵上。</p>');
  const mix=data.mixes.find(m=>m.piece===piece);
  q('#published').innerHTML=mix?`<h3>${title(piece)} · ${mix.renderMode==='author-duet'?'作者领诵与伴诵':'真人共诵'}</h3><p>${mix.people} 份声音${mix.authorIncluded?'，作者也在其中。':'，一同参与法会。'}</p>${audio('/api/choir/mixes/'+piece,'试听正在使用的合声')}<p class="quiet">发布于 ${escape(date(mix.createdAt))}</p><button class="text-button" id="unpublish">暂停使用这段合声</button><p class="panel-footnote">重新进入法会后，会载入这份合声。已打开的法会需重新入席。</p>`:`<div class="empty compact"><h3>${title(piece)}暂未加入真人声部</h3><p>法会仍播放现有的合成领诵。你确认发布后，这里会显示实际采用的音源。</p></div>`;
  updateActions();
}
async function load(manual=false){
  if(loading)return;loading=true;updateActions();clearTimeout(poll);
  try{
    const value=await request<Library>(api+'/library');
    if(value.localOnly!==true||!Array.isArray(value.records))throw Error('未连接到预期的本机音源库。');
    data=value;connected=true;
    const fingerprint=JSON.stringify(data);
    if(rendered!==fingerprint||manual){rendered=fingerprint;render();}
    if(data.job?.status==='failed'&&data.job.id!==lastJobError){lastJobError=data.job.id;notify(data.job.message??'合声未能生成，请重试。',true);}
    else if(manual||!notification||q('#notice').classList.contains('error'))notify(`已连接本机音源库 · ${data.records.filter(r=>r.audioAvailable).length} 份录音已保存。${data.unreadable?'有 '+data.unreadable+' 份记录无法读取，请检查目录中的原文件。':'新提交的声音会在刷新后出现。'}`,data.unreadable>0);
    if(data.job?.status==='processing'&&!document.hidden)poll=setTimeout(()=>void load(),1200);
  }catch(error){connected=false;notify((error as Error).message,true);}
  finally{loading=false;updateActions();}
}
async function mutate(url:string,body:unknown,message:string){
  mutating=true;updateActions();
  try{await request(url,body);notify(message);await load();}
  catch(error){notify((error as Error).message,true);throw error;}
  finally{mutating=false;updateActions();}
}
function confirmAction(heading:string,body:string,label:string,action:()=>Promise<void>,consent?:string){
  q('#confirm-body').innerHTML=`<p class="eyebrow">请确认这次操作</p><h2>${heading}</h2>${body}${consent?`<label class="confirm-consent"><input id="confirm-consent" type="checkbox"><span>${consent}</span></label>`:''}`;
  q('#confirm-error').textContent='';const button=q<HTMLButtonElement>('#confirm-action');button.textContent=label;button.disabled=Boolean(consent);
  q<HTMLInputElement>('#confirm-consent')?.addEventListener('change',e=>button.disabled=!(e.target as HTMLInputElement).checked);
  button.onclick=async()=>{button.disabled=true;try{await action();dialog.close();}catch(error){q('#confirm-error').textContent=(error as Error).message;button.disabled=Boolean(consent)&&!q<HTMLInputElement>('#confirm-consent').checked;}};
  dialog.showModal();
}
q('#confirm-cancel').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{dialog.querySelectorAll('audio').forEach(a=>a.pause());});
q('#refresh').onclick=()=>void load(true);
q<HTMLSelectElement>('#piece').onchange=e=>{piece=(e.target as HTMLSelectElement).value;selected.clear();render();};
q<HTMLSelectElement>('#filter').onchange=e=>{filter=(e.target as HTMLSelectElement).value;render();};
q('#clear-selection').onclick=()=>{selected.clear();render();};
q('#generate').onclick=async()=>{try{await mutate(api+'/drafts',{piece,ids:[...selected],includeGuide:q<HTMLInputElement>('#include-guide').checked},'正在生成试听稿。完成后请先试听，再决定是否加入法会。');}catch{}};
root.addEventListener('change',e=>{
  const el=e.target as HTMLInputElement,id=el.dataset.select;if(!id)return;
  if(el.checked){if(selected.size>=32){el.checked=false;notify('每次最多选择三十二份录音。',true);}else selected.add(id);}else selected.delete(id);updateActions();
});
root.addEventListener('click',e=>{
  const button=(e.target as HTMLElement).closest<HTMLButtonElement>('button');if(!button||!data)return;
  if(button.dataset.role){const record=data.records.find(r=>r.id===button.dataset.role)!;const own=record.role!=='author';confirmAction(own?'这是你本人的声音吗？':'取消这份录音的作者标记？',`<p>${title(record.piece)} · 编号 ${record.id.slice(0,8)}</p><p>${own?'标记后，包含这份录音的合声会如实显示“含作者声音”。请仅标记你本人的录音。':'原音和授权记录都会保留，音源将显示为参会者。'}</p>`,own?'确认为我的声音':'取消作者标记',()=>mutate(`${api}/recordings/${record.id}/role`,{role:own?'author':'participant',confirmedOwn:own},own?'已标记为作者本人的声音。':'已取消作者标记。'),own?'我确认这是我本人的声音。':undefined);}
  if(button.dataset.publish){const draft=data.drafts.find(d=>d.id===button.dataset.publish)!;
    confirmAction('将这份合声加入法会？',`<p>${title(draft.piece)} · ${draft.people} 份录音 · ${duration(draft.durationMs)}${draft.authorIncluded?' · 含作者声音':''}</p>${audio(`${api}/drafts/${draft.id}/audio`,'发布前试听合声',draft.id)}<p>将替换本段正在使用的真人合声。原始录音与已有试听稿保留；重新入席后可听到更新。</p><p class="quiet">采用的音源：${draft.sources.map(id=>id.slice(0,8)).join('、')}</p>`, '确认发布到本机法会',async()=>{if(!heard.has(draft.id))throw Error('请先在这里播放一次合声，听过后再确认。');await mutate(`${api}/drafts/${draft.id}/publish`,{auditioned:true},'合声已加入本机法会。重新入席后，会与领诵一同播放。');},'我已试听，确认内容与节奏适合用于本段共诵。');
  }
  if(button.id==='unpublish')confirmAction('暂停使用这段合声？','<p>法会会恢复为原有领诵。原音与试听稿保留，以后可以重新发布。</p>','确认暂停使用',()=>mutate(api+'/unpublish',{piece},'已暂停使用这段真人合声，原音与试听稿仍然保留。'));
});
root.addEventListener('play',e=>{const playing=e.target as HTMLAudioElement;root.querySelectorAll('audio').forEach(a=>{if(a!==playing)a.pause();});},true);
root.addEventListener('timeupdate',e=>{const a=e.target as HTMLAudioElement;if(a.dataset.draftAudio&&a.currentTime>=Math.min(2,a.duration*.5))heard.add(a.dataset.draftAudio);},true);
root.addEventListener('error',e=>{if(e.target instanceof HTMLAudioElement)notify('这段声音暂时无法播放，可能已被撤回。请刷新音源库后重试。',true);},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden){clearTimeout(poll);root.querySelectorAll('audio').forEach(a=>a.pause());}else void load();});
void load();
