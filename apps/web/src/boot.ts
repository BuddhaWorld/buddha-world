const route=new URLSearchParams(location.search);
const inAssembly=route.get('法会')==='地藏经'||['品','句','章节','定帧'].some(k=>route.has(k));
async function boot(){
 if(inAssembly){
  document.title='佛经世界 · 地藏菩萨本愿经';
  await import('./style.css');
  await import('./main.ts');
  const nav=document.querySelector('.masthead .tools');
  if(nav&&!document.querySelector('#atlas-return')){
   const a=document.createElement('a');a.id='atlas-return';a.href='?场景=trayastrimsa';a.className='tool';a.title='返回诸境地图';a.setAttribute('aria-label','返回诸境地图');a.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2Z"/><path d="M9 3v16M15 5v16"/></svg><span>诸境地图</span>';a.style.cssText='display:flex;align-items:center;justify-content:center;text-decoration:none;color:inherit';nav.prepend(a);
  }
 }else await import('./atlas.ts');
}
boot().catch(()=>{
 document.querySelector('#app')!.innerHTML='<div class="loading" role="alert"><h1>暂时未能进入佛经世界</h1><p>请检查连接后重新进入。</p><button id="retry">重新进入</button></div>';
 document.querySelector('#retry')?.addEventListener('click',()=>location.reload());
});
