// Budget the final framebuffer, not the CSS viewport. The composer and canvas
// need the same resolution or the scene is filtered a second time on output.
export function displayRatio(width:number,height:number,fine:boolean,scale:number){
 if(!fine)return Math.max(.8,scale);
 // QHD at 16:9. Rotate the same long-edge budget on phones and preserve
 // the full field of view on other aspect ratios. Never shrink large windows.
 const longEdge=Math.max(1,width,height);
 const ratio=Math.max(1,2560/longEdge);
 // WebGLRenderer floors fractional dimensions. Correct only a rounding loss.
 return Math.floor(longEdge*ratio)<2560?ratio*(1+Number.EPSILON):ratio;
}

export function nextScale(scale:number,intervals:readonly number[]){
 const slow=intervals.filter(t=>t>25).length;
 if(slow>=intervals.length/3)return Math.max(.7,Math.round((scale-.15)*100)/100);
 if(slow<=intervals.length/12&&scale<1)return Math.min(1,Math.round((scale+.15)*100)/100);
 return scale;
}
