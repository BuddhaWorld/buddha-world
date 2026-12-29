import * as T from 'three';

type Tile={columns:number;rows:number;cell:number};
type Bounds={min:number;max:number};
type Portrait={pixels:Uint8ClampedArray;bounds:Bounds[];top:number;bottom:number;left:number;right:number};
const COLS=144,ROWS=192;
function portrait(texture:T.Texture,tile:Tile):Portrait{
  const image=texture.image as HTMLImageElement,canvas=document.createElement('canvas');canvas.width=COLS+1;canvas.height=ROWS+1;
  const context=canvas.getContext('2d',{willReadFrequently:true})!,sw=image.width/tile.columns,sh=image.height/tile.rows;
  context.drawImage(image,(tile.cell%tile.columns)*sw,Math.floor(tile.cell/tile.columns)*sh,sw,sh,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height).data,raw:Bounds[]=[];let top=ROWS,bottom=0,left=COLS,right=0;
  for(let y=0;y<=ROWS;y++){
    let min=COLS,max=0;for(let x=0;x<=COLS;x++)if(pixels[(y*(COLS+1)+x)*4+3]>155){min=Math.min(min,x);max=Math.max(max,x);}
    raw.push({min,max});if(max>min){top=Math.min(top,y);bottom=Math.max(bottom,y);left=Math.min(left,min);right=Math.max(right,max);}
  }
  // 平滑轮廓测量值，避免一缕头发或衣褶使整行背面纹理横向扭曲。
  const bounds=raw.map((_,y)=>{let min=0,max=0,sum=0;for(let j=-3;j<=3;j++){const b=raw[Math.max(0,Math.min(ROWS,y+j))],w=4-Math.abs(j);if(b.max>b.min){min+=b.min*w;max+=b.max*w;sum+=w;}}return sum?{min:min/sum,max:max/sum}:{min:COLS/2,max:COLS/2};});
  return {pixels,bounds,top,bottom,left,right};
}
function atlasUV(u:number,v:number,tile:Tile){return [(u+tile.cell%tile.columns)/tile.columns,(v+tile.rows-1-Math.floor(tile.cell/tile.columns))/tile.rows];}
function rowAt(source:Portrait,target:Portrait,y:number){return T.MathUtils.clamp(target.top+(y-source.top)/Math.max(1,source.bottom-source.top)*(target.bottom-target.top),0,ROWS);}

/** 前、后、侧绘像共同约束闭合网格，保持彩绘面容并提供可绕看的衣体体积。 */
export function createPaintedVolume(frontTexture:T.Texture,rearTexture:T.Texture,frontTile:Tile,rearTile:Tile,height:number,opacity:number,mounted=false,profileTexture=rearTexture,profileTile=rearTile){
  const front=portrait(frontTexture,frontTile),back=portrait(rearTexture,rearTile),profile=portrait(profileTexture,profileTile),width=height*.75,n=(COLS+1)*(ROWS+1),mask=new Uint8Array(n),distance=new Float32Array(n),rowDepth=new Float32Array(ROWS+1);
  for(let i=0;i<n;i++){mask[i]=front.pixels[i*4+3]>155?1:0;distance[i]=mask[i]?10000:0;}
  for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++){const i=y*(COLS+1)+x;if(!x||!y||x===COLS||y===ROWS)distance[i]=0;if(x)distance[i]=Math.min(distance[i],distance[i-1]+1);if(y)distance[i]=Math.min(distance[i],distance[i-COLS-1]+1);}
  for(let y=ROWS;y>=0;y--)for(let x=COLS;x>=0;x--){const i=y*(COLS+1)+x;if(x<COLS)distance[i]=Math.min(distance[i],distance[i+1]+1);if(y<ROWS)distance[i]=Math.min(distance[i],distance[i+COLS+1]+1);rowDepth[y]=Math.max(rowDepth[y],distance[i]);}
  const positions:number[]=[],frontUV:number[]=[],rearUV:number[]=[],profileUV:number[]=[],frontIndices:number[]=[],backIndices:number[]=[],sideIndices:number[]=[],edgeMap=new Map<string,{a:number;b:number;count:number}>();
  const sampleBounds=(p:Portrait,y:number)=>{const i=Math.floor(y),t=y-i,a=p.bounds[Math.max(0,Math.min(ROWS,i))],b=p.bounds[Math.max(0,Math.min(ROWS,i+1))];return {min:T.MathUtils.lerp(a.min,b.min,t),max:T.MathUtils.lerp(a.max,b.max,t)};};
  const radius=new Float32Array(ROWS+1),rowMax=new Float32Array(ROWS+1);
  // 厚度按连续解剖带平滑；不再把每行的手指、飘带宽度归一化为整个人的深度。
  for(let y=0;y<=ROWS;y++){
    let depth=0,total=0,max=0;
    for(let j=-10;j<=10;j++){const yy=T.MathUtils.clamp(y+j,0,ROWS),py=rowAt(front,profile,yy),pb=sampleBounds(profile,py),weight=11-Math.abs(j);depth+=(pb.max-pb.min)*weight;max+=rowDepth[yy]*weight;total+=weight;}
    radius[y]=Math.max(.05,Math.min(mounted&&1-y/ROWS<.60?1.18:.82,height*depth/total/COLS*.375));rowMax[y]=Math.max(1,max/total);
  }
  const globalProfileDepth=Math.max(...radius)*2+.05;
  for(let side=0;side<2;side++)for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++){
    const i=y*(COLS+1)+x,u=x/COLS,v=1-y/ROWS;
    const rounded=Math.sqrt(Math.max(0,1-Math.pow(1-T.MathUtils.clamp(distance[i]/rowMax[y],0,1),2)));
    const depth=.015+radius[y]*rounded;
    positions.push((u-.5)*width,v*height,side?-depth:depth);
    frontUV.push(...atlasUV(u,v,frontTile));
    // 固定的连续投影，不再逐行横向缩放后背，防止衣褶变成波浪条纹。
    const by=rowAt(front,back,y),bb=sampleBounds(back,by),fb=front.bounds[y];
    const fraction=T.MathUtils.clamp((x-fb.min)/Math.max(1,fb.max-fb.min),0,1),bx=T.MathUtils.lerp(bb.max,bb.min,fraction);
    rearUV.push(...atlasUV(bx/COLS,1-by/ROWS,rearTile));
    // 后背有自己的轮廓与三维坐标，绘像不再被压进正面轮廓。
    if(side){const proportional=(front.bottom-front.top)/Math.max(1,back.bottom-back.top),frontCenter=(front.left+front.right)*.5;positions[(i+n)*3]=((back.left+back.right)*.5-bx)/COLS*width*proportional+(frontCenter/COLS-.5)*width;}
    profileUV.push(0,0);
  }
  // 后脑、肩背、衣体都保留完整闭合曲面；平滑低频体积而非挤出逐行厚纸片。
  for(let iteration=0;iteration<14;iteration++){
    const next=positions.slice();
    for(let side=0;side<2;side++)for(let y=1;y<ROWS;y++)for(let x=1;x<COLS;x++){
      const i=y*(COLS+1)+x;if(!mask[i])continue;let sum=positions[(i+side*n)*3+2]*2,weight=2;
      for(const j of [i-1,i+1,i-COLS-1,i+COLS+1])if(mask[j]){sum+=positions[(j+side*n)*3+2];weight++;}
      next[(i+side*n)*3+2]=sum/weight;
    }
    for(let i=2;i<positions.length;i+=3)positions[i]=next[i];
  }
  for(let side=0;side<2;side++)for(let y=0;y<=ROWS;y++)for(let x=0;x<=COLS;x++){
    const i=y*(COLS+1)+x,py=rowAt(front,profile,y),pb=sampleBounds(profile,py);
    const px=profile.left+(.5+positions[(i+side*n)*3+2]/globalProfileDepth)*(profile.right-profile.left),mapped=atlasUV(T.MathUtils.clamp(px,pb.min+.8,Math.max(pb.min+.8,pb.max-.8))/COLS,1-py/ROWS,profileTile);
    profileUV[(i+side*n)*2]=mapped[0];profileUV[(i+side*n)*2+1]=mapped[1];
  }
  const triangle=(a:number,b:number,c:number)=>{
    if(!mask[a]||!mask[b]||!mask[c])return;
    frontIndices.push(a,b,c);backIndices.push(a+n,c+n,b+n);
    for(const [p,q] of [[a,b],[b,c],[c,a]]){const key=p<q?p+':'+q:q+':'+p;const edge=edgeMap.get(key);if(edge)edge.count++;else edgeMap.set(key,{a:p,b:q,count:1});}
  };
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){const a=y*(COLS+1)+x,b=a+1,c=a+COLS+1,d=c+1;triangle(a,c,b);triangle(b,c,d);}
  // 拆开仅在一点相触的轮廓支路，避免细飘带挤出后共用一条四面边。
  const rearOf=new Map<number,number>(),facesAt=new Map<number,number[]>();for(let i=0;i<n;i++)rearOf.set(i,i+n);
  for(let f=0;f<frontIndices.length;f+=3)for(const vertex of frontIndices.slice(f,f+3)){const faces=facesAt.get(vertex)??[];faces.push(f);facesAt.set(vertex,faces);}
  const duplicate=(vertex:number)=>{const result=positions.length/3;positions.push(...positions.slice(vertex*3,vertex*3+3));for(const a of [frontUV,rearUV,profileUV])a.push(...a.slice(vertex*2,vertex*2+2));return result;};
  for(const [vertex,faces] of facesAt){
    const remaining=new Set(faces);let first=true;
    while(remaining.size){const queue=[remaining.values().next().value!],component:number[]=[];remaining.delete(queue[0]);
      while(queue.length){const f=queue.pop()!;component.push(f);const neighbors=frontIndices.slice(f,f+3).filter(v=>v!==vertex);for(const candidate of remaining)if(frontIndices.slice(candidate,candidate+3).some(v=>v!==vertex&&neighbors.includes(v))){queue.push(candidate);remaining.delete(candidate);}}
      if(first){first=false;continue;}
      const copy=duplicate(vertex),rear=duplicate(vertex+n);rearOf.set(copy,rear);for(const f of component)for(let j=0;j<3;j++)if(frontIndices[f+j]===vertex)frontIndices[f+j]=copy;
    }
  }
  edgeMap.clear();backIndices.length=0;
  for(let i=0;i<frontIndices.length;i+=3){const [a,b,c]=frontIndices.slice(i,i+3);backIndices.push(rearOf.get(a)!,rearOf.get(c)!,rearOf.get(b)!);for(const [p,q] of [[a,b],[b,c],[c,a]]){const key=p<q?p+':'+q:q+':'+p,edge=edgeMap.get(key);if(edge)edge.count++;else edgeMap.set(key,{a:p,b:q,count:1});}}
  for(const {a,b,count} of edgeMap.values())if(count===1)sideIndices.push(b,a,rearOf.get(a)!,b,rearOf.get(a)!,rearOf.get(b)!);
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(frontUV,2));geometry.setAttribute('rearUV',new T.Float32BufferAttribute(rearUV,2));geometry.setAttribute('profileUV',new T.Float32BufferAttribute(profileUV,2));geometry.setIndex([...frontIndices,...backIndices,...sideIndices]);geometry.addGroup(0,frontIndices.length,0);geometry.addGroup(frontIndices.length,backIndices.length,1);geometry.addGroup(frontIndices.length+backIndices.length,sideIndices.length,2);geometry.computeVertexNormals();geometry.computeBoundingSphere();
  const material=new T.ShaderMaterial({transparent:true,depthWrite:true,toneMapped:false,side:T.FrontSide,uniforms:{frontMap:{value:frontTexture},rearMap:{value:rearTexture},profileMap:{value:profileTexture},opacity:{value:opacity},edgeSurface:{value:0},viewDirection:{value:new T.Vector3(0,0,1)}},
    vertexShader:'attribute vec2 rearUV;attribute vec2 profileUV;varying vec2 fUV;varying vec2 bUV;varying vec2 sUV;varying vec3 surfaceNormal;void main(){fUV=uv;bUV=rearUV;sUV=profileUV;surfaceNormal=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D frontMap;uniform sampler2D rearMap;uniform sampler2D profileMap;uniform float opacity;uniform float edgeSurface;varying vec2 fUV;varying vec2 bUV;varying vec2 sUV;varying vec3 surfaceNormal;void main(){vec4 front=texture2D(frontMap,fUV),back=texture2D(rearMap,bUV),profile=texture2D(profileMap,sUV);vec3 normal=normalize(surfaceNormal);vec3 color=edgeSurface<.5?front.rgb:back.rgb;if(edgeSurface>1.5)color=mix((front.rgb+back.rgb)*.5,profile.rgb,smoothstep(.3,.8,profile.a)*.65);float shape=.96+.04*abs(normal.z);gl_FragColor=vec4(color*shape,opacity);\n#include <colorspace_fragment>\n}'});
  // 每条边恰好属于两个三角面，真实检查开口与非流形边。
  const edges=new Map<string,number>();const indices=geometry.index!;for(let i=0;i<indices.count;i+=3){const a=indices.getX(i),b=indices.getX(i+1),c=indices.getX(i+2);for(const [p,q] of [[a,b],[b,c],[c,a]]){const key=p<q?p+':'+q:q+':'+p;edges.set(key,(edges.get(key)??0)+1);}}
  const nonManifoldEdges=[...edges.values()].filter(n=>n!==2).length;
  const backMaterial=material.clone(),sideMaterial=material.clone();backMaterial.uniforms.edgeSurface.value=1;sideMaterial.uniforms.edgeSurface.value=2;for(const key of ['frontMap','rearMap','profileMap']){backMaterial.uniforms[key].value=material.uniforms[key].value;sideMaterial.uniforms[key].value=material.uniforms[key].value;}
  const mesh=new T.Mesh(geometry,[material,backMaterial,sideMaterial]);mesh.name='painted-volume';mesh.userData={mapping:'固定表面投影',closed:nonManifoldEdges===0,nonManifoldEdges,frontTriangles:frontIndices.length/3,rearTriangles:backIndices.length/3,sideTriangles:sideIndices.length/3};return mesh;
}
