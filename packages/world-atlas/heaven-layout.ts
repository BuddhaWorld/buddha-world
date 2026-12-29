// The same bounds drive stonework, the water opening and walking height.
export const pool={left:51,right:146,near:69,far:-63,y:-.55};
export const bridge={left:46,right:151,z:-41,width:9};
export function bridgeHeight(x:number){
 const t=(x-bridge.left)/(bridge.right-bridge.left);
 return .13+7.4*4*t*(1-t);
}
export const avenueRail={start:144,step:8.75,bays:24};
export const bridgeApproach={
 from:Math.floor((avenueRail.start-bridge.z-bridge.width/2)/avenueRail.step),
 to:Math.ceil((avenueRail.start-bridge.z+bridge.width/2)/avenueRail.step)
};
export const treeCourt={x:-162,z:-181,w:115,d:61,y:51};
export const floweringTree=[-164,treeCourt.y,-165,77] as const;
export const terraces=[
 {z:-158,width:560,depth:100,y:7},{z:-254,width:710,depth:96,y:20},
 {z:-356,width:890,depth:108,y:34},{z:-476,width:1120,depth:132,y:47}
];
export const mainHall={x:112,y:35.3,z:-169,scale:4.3};
const landing=mainHall.z+12.55*mainHall.scale;
const front=-74.76,steps=44;
export const mainStairs={x:112,front,depth:(front-landing)/steps,width:47,steps,top:mainHall.y,landing};

// Local dimensions of the raised floor and five front steps of jewelPavilion.
export function pavilionFloor(dx:number,dz:number){
 if(Math.abs(dx)<=4.5&&dz<=12.55&&dz>7.86){
  return .275+.23*Math.min(4,Math.floor((12.55-dz)/.9));
 }
 if(Math.abs(dx)<=11.5&&Math.abs(dz)<=8)return 1.4;
 for(let j=3;j>=0;j--){
  if(Math.abs(dx)<=13-j*.35&&Math.abs(dz)<=9.5-j*.3)return .33+.3*j;
 }
 return 0;
}

// Shared front edges keep the skyline and the floor under the walker aligned.
export function galleryBay(i:number,j:number){
 const width=81+9*j,x=i*width+27*j;
 const top=94+j*45+16*Math.cos(x*.005+j*.33)+6*Math.sin(x*.014+j*.7);
 return {x,z:-554-j*111+x*x*.000087,top,width};
}

export function walkingHeight(x:number,z:number){
 const t=treeCourt,s=mainStairs;
 if(Math.abs(x-t.x)<t.w/2&&Math.abs(z-t.z)<t.d/2)return t.y;
 if(Math.abs(x-t.x)<t.w/2+10.5&&Math.abs(z-t.z)<t.d/2+13)return 31;
 if(x>=bridge.left&&x<=bridge.right&&Math.abs(z-bridge.z)<=bridge.width/2)return bridgeHeight(x);
 if(x>pool.left&&x<pool.right&&z>pool.far&&z<pool.near)return pool.y+.1;
 const {x:hx,y:hy,z:hz,scale}=mainHall;
 const deck=pavilionFloor((x-hx)/scale,(z-hz)/scale);
 if(deck>0)return hy+deck*scale;
 if(Math.abs(x-s.x)<s.width/2&&z<=s.front&&z>=-119){
  return z<=s.landing?s.top:(Math.floor((s.front-z)/s.depth)+1)*s.top/s.steps;
 }
 if(x>23&&x<201&&z<=-119&&z> -219)return 35.3;
 if(z< -465){
  for(let j=3;j>=0;j--){
   const i=Math.round((x-27*j)/(81+9*j));
   if(Math.abs(i)>9)continue;
   const bay=galleryBay(i,j),front=bay.z+(x-bay.x)*bay.x*.000174;
   if(z<=front&&z>front-126)return bay.top;
  }
 }
 for(let j=terraces.length-1;j>=0;j--){
  const tier=terraces[j],front=tier.z+tier.depth/2,prev=terraces[j-1]?.y??0,steps=Math.ceil((tier.y-prev)/.42);
  if(Math.abs(x)<21&&z>front&&z<front+steps*.9)return prev+Math.ceil((front+steps*.9-z)/.9)*(tier.y-prev)/steps;
  if(Math.abs(x)<tier.width/2&&Math.abs(z-tier.z)<=tier.depth/2)return tier.y;
 }
 return 0;
}
