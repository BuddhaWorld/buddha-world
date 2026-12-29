import type {World} from '../../../packages/scene-runtime/world.ts';
import type {PresenceSnapshot,Listener} from '../../../packages/dialogue-runtime/presence.ts';
const IDENTIFIER='buddha-world:listener-identity:v1';
export class ListenerPresence{
 private namesKey='';private layoutKey='';private id='';private session=crypto.randomUUID();private proof=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');private timer=0;private active=false;private busy=false;private generation=0;private lastGood=0;private connectionNote='';private environment='';private localOnly=true;private members:Listener[]=[];private labels:HTMLElement;private button:HTMLButtonElement;private dialog:HTMLDialogElement;
 constructor(private world:World,host:HTMLElement,private listening:()=>boolean){
  this.id=crypto.randomUUID();try{const saved=JSON.parse(localStorage.getItem(IDENTIFIER)??'null');if(saved&&/^[a-f0-9-]{36}$/.test(saved.id)&&/^[a-f0-9]{64}$/.test(saved.proof)){this.id=saved.id;this.proof=saved.proof;}localStorage.setItem(IDENTIFIER,JSON.stringify({id:this.id,proof:this.proof}));}catch{}
  this.button=document.createElement('button');this.button.id='ceremony-people';this.button.textContent='同听道友';host.querySelector('.ceremony-top')!.append(this.button);
  this.labels=document.createElement('div');this.labels.className='listener-labels';this.labels.setAttribute('aria-hidden','true');host.append(this.labels);
  this.dialog=document.createElement('dialog');this.dialog.className='choir-dialog presence-dialog';this.dialog.setAttribute('aria-labelledby','presence-title');this.dialog.innerHTML='<div class="panel-header"><h2 id="presence-title">同听道友</h2><button id="presence-close" aria-label="关闭同听道友名单">×</button></div><p class="choir-lead">天涯各处，同赴一席。</p><p class="choir-note" id="presence-note">入席后，会为你点亮一个座席。</p><p class="choir-note">名单仅显示已连接的同听道友。临时编号和座席相互对应，大家可以按自己的进度听经。</p><button id="presence-observe">看看同听道友</button><ol id="presence-list"></ol>';document.body.append(this.dialog);
  this.button.onclick=()=>{this.render(this.localOnly);this.dialog.showModal();};this.dialog.querySelector<HTMLButtonElement>('#presence-close')!.onclick=()=>this.dialog.close();
  this.dialog.querySelector<HTMLButtonElement>('#presence-observe')!.onclick=()=>{this.dialog.close();const first=this.world.audienceStats().members[0];if(first)this.world.lookAtListener(first.id);};
  addEventListener('pagehide',()=>this.stop());document.addEventListener('visibilitychange',()=>{if(!document.hidden&&this.active)void this.poll();});
 }
 private payload(){return {id:this.id,session:this.session,proof:this.proof,state:this.listening()?'listening':'paused'};}
 start(){if(this.active)return;this.active=true;this.labels.hidden=false;this.generation++;this.render(this.localOnly);void this.poll();this.timer=window.setInterval(()=>void this.poll(),5000);}
 private async poll(){
  if(!this.active||this.busy)return;this.busy=true;const generation=this.generation;
  try{
   const r=await fetch('/api/choir/presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(this.payload()),signal:AbortSignal.timeout(4500)});const data=await r.json() as PresenceSnapshot&{message?:string};if(!r.ok||!Array.isArray(data.people))throw Error(data.message??'暂时无法连接同听道友。');if(!this.active||generation!==this.generation)return;
   this.connectionNote='';this.lastGood=Date.now();this.members=data.people.filter(p=>Number.isSafeInteger(p.seat)&&p.seat>=0&&/^听法人·\d{6,}$/.test(p.label)).map(p=>({...p,label:p.label.replace(/^听法人·/,'同听道友·')}));this.world.setListeners(this.members,this.id);this.render(data.localOnly);
  }catch(error){
   if(!this.active||generation!==this.generation)return;
   this.connectionNote=(/[\u4e00-\u9fff]/.test((error as Error).message)?(error as Error).message:'暂时无法连接同听道友。')+' 听经可以继续。';
   if(Date.now()-this.lastGood>10000){this.members=[];this.world.setListeners([],this.id);}
   this.render(this.localOnly);
  }
  finally{this.busy=false;}
 }
 private render(localOnly:boolean){
  this.localOnly=localOnly;
  this.button.title=this.connectionNote;
  this.button.classList.toggle('reconnecting',!!this.connectionNote);
  const self=this.members.find(p=>p.id===this.id);
  this.dialog.querySelector('#presence-note')!.textContent=this.connectionNote||(this.active?
   `${self?'你是'+self.label+'。 ':''}${localOnly?'本机预览，':''}当前在线 ${this.members.length} 人。${this.members.length>200?' 名单先列前 200 位。':''}`:'入席后，会为你点亮一个座席。');
  const audience=this.world.audienceStats(),shown=new Set(audience.members.filter(p=>!p.companion).map(p=>p.id));
  const list=this.dialog.querySelector('#presence-list')!;list.replaceChildren();
  for(const member of this.members.slice(0,200)){const row=document.createElement('li');row.textContent=`${member.label}${member.id===this.id?'（你）':''} · 第 ${member.seat+1} 席 · ${member.state==='listening'?'正在听法':'暂歇'}`;list.append(row);if(member.id!==this.id){const button=document.createElement('button');button.textContent='望向座席';button.disabled=!shown.has(member.id);if(button.disabled)button.textContent='画面暂未展示';button.onclick=()=>{this.dialog.close();this.world.lookAtListener(member.id);};row.append(button);}}
  const names=audience.members.map(p=>p.id+':'+p.label).join('|');
  if(this.namesKey===names)return;
  this.namesKey=names;
  const nodes=audience.members.map(member=>{
   const label=document.createElement('span');
   label.className='listener-label';label.hidden=true;
   label.dataset.listener=member.id;label.dataset.companion=String(member.companion);
   label.textContent=member.label;
   return label;
  });
  this.labels.replaceChildren(...nodes);this.layoutKey='';
  this.positionLabels();
 }
 private positionLabels(){
  if(!this.active)return;
  // Read layout once, before moving any labels. The subtitle panel changes
  // height between verses, even while the camera is stationary.
  const bounds=document.querySelector('#app[data-ceremony-phase="scripture"] .dialogue, .ceremony-caption:not([hidden])')?.getBoundingClientRect();
  const points=this.world.listenerPoints();
  const key=[innerWidth,innerHeight,bounds?.top,...points.map(({point})=>point?Math.round(point.x)+','+Math.round(point.y):'')].join('|');
  if(key===this.layoutKey)return;
  this.layoutKey=key;
  const compact=innerWidth<=800||innerHeight<=580;
  const height=compact?17:20;
  const placed:{left:number;top:number;right:number}[]=[];
  const candidates=points.map(({point,companion},index)=>({point,companion,node:this.labels.children[index] as HTMLElement}))
   .sort((a,b)=>Number(a.companion)-Number(b.companion)||(b.point?.y??0)-(a.point?.y??0));
  for(const {point,companion,node} of candidates){
   if(!node)continue;
   node.hidden=true;
   if(!point)continue;
   const x=Math.round(point.x),y=Math.round(point.y);
   if(x<5||x>innerWidth-5||y>innerHeight||y<(innerHeight<=580?60:135))continue;
   if(bounds&&bounds.height&&x>=bounds.left&&x<=bounds.right&&y>=bounds.top)continue;
   const width=(compact?78:94)+(companion?0:14);
   // Bias towards the outside of the aisle to keep the rows behind visible.
   const inset=compact?8:10;
   const offset=x<innerWidth/2?width-inset:inset;
   const left=Math.max(4,Math.min(x-offset,innerWidth-width-4)),right=left+width;
   let top=y-height-4;
   // Scan from the bottom up so a displaced name never overlaps a prior one.
   for(const box of placed){
    if(left<box.right+3&&right>box.left-3&&top<box.top+height+2&&top+height+2>box.top)top=box.top-height-2;
   }
   if(y-top-height>62||top<(innerHeight<=580?50:118))continue;
   node.style.transform='translate('+left+'px,'+top+'px)';
   node.style.width=width+'px';node.style.height=height+'px';
   node.style.setProperty('--tip',(x-left-1)+'px');node.style.setProperty('--stem',(y-top-height)+'px');
   node.hidden=false;placed.push({left,top,right});placed.sort((a,b)=>b.top-a.top);
  }
 }
 update(){
  if(this.environment!==this.world.current?.id){this.environment=this.world.current?.id??'';if(this.active)this.render(this.localOnly);}
  this.positionLabels();
 }
 stop(){if(!this.active)return;const body=JSON.stringify(this.payload());this.active=false;this.labels.hidden=true;this.generation++;clearInterval(this.timer);this.members=[];this.labels.replaceChildren();this.namesKey='';this.world.setListeners([],this.id);this.connectionNote='';this.button.title='';this.button.classList.remove('reconnecting');this.dialog.close();this.dialog.querySelector('#presence-list')!.replaceChildren();this.dialog.querySelector('#presence-note')!.textContent='入席后，会为你点亮一个座席。';
  if(!navigator.sendBeacon('/api/choir/presence/leave',new Blob([body],{type:'application/json'})))void fetch('/api/choir/presence/leave',{method:'POST',headers:{'Content-Type':'application/json'},body,keepalive:true}).catch(()=>{});
 }
 getState(){return {active:this.active,connected:this.members.length>0,count:this.members.length,self:this.members.find(m=>m.id===this.id),members:this.members};}
}
