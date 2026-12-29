import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {Craft,seeded} from './geometry.ts';
import {heavenStone,lotusWater} from './heaven-finishes.ts';

const gardenSites=[[-31,-14],[33,-16],[-30,30],[32,32]];

/** 圆场栏杆在园苑边缘留出开口，不能横穿池水、莲花和宝树。 */
export function heavenCourtRail(c:Craft,root:T.Group){
  const gold=c.mat('#dfbb6b',.6),stone=c.mat('#e8d9b8',.2);
  gold.userData.heavenCourtRail=true;stone.userData.heavenCourtRail=true;
  const radius=37,start=Math.PI*.92,end=Math.PI*2.08,count=Math.ceil((end-start)*radius/1.2);
  const runs:number[][][]=[];let run:number[][]=[];
  for(let i=0;i<=count;i++){
    const a=start+(end-start)*i/count,x=Math.cos(a)*radius,z=Math.sin(a)*radius;
    const inGarden=gardenSites.some(([gx,gz])=>((x-gx)/13.2)**2+((z-gz)/10.3)**2<1);
    if(inGarden){if(run.length>1)runs.push(run);run=[];continue;}
    run.push([x,0,z]);c.cylinder(root,stone,[x,.65,z],.1,.14,1.3,12);c.sphere(root,gold,[x,1.35,z],[.17,.17,.17],12);
  }
  if(run.length>1)runs.push(run);
  for(const points of runs)for(const y of [.5,1.1])c.tube(root,gold,points.map(([x,,z])=>[x,y,z]),.055);
}

/** 园苑、宝树、池水与琉璃地：取典籍中的要素，比例及布局为艺术表达。 */
export function heavenLandscape(c:Craft,root:T.Group){
  const gold=c.mat('#eac267',.60,.34),ivory=c.mat('#fff1cf',.26,.45),jade=heavenStone('#a2cdbf');
  const ground=heavenStone('#9acbc7','lapis'),water=lotusWater(),leaf=c.mat('#609e84',.025,.52),pollen=c.mat('#d9b75e',.04,.62);
  const floor=c.mesh(root,new T.PlaneGeometry(2300,2300),ground,[0,-.95,-5]);floor.rotation.x=-Math.PI/2;floor.name='lapis-ground';

  // 四方园苑的缩景；不将本经的说法地点指认为帝释的善法堂御座。
  gardenSites.forEach(([x,z],index)=>{
    const garden=new T.Group();garden.position.set(x,0,z);root.add(garden);
    // 池沿高于圆台，外侧石基一直延伸到琉璃地，避免池水被台面掩埋或园苑悬空。
    const foundation=c.cylinder(garden,ivory,[0,-.43,0],12.35,12.7,.98,48);foundation.scale.z=.78;
    const bed=c.cylinder(garden,jade,[0,.05,0],12,12.4,.35,48);bed.scale.z=.78;
    const edge=c.ring(garden,gold,[0,.26,0],11.8,.13);edge.rotation.x=-Math.PI/2;edge.scale.y=.78;
    const pond=c.cylinder(garden,water,[0,.28,2],6.0,6.0,.06,64);pond.scale.z=.68;
    const rim=c.ring(garden,ivory,[0,.32,2],6.1,.12);rim.rotation.x=-Math.PI/2;rim.scale.y=.68;
    for(let j=0;j<13;j++){
      const a=j*2.39996,r=1.6+Math.sqrt(j/13)*3.3,flower=new T.Group();flower.position.set(Math.sin(a)*r,.34,2+Math.cos(a)*r*.65);garden.add(flower);
      flower.rotation.y=a*.37;flower.scale.setScalar(.85+(j%4)*.14);
      const petal=c.mat(['#e8a4bd','#fff2db','#b4cee7','#edc78e'][j%4],.025,.48);petal.side=T.DoubleSide;petal.userData.heavenSurface='petal';
      const inner=c.mat(['#f6cdd8','#fff8ed','#dde7f2','#f5dfb3'][j%4],.025,.44);inner.side=T.DoubleSide;inner.userData.heavenSurface='petal';
      for(let k=0;k<9;k++)lotusPetal(c,flower,petal,k/9*Math.PI*2,.06,0,.53*(1+.035*Math.sin(k*2.4+j)),.32);
      for(let k=0;k<7;k++)lotusPetal(c,flower,inner,(k+.5)/7*Math.PI*2,.025,.08,.36*(1+.025*Math.cos(k*2.4+j)),.80);
      c.mesh(flower,new T.SphereGeometry(1,8,4),pollen,[0,.21,0],[.075,.04,.075]);
      for(let k=0;k<7;k++){const a=k*Math.PI*2/7;c.mesh(flower,new T.OctahedronGeometry(1),pollen,[Math.cos(a)*.09,.20,Math.sin(a)*.09],[.012,.028,.012]);}
      lotusLeaf(c,flower,leaf,a);
    }
    for(let j=0;j<5;j++){const a=Math.PI*.12+j*.56;jeweledTree(c,garden,[Math.cos(a)*8,0,-Math.sin(a)*6],1.0+(j%2)*.22,index*17+j);}
  });

  // 香树在说法区域侧后，树冠如宝云；保持佛面与光背的空间。
  jeweledTree(c,root,[-43,-.5,-46],4.6,108);
  c.sphere(root,c.mat('#a8d5d7',.24,.37),[-35,-.1,-36],[5.1,.65,3.2],24);

  // 七重栏楯及彩宝串饰，留出方门，远处以低细分表现层次。
  const jewelColors=['#f5ce70','#e9f2fa','#65c3df','#e6e9ef','#ea9ab0','#b8a3df','#eddfbb'];
  for(let ring=0;ring<7;ring++){
    const radius=62+ring*18,base=-.4+ring*.18,jewel=c.mat(jewelColors[ring],.42,.30);
    for(let quadrant=0;quadrant<4;quadrant++){
      const start=quadrant*Math.PI*.5+.105,end=(quadrant+1)*Math.PI*.5-.105;
      for(const y of [.7,1.8]){
        const curve=new T.CatmullRomCurve3(Array.from({length:33},(_,i)=>{const a=start+(end-start)*i/32;return new T.Vector3(Math.sin(a)*radius,base+y,Math.cos(a)*radius-5);}));
        c.mesh(root,new T.TubeGeometry(curve,40,.065,4,false),gold);
      }
      const posts=18+ring*4;
      for(let i=0;i<=posts;i++){
        const a=start+(end-start)*i/posts,x=Math.sin(a)*radius,z=Math.cos(a)*radius-5;
        c.cylinder(root,ivory,[x,base+.9,z],.10,.15,1.8,6);
        c.mesh(root,new T.OctahedronGeometry(.23),jewel,[x,base+1.95,z]);
        if(i%2===0)c.mesh(root,new T.SphereGeometry(1,6,4),gold,[x,base+1.2,z],[.12,.16,.12]);
      }
    }
  }
  root.userData.landscape=['七宝栏楯','琉璃地','四方园苑','宝花池','香树与石座'];
  mergeCrystals(root);
}

function lotusPetal(c:Craft,parent:T.Group,material:T.Material,angle:number,radius:number,y:number,size:number,rise:number){
  // These four outer ponds are beyond the walking paths. The larger
  // flowers on both sides of the aisle have independent near meshes.
  const positions:number[]=[],indices:number[]=[],rows=6,columns=4;
  for(let row=0;row<=rows;row++){
    const u=row/rows,width=Math.pow(Math.sin(Math.PI*u),.78)*.42*size,radial=radius+u*size;
    for(let column=0;column<=columns;column++){
      // 横向卷边在根部与尖端收为零，避免同一个尖端裂成竖直硬折边。
      const v=column/columns*2-1,lift=(.24*Math.sin(Math.PI*u)+rise*u*u+.035*Math.sin(Math.PI*u)*v*v)*size;
      positions.push(Math.cos(angle)*radial-Math.sin(angle)*v*width,y+lift,Math.sin(angle)*radial+Math.cos(angle)*v*width);
    }
  }
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){const a=row*(columns+1)+column,b=a+columns+1;indices.push(a,a+1,b,b,a+1,b+1);}
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();c.mesh(parent,geometry,material);
}

function lotusLeaf(c:Craft,parent:T.Group,material:T.Material,angle:number){
  const pad=new T.Group();pad.position.set(-.40,-.009,.24);pad.rotation.y=angle;pad.scale.z=.82;parent.add(pad);
  const geometry=new T.RingGeometry(0,.58,32,3,.18,Math.PI*2-.36),position=geometry.getAttribute('position');
  for(let i=0;i<position.count;i++){const r=Math.hypot(position.getX(i),position.getY(i))/.58;position.setZ(i,.015*r*r);}
  geometry.computeVertexNormals();const leaf=c.mesh(pad,geometry,material);leaf.rotation.x=-Math.PI/2;
  const veins=c.mat('#8ab18d',.015,.6);
  for(let i=0;i<7;i++){
    const a=.42+i*(Math.PI*2-.84)/6;
    const rib=new T.LineCurve3(new T.Vector3(0,.003,0),new T.Vector3(Math.cos(a)*.51,.0146,-Math.sin(a)*.51));
    c.mesh(pad,new T.TubeGeometry(rib,1,.0035,3,false),veins);
  }
}

function crystal(c:Craft,color:string){
  const key='crystal:'+color;
  if(!c.materials.has(key))c.materials.set(key,new T.MeshPhysicalMaterial({color,metalness:.035,roughness:.20,clearcoat:.85,clearcoatRoughness:.15,iridescence:.23,envMapIntensity:1.15,emissive:color,emissiveIntensity:.015,transparent:true,opacity:.88,depthWrite:false,side:T.FrontSide,flatShading:true}));
  return c.materials.get(key)!;
}
function crystalLeaf(){
  // 叶柄从局部原点连接，保留宝石切面，同时形成有厚度、略弯曲的叶形。
  const rim=[[0,0,0],[-.20,0,.30],[-.35,.02,.68],[-.22,.05,1.04],[0,.08,1.55],[.20,.05,1.05],[.34,.02,.70],[.18,0,.28]],vertices:number[]=[];
  for(let i=0;i<rim.length;i++){const a=rim[i],b=rim[(i+1)%rim.length];vertices.push(...a,...b,0,.14,.67,...b,...a,0,-.055,.64);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}
function jeweledTree(c:Craft,parent:T.Group,at:number[],size:number,seed:number){
  const rng=seeded(seed),tree=new T.Group();tree.position.fromArray(at);tree.scale.setScalar(size);parent.add(tree);
  const branch=crystal(c,'#b3dce9'),leafMats=['#81c8e0','#c0b4e3','#96d4c6','#e9d3a0'].map(color=>crystal(c,color)),gold=c.mat('#f1cc77',.65,.26);
  c.tube(tree,branch,[[0,0,0],[-.25,2,0],[.18,4.3,.1],[0,8.3,0]],.29).userData.crystal=true;
  for(let b=0;b<11;b++){
    const a=b*2.39996,y=3.4+(b%5)*.86,r=2.5+(b%3)*.45,tip=new T.Vector3(Math.sin(a)*r,y+1.2,Math.cos(a)*r*.75);
    c.tube(tree,branch,[[.1,y-1.6,0],[tip.x*.5,y+.25,tip.z*.5],tip.toArray()],.10).userData.crystal=true;
    c.tube(tree,gold,[[.08,y-1.6,.08],[tip.x*.5,y+.28,tip.z*.5+.06],tip.toArray()],.018);
    for(let j=0;j<10;j++){
      const aa=j*2.4,rr=Math.sqrt((j+1)/10)*1.35;
      const base=new T.Vector3(tip.x+Math.sin(aa)*rr,tip.y+.12+rng()*.54,tip.z+Math.cos(aa)*rr*.7),delta=base.clone().sub(tip);
      const twig=c.mesh(tree,new T.CylinderGeometry(.012,.028,delta.length(),5),branch,tip.clone().add(base).multiplyScalar(.5));
      twig.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());twig.userData.crystal=true;
      const size=.74+rng()*.30,leaf=c.mesh(tree,crystalLeaf(),leafMats[(j+b)%leafMats.length],base,[.72*size,.68,.66*size]);
      leaf.rotation.set(-.20+rng()*.48,aa,(rng()-.5)*.30);leaf.userData.crystal=true;
      if(j%3===0){const jewel=c.mesh(tree,new T.OctahedronGeometry(.12),leafMats[(b+1)%4],base,[.7,1.25,.7]);jewel.userData.crystal=true;}
    }
  }
}
function mergeCrystals(root:T.Group){
  root.updateMatrixWorld(true);const buckets=new Map<T.Material,T.Mesh[]>();
  root.traverse(node=>{if(node instanceof T.Mesh&&node.userData.crystal&&!Array.isArray(node.material)){const a=buckets.get(node.material)??[];a.push(node);buckets.set(node.material,a);}});
  for(const [material,meshes] of buckets){const parts=meshes.map(m=>{const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);for(const name of Object.keys(g.attributes))if(!['position','normal'].includes(name))g.deleteAttribute(name);return g;});const geometry=mergeGeometries(parts);parts.forEach(g=>g.dispose());if(!geometry)continue;meshes.forEach(m=>{m.removeFromParent();m.geometry.dispose();});const tree=new T.Mesh(geometry,material);tree.name='crystal-grove';root.add(tree);}
}
