import type {World} from '../../../packages/scene-runtime/world.ts';
import {placeSpeech,type Rect,type Point} from './speech-placement.ts';

// Ink and translucent tint follow the actual clothing, with enough contrast over clouds.
const palettes:Record<string,[string,string,string]>={
 shakyamuni:['#70460e','255 224 156','#bc8a36'],guanyin:['#715433','255 245 219','#c7ae72'],
 ksitigarbha:['#163e53','149 210 229','#41859e'],manjushri:['#285d46','181 226 192','#609b78'],
 samantabhadra:['#802c39','244 191 193','#b65763'],maitreya:['#38604f','196 235 218','#73a38d'],
 akasagarbha:['#613b83','217 198 242','#9871b4'],maya:['#7b5940','253 227 199','#c59e76'],
 elder:['#395b35','202 226 173','#7c9d62'],brahmin:['#67477d','225 204 242','#a286b6'],
 guangmu:['#7b3540','240 199 194','#b76d6e'],yuedili:['#663a57','229 199 221','#ac7b9d'],
 'lion-buddha':['#7b3425','247 206 169','#bc7c48'],'flower-buddha':['#855164','248 218 229','#c292a2'],
 'buddha-4':['#7d4654','246 209 219','#bd8797'],arhat:['#704521','235 207 165','#a78149'],
 'king-sarvajna':['#28515b','194 226 225','#729b9e'],'vow-king':['#78363b','235 195 194','#b17a65'],
 'guangmu-child':['#705136','248 231 201','#bd9c71'],wudu:['#28514e','187 221 211','#69958a']
};
export function characterPalette(element:HTMLElement,id:string){
 const [ink,tint,edge]=palettes[id]??['#594b34','241 226 190','#a68b5e'];
 element.style.setProperty('--character-ink',ink);element.style.setProperty('--character-tint',tint);element.style.setProperty('--character-edge',edge);
}

function insideHalo(halo:{x:number;y:number;rx:number;ry:number},size:{width:number;height:number},bounds:Rect,face:Rect,obstacles:Rect[],previous?:Point){
 const {width:w,height:h}=size,pad=3;
 const overlap=(p:Point,r:Rect)=>p.x<r.left+r.width+pad&&p.x+w>r.left-pad&&p.y<r.top+r.height+pad&&p.y+h>r.top-pad;
 const valid=(p:Point)=>p.x>=bounds.left&&p.y>=bounds.top&&p.x+w<=bounds.left+bounds.width&&p.y+h<=bounds.top+bounds.height&&
  [p.x,p.x+w].every(x=>[p.y,p.y+h].every(y=>((x-halo.x)/halo.rx)**2+((y-halo.y)/halo.ry)**2<.96))&&![face,...obstacles].some(r=>overlap(p,r));
 const xs=[face.left+face.width+pad+1,face.left-w-pad-1,halo.x-w/2,halo.x+halo.rx*.55-w/2,halo.x-halo.rx*.55-w/2];
 const ys=[halo.y-h/2,Math.max(bounds.top,halo.y-h/2),face.top-h-pad-1,face.top+face.height+pad+1,halo.y-h/2-halo.ry*.2,halo.y-h/2+halo.ry*.2];
 const candidates=xs.flatMap(x=>ys.map(y=>({x,y}))).filter(valid);
 const score=(p:Point)=>Math.hypot((p.x+w/2-halo.x)*.4,p.y+h/2-halo.y)+(p.x+w<halo.x?3:0)+(p.x<halo.x&&p.x+w>halo.x?halo.ry*.35:0);
 candidates.sort((a,b)=>score(a)-score(b));
 if(previous&&valid(previous)&&(!candidates.length||score(previous)<score(candidates[0])+12))return previous;
 return candidates[0]??null;
}

/** Screen labels stay beside visible named figures, never over a face or the reading UI. */
export class CharacterLabels{
 // Cache type measurements across camera movement. Trying the different
 // writing directions should not force a DOM layout for every frame.
 private dimensions=new Map<string,{width:number;height:number}>();
 private fontSizes=new Map<string,number>();
 private viewport='';
 private root=document.createElement('div');private labels=new Map<string,HTMLElement>();private previous=new Map<string,Point>();
 constructor(parent:HTMLElement,private names:Record<string,string>){this.root.id='character-labels';this.root.setAttribute('aria-label','场景人物');parent.append(this.root);}
 update(world:World,bounds:Rect,obstacles:Rect[]){
  const viewport=[world.width,world.height,devicePixelRatio,document.fonts.status].join('/');
  if(viewport!==this.viewport){this.viewport=viewport;this.dimensions.clear();this.fontSizes.clear();}
  for(const [id,el] of this.labels)if(!world.actors.has(id)){el.remove();this.labels.delete(id);this.previous.delete(id);}
  const faces=[...world.actors.keys()].flatMap(id=>{const rect=world.speakerFace(id);return rect?[{id,rect}]:[];});
  const order=[...world.actors.keys()].sort((a,b)=>this.priority(a,world)-this.priority(b,world));
  const anchors=new Map(order.map(id=>[id,world.speakerPoint(id)]));
  const occupied=[...obstacles];
  for(const id of order){
   let el=this.labels.get(id);if(!el){el=document.createElement('span');el.className='character-name'+(id==='shakyamuni'?' character-name-buddha':'')+((this.names[id]?.length??0)>8?' character-name-long':'');el.dataset.character=id;el.textContent=this.names[id]??id;characterPalette(el,id);this.root.append(el);this.labels.set(id,el);}
   const anchor=anchors.get(id),face=faces.find(f=>f.id===id)?.rect;
   el.hidden=!anchor||!face||bounds.height<30||anchor.x<0||anchor.x>world.width||anchor.y<0||anchor.y>world.height;if(el.hidden||!anchor||!face)continue;
   const halo=world.haloBounds(id),name=this.names[id]??id;
   el.classList.toggle('is-halo-name',!!halo);
   if(halo){
    const coreFace=(point:Point,rect:Rect)=>({left:point.x-rect.width*.22,top:point.y-rect.height*.22,width:rect.width*.44,height:rect.height*.44});
    const protectedFace=coreFace(anchor,face);
    const otherFaces=faces.filter(f=>f.id!==id).map(f=>coreFace(anchors.get(f.id)??{x:f.rect.left+f.rect.width/2,y:f.rect.top+f.rect.height/2},f.rect));
    const obstacles=[...otherFaces,...occupied];
    let maximum=this.fontSizes.get(id);
    if(maximum===undefined){el.style.fontSize='';maximum=parseFloat(getComputedStyle(el).fontSize);this.fontSizes.set(id,maximum);}
    const minimum=id==='shakyamuni'?22:halo.rx<55?12:15;
    const apply=(font:number,horizontal:boolean,text:string)=>{
     el.style.fontSize=font+'px';
     el.classList.toggle('halo-name-horizontal',horizontal);
     if(el.textContent!==text)el.textContent=text;
    };
    let card:Point|null=null;
    for(let font=maximum;font>=minimum&&!card;font--){
     for(const mode of ['vertical','horizontal','stacked']){
      if(mode==='stacked'&&!name.endsWith('菩萨'))continue;
      const text=mode==='stacked'?name.slice(0,-2)+'\n菩萨':name;
      const key=id+'-'+font+'-'+mode;
      let size=this.dimensions.get(key);
      if(!size){
       apply(font,mode!=='vertical',text);
       size={width:el.offsetWidth,height:el.offsetHeight};if(size.width&&size.height)this.dimensions.set(key,size);
      }
      card=insideHalo(halo,size,bounds,protectedFace,obstacles,this.previous.get(id));
      if(card){
       apply(font,mode!=='vertical',text);
       occupied.push({left:card.x,top:card.y,...size});break;
      }
     }
    }
    el.hidden=!card;if(!card)continue;
    el.style.transform=`translate3d(${card.x}px,${card.y}px,0)`;el.classList.toggle('is-speaking',id===world.state?.speakerId);this.previous.set(id,card);
    continue;
   }
   // Tiny distant faces still get readable type; names themselves do not shrink with depth.
   el.classList.remove('halo-name-horizontal');el.style.fontSize='';
   if(el.textContent!==name)el.textContent=name;
   let size=this.dimensions.get(id);
   if(!size){size={width:el.offsetWidth,height:el.offsetHeight};if(size.width&&size.height)this.dimensions.set(id,size);}
   // A name must remain local to its figure; a free corner elsewhere is misleading.
   const reach=world.width<600?28:44;
   const left=Math.max(bounds.left,face.left-size.width-reach),top=Math.max(bounds.top,face.top-size.height-reach);
   const right=Math.min(bounds.left+bounds.width,face.left+face.width+size.width+reach),bottom=Math.min(bounds.top+bounds.height,face.top+face.height+size.height+reach);
   const localBounds={left,top,width:Math.max(0,right-left),height:Math.max(0,bottom-top)};
   const near=[{x:anchor.x-size.width/2,y:face.top+face.height+6},{x:face.left+face.width+6,y:anchor.y-size.height/2},{x:face.left-size.width-6,y:anchor.y-size.height/2},{x:anchor.x-size.width/2,y:face.top-size.height-6}];
   const close=near.find(p=>p.x>=bounds.left&&p.y>=bounds.top&&p.x+size.width<=bounds.left+bounds.width&&p.y+size.height<=bounds.top+bounds.height&&![...faces.map(f=>f.rect),...occupied].some(r=>p.x<r.left+r.width+3&&p.x+size.width>r.left-3&&p.y<r.top+r.height+3&&p.y+size.height>r.top-3));
   const placement=close?{card:close}:placeSpeech({x:anchor.x,y:face.top+face.height*.8},size,localBounds,face,[...faces.filter(f=>f.id!==id).map(f=>f.rect),...occupied],this.previous.get(id));
   el.hidden=!placement;if(!placement)continue;
   const {card}=placement;el.style.transform=`translate3d(${card.x}px,${card.y}px,0)`;el.classList.toggle('is-speaking',id===world.state?.speakerId);this.previous.set(id,card);
   occupied.push({left:card.x,top:card.y,width:size.width,height:size.height});
  }
 }
 private priority(id:string,world:World){return id===world.state?.speakerId?0:id==='shakyamuni'?1:2;}
}
