import * as T from 'three';
import {sceneTexture,textureReady} from './texture-resources.ts';

// The inside edge is below the gardens. Farther out the cloud tops roll up
// towards the horizon. Only allocate this outer layer on the first flight.
export function cloudOcean(){
 const geometry=new T.RingGeometry(39,740,160,54).rotateX(-Math.PI/2);
 const v=geometry.getAttribute('position');
 for(let i=0;i<v.count;i++){
  const x=v.getX(i),z=v.getZ(i),radius=Math.hypot(x,z);
  const wave=Math.cos(x*.075+z*.053)*Math.sin(z*.11)+Math.sin(x*.168)*.4;
  v.setY(i,-1+T.MathUtils.smoothstep(radius,39,98)*(8+wave*4)+radius*.012);
 }
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false,
  uniforms:{sky:{value:sceneTexture('atlas-materials/heaven-cloud-sky.png')},opacity:{value:0}},
  vertexShader:`varying vec3 point;void main(){point=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`uniform sampler2D sky;uniform float opacity;varying vec3 point;
   void main(){
    float r=length(point.xz);
    vec3 eye=normalize(point-cameraPosition);
    float u=atan(eye.z,eye.x)/6.2831853+.5;
    float v=clamp(.28+eye.y*.28,.005,.29);
    vec3 color=texture2D(sky,vec2(abs(u*2.-1.),v)).rgb;
    float fog=smoothstep(215.,690.,r);
    float edge=smoothstep(42.,69.,r+5.*sin(point.z*.21)+2.*cos(point.x*.32));
    gl_FragColor=vec4(mix(color,vec3(.72,.83,.99),fog*.68),opacity*edge);
    #include <colorspace_fragment>
   }`
 });
 const ocean=new T.Mesh(geometry,material);ocean.name='aerial-cloud-ocean';ocean.renderOrder=-1;
 const sky=new T.Mesh(new T.SphereGeometry(812,48,24),new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.BackSide,toneMapped:false,uniforms:material.uniforms,
  vertexShader:material.vertexShader,
  fragmentShader:`uniform sampler2D sky;uniform float opacity;varying vec3 point;
   void main(){
    vec3 d=normalize(point-cameraPosition);
    float u=atan(d.z,d.x)/6.2831853+.5;
    float v=clamp(.292+.83*d.y,.06,.99);
    vec3 color=texture2D(sky,vec2(abs(u*2.-1.),v)).rgb;
    gl_FragColor=vec4(mix(vec3(.74,.86,1.),color,smoothstep(-.12,.056,d.y)),opacity);
    #include <colorspace_fragment>
   }`
 }));
 sky.renderOrder=-2;ocean.add(sky);
 void textureReady(material.uniforms.sky.value).then(()=>{ocean.userData.ready=true;});
 return ocean;
}
