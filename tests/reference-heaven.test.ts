import test from 'node:test';
import assert from 'node:assert/strict';
import {avenueRail,bridge,bridgeApproach,bridgeHeight,floweringTree,mainHall,mainStairs,pool,walkingHeight} from '../packages/world-atlas/heaven-layout.ts';

test('忉利天游览保留中央广场，花树根部与玉台接地',()=>{
 for(let x=-38;x<=38;x+=2)for(let z=-70;z<=140;z+=2)assert.equal(walkingHeight(x,z),0);
 const [x,y,z]=floweringTree;
 assert.equal(walkingHeight(x,z),y);
});

test('莲池两端都有桥面接岸，临池栏杆不挡桥口',()=>{
 const {left,right,z,width}=bridge;
 assert(left<pool.left&&right>pool.right);
 const {start,step}=avenueRail;
 assert(start-step*bridgeApproach.from>z+width/2);
 assert(start-step*bridgeApproach.to<z-width/2);
 for(let x=left;x<=right;x++){
  assert.equal(walkingHeight(x,z),bridgeHeight(x));
  assert(Math.abs(walkingHeight(x,z)-walkingHeight(x-1,z))<.3);
 }
 const middle=(left+right)*.5;
 assert(walkingHeight(middle,z)>7);
 assert(walkingHeight(middle,z+width)<0);
 assert(walkingHeight(middle,z-width)<0);
});

test('沿主阶进入殿内时不落入台基或穿到殿内地板下',()=>{
 const s=mainStairs;
 let previous=walkingHeight(s.x,-73);
 for(let z=-73;z>=mainHall.z;z-=.1){
  const height=walkingHeight(s.x,z);
  assert(height>=previous-1e-5,'高度不可倒退');
  assert(height-previous<1.25,'单步高度异常');
  previous=height;
 }
 assert.equal(previous,mainHall.y+1.4*mainHall.scale);
});
