import {inflateSync} from 'node:zlib';
// 浏览器截图的无依赖像素检查：防止渲染器出错时空黑画面仍被交互测试判为通过。
export function inspectScreenshot(buffer){
 let width=0,height=0,channels=0;const parts=[];
 for(let pos=8;pos<buffer.length;){const n=buffer.readUInt32BE(pos),kind=buffer.toString('ascii',pos+4,pos+8),data=buffer.subarray(pos+8,pos+8+n);if(kind==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);channels=data[9]===6?4:data[9]===2?3:0;if(data[8]!==8||!channels)throw new Error('截图格式不受支持');}if(kind==='IDAT')parts.push(data);pos+=n+12;}
 const raw=inflateSync(Buffer.concat(parts)),stride=width*channels,pixels=Buffer.alloc(height*stride);let offset=0;
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){const filter=raw[offset++];for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0,v=raw[offset++];pixels[i]=(v+(filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):0))&255;}}
 let sum=0,count=0,dark=0,min=255,max=0;
 for(let y=Math.floor(height*.23);y<height*.63;y+=3)for(let x=Math.floor(width*.2);x<width*.8;x+=3){const i=(y*width+x)*channels,l=.2126*pixels[i]+.7152*pixels[i+1]+.0722*pixels[i+2];sum+=l;count++;if(l<15)dark++;min=Math.min(min,l);max=Math.max(max,l);}
 return {mean:Math.round(sum/count),darkFraction:dark/count,range:Math.round(max-min)};
}
