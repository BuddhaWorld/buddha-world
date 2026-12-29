/** Heights of the existing walkable surfaces, also used to place character cutouts. */
export function storyGroundHeight(environment:string,x:number,z:number){
 if(environment==='sea')return 5.35;
 if(environment==='hell')return .1;
 if(environment==='courtyard'){
  for(let i=2;i>=0;i--)if(Math.abs(x-1)<(7-i*.3)/2&&Math.abs(z+4)<(5-i*.2)/2)return (i+1)*.22;
  return 0;
 }
 if(environment==='temple'){
  for(let i=3;i>=0;i--)if(Math.abs(x)<(12-i*.45)/2&&Math.abs(z+8)<(4-i*.4)/2)return (i+1)*.22;
  return .02;
 }
 if(environment==='home')return Math.abs(x)<5&&z> -5.5&&z<3.5?.055:.02;
 return 0;
}
