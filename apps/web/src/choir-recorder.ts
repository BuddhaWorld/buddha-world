import liturgy from '../../../content/ceremony/liturgy.json';

type Receipt={id:string;token:string;piece:string;status:string;createdAt:string;durationMs:number};
type Library={available:boolean;localOnly:boolean;consentVersion:string;mixes:{piece:string;src:string;people:number;authorIncluded:boolean}[]};
const validReceipt=(r:Receipt)=>r&&/^[a-f0-9-]{36}$/.test(r.id)&&/^[a-f0-9]{64}$/.test(r.token)&&liturgy.pieces.some(p=>p.id===r.piece);
const friendlyError=(error:unknown)=>/[\u4e00-\u9fff]/.test((error as Error).message)?(error as Error).message:'暂时未能完成，请检查连接后重试。';
const RECEIPTS='buddha-world:choir-receipts:v1';
const escape=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));

/** Decode on the device; send bounded mono PCM, never arbitrary uploaded containers. */
export async function prepareChoirWave(file:Blob){
  if(file.size>30*1024*1024)throw new Error('文件较大，请选择三分钟以内的录音。');
  const context=new AudioContext();let decoded:AudioBuffer;
  try{decoded=await context.decodeAudioData(await file.arrayBuffer());}catch{throw new Error('这段音频暂不能读取，请换一个音频文件或直接录音。');}finally{await context.close();}
  if(decoded.duration<.5||decoded.duration>180)throw new Error('请录制半秒至三分钟的音频。');
  const offline=new OfflineAudioContext(1,Math.ceil(decoded.duration*16000),16000),source=offline.createBufferSource();source.buffer=decoded;source.connect(offline.destination);source.start();
  const data=(await offline.startRendering()).getChannelData(0),buffer=new ArrayBuffer(44+data.length*2),v=new DataView(buffer);
  const text=(offset:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
  text(0,'RIFF');v.setUint32(4,36+data.length*2,true);text(8,'WAVE');text(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);text(36,'data');v.setUint32(40,data.length*2,true);
  let power=0;for(let i=0;i<data.length;i++){const x=Math.max(-1,Math.min(1,data[i]));power+=x*x;v.setInt16(44+i*2,x<0?x*32768:x*32767,true);}
  if(Math.sqrt(power/data.length)<.0003)throw new Error('没有听到录音中的声音，请检查麦克风后重录。');
  return {blob:new Blob([buffer],{type:'audio/wav'}),duration:decoded.duration};
}

export class ChoirRecorder{
  dialog:HTMLDialogElement;private library?:Library;private recorder?:MediaRecorder;private stream?:MediaStream;private draft?:Blob;private draftUrl='';private timer=0;private elapsed=0;private recording=false;private saving=false;private generation=0;private receipts:Receipt[]=[];private receiptUrls:string[]=[];private draftReceipt?:Receipt;private restore=()=>{};private guide=new Audio();private guiding=false;private guideLoading=false;private guideGeneration=0;
  constructor(private pause:()=>()=>void){
    this.dialog=document.createElement('dialog');this.dialog.className='choir-dialog';this.dialog.setAttribute('aria-labelledby','choir-title');
    this.dialog.innerHTML=`<div class="panel-header"><h2 id="choir-title">与大众一起诵念</h2><button type="button" id="choir-close" aria-label="关闭录音面板">×</button></div>
      <p class="choir-lead">把这一声，留给后来赴会的人。</p>
      <p class="choir-note">也许未来某一天，另一位来到法会的人，会在大众的诵念声中听见你的声音。此刻的一声共诵，可以成为后来者身边的一份陪伴。</p>
      <ol class="choir-steps" aria-label="参与共诵的三个步骤"><li>听一遍领诵</li><li>照着台词跟念</li><li>试听后，自愿留下</li></ol>
      <label class="choir-field" for="choir-piece">想一起念哪一段</label><select id="choir-piece">${liturgy.pieces.filter(p=>p.id==='opening'||p.id==='dedication').map(p=>`<option value="${p.id}">${escape(p.title)}</option>`).join('')}</select>
      <p class="choir-script" id="choir-script"></p><p class="choir-note">上方就是这一段的完整台词。先听领诵，再用自己的声音、平稳的速度完整念一遍。不必模仿音色，也不必追求完美。</p>
      <button id="choir-guide">先听一遍领诵</button><p id="choir-guide-prompt" class="choir-guide-prompt" role="status" aria-live="polite">领诵结束后，会提示你开始跟念。</p>
      <label class="choir-consent choir-record-consent"><input type="checkbox" id="choir-record-consent"><span>我愿意开启麦克风，录下本人这一次的诵念。我知道只有点击“开始跟念”后才会录音；录音可试听、重录或放弃，不会自动提交。</span></label>
      <div class="choir-actions"><button id="choir-record" class="choir-primary" disabled>开始跟念，录下这一声</button><label class="choir-file">选择已有录音<input id="choir-file" type="file" accept="audio/*,.webm,.m4a,.mp3,.wav,.ogg"></label></div>
      <p id="choir-clock" class="choir-clock" hidden></p><audio id="choir-preview" controls hidden aria-label="试听自己的录音"></audio>
      <div class="choir-actions" id="choir-draft-actions" hidden><button id="choir-clear">重新录制</button><a id="choir-download" download="我的诵念.wav">下载自己的录音</a></div>
      <label class="choir-consent"><input type="checkbox" id="choir-consent"><span>试听后，我愿意留下这段本人的声音，授权本法会保存、剪辑、调整音量与节奏，并混入未来的共诵合声，供其他参会者聆听。用途不包括声音克隆或模型训练；我可以凭录音记录申请撤回。</span></label>
      <button id="choir-submit" class="choir-primary" disabled>留下这一声，参与未来合声</button>
      <p id="choir-status" class="choir-status" role="status" aria-live="polite"></p>
      <p class="choir-note" id="choir-library-note">正在连接音源库…</p>
      <details class="choir-details"><summary>我的录音会怎样被使用？</summary><p class="choir-note">提交后，后台保存原始录音和这次同意的记录，先由作者整理、试听，再选择合适的片段混入对应共诵。不是每份录音都会被采用，也不会立即公开原始文件。收录后，下方记录会显示“已加入合声”。</p><p class="choir-note">你可以下载自己的录音与管理凭证。撤回后会删除音源，并停止提供包含它的合声；已经被他人保存的副本无法收回。无需留下姓名，静听或不提交也可以完整参加法会。</p></details>
      <p class="choir-note" id="choir-human-note">当前领诵为合成声音；真人合声正在收集。作者也可以提交真实录音，一同加入。</p><label class="choir-file">找回录音凭证<input id="choir-import" type="file" accept="application/json,.json"></label><div id="choir-receipts"></div><button id="choir-return" class="choir-return">返回法会</button>`;
    document.body.append(this.dialog);
    this.q<HTMLButtonElement>('#choir-close').onclick=()=>this.close();this.q<HTMLButtonElement>('#choir-return').onclick=()=>this.close();
    this.dialog.addEventListener('cancel',e=>{e.preventDefault();this.close();});
    this.q<HTMLSelectElement>('#choir-piece').onchange=()=>{this.clear();this.renderPiece();};
    this.q<HTMLButtonElement>('#choir-record').onclick=()=>this.recording?this.stop():void this.record();
    this.q<HTMLButtonElement>('#choir-guide').onclick=()=>this.guiding||this.guideLoading?this.stopGuide():void this.playGuide();
    this.q<HTMLInputElement>('#choir-record-consent').onchange=()=>{if(!this.q<HTMLInputElement>('#choir-record-consent').checked&&this.recording)this.stop();this.buttons();};
    this.q<HTMLInputElement>('#choir-file').onchange=e=>{const file=(e.target as HTMLInputElement).files?.[0];if(file)void this.accept(file);};
    this.q<HTMLInputElement>('#choir-import').onchange=e=>{const file=(e.target as HTMLInputElement).files?.[0];if(file)void this.importReceipt(file);};
    this.q<HTMLInputElement>('#choir-consent').onchange=()=>this.buttons();
    this.q<HTMLButtonElement>('#choir-clear').onclick=()=>this.clear();
    this.q<HTMLButtonElement>('#choir-submit').onclick=()=>void this.submit();
    try{const saved=JSON.parse(localStorage.getItem(RECEIPTS)??'[]');if(Array.isArray(saved))this.receipts=saved.filter(validReceipt).slice(-30);}catch{}
    document.addEventListener('visibilitychange',()=>{if(document.hidden){this.stopGuide();if(this.recording)this.stop();}});
    addEventListener('pagehide',()=>{this.stopGuide();this.release();});
  }
  private q<T extends HTMLElement=HTMLElement>(s:string){return this.dialog.querySelector<T>(s)!;}
  get isOpen(){return this.dialog.open;}
  open(piece='opening'){
    if(this.dialog.open)return;
    this.restore=this.pause();this.q<HTMLSelectElement>('#choir-piece').value=['opening','dedication'].includes(piece)?piece:'opening';this.q<HTMLInputElement>('#choir-record-consent').checked=false;this.q<HTMLInputElement>('#choir-consent').checked=false;this.renderPiece();this.dialog.showModal();this.buttons();this.message('你可以先听一遍。是否录音、是否提交，都由你决定。');
    void this.loadLibrary();void this.renderReceipts();
  }
  private async loadLibrary(){
    try{const r=await fetch('/api/choir/status',{cache:'no-store',signal:AbortSignal.timeout(6000)});if(!r.ok)throw new Error();const data=await r.json();if(data.available!==true||typeof data.consentVersion!=='string')throw new Error();this.library=data;this.q('#choir-library-note').textContent=data.localOnly?'当前保存到本机法会音源库，尚未发布到互联网。':'录音将提交到本法会音源库。';}
    catch{this.library=undefined;this.q('#choir-library-note').textContent='当前未连接音源库。可以录音、试听和下载保存，暂不能提交。';}this.buttons();await this.refreshReceipts();
    const mixes=this.library?.mixes??[];this.q('#choir-human-note').textContent=mixes.length?`已有 ${mixes.length} 段真人共诵加入法会。${mixes.some(m=>m.authorIncluded)?'作者的真实录音也在其中。':'作者也可以提交真实录音，一同加入。'}`:'当前领诵为合成声音；真人合声正在收集。作者也可以提交真实录音，一同加入。';
  }
  private renderPiece(){this.stopGuide();this.q('#choir-guide-prompt').textContent='领诵结束后，会提示你开始跟念。';this.q('#choir-script').textContent=liturgy.pieces.find(p=>p.id===this.q<HTMLSelectElement>('#choir-piece').value)?.text??'';}
  private stopGuide(){this.guideGeneration++;this.guide.pause();this.guiding=false;this.guideLoading=false;this.q('#choir-guide').textContent='先听一遍领诵';this.q('#choir-script').classList.remove('is-listening');this.buttons();}
  private async playGuide(){
    if(this.recording||this.saving)return;this.stopGuide();const generation=this.guideGeneration;this.guideLoading=true;this.buttons();this.q('#choir-guide-prompt').textContent='领诵正在准备，请稍候…';
    try{
      const r=await fetch('/voices/ceremony/manifest.json',{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const manifest=await r.json();let src=manifest.entries?.[this.q<HTMLSelectElement>('#choir-piece').value]?.src;
      try{const status=await fetch('/api/choir/status',{cache:'no-store',signal:AbortSignal.timeout(5000)});if(status.ok){const current=await status.json();const duet=current.mixes?.find((m:{piece:string;renderMode?:string})=>m.piece===this.q<HTMLSelectElement>('#choir-piece').value&&m.renderMode==='author-duet');if(duet&&/^\/api\/choir\/mixes\/[a-z]+$/.test(duet.src))src=duet.src;}}catch{}
      if(typeof src!=='string'||(!/^\/voices\/ceremony\/[a-z0-9_-]+\.mp3$/.test(src)&&!/^\/api\/choir\/mixes\/[a-z]+$/.test(src)))throw Error();
      if(generation!==this.guideGeneration||!this.dialog.open)return;
      this.guide.src=src;this.guide.currentTime=0;this.guide.onended=()=>{this.stopGuide();this.q('#choir-guide-prompt').textContent='轮到你了。照着上方台词，完整念一遍；准备好后，勾选录音说明并点击“开始跟念”。';this.q('#choir-record').textContent='轮到我了，开始跟念';};
      this.guide.onerror=()=>{this.stopGuide();this.q('#choir-guide-prompt').textContent='领诵暂未加载，可以重试，也可以直接照着台词跟念。';};
      await this.guide.play();if(generation!==this.guideGeneration)return;this.guiding=true;this.q('#choir-guide').textContent='停止领诵';this.q('#choir-script').classList.add('is-listening');this.q('#choir-guide-prompt').textContent='请听领诵，先熟悉这一段。此时麦克风尚未开启。';
    }catch{if(generation===this.guideGeneration)this.q('#choir-guide-prompt').textContent='领诵暂未开始，请再点一次，或直接照着台词跟念。';}
    finally{if(generation===this.guideGeneration){this.guideLoading=false;this.buttons();}}
  }
  private message(s:string,error=false){this.q('#choir-status').textContent=s;this.q('#choir-status').classList.toggle('error',error);}
  private buttons(){
    this.q<HTMLButtonElement>('#choir-submit').disabled=!this.draft||!this.library||!this.q<HTMLInputElement>('#choir-consent').checked||this.recording||this.saving;
    this.q<HTMLSelectElement>('#choir-piece').disabled=this.recording||this.saving;
    this.q<HTMLInputElement>('#choir-file').disabled=this.recording||this.saving;
    this.q<HTMLButtonElement>('#choir-record').disabled=this.saving||this.guiding||this.guideLoading||(!this.recording&&!this.q<HTMLInputElement>('#choir-record-consent').checked);
    this.q<HTMLButtonElement>('#choir-guide').disabled=this.saving||this.recording;
    this.q<HTMLButtonElement>('#choir-clear').disabled=this.saving;
  }
  private async record(){
    if(this.saving||!this.q<HTMLInputElement>('#choir-record-consent').checked)return;this.stopGuide();if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'){this.message('此浏览器暂不支持直接录音，可以选择已有录音。',true);return;}
    this.clear();const generation=++this.generation;this.message('请允许使用麦克风；只在录音期间开启。');
    this.saving=true;this.buttons();
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:false},video:false});
      if(!this.dialog.open||generation!==this.generation){stream.getTracks().forEach(t=>t.stop());return;}
      this.stream=stream;const mime=['audio/webm;codecs=opus','audio/mp4','audio/ogg;codecs=opus'].find(t=>MediaRecorder.isTypeSupported(t));
      this.recorder=new MediaRecorder(stream,mime?{mimeType:mime,audioBitsPerSecond:96000}:undefined);const chunks:BlobPart[]=[];
      this.recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      this.recorder.onstop=()=>{this.release();if(this.dialog.open&&generation===this.generation)void this.accept(new Blob(chunks,{type:this.recorder?.mimeType??'audio/webm'}));};
      this.recorder.onerror=()=>{this.release();this.message('录音中断，请检查麦克风后再试。',true);};
      this.recording=true;this.elapsed=0;this.q('#choir-clock').hidden=false;this.q('#choir-clock').textContent='正在录音 · 0 秒';this.q('#choir-record').textContent='停止录音，先试听';
      this.recorder.start(500);this.timer=window.setInterval(()=>{this.elapsed++;this.q('#choir-clock').textContent=`正在录音 · ${this.elapsed} 秒`;if(this.elapsed>=180)this.stop();},1000);this.message('请按上方文字完整念一遍。');
    }catch(error){this.release();this.message((error as Error).name==='NotAllowedError'?'麦克风未获允许。仍可选择已有录音，或返回静听。':'麦克风暂不可用，请检查设备或选择已有录音。',true);}
    finally{this.saving=false;this.buttons();}
  }
  private stop(){if(this.recorder?.state==='recording')this.recorder.stop();this.release();}
  private release(){clearInterval(this.timer);this.stream?.getTracks().forEach(t=>t.stop());this.stream=undefined;this.recording=false;this.q('#choir-clock').hidden=true;this.q('#choir-record').textContent='开始跟念，录下这一声';this.buttons();}
  private async accept(file:Blob){
    this.stopGuide();
    const generation=this.generation;this.saving=true;this.buttons();this.message('正在准备试听…');
    try{const result=await prepareChoirWave(file);if(!this.dialog.open||generation!==this.generation)return;this.clearDraft();this.draft=result.blob;this.draftUrl=URL.createObjectURL(result.blob);const preview=this.q<HTMLAudioElement>('#choir-preview');preview.src=this.draftUrl;preview.hidden=false;this.q<HTMLAnchorElement>('#choir-download').href=this.draftUrl;this.q('#choir-draft-actions').hidden=false;this.q<HTMLInputElement>('#choir-consent').checked=false;this.message(`已准备 ${Math.round(result.duration)} 秒录音。请先试听，再决定是否提交。`);}
    catch(error){this.message(friendlyError(error),true);}finally{this.saving=false;this.buttons();}
  }
  private clearDraft(){const audio=this.q<HTMLAudioElement>('#choir-preview');audio.pause();audio.removeAttribute('src');audio.hidden=true;if(this.draftUrl)URL.revokeObjectURL(this.draftUrl);this.draftUrl='';this.draft=undefined;this.draftReceipt=undefined;this.q('#choir-draft-actions').hidden=true;}
  private clear(){this.generation++;this.stop();this.clearDraft();this.q<HTMLInputElement>('#choir-file').value='';this.q<HTMLInputElement>('#choir-consent').checked=false;this.buttons();}
  private async submit(){
    if(!this.draft||!this.library||this.saving||!this.q<HTMLInputElement>('#choir-consent').checked)return;
    this.saving=true;this.buttons();this.message('正在保存你的录音…');
    const receipt=this.draftReceipt??{id:crypto.randomUUID(),token:Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join(''),piece:this.q<HTMLSelectElement>('#choir-piece').value,status:'unconfirmed',createdAt:new Date().toISOString(),durationMs:0};
    if(!this.draftReceipt){this.draftReceipt=receipt;this.receipts.push(receipt);}this.saveReceipts();await this.renderReceipts();
    try{
      const response=await fetch('/api/choir/contributions',{method:'POST',headers:{'Content-Type':'audio/wav','X-Choir-Consent':this.library.consentVersion,'X-Choir-Piece':receipt.piece,'X-Choir-Id':receipt.id,'X-Choir-Token':receipt.token},body:this.draft,signal:AbortSignal.timeout(20000)});
      const result=await response.json();if(!response.ok)throw new Error(result.message??'录音未保存，请重试。');
      Object.assign(receipt,result);const saved=this.saveReceipts();this.clearDraft();this.q<HTMLInputElement>('#choir-consent').checked=false;
      this.message(saved?'录音已保存，正在等待整理。你的声音将成为未来合声的候选音源。':'录音已保存。浏览器未保存凭证，请点击下方“保存凭证”，以便日后查看或撤回。',!saved);
    }catch(error){
      await this.refreshReceipts();
      if(['pending','included'].includes(receipt.status)){this.clearDraft();this.q<HTMLInputElement>('#choir-consent').checked=false;this.message('已确认录音保存成功。感谢你与大众一同诵念。');}
      else this.message(`保存尚未确认，可以重试；同一份录音不会重复收录。${(error as Error).name==='TimeoutError'?'':friendlyError(error)}`,true);
    }finally{this.saving=false;this.buttons();await this.renderReceipts();}
  }
  private saveReceipts(){try{localStorage.setItem(RECEIPTS,JSON.stringify(this.receipts));return true;}catch{return false;}}
  private async refreshReceipts(){
    if(!this.library)return;
    await Promise.all(this.receipts.filter(r=>r.status!=='withdrawn').map(async receipt=>{try{
      const r=await fetch('/api/choir/contributions/'+receipt.id,{headers:{Authorization:'Bearer '+receipt.token},cache:'no-store',signal:AbortSignal.timeout(6000)});
      if(r.ok)Object.assign(receipt,await r.json());
    }catch{}}));this.saveReceipts();await this.renderReceipts();
  }
  private async importReceipt(file:File){
    try{
      if(file.size>16000)throw new Error('请选择下载过的录音凭证。');
      const receipt=JSON.parse(await file.text()) as Receipt;if(!validReceipt(receipt))throw new Error('这不是有效的录音凭证。');
      const r=await fetch('/api/choir/contributions/'+receipt.id,{headers:{Authorization:'Bearer '+receipt.token},signal:AbortSignal.timeout(6000)});const result=await r.json();if(!r.ok)throw new Error(result.message??'暂时无法找回录音。');
      const existing=this.receipts.find(x=>x.id===receipt.id);if(existing)Object.assign(existing,result);else this.receipts.push({...receipt,...result});
      this.saveReceipts();await this.renderReceipts();this.message('已找回录音记录，可以查看状态或撤回。');
    }catch(error){this.message(friendlyError(error),true);}finally{this.q<HTMLInputElement>('#choir-import').value='';}
  }
  private async renderReceipts(){
    const holder=this.q('#choir-receipts');holder.replaceChildren();this.receiptUrls.forEach(url=>URL.revokeObjectURL(url));this.receiptUrls=[];
    for(const receipt of [...this.receipts].reverse()){
      const row=document.createElement('div');row.className='choir-receipt';const title=liturgy.pieces.find(p=>p.id===receipt.piece)?.title??'诵念';
      const text=document.createElement('span');text.textContent=`${title} · ${receipt.status==='withdrawn'?'已撤回':receipt.status==='included'?'已加入合声':receipt.status==='unconfirmed'?'保存待确认':'待整理'}`;row.append(text);
      const tokenFile=new Blob([JSON.stringify(receipt,null,2)],{type:'application/json'});const url=URL.createObjectURL(tokenFile);this.receiptUrls.push(url);const download=document.createElement('a');download.textContent='保存凭证';download.href=url;download.download='我的合声录音凭证.json';row.append(download);
      if(receipt.status!=='withdrawn'){
        const button=document.createElement('button');button.textContent='撤回录音';button.onclick=async()=>{button.disabled=true;try{const r=await fetch('/api/choir/contributions/'+receipt.id,{method:'DELETE',headers:{Authorization:'Bearer '+receipt.token},signal:AbortSignal.timeout(6000)});const result=await r.json();if(!r.ok)throw new Error(result.message);receipt.status='withdrawn';this.saveReceipts();await this.renderReceipts();this.message('录音已撤回并从音源库移除。');}catch(error){this.message(friendlyError(error),true);button.disabled=false;}};row.append(button);
      }
      holder.append(row);
    }
  }
  close(){if(this.saving&&this.draft){this.message('正在保存，请稍候。');return;}this.generation++;this.stopGuide();this.stop();this.clearDraft();this.dialog.close();this.receiptUrls.forEach(url=>URL.revokeObjectURL(url));this.receiptUrls=[];this.restore();}
}
