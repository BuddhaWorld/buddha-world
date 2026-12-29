import * as T from 'three';
import stories from '../../content/sutras/dizang-jing/chapters/01-daolitian/story-films.json';
import {sceneTexture} from './texture-resources.ts';
export type Portal={id:string;label:string;index:number;group:T.Group;video?:HTMLVideoElement;update:(time:number,enabled:boolean)=>void;dispose:()=>void};
const vertex='varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export function createPortals(sceneId:string):Portal[]{
 if(!['heaven','courtyard','temple','home','sea'].includes(sceneId))return [];
 const specs=sceneId==='heaven'?[{id:'elder',label:'长者发愿',index:35,x:-20,z:15},{id:'brahmin',label:'婆罗门女',index:46,x:20,z:15}]:[{id:'return',label:'返回忉利法会',index:14,x:11,z:1}];
 return specs.map(s=>{
  const g=new T.Group();g.position.set(s.x,s.id==='return'?2.5:5.1,s.z);if(s.id==='return')g.scale.setScalar(.46);g.userData.portalId=s.id;
  const story=stories.stories.find(f=>f.id===s.id),returning=!story;
  const poster=story?sceneTexture(story.poster):undefined;
  if(poster)poster.colorSpace=T.SRGBColorSpace;
  const video=story?document.createElement('video'):undefined;
  if(video){video.muted=true;video.loop=true;video.playsInline=true;video.preload='metadata';video.src=import.meta.env.BASE_URL+story!.preview;video.setAttribute('aria-hidden','true');}
  const texture=video?new T.VideoTexture(video):undefined;if(texture){texture.colorSpace=T.SRGBColorSpace;texture.minFilter=T.LinearFilter;texture.generateMipmaps=false;}
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:true,side:T.DoubleSide,toneMapped:false,uniforms:{time:{value:0},returning:{value:returning?1:0},film:{value:texture??null},poster:{value:poster??null},ready:{value:0}},vertexShader:vertex,fragmentShader:`
   varying vec2 v;uniform float time,returning,ready;uniform sampler2D film,poster;
   void main(){vec2 p=v*2.-1.;float r=length(p);if(r>1.)discard;float a=atan(p.y,p.x);
    vec2 uv=vec2(.5+(v.x-.5)*.66,v.y);uv+=sin(vec2(v.y*13.+time*.55,v.x*11.-time*.3))*.002;
    vec3 col=ready>.5?texture2D(film,uv).rgb:texture2D(poster,uv).rgb;
    if(returning>.5){float clouds=.5+.5*sin(v.x*7.+sin(v.y*9.+time*.1));col=mix(vec3(.62,.84,.92),vec3(1.,.88,.58),clouds*.65+v.y*.2);col+=pow(max(0.,1.-length(p-vec2(0.,.3))),8.)*.35;}
    float rim=exp(-pow((r-.89)*45.,2.));float fine=pow(.5+.5*sin(a*19.+r*22.-time*.85),10.)*smoothstep(.76,.97,r);
    vec3 light=returning>.5?vec3(1.,.79,.36):mix(vec3(.08,.85,.51),vec3(.39,.86,1.),.5+.5*sin(a*2.-time*.2));
    col=mix(col,light,.20*smoothstep(.7,.96,r));col+=light*(rim*.8+fine*.38);
    gl_FragColor=vec4(col,1.-smoothstep(.96,1.,r));
   }`});
  const window=new T.Mesh(new T.PlaneGeometry(8.4,10),mat);window.renderOrder=2;g.add(window);
  // 细藤状立体边缘，借用梦境之门的色彩与流动感，不复刻游戏资产。
  const branchMat=new T.MeshBasicMaterial({color:returning?'#d9ba70':'#4d8870'}),veinMat=new T.MeshBasicMaterial({color:returning?'#ffe9ad':'#a8ffe1'});
  const geometry:T.BufferGeometry[]=[window.geometry];
  for(let j=0;j<3;j++){
   const points=Array.from({length:97},(_,i)=>{const a=i/96*Math.PI*2;const ripple=Math.sin(a*9+j*2)*.06;return new T.Vector3(Math.cos(a)*(4.05+j*.07+ripple),Math.sin(a)*(4.8+j*.07+ripple),.10+Math.sin(a*5+j)*.09);});
   const geo=new T.TubeGeometry(new T.CatmullRomCurve3(points),96,j===0?.065:.025,5,false);geometry.push(geo);g.add(new T.Mesh(geo,j===0?branchMat:veinMat));
  }
  const motesGeo=new T.BufferGeometry(),motes=new Float32Array(34*3);for(let i=0;i<34;i++){const a=i/34*Math.PI*2;motes[i*3]=Math.cos(a)*(4.3+(i%3)*.14);motes[i*3+1]=Math.sin(a)*(5.1+(i%4)*.11);motes[i*3+2]=.2;}
  motesGeo.setAttribute('position',new T.BufferAttribute(motes,3));geometry.push(motesGeo);const motesMat=new T.PointsMaterial({color:returning?'#fff2cb':'#a5ffdf',size:.065,transparent:true,opacity:.8,depthWrite:false});const points=new T.Points(motesGeo,motesMat);g.add(points);
  let playing=false,disposed=false,playRejected=false;const loaded=()=>{if(!disposed)mat.uniforms.ready.value=1;};video?.addEventListener('loadeddata',loaded);
  return {id:s.id,label:s.label,index:s.index,group:g,video,
   update(time,enabled){mat.uniforms.time.value=time;points.rotation.z=Math.sin(time*.12)*.018;if(!video)return;const shouldPlay=enabled&&!document.hidden;
    if(shouldPlay!==playing&&!playRejected){playing=shouldPlay;if(shouldPlay)void video.play().catch(()=>{if(playing&&!disposed){playing=false;playRejected=true;}});else video.pause();}
   },
   dispose(){disposed=true;if(video){video.pause();video.removeEventListener('loadeddata',loaded);video.removeAttribute('src');video.load();}texture?.dispose();geometry.forEach(g=>g.dispose());mat.dispose();branchMat.dispose();veinMat.dispose();motesMat.dispose();g.removeFromParent();}
  };
 });
}
