import * as T from 'three';
import {seeded} from './geometry.ts';
import {storyMaterial} from './story-materials.ts';
type Tick=(t:number)=>void;

function taper(points:T.Vector3[],radius:number){
  const curve=new T.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(16,false),v:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<=16;i++){const p=curve.getPoint(i/16),r=radius*Math.pow(1-i/18,1.15);for(let j=0;j<=8;j++){const a=j/8*Math.PI*2,n=frames.normals[i].clone().multiplyScalar(Math.cos(a)*r).addScaledVector(frames.binormals[i],Math.sin(a)*r);v.push(p.x+n.x,p.y+n.y,p.z+n.z);uv.push(j/8,i/5);if(i<16&&j<8){const k=i*9+j;indices.push(k,k+9,k+1,k+1,k+9,k+10);}}}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();return g;
}
function leafGeometry(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,-.17,.23,.035,-.14,.48,.02,0,.75,-.07,.14,.48,.02,.17,.23,.035,0,.3,.075],3));g.setIndex([0,1,6,1,2,6,2,3,6,3,4,6,4,5,6,5,0,6]);g.computeVertexNormals();return g;
}
export function naturalTree(parent:T.Group,x:number,z:number,size:number,ticks:Tick[],celestial=false){
  const rng=seeded(Math.abs(Math.round(x*177+z*911))+7),root=new T.Group();root.position.set(x,0,z);root.scale.setScalar(size);parent.add(root);root.name='living-tree';
  const wood=storyMaterial('bark',celestial?'#b4b296':'#9b8870');
  const tube=(points:number[][],radius:number)=>{const m=new T.Mesh(taper(points.map(p=>new T.Vector3(...p)),radius),wood);m.castShadow=true;m.receiveShadow=true;root.add(m);};
  const lean=(rng()-.5)*1.0;tube([[0,0,0],[.13,1.8,.08],[lean,4.2,-.12],[lean+.2,7.5,.25]],.5);
  for(let i=0;i<7;i++){const a=i*2.399+rng()*.3;tube([[Math.sin(a)*2,0,Math.cos(a)*2],[Math.sin(a)*.8,.16,Math.cos(a)*.8],[.06,1.25,0]],.19);}
  const time={value:0},mat=new T.MeshStandardMaterial({color:celestial?'#a2c8a6':'#789459',roughness:.75,side:T.DoubleSide});
  mat.onBeforeCompile=s=>{s.uniforms.leafTime=time;s.vertexShader='uniform float leafTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.z+=sin(leafTime*1.3+instanceMatrix[3].x*2.+instanceMatrix[3].z)*.045*position.y;');};
  const count=1800,leaves=new T.InstancedMesh(leafGeometry(),mat,count),dummy=new T.Object3D();let index=0;
  for(let b=0;b<24;b++){
    const a=b*2.399+rng()*.4,y=3.2+rng()*3.6,len=1.4+rng()*2.3,tip=new T.Vector3(Math.sin(a)*len,y+1.0,Math.cos(a)*len);
    tube([[lean*.4,y-1.0,0],[tip.x*.5,y-.1,tip.z*.5],tip.toArray()],.12+(6-y)*.008);
    for(let k=0;k<3;k++){const direction=a+(k-1)*.8,small=tip.clone().add(new T.Vector3(Math.sin(direction)*1.25,.2+rng()*.4,Math.cos(direction)*1.25));tube([tip.clone().multiplyScalar(.83).toArray(),tip.toArray(),small.toArray()],.036);
      for(let j=0;j<25;j++){const theta=rng()*Math.PI*2,rr=Math.sqrt(rng())*1.2;dummy.position.set(small.x+Math.sin(theta)*rr,small.y+(rng()-.5)*.8,small.z+Math.cos(theta)*rr);dummy.rotation.set(-1.15+rng()*.8,rng()*Math.PI*2,rng()*.7);dummy.scale.setScalar(.42+rng()*.5);dummy.updateMatrix();leaves.setMatrixAt(index,dummy.matrix);leaves.setColorAt(index++,new T.Color().setHSL(celestial?.26:.22+rng()*.055,.2+rng()*.18,.28+rng()*.25));}
    }
  }
  leaves.count=index;leaves.castShadow=true;leaves.receiveShadow=true;leaves.instanceMatrix.needsUpdate=true;root.add(leaves);ticks.push(t=>time.value=t);return root;
}
export function meadow(parent:T.Group,centers:{x:number;z:number;radius:number}[],ticks:Tick[],count=13000){
  const rng=seeded(319),g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.025,0,0,.025,0,0,-.018,.35,.025,.018,.35,.025,-.009,.7,.1,.009,.7,.1,0,1,.22],3));g.setIndex([0,1,2,1,3,2,2,3,4,3,5,4,4,5,6]);g.computeVertexNormals();
  const time={value:0},m=new T.MeshStandardMaterial({color:'#7e9b67',roughness:.92,side:T.DoubleSide});m.onBeforeCompile=s=>{s.uniforms.grassTime=time;s.vertexShader='uniform float grassTime;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(grassTime*1.2+instanceMatrix[3].x*.8+instanceMatrix[3].z*.5)*.14*position.y*position.y;');};
  const mesh=new T.InstancedMesh(g,m,count),dummy=new T.Object3D();for(let i=0;i<count;i++){const c=centers[i%centers.length],a=rng()*6.283,rr=Math.sqrt(rng())*c.radius;dummy.position.set(c.x+Math.cos(a)*rr,.025,c.z+Math.sin(a)*rr);dummy.rotation.set(0,rng()*6.283,(rng()-.5)*.23);dummy.scale.set(.55+rng()*.75,.16+rng()*.42,.8);dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);mesh.setColorAt(i,new T.Color().setHSL(.19+rng()*.07,.18+rng()*.17,.26+rng()*.19));}mesh.instanceMatrix.needsUpdate=true;mesh.receiveShadow=true;mesh.name='living-grass';parent.add(mesh);ticks.push(t=>time.value=t);return mesh;
}
