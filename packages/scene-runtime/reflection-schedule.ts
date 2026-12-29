import * as T from 'three';

// A fixed camera can reuse its planar reflection while the water shader still
// animates at full speed. While travelling, reuse the matching projection and
// texture together. Always capture a cut, a new lens, and the final still pose.
export class ReflectionSchedule {
 private lastCapture=-Infinity;
 private previous=new T.Matrix4();
 private view=new T.Matrix4();
 private lens=new T.Matrix4();
 private dirty=true;
 invalidate(){this.dirty=true;}
 shouldCapture(camera:T.Camera,now:number){
  const pose=camera.matrixWorld;
  const stopped=pose.equals(this.previous);
  this.previous.copy(pose);
  if(!this.dirty&&this.lens.equals(camera.projectionMatrix)){
   if(this.view.equals(pose))return false;
   if(!stopped&&now-this.lastCapture<90){
    const a=pose.elements,b=this.view.elements;
    const forward=a[8]*b[8]+a[9]*b[9]+a[10]*b[10];
    const distance2=(a[12]-b[12])**2+(a[13]-b[13])**2+(a[14]-b[14])**2;
    if(forward>.978&&distance2<4)return false;
   }
  }
  this.view.copy(pose);this.lens.copy(camera.projectionMatrix);
  this.dirty=false;this.lastCapture=now;
  return true;
 }
}
