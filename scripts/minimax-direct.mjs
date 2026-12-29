import {spawn} from 'node:child_process';
import {isIP} from 'node:net';

let address,expiresAt=0;
function curl(args,input=''){
 return new Promise((resolve,reject)=>{
  const child=spawn('curl',args,{stdio:['pipe','pipe','pipe']});let output='',size=0;
  child.stdout.on('data',data=>{size+=data.length;if(size>32*1024*1024){child.kill();reject(new Error('语音接口返回过大。'));}else output+=data;});
  // Do not log request headers or the user's API key, including on network failures.
  child.stderr.resume();child.stdin.on('error',()=>{});child.on('error',reject);
  child.on('close',code=>code===0?resolve(output):reject(Object.assign(new Error(`国内直连请求未完成（网络状态 ${code}）。`),{cause:{code:`CURL_${code}`}})));
  child.stdin.end(input);
 });
}

/** Bind only this curl request to the physical interface; never edit proxy/routes/hosts. */
async function route(networkInterface){
 if(!/^en\d+$/.test(networkInterface))throw new Error('请指定已连接的本机网络接口。');
 if(!address||Date.now()>=expiresAt){
  const raw=await curl(['--interface',networkInterface,'--noproxy','*','--resolve','dns.alidns.com:443:223.5.5.5','--connect-timeout','8','--max-time','15','--silent','--show-error','https://dns.alidns.com/resolve?name=api.minimax.cn&type=A']);
  const answer=JSON.parse(raw).Answer?.find(a=>a.type===1&&isIP(a.data)===4);
  if(!answer)throw new Error('国内接口域名暂未解析成功。');
  address=answer.data;expiresAt=Date.now()+Math.min(answer.TTL??30,45)*1000;
 }
 return ['--interface',networkInterface,'--noproxy','*','--resolve',`api.minimax.cn:443:${address}`,'--connect-timeout','10','--max-time','180','--silent','--show-error','--request','POST','--header','@-'];
}
function response(output){
 const split=output.lastIndexOf('\n'),status=Number(output.slice(split+1));
 if(status<200||status>=300)throw new Error(`语音接口返回状态 ${status}，需核对请求结果。`);
 // Preserve int64 upload IDs exactly when handing them back to the provider.
 return JSON.parse(output.slice(0,split).replace(/("file_id"\s*:\s*)(\d{16,})/g,'$1"$2"'));
}
export async function postMiniMax(apiPath,payload,key,networkInterface){
 if(!['/v1/t2a_v2','/v1/get_voice','/v1/voice_clone'].includes(apiPath))throw new Error('不支持的语音接口路径。');
 const body=JSON.stringify(payload).replace(/("file_id"\s*:\s*)"(\d+)"/g,'$1$2');
 const output=await curl([...(await route(networkInterface)),'--data-binary',body,'--write-out','\n%{http_code}',`https://api.minimax.cn${apiPath}`],`Authorization: Bearer ${key}\nContent-Type: application/json\n`);
 return response(output);
}
export async function uploadMiniMax(file,key,networkInterface){
 if(!/^\/[^\r\n;]+\.wav$/.test(file))throw new Error('请使用本地参考录音。');
 const output=await curl([...(await route(networkInterface)),'--form','purpose=voice_clone','--form',`file=@${file};type=audio/wav`,'--write-out','\n%{http_code}','https://api.minimax.cn/v1/files/upload'],`Authorization: Bearer ${key}\n`);
 return response(output);
}
