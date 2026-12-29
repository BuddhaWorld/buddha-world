// 从已审阅绘像制作本地运镜、流雾、灯光与火星短片；不生成或冒充人物表演。
import {chromium} from '@playwright/test';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawn,execFileSync} from 'node:child_process';
import {once} from 'node:events';
const output='apps/web/public/stories',fps=24;
mkdirSync(output,{recursive:true});mkdirSync('work/story-frames',{recursive:true});
const ffmpeg=process.env.STORY_FFMPEG??execFileSync('python3',['-c','import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())'],{env:{...process.env,PYTHONPATH:'work/media-tools'},encoding:'utf8'}).trim();
const browser=await chromium.launch({channel:'chrome',headless:true});
const page=await browser.newPage();
const images=Object.fromEntries(['brahmin-temple','brahmin-home','brahmin-sea','elder-vow'].map(id=>[id,'data:image/png;base64,'+readFileSync(`${output}/${id}.png`).toString('base64')]));
await page.evaluate(async images=>{
 window.storyImages={};for(const [id,src] of Object.entries(images)){const im=new Image();im.src=src;await im.decode();window.storyImages[id]=im;}
 window.storyCanvas=document.createElement('canvas');window.storyCanvas.width=1280;window.storyCanvas.height=720;
 window.storyDraw=({id,t,alpha=1})=>{
  const c=window.storyCanvas.getContext('2d'),im=window.storyImages[id],w=1280,h=720;
  const sea=id.includes('sea'),home=id.includes('home');
  c.save();c.globalAlpha=alpha;
  const zoom=1.04+.018*Math.sin(t*.10),pan=Math.sin(t*.09)*9;
  c.drawImage(im,-w*(zoom-1)*.5+pan,-h*(zoom-1)*.5,w*zoom,h*zoom);
  // 沸水的横向层流仅作用于远岸右侧，人物轮廓保持稳定。
  if(sea){c.save();c.beginPath();c.rect(w*.32,h*.37,w*.68,h*.46);c.clip();
   for(let y=270;y<590;y+=4){const dx=Math.sin(y*.04-t*1.8)*2.7;const sx=(w*.32+w*(zoom-1)*.5-pan)/(w*zoom)*im.width;const sy=(y+h*(zoom-1)*.5)/(h*zoom)*im.height;c.drawImage(im,sx,sy,im.width*.72/zoom,im.height*4/(h*zoom),w*.32+dx,y,w*.72,4.3);}
   c.restore();
  }
  // 粒子与流雾是真正逐帧变化的前景层。
  const count=sea?55:30;
  for(let i=0;i<count;i++){
   const seed=(i*137.507)%997/997,x=((seed*w+t*(sea?10:2)+Math.sin(t*.4+i)*9)%w+w)%w;
   const y=(h-((i*73.29+t*(sea?24:7))%h));
   c.globalAlpha=alpha*(sea?.18:.12)*(.5+.5*Math.sin(i+t*.8));
   c.fillStyle=sea?'#ffbe72':'#fff2b2';c.beginPath();c.ellipse(x,y,sea?1.4:.9,sea?2.5:1,0,0,Math.PI*2);c.fill();
  }
  c.globalAlpha=alpha;
  const fogCount=sea?9:home?0:3;
  for(let i=0;i<fogCount;i++){
   const x=((i*229+t*(sea?12:4))%(w+500))-250,y=sea?h*(.43+(i%4)*.105):h*.27+i*53;
   const g=c.createRadialGradient(x,y,0,x,y,240);g.addColorStop(0,sea?'rgba(159,182,172,.09)':'rgba(255,222,169,.028)');g.addColorStop(1,'rgba(160,180,175,0)');c.fillStyle=g;c.save();c.translate(0,y);c.scale(1,.24);c.translate(0,-y);c.fillRect(x-250,y-250,500,500);c.restore();
  }
  if(home){const glow=c.createRadialGradient(w*.12,h*.51,0,w*.12,h*.51,420);glow.addColorStop(0,`rgba(255,167,51,${.075+Math.sin(t*5)*.014+Math.sin(t*9)*.009})`);glow.addColorStop(1,'rgba(255,130,35,0)');c.fillStyle=glow;c.fillRect(0,0,w,h);}
  const vignette=c.createRadialGradient(w*.5,h*.45,h*.25,w*.5,h*.45,w*.68);vignette.addColorStop(0,'rgba(0,0,0,0)');vignette.addColorStop(1,'rgba(10,17,18,.20)');c.fillStyle=vignette;c.fillRect(0,0,w,h);c.restore();
 };
},images);
async function film(name,duration,shots,width=1280,height=720){
 const process=spawn(ffmpeg,['-y','-hide_banner','-loglevel','error','-f','image2pipe','-vcodec','mjpeg','-r',String(fps),'-i','pipe:0','-an','-vf',`scale=${width}:${height}`,'-c:v','libx264','-preset','fast','-crf',width<1280?'25':'21','-pix_fmt','yuv420p','-movflags','+faststart',`${output}/${name}.mp4`],{stdio:['pipe','ignore','pipe']});
 let errors='';process.stderr.on('data',b=>errors+=b);const done=once(process,'close');
 for(let f=0;f<duration*fps;f++){
  const t=f/fps,shot=[...shots].reverse().find(s=>t>=s.start),previous=shots[Math.max(0,shots.indexOf(shot)-1)];
  const jpg=await page.evaluate(({shot,previous,t})=>{const c=window.storyCanvas.getContext('2d');c.clearRect(0,0,1280,720);const elapsed=t-shot.start;
   if(shot!==previous&&elapsed<.8){window.storyDraw({id:previous.id,t});window.storyDraw({id:shot.id,t,alpha:elapsed/.8});}else window.storyDraw({id:shot.id,t});
   return window.storyCanvas.toDataURL('image/jpeg',.94).split(',')[1];
  },{shot,previous,t});
  if(!process.stdin.write(Buffer.from(jpg,'base64')))await once(process.stdin,'drain');
  if(f% (fps*5)===0)console.log(`${name} ${f/fps} / ${duration}`);
  if(name==='brahmin-film'&&[3,10,20,27].some(s=>f===s*fps))writeFileSync(`work/story-frames/${name}-${Math.round(t)}.jpg`,Buffer.from(jpg,'base64'));
 }
 process.stdin.end();const [code]=await done;if(code!==0)throw new Error(errors);console.log(`${name} 已完成`);
}
try{
 await film('brahmin-film',30,[{start:0,id:'brahmin-temple'},{start:7,id:'brahmin-home'},{start:13,id:'brahmin-sea'},{start:23,id:'brahmin-temple'}]);
 await film('elder-film',12,[{start:0,id:'elder-vow'}]);
 await film('brahmin-preview',6,[{start:0,id:'brahmin-sea'}],640,360);
 await film('elder-preview',6,[{start:0,id:'elder-vow'}],640,360);
}finally{await browser.close();}
