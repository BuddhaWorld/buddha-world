import * as T from 'three';
import {listenerPosition} from '../dialogue-runtime/presence.ts';
import {courtHeight,courtWalkable} from './court-layout.ts';
import {storyGroundHeight} from './story-ground.ts';

/** Grounded, deliberately bounded paths: never walk into painted scenery. */
export class FirstPerson{
  enabled=false;seated=false;private arriving=false;private yaw=0;private pitch=.25;private keys=new Set<string>();private dragging=false;private last=[0,0];private environment='heaven';private travel?:{from:T.Vector3;to:T.Vector3;time:number;duration:number};
  private abort=new AbortController();private pointer?:number;private seatX=listenerPosition(0)[0];private seatZ=listenerPosition(0)[2];private gaze?:T.Vector3;
  constructor(private camera:T.PerspectiveCamera,private canvas:HTMLCanvasElement){
    const signal=this.abort.signal;
    canvas.addEventListener('pointerdown',e=>{if(!this.enabled||e.button!==0)return;this.gaze=undefined;this.dragging=true;this.pointer=e.pointerId;this.last=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);},{signal});
    canvas.addEventListener('pointermove',e=>{if(!this.enabled||this.blocked())return;const locked=document.pointerLockElement===canvas;if(!this.dragging&&!locked)return;const dx=locked?e.movementX:e.clientX-this.last[0],dy=locked?e.movementY:e.clientY-this.last[1];this.last=[e.clientX,e.clientY];if(dx||dy)this.gaze=undefined;this.yaw-=dx*.0026;this.pitch=T.MathUtils.clamp(this.pitch-dy*.0026,-1.25,1.3);},{signal});
    const release=()=>{this.dragging=false;this.pointer=undefined;};canvas.addEventListener('pointerup',release,{signal});canvas.addEventListener('pointercancel',release,{signal});
    document.addEventListener('keydown',e=>{if(!this.enabled||this.blocked()||!['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))return;e.preventDefault();this.keys.add(e.code);},{signal});
    document.addEventListener('keyup',e=>this.keys.delete(e.code),{signal});
    addEventListener('blur',()=>this.clear(),{signal});document.addEventListener('visibilitychange',()=>{if(document.hidden)this.clear();},{signal});
  }
  private blocked(){return !!document.querySelector('dialog[open]')||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName??'');}
  clear(){this.keys.clear();this.dragging=false;}
  enable(active:boolean){this.enabled=active;this.clear();this.travel=undefined;this.gaze=undefined;if(!active&&document.pointerLockElement===this.canvas)document.exitPointerLock();this.camera.clearViewOffset();this.camera.fov=active?62:43;this.camera.near=active?.08:.2;this.camera.updateProjectionMatrix();}
  resize(){
    if(!this.enabled)return;
    const ratio=this.camera.aspect;
    const narrow=1-T.MathUtils.smoothstep(ratio,.5,1.22);
    const short=(1-narrow)*(1-T.MathUtils.smoothstep(this.canvas.clientHeight,680,890));
    this.camera.fov=this.environment==='heaven'?T.MathUtils.lerp(76,106,narrow)+short*8:['home','temple'].includes(this.environment)?62+24*narrow:62;
    // Leave the court above the reading panel on portrait and short screens.
    const offset=T.MathUtils.lerp(.047,.094,narrow)+.042*short;
    if(this.environment==='heaven'&&offset>0)this.camera.setViewOffset(ratio,1,0,offset,ratio,1);
    else this.camera.clearViewOffset();
  }
  enter(environment:string,keepSeat=false){
    this.environment=environment;this.travel=undefined;this.gaze=undefined;this.clear();this.seated=keepSeat&&environment==='heaven';this.arriving=environment==='heaven'&&!keepSeat;this.resize();
    const sea=environment==='sea',hell=environment==='hell';
    this.camera.position.set(this.seated?this.seatX:0,sea?7:this.seated?1.04:1.65,environment==='heaven'?this.seated?this.seatZ:25.75:hell?17:['home','temple'].includes(environment)?11:18);
    if(environment==='heaven')this.camera.position.y+=courtHeight(this.camera.position.x,this.camera.position.z);
    const target=new T.Vector3(0,environment==='heaven'?8.3:sea?2:3,environment==='heaven'?-18:sea?-35:-5);
    this.camera.lookAt(target);const e=new T.Euler().setFromQuaternion(this.camera.quaternion,'YXZ');this.yaw=e.y;this.pitch=e.x;
  }
  sit(reduced=false){
    const returning=this.environment==='heaven'&&!this.seated;
    this.clear();this.seated=true;const target=this.environment==='heaven'?new T.Vector3(this.seatX,courtHeight(this.seatX,this.seatZ)+1.04,this.seatZ):this.camera.position.clone().setY(this.floor(this.camera.position.x,this.camera.position.z)+1.04);
    if(reduced){this.camera.position.copy(target);this.travel=undefined;}
    else this.travel={from:this.camera.position.clone(),to:target,time:0,duration:4};
    if(returning)this.lookToward(new T.Vector3(0,8.3,-18),reduced);
  }
  get arrivalMist(){return this.enabled&&this.arriving?1-T.MathUtils.smoothstep(this.seatingProgress,0,.98):0;}
  get seatingProgress(){return !this.seated?0:this.travel&&this.travel.duration?Math.min(1,this.travel.time/this.travel.duration):1;}
  setSeat(x:number,z:number){if(this.seatX===x&&this.seatZ===z)return;this.seatX=x;this.seatZ=z;if(this.enabled&&this.seated&&this.environment==='heaven')this.sit();}
  stand(){this.arriving=false;this.seated=false;this.travel=undefined;this.camera.position.y=this.floor(this.camera.position.x,this.camera.position.z)+1.65;}
  lookAt(point:T.Vector3){this.gaze=undefined;this.camera.lookAt(point);const e=new T.Euler().setFromQuaternion(this.camera.quaternion,'YXZ');this.yaw=e.y;this.pitch=e.x;}
  /** Turn from the listener's current seat; manual dragging or walking takes over. */
  lookToward(point:T.Vector3,immediate=false){if(immediate)this.lookAt(point);else this.gaze=point.clone();}
  async lock(){if(this.enabled&&!this.blocked()){try{await this.canvas.requestPointerLock();}catch{ /* Drag-to-look remains available. */ }}}
  private floor(x:number,z:number){
    return this.environment==='heaven'?courtHeight(x,z):storyGroundHeight(this.environment,x,z);
  }
  private allowed(x:number,z:number){
    if(this.environment==='heaven')return courtWalkable(x,z);
    if(this.environment==='home')return Math.abs(x)<10.8&&z> -7.2&&z<13;
    if(this.environment==='temple')return Math.abs(x)<9.8&&z> -5.8&&z<14;
    if(this.environment==='hell')return Math.abs(x)<9&&z>7&&z<24;
    if(this.environment==='sea')return (x/21)**2+((z-12)/28)**2<.94;
    if(Math.abs(x)>29||z< -29||z>32)return false;
    for(const [tx,tz,r]of[[13,-18,1.6],[-17,-19,1.5],[25,-35,1.7],[-28,-40,1.9]])if(Math.hypot(x-tx,z-tz)<r)return false;
    return true;
  }
  move(direction:string,distance=.4){
    if(!this.enabled||this.blocked())return;this.gaze=undefined;this.arriving=false;if(this.seated)this.stand();
    const angle=this.yaw+(direction==='back'?Math.PI:direction==='left'?Math.PI/2:direction==='right'?-Math.PI/2:0),dx=-Math.sin(angle)*distance,dz=-Math.cos(angle)*distance,p=this.camera.position;
    if(this.allowed(p.x+dx,p.z))p.x+=dx;if(this.allowed(p.x,p.z+dz))p.z+=dz;
    const eye=this.floor(p.x,p.z)+1.65;
    p.y=this.environment==='heaven'?eye:T.MathUtils.lerp(p.y,eye,.35);
  }
  tick(dt:number){
    if(!this.enabled)return;if(this.blocked())this.clear();
    if(this.travel){const t=this.travel;t.time+=dt;const a=t.duration?Math.min(1,t.time/t.duration):1,s=a*a*(3-2*a);this.camera.position.lerpVectors(t.from,t.to,s);
      const p=this.camera.position;
      if(this.environment==='heaven')p.y=Math.max(p.y,courtHeight(p.x,p.z)+1.04);
      if(a===1)this.travel=undefined;
    }
    else{
      const f=Number(this.keys.has('KeyW')||this.keys.has('ArrowUp'))-Number(this.keys.has('KeyS')||this.keys.has('ArrowDown'));
      const r=Number(this.keys.has('KeyD')||this.keys.has('ArrowRight'))-Number(this.keys.has('KeyA')||this.keys.has('ArrowLeft'));const speed=dt*2.6/(f&&r?Math.SQRT2:1);
      if(f)this.move(f>0?'forward':'back',speed);if(r)this.move(r>0?'right':'left',speed);
    }
    if(this.gaze){
      const d=this.gaze.clone().sub(this.camera.position),yaw=Math.atan2(-d.x,-d.z),pitch=Math.atan2(d.y,Math.hypot(d.x,d.z));
      const delta=T.MathUtils.euclideanModulo(yaw-this.yaw+Math.PI,Math.PI*2)-Math.PI,alpha=1-Math.exp(-dt*4.5);
      this.yaw+=delta*alpha;this.pitch=T.MathUtils.lerp(this.pitch,T.MathUtils.clamp(pitch,-1.25,1.3),alpha);
      if(!this.travel&&Math.abs(delta)<.001&&Math.abs(this.pitch-pitch)<.001)this.gaze=undefined;
    }
    this.camera.quaternion.setFromEuler(new T.Euler(this.pitch,this.yaw,0,'YXZ'));
  }
  dispose(){this.enable(false);this.abort.abort();}
}
