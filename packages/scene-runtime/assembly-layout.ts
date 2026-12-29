/** 固定种子的全周群像：近处留间隔，远处与上空逐层延伸。 */
export type AssemblyPlacement={x:number;y:number;z:number;height:number;layer:'middle'|'near'|'far'|'sky';variant:number};
// 对应 environments.ts 的圆场：圆心 (0, -1)、半径 38；额外留出衣摆和羽翼的宽度。
export const assemblyCourt={x:0,z:-1,radius:38,clearance:4};
export const outerAttendeeSeats=[13,18,23,28].flatMap(z=>[-43,43].map(x=>({x,z})));
export function assemblyLayout(variantCount=60){
  let seed=813;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const people:AssemblyPlacement[]=[];
  // 六十张逐一分散在圆场外围，圆场内部不放任何小会众。
  const reserved=outerAttendeeSeats.map(p=>[p.x,p.z,3.6]);
  for(let attempt=0;people.length<60&&attempt<20000;attempt++){
    const x=(random()-.5)*128,z=-70+random()*108;
    const radius=Math.hypot(x-assemblyCourt.x,z-assemblyCourt.z);
    if(Math.abs(x)<5.8||radius<assemblyCourt.radius+assemblyCourt.clearance||radius>78)continue;
    if(reserved.some(([px,pz,r])=>Math.hypot(x-px,z-pz)<r))continue;
    if(people.some(p=>Math.hypot(x-p.x,z-p.z)<6.2))continue;
    people.push({x,y:.4,z,height:3.6+random()*1.5,layer:'middle',variant:(people.length*37)%variantCount});
  }
  if(people.length!==60)throw new Error('中景会众位置不足');
  const middle=people.slice();
  const ring=(radius:number,y:number,spacing:number,layer:AssemblyPlacement['layer'],phase:number)=>{
    const count=Math.floor(Math.PI*2*radius/spacing);
    for(let i=0;i<count;i++){
      const a=(i+.15+(random()-.5)*.25)/count*Math.PI*2+phase;
      const r=radius+(random()-.5)*1.5;
      const x=Math.sin(a)*r,z=Math.cos(a)*r-5;
      // 所有群像均避开圆场，远处仍环绕整周。
      if(Math.hypot(x-assemblyCourt.x,z-assemblyCourt.z)<assemblyCourt.radius+assemblyCourt.clearance)continue;
      if(layer==='near'&&z>0&&Math.abs(x)<13)continue;
      if(layer==='near'&&(middle.some(p=>Math.hypot(x-p.x,z-p.z)<6.2)||reserved.some(([px,pz,r])=>Math.hypot(x-px,z-pz)<r)))continue;
      people.push({x,y:y+random()*.55,z,height:(layer==='sky'?4.0:3.1)+random()*1.0,layer,variant:Math.floor(random()*variantCount)});
    }
  };
  for(let i=0;i<10;i++)ring(33+i*7.7,.4,6.9,'near',i*2.39996);
  for(let i=0;i<34;i++)ring(115+i*12.8,.4,8.3,'far',i*2.39996+.7);
  for(let tier=0;tier<5;tier++)for(let ringIndex=0;ringIndex<9;ringIndex++){
    const r=125+ringIndex*43+tier*3;
    ring(r,10+r*(.09+tier*.155)+(ringIndex%2)*2,10.8,'sky',tier*.71+ringIndex*2.39996);
  }
  return people;
}
