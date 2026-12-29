import * as T from 'three';

// Keep original sites. None of the outer halls is within range of the seats,
// the stairs or the walking paths. An orbit outside the court can reach them.
export function outerHalls(){
 const sites=[-108,108].map(x=>({x,y:-1,z:-92,scale:6.5,rotation:0,open:false}));
 for(let i=0;i<10;i++){
  const a=(i+.5)/10*Math.PI*2,r=230+(i%3)*60;
  const x=Math.sin(a)*r,z=Math.cos(a)*r-20;
  if(z< -60&&Math.abs(x)<48)continue;
  sites.push({x,y:2+i%3*7,z,scale:10+i%3*3,rotation:a+Math.PI,open:true});
 }
 return sites;
}
export type OuterHall=ReturnType<typeof outerHalls>[number];

// Delay all geometry, shadow work and material allocation until first approach.
// The two distances prevent flicker when orbiting near the boundary.
export function manageOuterHalls(root:T.Group,build:(site:OuterHall)=>T.Group){
 const sites=outerHalls().map(site=>({site,object:undefined as T.Group|undefined}));
 return (camera:T.Camera)=>{
  const eye=camera.position;
  for(const entry of sites){
   const {x,z}=entry.site;
   const radius=entry.object?.visible?124:112;
   const near=(eye.x-x)**2+(eye.z-z)**2<radius*radius;
   if(near&&!entry.object){
    entry.object=build(entry.site);
    root.add(entry.object);
   }
   if(entry.object)entry.object.visible=near;
  }
 };
}
