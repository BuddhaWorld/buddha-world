import * as T from 'three';
import manifest from '../../content/art-reference/runtime-textures.json';

type Variant = {file:string;bytes:number;width:number;height:number};
const variants:Record<string,{high:Variant;compact:Variant}> = manifest;
type Resource = {file:string;texture:T.Texture;status:'loading'|'ready'|'error';pending:Promise<void>;cancel?:()=>void;generation:number};
const resources = new Map<string,Resource>();
const byTexture = new Map<T.Texture,Resource>();
let compact = false;

export function configureTextures(small:boolean){compact=small;}
export function textureURL(file:string){
 // The four story panoramas span the whole view. Cropping them to a phone
 // already discards most of their width, so keep all the available detail.
 const panorama=file.startsWith('stories/')&&file.includes('-environment-');
 return import.meta.env.BASE_URL+(variants[file]?.[compact&&!panorama?'compact':'high'].file??file);
}

function load(resource:Resource){
  const generation=++resource.generation;
  resource.status='loading';
  resource.pending=new Promise<void>(resolve=>{
    const image=new Image();
    const finish=(ok:boolean)=>{
      clearTimeout(timer);image.onload=image.onerror=null;resource.cancel=undefined;
      if(resource.generation===generation){
        resource.status=ok?'ready':'error';
        if(ok){
          // A one-pixel placeholder may already have immutable GPU storage.
          // Keep the material's texture object, but replace and re-upload its source.
          resource.texture.dispose();resource.texture.source=new T.Source(image);resource.texture.needsUpdate=true;
        }
      }
      resolve();
    };
    const timer=setTimeout(()=>{finish(false);image.src='';},15000);
    image.onload=()=>finish(true);image.onerror=()=>finish(false);
    resource.cancel=()=>{resource.generation++;finish(false);image.src='';};
    image.src=textureURL(resource.file);
  });
}

export function sceneTexture(file:string,normal=false){
  const cached=resources.get(file);
  if(cached)return cached.texture;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
  if(normal){const context=canvas.getContext('2d')!;context.fillStyle='#8080ff';context.fillRect(0,0,1,1);}
  const texture=new T.Texture(canvas);texture.needsUpdate=true;
  texture.colorSpace=normal?T.NoColorSpace:T.SRGBColorSpace;texture.anisotropy=8;
  const resource:Resource={file,texture,status:'loading',pending:Promise.resolve(),generation:0};
  resources.set(file,resource);byTexture.set(texture,resource);load(resource);
  return texture;
}

/** Collect only textures used by the active scene, including shader uniforms. */
export function sceneResources(root:T.Object3D){
  const used=new Set<T.Texture>();
  root.traverseVisible(object=>{
    const materials=(object as T.Mesh).material;
    if(!materials)return;
    for(const material of Array.isArray(materials)?materials:[materials]){
      for(const value of Object.values(material))if(value instanceof T.Texture)used.add(value);
      if(material instanceof T.ShaderMaterial)for(const uniform of Object.values(material.uniforms))if(uniform.value instanceof T.Texture)used.add(uniform.value);
    }
  });
  return [...used].flatMap(texture=>{const resource=byTexture.get(texture);return resource?[resource]:[];});
}
export async function settleResources(used:Resource[]){await Promise.all(used.map(r=>r.pending));return used.filter(r=>r.status==='error').map(r=>r.file);}
export function retryResources(used:Resource[]){for(const resource of used)if(resource.status==='error')load(resource);}
export function textureReady(texture:T.Texture){return byTexture.get(texture)?.pending??Promise.resolve();}
export function releaseTexture(file:string){const resource=resources.get(file);if(!resource)return;resource.cancel?.();resource.texture.dispose();byTexture.delete(resource.texture);resources.delete(file);}
export function disposeTextures(){for(const file of [...resources.keys()])releaseTexture(file);}
