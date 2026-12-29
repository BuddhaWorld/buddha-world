import * as T from 'three';
import {sceneTexture} from './texture-resources.ts';
import type {EmanationPhase} from '../dialogue-runtime/scene-presentation.ts';

/** A finite visual suggestion of innumerable emanations; never an asserted count. */
export class Emanations {
  root=new T.Group();
  private phase:EmanationPhase='none';private start=0;private now=0;
  private bodies:T.InstancedMesh;private halos:T.InstancedMesh;
  private pose=new T.Object3D();private target=new T.Vector3();
  private locations=Array.from({length:48},(_,i)=>{
    const row=Math.floor(i/12),column=i%12,angle=(column/11-.5)*2.5;
    return new T.Vector3(Math.sin(angle)*(42+row*18),7+row*13+Math.cos(angle)*3,-22-Math.cos(angle)*(30+row*20));
  });
  constructor(){
    this.root.name='ksitigarbha-emanations';this.root.visible=false;
    const map=sceneTexture('cast/prerendered/ksitigarbha.png');
    const body=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.07,depthWrite:true,side:T.DoubleSide,toneMapped:false});
    this.bodies=new T.InstancedMesh(new T.PlaneGeometry(.75,1),body,this.locations.length);this.bodies.frustumCulled=false;
    const halo=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,uniforms:{alpha:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',fragmentShader:'varying vec2 v;uniform float alpha;void main(){float r=length((v-.5)*2.);float a=exp(-pow((r-.64)*22.,2.))*.55+exp(-r*r*4.)*.15;vec3 c=mix(vec3(.58,.86,1.),vec3(1.,.91,.64),r);gl_FragColor=vec4(c,a*(1.-smoothstep(.9,1.,r))*alpha);}'});
    this.halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),halo,this.locations.length);this.halos.frustumCulled=false;
    this.root.add(this.halos,this.bodies);
  }
  setPhase(phase:EmanationPhase,time:number,reduced:boolean){
    if(phase!==this.phase){this.phase=phase;this.start=time;}
    if(reduced&&phase==='unite')this.start=time-7;
    this.root.visible=phase==='gather'||phase==='unite'&&!reduced;
  }
  tick(camera:T.Camera,time:number,reduced:boolean,main?:T.Group){
    this.now=time;if(this.phase==='none'){this.root.visible=false;return;}
    const merge=this.phase==='unite'?(reduced?1:T.MathUtils.smoothstep((time-this.start)/7,0,1)):0;
    this.root.visible=merge<1;if(!this.root.visible)return;
    this.target.copy(main?.position??new T.Vector3(12,.55,-1));
    const h=(main?.userData.height??5.6)*(main?.scale.y??2);this.target.y+=h*.5;
    const opacity=1-merge;
    (this.bodies.material as T.MeshBasicMaterial).opacity=opacity;
    (this.halos.material as T.ShaderMaterial).uniforms.alpha.value=opacity;
    for(let i=0;i<this.locations.length;i++){
      const size=10+(i%3)*1.8,row=Math.floor(i/12),arrival=reduced?1:T.MathUtils.smoothstep((time-this.start)/3.5-row*.12,0,1);
      this.pose.position.copy(this.locations[i]);
      if(this.phase==='gather')this.pose.position.y+=(1-arrival)*10;
      this.pose.position.lerp(this.target,merge);this.pose.lookAt(camera.position);
      this.pose.scale.setScalar(size*(1-merge*.78));this.pose.updateMatrix();this.bodies.setMatrixAt(i,this.pose.matrix);
      this.pose.translateY(size*.33*(1-merge*.78));this.pose.translateZ(-.06);this.pose.scale.multiplyScalar(.62);this.pose.updateMatrix();this.halos.setMatrixAt(i,this.pose.matrix);
    }
    this.bodies.instanceMatrix.needsUpdate=true;this.halos.instanceMatrix.needsUpdate=true;
  }
  stats(){return {phase:this.phase,count:this.root.visible?this.locations.length:0,elapsed:this.now-this.start,visible:this.root.visible};}
  dispose(){this.bodies.dispose();this.halos.dispose();}
}
