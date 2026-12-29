import * as T from 'three';
export function lightBody(color:string,intensity:number,opacity:number){
  const material=new T.MeshPhysicalMaterial({color,metalness:0.12,roughness:0.42,transparent:true,opacity,depthWrite:false,emissive:color,emissiveIntensity:intensity,clearcoat:0.45,clearcoatRoughness:0.3,iridescence:0.8,iridescenceIOR:1.35,side:T.FrontSide});
  Object.assign(material,{iridescenceThicknessMinimum:240,iridescenceThicknessMaximum:640});
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float facing=clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0);
      float edge=pow(1.0-facing,2.3);
      vec3 spectral=0.5+0.5*cos(6.28318*(vec3(0.02,0.35,0.69)+facing*0.64));
      outgoingLight+=spectral*edge*0.7;
      diffuseColor.a=mix(diffuseColor.a*0.87,min(0.91,diffuseColor.a+0.13),edge);
      #include <opaque_fragment>
    `);
  };
  return material;
}

/** 暖白毫光、虹彩衍射环与细射线；所有光都在人物透明图后方。 */
export class Radiance {
  group=new T.Group();material:T.ShaderMaterial;origin=new T.Vector3();rays?:T.Mesh;
  constructor(public radius=1,public extent=6,emitRays=true){
    const reach=emitRays?extent:radius*2.85;
    this.material=new T.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending,side:T.DoubleSide,
      uniforms:{angle:{value:0},motion:{value:0},strength:{value:1},radius:{value:radius},reach:{value:reach},longRays:{value:emitRays?1:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`
        varying vec2 v;
        uniform float angle,motion,strength,radius,reach,longRays;
        float band(float r,float center,float width){return exp(-pow((r-center)/width,2.));}
        vec3 spectrum(float x){
          return .5+.5*cos(6.283185*(vec3(0.,.33,.67)+x));
        }
        void main(){
          vec2 p=(v-.5)*2.*reach;float r=length(p)/radius;
          float a=atan(p.y,p.x);float edge=1.-smoothstep(reach*.84,reach,length(p));
          // A thin warm inner ring and two broad, softly diffracted rainbow rings.
          float inner=band(r,.91,.012)+.23*band(r,.91,.07);
          float ring1=band(r,1.55,.085),ring2=band(r,2.35,.115);
          vec3 col=vec3(1.,.86,.58)*inner*.65;
          col+=spectrum((r-1.55)*5.2+.03)*(ring1*.69+ring2*.50);
          col+=vec3(1.,.91,.72)*exp(-r*r*1.25)*.29;
          // Angular modulation gives fine imperfect spokes instead of a solid sunburst disk.
          float spokes=pow(max(0.,sin(a*87.+sin(a*13.)*2.)),22.);
          float wisps=pow(max(0.,sin(a*47.3+sin(a*21.)*1.8)),42.);
          float radial=smoothstep(.70,1.03,r)*exp(-r*(longRays>.5?.66:1.65));
          vec3 rayColor=mix(vec3(1.,.94,.78),spectrum(r*.31+a*.12+angle*.025),.66);
          col+=rayColor*(spokes*.28+wisps*.40)*radial;
          float flare=pow(max(0.,cos(a*4.)),140.)*exp(-r*1.1)*smoothstep(.75,1.1,r);
          col+=vec3(1.,.9,.7)*flare*.18;
          float breathing=1.+motion*.025;
          gl_FragColor=vec4(col*strength*breathing,edge);
        }`});
    const disc=new T.Mesh(new T.PlaneGeometry(reach*2,reach*2),this.material);
    disc.name=emitRays?'buddha-prismatic-radiance':'bodhisattva-prismatic-halo';
    this.group.name='prismatic-halo';this.group.add(disc);if(emitRays)this.rays=disc;
    this.group.userData={style:'虹彩同心光圈',radius,reach,large:emitRays};
  }
  update(camera:T.Camera,motion:number,strength:number){
    this.group.getWorldPosition(this.origin);const delta=camera.position.clone().sub(this.origin);
    this.material.uniforms.angle.value=Math.atan2(delta.x,delta.z)+delta.y*.013;
    this.material.uniforms.motion.value=motion;this.material.uniforms.strength.value=strength;
  }
}
