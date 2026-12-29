import * as T from 'three';

interface Route {
  aim: [number, number, number];
  height: [number, number, number];
  radius: number;
  turn: number;
  fov: number;
}

// Altitude limits keep the camera below the actual rafters in the two interiors.
// The garden, palace and open sea can be circled continuously.
const routes: Record<string, Route> = {
  heaven:    {aim:[0,15,-6],  height:[19,44,114], radius:88, turn:Infinity, fov:56},
  courtyard: {aim:[0,1.6,-2], height:[6,13,29],   radius:21, turn:Infinity, fov:56},
  temple:    {aim:[0,2,-3],   height:[3.5,7,8.5], radius:13, turn:.60, fov:63},
  home:      {aim:[0,1.5,-2], height:[3,6,7],     radius:11, turn:.62, fov:62},
  sea:       {aim:[0,5,-12], height:[14,32,95], radius:52, turn:Infinity, fov:58},
};
const channel:Route={
  aim:[0,3.2,-46],height:[3.8,7.4,23],radius:18,turn:Infinity,fov:64,
};

const {clamp,lerp,smoothstep}=T.MathUtils;

export class AerialView {
  private route?:Route;
  private origin?:T.PerspectiveCamera;
  private yaw=0;
  private height=0;
  private zoom=1;
  private shift=0;
  private progress=0;
  private descending=false;
  private recenter=false;
  private position=new T.Vector3();
  private look=new T.Vector3();
  private orientation=new T.Quaternion();
  private pose=new T.Matrix4();

  get active(){return !!this.origin;}
  get settled(){return this.active && this.progress===1;}
  get blend(){return smoothstep(this.progress,0,1);}
  get close(){return this.route===channel;}
  toggleChannel(){
    if(!this.settled||this.descending||!(this.close||this.route===routes.sea))return;
    this.route=this.close?routes.sea:channel;
    this.height=this.route.height[1];
    this.zoom=1;this.yaw=0;
  }
  supports(environment:string){return Object.hasOwn(routes,environment);}

  start(camera:T.PerspectiveCamera,environment:string){
    if(this.active||!this.supports(environment))return;
    this.route=routes[environment];
    this.origin=camera.clone();
    this.progress=this.yaw=this.shift=0;
    this.height=this.route.height[1];
    this.zoom=1;
    this.descending=false;
  }
  orbit(turn:number,lift:number){
    if(!this.route||this.descending||this.recenter)return;
    const {turn:limit,height:[low,,high]}=this.route;
    this.yaw=clamp(this.yaw+turn,-limit,limit);
    this.height=clamp(this.height+lift*(high-low),low,high);
  }
  scale(factor:number){
    if(!this.descending&&!this.recenter)this.zoom=clamp(this.zoom*factor,.64,this.route?.turn===Infinity&&!this.close?1.55:1.04);
  }
  land(){
    if(!this.active)return;
    if(this.settled){
      this.yaw=0;
      this.recenter=true;
    }else this.descending=true;
  }
  stop(camera:T.PerspectiveCamera){
    if(!this.origin)return;
    const aspect=camera.aspect;
    camera.copy(this.origin,false);
    camera.aspect=aspect;
    camera.updateProjectionMatrix();
    this.route=this.origin=undefined;
    this.recenter=false;
    this.descending=false;
    this.progress=0;
  }
  update(camera:T.PerspectiveCamera,dt:number,reduced:boolean){
    if(this.recenter&&this.close)this.toggleChannel();
    const origin=this.origin,route=this.route;
    if(!origin||!route)return;
    const takingOff=this.progress<1&&!this.descending;
    const step=reduced?1:dt/(this.descending?.78:1.25);
    this.progress=clamp(this.progress+(this.descending?-step:step),0,1);
    if(!this.progress&&this.descending){this.stop(camera);return;}
    const k=this.blend;
    const portrait=1-smoothstep(camera.aspect,.48,1.18);
    const exterior=route.turn===Infinity;
    const inSea=this.close||route===routes.sea;
    const target=this.look.fromArray(route.aim);
    let radius=route.radius*this.zoom*(1+(exterior?.28:0)*portrait);
    if(inSea){
      this.shift=T.MathUtils.damp(this.shift,this.close?1:0,6,dt);
      if(reduced||Math.abs(this.shift-Number(this.close))<.0001)this.shift=Number(this.close);
      target.fromArray(routes.sea.aim).lerp(this.position.fromArray(channel.aim),this.shift);
      radius=lerp(routes.sea.radius*(1+.28*portrait),channel.radius*(1+.34*portrait),this.shift)*this.zoom;
    }
    if(route===routes.heaven)radius=Math.max(radius,55+18*smoothstep(-Math.cos(this.yaw),.37,.89));
    const pos=this.position.set(target.x+radius*Math.sin(this.yaw),this.height,target.z+radius*Math.cos(this.yaw));
    this.orientation.setFromRotationMatrix(this.pose.lookAt(pos,target,camera.up));
    const a=reduced||k<1||this.descending?1:1-Math.exp(-dt*8);
    if(this.recenter){
      if(reduced||camera.position.distanceToSquared(pos)<.05)this.descending=true;
    }
    if(takingOff||k<1){
      camera.position.lerpVectors(origin.position,pos,k);
      camera.quaternion.slerpQuaternions(origin.quaternion,this.orientation,k);
    }else{
      // Orbit in an arc, including the trip back from behind the hall.
      const eye=camera.position;
      if(exterior&&!reduced&&this.progress===1&&eye.distanceToSquared(pos)>.001){
        const x=eye.x-target.x,z=eye.z-target.z;
        const delta=T.MathUtils.euclideanModulo(Math.atan2(x,z)-this.yaw+Math.PI,2*Math.PI)-Math.PI;
        const angle=this.yaw+delta*(1-a);
        const r=lerp(Math.hypot(x,z),radius,a);
        eye.set(target.x+r*Math.sin(angle),lerp(eye.y,pos.y,a),target.z+r*Math.cos(angle));
        camera.lookAt(target);
      }else{
        if(eye.distanceToSquared(pos)<.00001)eye.copy(pos);else eye.lerp(pos,a);
        if(camera.quaternion.angleTo(this.orientation)<.0001)camera.quaternion.copy(this.orientation);
        else camera.quaternion.slerp(this.orientation,a);
      }
    }
    // Ease out the seated framing offset along with the lens during takeoff.
    const v=origin.view;
    if(v?.enabled&&k<1)camera.setViewOffset(camera.aspect,1,0,(1-k)*v.offsetY,camera.aspect,1);
    else if(camera.view?.enabled)camera.clearViewOffset();
    const fov=lerp(origin.fov,(inSea?lerp(routes.sea.fov,channel.fov,this.shift):route.fov)+portrait*(exterior?23:26),k);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  }
}
