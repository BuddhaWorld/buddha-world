import './panorama.css';
import type {World} from '../../../packages/scene-runtime/world.ts';
import type {Ceremony} from './ceremony.ts';

export function mountPanorama(app:HTMLElement,world:World,ceremony:Ceremony){
  app.insertAdjacentHTML('beforeend',`
    <button id="panorama" hidden aria-label="飞览全景" title="飞览全景">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M6 12 12 6l6 6M12 6v12M6 16c-6 1-5 5 6 5s12-4 6-5"/>
      </svg><span>飞览全景</span>
    </button>
    <section id="panorama-view" aria-label="空中全景" hidden>
      <div id="panorama-drag" tabindex="0" aria-label="拖动环顾，双指或滚轮缩放，方向键环顾和升降，退出键返回原位"></div>
      <div class="panorama-dock">
        <p>拖动环顾 · 双指或滚轮缩放</p>
        <div>
          <button id="flight-down">降低</button><button id="flight-up">升高</button>
          <button id="flight-near" hidden>近观</button><button id="flight-play"></button><button id="flight-return">返回原位</button>
        </div>
      </div>
    </section>`);
  const get=(id:string)=>app.querySelector<HTMLButtonElement>('#'+id)!;
  const start=get('panorama'),view=get('panorama-view'),drag=get('panorama-drag');
  const back=get('flight-return'),play=get('flight-play'),flight=world.flight;
  const fingers=new Map<number,[number,number]>();
  const spread=()=>{
    const [a,b]=[...fingers.values()];
    return Math.max(1,Math.hypot(a[0]-b[0],a[1]-b[1]));
  };
  drag.onpointerdown=e=>{
    if(e.button!==0||fingers.size>=2)return;
    drag.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
  };
  drag.onpointermove=e=>{
    const last=fingers.get(e.pointerId);if(!last)return;
    const before=fingers.size>1?spread():0;
    fingers.set(e.pointerId,[e.clientX,e.clientY]);
    if(before)flight.scale(before/spread());
    else flight.orbit((last[0]-e.clientX)*Math.PI/drag.clientWidth,(last[1]-e.clientY)/drag.clientHeight);
  };
  drag.onlostpointercapture=e=>fingers.delete(e.pointerId);
  drag.onwheel=e=>{
    e.preventDefault();
    flight.scale(Math.exp(Math.max(-.35,Math.min(.35,e.deltaY*(e.deltaMode?.03:.001)))));
  };
  get('flight-down').onclick=()=>flight.orbit(0,-.13);
  get('flight-up').onclick=()=>flight.orbit(0,.13);
  const near=get('flight-near');
  near.onclick=()=>flight.toggleChannel();
  back.onclick=()=>flight.land();
  play.onclick=()=>get('ceremony-pause').click();
  document.addEventListener('keydown',e=>{
    if(!flight.active||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    e.stopImmediatePropagation();
    if(e.code==='Escape')flight.land();
    else if(e.code==='ArrowLeft'||e.code==='KeyA')flight.orbit(-.12,0);
    else if(e.code==='ArrowRight'||e.code==='KeyD')flight.orbit(.12,0);
    else if(e.code==='ArrowUp'||e.code==='KeyW')flight.orbit(0,.06);
    else if(e.code==='ArrowDown'||e.code==='KeyS')flight.orbit(0,-.06);
    else if(e.code==='Equal'||e.code==='NumpadAdd')flight.scale(.9);
    else if(e.code==='Minus'||e.code==='NumpadSubtract')flight.scale(1.1);
    else return;
    e.preventDefault();
  },true);

  function sync(){
    const scripture=ceremony.active&&ceremony.phase==='scripture';
    const ready=!ceremony.active||ceremony.phase==='entry'||scripture;
    if(!ready&&flight.active)world.endFlight();
    const show=ready&&world.sceneArtReady&&flight.supports(world.current?.environment??'')&&!world.cinematic&&
      !(world.firstPerson.enabled&&world.firstPerson.seated&&world.firstPerson.seatingProgress<1);
    if(start.hidden===show)start.hidden=!show;
    if(view.hidden===flight.active){
      view.hidden=!flight.active;
      app.classList.toggle('is-flying',flight.active);
      fingers.clear();
      if(flight.active){
        back.textContent=world.firstPerson.enabled&&world.firstPerson.seated&&world.current?.environment==='heaven'?'回到座席':'返回原位';
        drag.focus({preventScroll:true});
      }else if(show)start.focus({preventScroll:true});
    }
    if(flight.active){
      const channel=world.current?.environment==='sea'&&flight.settled;
      if(near.hidden===channel)near.hidden=!channel;
      if(channel){
        const label=flight.close?'全景':'近观';
        if(near.textContent!==label)near.textContent=label;
      }
      if(play.hidden===scripture)play.hidden=!scripture;
      const title=ceremony.running?'暂停':'继续';
      if(play.textContent!==title)play.textContent=title;
    }
    return flight.active;
  }
  start.onclick=()=>{world.startFlight();sync();};
  return sync;
}
