import * as T from 'three';

// UV coordinates refer to the 1774 × 887 design sheet. Only material details
// are sampled. The heads, cloth, waist ornaments and scales are closed meshes.
const W=1774,H=887;
export function samplePatch(g:T.BufferGeometry,left:number,top:number,w:number,h:number){
 const uv=g.getAttribute('uv');
 for(let i=0;i<uv.count;i++)uv.setXY(i,(left+uv.getX(i)*w)/W,1-(top+(1-uv.getY(i))*h)/H);
 return g;
}

type Section=[number,number,number,number,number];
function sculpt(material:T.Material,sections:Section[],center:number,half:number,folds=0){
 const n=folds?56:24,positions:number[]=[],uv:number[]=[],indices:number[]=[];
 sections.forEach(([y,rx,rz,z,row],j)=>{
  for(let i=0;i<=n;i++){
   const a=i/n*Math.PI*2,c=Math.cos(a),s=Math.sin(a);
   const pleat=folds*(Math.sin(a*15+y*1.6)+.48*Math.cos(7*a+y));
   const x=s*rx*(1+pleat);
   positions.push(x,y+pleat*(2.55-y)*.46,z+c*rz*(1+pleat));
   uv.push((center+half*s)/W,1-row/H);
   if(j&&i){
    const p=j*(n+1)+i;
    indices.push(p-n-2,p-n-1,p,p-n-2,p,p-1);
   }
  }
 });
 const geometry=new T.BufferGeometry();
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 return new T.Mesh(geometry,material);
}

export function yakshaCostume(body:T.Group,torso:T.Group,art:T.Texture,eyes:T.Material,gold:T.Material){
 const textile=new T.MeshStandardMaterial({map:art,color:'#ffebdc',metalness:.08,roughness:.63});
 const hair=new T.MeshStandardMaterial({color:'#27202b',metalness:.25,roughness:.51});
 const horn=new T.MeshStandardMaterial({color:'#d7b576',metalness:.48,roughness:.39});
 const ivory=new T.MeshStandardMaterial({color:'#ffebc5',roughness:.4});
 function curl(parent:T.Group,material:T.Material,points:number[][],radius:number){
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
  const g=new T.TubeGeometry(curve,7,1,5),v=g.getAttribute('position'),point=new T.Vector3();
  for(let i=0;i<v.count;i++){
   const t=Math.floor(i/6)/7,origin=curve.getPointAt(t);
   point.fromBufferAttribute(v,i).sub(origin).multiplyScalar(radius*(1-t*.99)).add(origin);
   v.setXYZ(i,point.x,point.y,point.z);
  }
  g.computeVertexNormals();parent.add(new T.Mesh(g,material));
 }
 const head=new T.Group();torso.add(head);
 for(const side of [0,-1,1]){
  const skull=new T.Group();head.add(skull);
  skull.position.set(side*.59,-Math.abs(side)*.16,-Math.abs(side)*.19);
  skull.rotation.y=side*1.06;skull.scale.setScalar(side?.84:1);
  skull.add(sculpt(textile,[
   [-.54,.02,.05,.16,174],[-.46,.22,.21,.14,162],[-.32,.32,.29,.09,151],
   [-.18,.35,.35,.05,142],[-.09,.41,.399,.067,136],[-.02,.43,.38,.018,128],
   [.035,.42,.367,.014,123],[.13,.45,.402,0,116],[.35,.407,.37,0,97],
   [.53,.33,.27,-.07,77],[.65,.01,.015,-.14,61]
  ],310,38));
  for(const s of [-1,1]){
   const eye=new T.Mesh(new T.SphereGeometry(1,8,5),eyes);
   eye.scale.set(.061,.026,.027);eye.position.set(.18*s,.033,.363);eye.rotation.z=s*.25;skull.add(eye);
   curl(skull,ivory,[[s*.211,-.351,.34],[s*.238,-.265,.404],[s*.197,-.152,.439]],.051);
   curl(skull,horn,[[s*.313,.35,.02],[s*.485,.57,.01],[s*.5,.81,-.12],[s*.41,.96,-.15]],.12);
   curl(skull,hair,[[s*.37,-.004,0],[s*.61,.13,-.01],[s*.76,.35,-.16]],.137);
   const ring=new T.Mesh(new T.TorusGeometry(.105,.019,4,12),gold);
   ring.position.set(.435*s,-.28,0);ring.scale.y=1.22;skull.add(ring);
  }
  const third=new T.Mesh(new T.SphereGeometry(.047,8,5),eyes);
  third.position.set(0,.227,.4);skull.add(third);
  for(let i=-3;i<=3;i++){
   const k=i/3;
   curl(skull,hair,[[.31*k,.36,-.1],[.42*k,.72,-.16],[.25*k+.08,1.01-.17*k*k,-.31],[.32*k-.03,1.26-.31*k*k,-.17]],.185);
   curl(skull,hair,[[.31*k,.35,-.21],[.39*k,.04,-.42],[.45*k,-.38,-.38],[.32*k,-.67,-.54]],.17);
  }
 }
 torso.add(sculpt(textile,[[-.36,.51,.35,0,364],[.12,.48,.33,0,322],[.47,.56,.4,0,286],
  [.82,.77,.45,0,242],[1.03,.72,.32,-.04,209],[1.18,.33,.29,0,186],[1.37,.23,.22,0,167]],326,55));
 const skirt=sculpt(textile,[[.16,.04,.04,0,715],[.22,1.04,.8,-.13,705],[.62,1.15,.78,-.04,657],
  [1.12,.92,.77,0,588],[1.68,.84,.64,0,518],[2.15,.66,.53,0,445],[2.55,.49,.41,0,376]],294,119,.102);
 skirt.userData.dynamic=true;body.add(skirt);
 const belt=sculpt(textile,[[1.97,.83,.66,0,440],[2.22,.72,.61,0,408],[2.52,.57,.48,0,353]],325,89,.057);
 body.add(belt);
 for(let i=0;i<14;i++){
  const a=i*Math.PI/7;
  const leaf=new T.Mesh(samplePatch(new T.SphereGeometry(1,8,6),322,377,39,45),textile);
  leaf.position.set(.7*Math.sin(a),2.14,.59*Math.cos(a));leaf.scale.set(.165,.345,.055);
  leaf.rotation.set(-.38,a,0,'YXZ');body.add(leaf);
 }
 for(const s of [-1,1]){
  const guard=new T.Mesh(samplePatch(new T.SphereGeometry(1,12,6),159,191,83,38),textile);
  guard.scale.set(.464,.202,.45);guard.position.set(.76*s,1,0);guard.rotation.z=-.22*s;torso.add(guard);
  curl(torso,gold,[[0,.85,.41],[.43*s,1.05,.34],[.79*s,1.07,.44],[1.23*s,1.15,.06]],.054);
 }
 return {head,skirt};
}
