import * as T from 'three';

/** Animated instances have world-space anchor points. Test their whole motion
 * envelope on a camera change, without allocating objects in the frame loop. */
export class ViewCulling {
 private previous=new T.Matrix4();
 private projection=new T.Matrix4();
 private planes=new T.Frustum();
 private sphere=new T.Sphere();
 update(camera:T.Camera){
  camera.updateMatrixWorld();
  this.projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  if(this.previous.equals(this.projection))return false;
  this.previous.copy(this.projection);
  this.planes.setFromProjectionMatrix(this.projection);
  return true;
 }
 includes(x:number,y:number,z:number,radius:number){
  this.sphere.center.set(x,y,z);
  this.sphere.radius=radius;
  return this.planes.intersectsSphere(this.sphere);
 }
}
