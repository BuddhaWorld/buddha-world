import * as T from 'three';

// 世界坐标纹理在建筑合批后仍连续，不需要额外下载贴图。
const surfaceGLSL=`
varying vec3 vHeavenPosition;
float heavenHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float heavenNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(heavenHash(i),heavenHash(i+vec2(1,0)),f.x),mix(heavenHash(i+vec2(0,1)),heavenHash(i+1.),f.x),f.y);}
vec3 heavenBump(vec3 surfNormal,float height,float face){
  vec3 sx=normalize(dFdx(-vViewPosition)),sy=normalize(dFdy(-vViewPosition));
  vec3 r1=cross(sy,surfNormal),r2=cross(surfNormal,sx);
  float determinant=dot(sx,r1)*face;
  vec3 gradient=sign(determinant)*(dFdx(height)*r1+dFdy(height)*r2);
  return normalize(abs(determinant)*surfNormal-gradient);
}`;

function finish(material:T.MeshStandardMaterial,kind:string,time:{value:number}){
  material.customProgramCacheKey=()=>`heaven-finish-v1-${kind}`;
  material.onBeforeCompile=shader=>{
    shader.uniforms.heavenTime=time;
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vHeavenPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHeavenPosition=(modelMatrix*vec4(transformed,1.)).xyz;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\nuniform float heavenTime;\n${surfaceGLSL}`);
    let color='',bump='',roughness='';
    if(kind==='water'){
      color=`vec2 waterPoint=vHeavenPosition.xz;
        float waveA=sin(dot(waterPoint,vec2(.85,1.2))+heavenTime*.42);
        float waveB=sin(dot(waterPoint,vec2(-1.35,.7))-heavenTime*.31);
        float waveFine=sin(dot(waterPoint,vec2(3.1,2.7))+heavenTime*.5);
        float waterHeight=waveA*.035+waveB*.023+waveFine*.004;
        float caustic=pow(.5+.5*sin(waterPoint.x*2.4+waveB*.8),12.)*pow(.5+.5*sin(waterPoint.y*2.8+waveA),6.);
        diffuseColor.rgb*=.88+.12*waveA;diffuseColor.rgb+=vec3(.09,.16,.13)*caustic;`;
      bump='normal=heavenBump(normal,waterHeight,faceDirection);';
    }else if(kind==='petal'){
      color='float petalLift=smoothstep(.34,.78,vHeavenPosition.y);diffuseColor.rgb=mix(diffuseColor.rgb*.9,mix(diffuseColor.rgb,vec3(1.),.22),petalLift);';
    }else{
      color=`vec3 surfacePoint=vHeavenPosition;
        float mineral=heavenNoise(surfacePoint.xz*.38+surfacePoint.y*.14);
        float vein=pow(.5+.5*sin(surfacePoint.x*.5+surfacePoint.z*.35+mineral*7.),12.);`;
      if(kind==='gold'){
        color+='diffuseColor.rgb*=.96+.04*mineral;';
        roughness='roughnessFactor=clamp(roughnessFactor+(mineral-.5)*.10,.24,.58);';
        bump='normal=heavenBump(normal,mineral*.004,faceDirection);';
      }else{
        color+=kind==='lapis'?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.68,.69),smoothstep(100.,620.,length(surfacePoint.xz)));':'';
        color+='diffuseColor.rgb*=.96+.04*mineral;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.79,.88,.85),vein*.22);';
        bump='normal=heavenBump(normal,mineral*.009+vein*.002,faceDirection);';
      }
    }
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n${color}`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\n${roughness}`).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>\n${bump}`);
  };
}

export function heavenStone(color:string,kind='jade'){
  const material=new T.MeshPhysicalMaterial({color,metalness:.07,roughness:.3,clearcoat:.38,clearcoatRoughness:.28,envMapIntensity:.8});
  material.userData.heavenSurface=kind;return material;
}

export function lotusWater(){
  const material=new T.MeshPhysicalMaterial({color:'#27878b',metalness:.04,roughness:.17,clearcoat:.8,clearcoatRoughness:.12,ior:1.333,envMapIntensity:1.25});
  material.userData.heavenSurface='water';return material;
}

/** 只处理天宫的建筑和园苑；人物、云雾、光背与故事场景不使用此材质流程。 */
export function finishHeaven(root:T.Group){
  const time={value:0},seen=new Set<T.Material>();let shadowCasters=0,proceduralMaterials=0;
  root.traverse(node=>{
    if(!(node instanceof T.Mesh)||!(node.material instanceof T.MeshStandardMaterial))return;
    const material=node.material,role=material.userData.heavenSurface as string|undefined;
    node.receiveShadow=!material.transparent;
    node.geometry.computeBoundingSphere();const bounds=node.geometry.boundingSphere!;
    // 远宫只保留光照明暗，避免巨大远宫遮住会场，也避免重绘远景阴影。
    node.castShadow=!material.transparent&&role!=='water'&&role!=='lapis'&&Math.hypot(bounds.center.x,bounds.center.z)<150&&bounds.radius<220;
    if(node.castShadow)shadowCasters++;
    if(seen.has(material))return;seen.add(material);
    if(material.transparent)return;
    const hsl=material.color.getHSL({h:0,s:0,l:0});
    const kind=role??(material.metalness>=.45&&hsl.h<.19?'gold':hsl.l>.55&&hsl.s<.42?'stone':'');
    if(!kind)return;
    if(kind==='gold'){material.metalness=.82;material.roughness=Math.max(.29,material.roughness*.84);material.envMapIntensity=1.4;}
    else if(kind==='stone'){material.metalness=.035;material.roughness=.47;}
    finish(material,kind,time);material.needsUpdate=true;proceduralMaterials++;
  });
  const previousTick=root.userData.tick;
  root.userData.tick=(seconds:number)=>{time.value=seconds;previousTick?.(seconds);};
  root.userData.heavenFinishes={ponds:4,lotuses:52,shadowCasters,proceduralMaterials};
}

/** 天空和暖日的离线卷积反射；不增加每帧镜面相机或资源请求。 */
export function heavenReflection(renderer:T.WebGLRenderer){
  const scene=new T.Scene(),material=new T.ShaderMaterial({side:T.BackSide,vertexShader:'varying vec3 direction;void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
    varying vec3 direction;
    void main(){vec3 n=normalize(direction);float upper=smoothstep(0.,.9,n.y);
      vec3 sky=mix(vec3(1.05,1.12,1.13),vec3(.42,.66,.92),upper);
      sky=mix(vec3(.30,.37,.34),sky,smoothstep(-.7,.08,n.y));
      float sun=max(0.,dot(n,normalize(vec3(-.55,.85,.45))));
      sky+=vec3(3.8,3.1,2.1)*pow(sun,180.)+vec3(.28,.22,.12)*pow(sun,12.);
      gl_FragColor=vec4(sky,1.);}`});
  const geometry=new T.SphereGeometry(20,32,16);scene.add(new T.Mesh(geometry,material));
  const pmrem=new T.PMREMGenerator(renderer),target=pmrem.fromScene(scene,.035,.1,100);
  pmrem.dispose();geometry.dispose();material.dispose();return target;
}
