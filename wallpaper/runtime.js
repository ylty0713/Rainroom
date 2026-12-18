'use strict';
const $=s=>document.querySelector(s);
const defaults=Object.fromEntries(Object.entries(controls).map(([key,p])=>[key,p.value]));
const values={...defaults};
const demo=new URLSearchParams(location.search).has('demo');
let tucked=false,roomKey='',maxFrame=0,lensId='',newFiles={},applyTick=0,themeId=0;
let canvasReady=false;
const groups=[
 ['Room',['lamp','person','actor','left','right','depth','light']],
 ['Weather',['motion','intensity','beads','wind','flash','sound','volume','thunder']],
 ['City',['trains','beacons','windows','displays','dwell','screen']],
 ['Screens',['pinned','poster0','poster1','poster2','poster3','poster4','centerad','rightad']]
];
const uiText={
 Room:['Room','房间'], Weather:['Weather','天气'],City:['City','城市'],Screens:['Screens','大屏'],
 language:['Language','语言'],open:['Settings','设置'],exit:['Close','关闭'],reset:['Reset','恢复默认'],
 scene:['Rainy night','雨夜窗边'],keylamp:['Lamp','台灯'],keyperson:['Character','人物'],
 keycurtains:['Curtains','开合窗帘'],hide:['Hide controls · H','隐藏控制栏 · H'],
 train:['Maglev','磁浮列车'],depart:['Send train','现在发车'],choose:['Choose image','选择图片'],
 clear:['Restore','还原'],local:['Saved on this device','已保存到本机'],
 engine:['Save in wallpaper properties','长期设置请用壁纸属性'],
 failed:['Some layers could not be loaded','部分场景未能载入'],
 missing:['Could not load the scene assets','素材载入失败，请检查 assets 目录'],
 temporary:['Image available for this preview only','图片只在本次预览中生效'],
 invalid:['Image unavailable. Kept the previous image.','图片未能加载，已保留当前画面'],
 restore:['Press H to show controls','按 H 恢复控制栏'],done:['Scene reset','已恢复默认场景']
};
const t=key=>uiText[key][values.language==='zh'?1:0];
let appliedLanguage='';
function translatePanel(){
 if(appliedLanguage===values.language)return;
 appliedLanguage=values.language;
 const chinese=values.language==='zh';
 document.documentElement.lang=chinese?'zh-CN':'en';
 $('#langLabel').textContent=t('language');
 $('#open span').textContent=t('open');
 $('#reset').textContent=t('reset');
 $('#depart').textContent=t('depart');
 $('#depart').previousElementSibling.textContent=t('train');
 $('#scene').setAttribute('aria-label',t('scene'));
 for(const k of ['keylamp','keyperson','keycurtains','open','hide','exit']){
  const btn=$('#'+k);btn.title=t(k);btn.setAttribute('aria-label',t(k))
 }
 for(const [i,[key,ids]] of groups.entries()){
  $('#tabs').children[i].textContent=t(key);
  for(const id of ids){
   const p=controls[id],input=$('#'+id),label=chinese?zhLabels[id]:p.text;
   input.closest('.line').querySelector('label').textContent=label;
   if(p.type==='combo')p.options.forEach((o,j)=>input.options[j].text=chinese?zhLabels[id+'_'+j]:o.label);
   if(p.type==='file'){
    const clear=$('#'+id+'-clear');
    if(clear.disabled)$('#'+id+'-title').textContent=t('choose');
    clear.textContent=t('clear');clear.setAttribute('aria-label',t('clear')+' '+label)
   }
  }
 }
 $('#toast').classList.remove('show')
}
function buildUi(){
 const head=$('#tabs'),fields=$('#fields');
 function tab(i){
  [...head.children].forEach((n,j)=>n.setAttribute('aria-pressed',i===j));
  [...fields.children].forEach((n,j)=>n.hidden=i!==j);fields.scrollTop=0
 }
 for(const [i,[label,ids]] of groups.entries()){
  const el=document.createElement('button');el.textContent=label;el.onclick=()=>tab(i);head.append(el);
  const set=document.createElement('div');fields.append(set);
  for(const id of ids){
   const p=controls[id],line=document.createElement('div');line.className='line';set.append(line);
   const l=document.createElement('label');l.htmlFor=id;l.textContent=p.text;line.append(l);
   const input=document.createElement(p.type==='combo'?'select':'input');input.id=id;
   if(p.type==='combo'){
    for(const item of p.options)input.add(new Option(item.label,item.value));
   }else if(p.type==='slider'){
    input.type='range';input.min=p.min;input.max=p.max;input.step='1'
   }else if(p.type==='bool')input.type='checkbox';
   else if(p.type==='file'){
    input.type='file';input.accept='.png,.jpg,.jpeg,.webp,.bmp';
    const wrap=document.createElement('label');wrap.className='upload';wrap.htmlFor=id;
    const desc=document.createElement('span');desc.id=id+'-title';wrap.append(desc,input);
    const clear=document.createElement('button');clear.id=id+'-clear';clear.disabled=true;
    clear.onclick=()=>{input.value='';changeFile(id,null,true)};
    input.onchange=()=>{if(input.files[0])changeFile(id,input.files[0],true)};
    line.append(wrap,clear);continue
   }
   line.append(input);
   if(p.type==='slider'){
    const out=document.createElement('output');out.htmlFor=id;out.id=id+'-value';line.append(out)
   }
   input.oninput=()=>change({[id]:input.type==='checkbox'?input.checked:input.value},true)
  }
  if(i===2){
   const line=document.createElement('div');line.className='line';
   const label=document.createElement('span');
   const run=document.createElement('button');run.id='depart';run.onclick=()=>{change({trains:true},true);night.depart()};
   line.append(label,run);set.append(line)
  }
 }
 $('#language').onchange=e=>change({language:e.target.value},true);
 tab(0);
}
buildUi();
// All visible scenery is rendered by Cycles. Thin, moving streaks stay on the window.
const portrait=matchMedia('(max-aspect-ratio: 1/1)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const canvas=$('#rain'),ctx=canvas.getContext('2d'),motion=$('#motion');
const light=$('#light'),volume=$('#volume'),sound=$('#sound');
let tipTimer,w,h,ac,master,playing=false;
function notify(text){
 $('#toast').textContent=text;$('#toast').classList.add('show');clearTimeout(tipTimer);
 tipTimer=setTimeout(()=>$('#toast').classList.remove('show'),2100)
}
// Positions are in the coordinate system of the glass. City rays shift relative to it.
const scene=$('#scene'), city=$('#city img'), intensity=$('#intensity'),depth=$('#depth'),beads=$('#beads');
const planes=[$('#city'),canvas,$('#sill'),$('#bed'),$('#drape'),$('#clouds'),$('#transit'),$('#lcd'),$('#fabric'),$('#table')];
const lens=document.createElement('canvas'),lc=lens.getContext('2d');
const uniform=(lo,hi)=>lo+Math.random()*(hi-lo);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b));
let sx=0,sy=0,tx=0,ty=0,px=0,py=0,rv=0,ph=0,last=0,lastWet=0,clock=0;
let active=false,ratio=1,dpr=1,scale=1,rect=[],runs=[],spray=[],raf=0,readyToken=0;
let touchStart,dragged=false,fadeTouch;
const limit=()=>Number(intensity.value)/100;
const pxSize=()=>Math.max(.7,Math.min(1.45,Math.hypot(innerWidth,innerHeight)/1630));
function water(x,y,size,initial=false){
 const mass=size*size;
 return {x,y,mass,v:initial?uniform(8,42):0,age:initial?uniform(1,9):0,
  hold:initial?0:uniform(.2,3.8),seed:uniform(0,999),life:uniform(7,24),trail:[],stretch:uniform(1,1.35)}
}
function falling(first){
 const z=Math.random()**1.7;
 return {x:uniform(rect[0],rect[2]+60),y:first?Math.random()*h:uniform(-30,0),
  speed:uniform(.41,.65)+z*.72,alpha:uniform(.074,.235)*(1.26-z*.32),length:uniform(.008,.018)+z*.014,dx:uniform(.87,1.12),z}
}
function seed(){
 const area=(rect[2]-rect[0])*(rect[3]-rect[1])/(scale*scale);
 rv=Math.round(Math.min(1580,area*.00159)*limit());
 ph=Math.round(Math.min(1040,area*.00113)*limit());
 spray=Array.from({length:ph},()=>falling(true));runs=[];
 for(let i=0;i<rv;i++){
  let size=.53+Math.random()**2.75*1.28;
  const big=i<Math.floor(rv*.026);
  if(big)size=uniform(2,2.81);
  const d=water(uniform(rect[0],rect[2]),uniform(rect[1],rect[3]),size,big);
  d.age=uniform(1,6);runs.push(d)
 }
}
function move(){
 const k=+depth.value/100,reach=Math.min(innerWidth,innerHeight*1.6,1800)*k;
 const offsets=[.010,-.009,-.009,-.018,-.031,.010,.010,-.011,-.010,-.011];
 planes.forEach((el,i)=>{
  const dx=px*reach*offsets[i],dy=py*reach*offsets[i]*.56;
  el.style.transform='translate3d('+(sx+dx).toFixed(2)+'px,'+(sy+dy).toFixed(2)+'px,0)';
 });
}
function fit(){
 scene.classList.remove("ready");active=false;
 const tall=portrait.matches;
 ratio=tall?1170/2532:2560/1440;
 const over=tall?1.085:1.072;
 w=Math.round(Math.max(innerWidth,innerHeight*ratio)*over);h=Math.round(w/ratio);
 sx=(innerWidth-w)*(tall?.5:.478);sy=(innerHeight-h)*(tall?.43:.5);
 scale=pxSize();dpr=Math.min(devicePixelRatio,1.75,2950/Math.max(w,h));
 canvas.width=Math.ceil(w*dpr);canvas.height=Math.ceil(h*dpr);
 ctx.setTransform(dpr,0,0,dpr,0,0);
 for(const el of planes){el.style.width=w+'px';el.style.height=h+'px'}
 rect=tall?[0,h*.075,w,h*.627]:[.023*w,0,.885*w,.798*h];
 night.fit(tall,w,h);
 seed();move();
 const current=++readyToken;
 requestAnimationFrame(async()=>{
  try{
   await Promise.all([...scene.querySelectorAll('.plane img')].map(img=>img.decode()));
   if(current!==readyToken)return;
   lens.width=Math.round(470*ratio);lens.height=470;
   lc.setTransform(-1,0,0,-1,lens.width,lens.height);
   lc.drawImage(city,0,0,lens.width,lens.height);
   scene.classList.add('ready');canvasReady=true;active=true;animate()
  }catch{
   if(current===readyToken){notify(t('failed'));scene.classList.remove('ready');active=false;ctx.clearRect(0,0,w,h)}
  }
 })
}
// Impact, surface tension, coalescence and a thinning, evaporating trail.
function flow(dt){
 const threshold=1.88-.32*limit(),buckets=new Map(),cell=10*scale;
 for(const a of runs){
  a.age+=dt;a.hold-=dt;
  const size=Math.sqrt(a.mass);
  if(a.age>a.life)a.mass-=dt*.85;
  const i=Math.floor(a.x/cell),j=Math.floor(a.y/cell);
  if(a.v<.4 && (size<threshold||a.hold>0)){
   const key=i+2048*j;if(!buckets.has(key))buckets.set(key,[]);
   buckets.get(key).push(a);continue
  }
  if(a.hold>0)continue;
  const capillary=(size-threshold)*178;
  const drag=a.v*(1.38+.56*Math.sin(a.seed+clock*3.4));
  a.v=clamp(a.v+(capillary+22*Math.sin(clock*6+a.seed)-drag)*dt,0,146);
  if(a.v>1){
   if(!a.trail.length||a.y-a.trail.at(-1).y>1.55*scale)a.trail.push({x:a.x,y:a.y,t:clock});
   a.x+=scale*dt*(Math.sin(a.seed+clock*6)*2.4+Math.sin(a.y*.23)*a.v*.073);
   a.y+=a.v*dt*scale;
   a.mass-=dt*a.v*.0092;
   if(Math.random()<dt*.34){a.hold=uniform(.19,.7);a.v=0}
  }
 }
 for(const a of runs){
  a.trail=a.trail.filter(p=>clock-p.t<1.53);
  if(a.v<1)continue;
  const i=Math.floor(a.x/cell),j=Math.floor(a.y/cell);
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const set=buckets.get(i+dx+2048*(j+dy));if(!set)continue;
   for(const b of set){
    if(b.mass<=0||a===b)continue;
    if((b.x-a.x)**2+(b.y-a.y)**2>scale*scale*(Math.sqrt(a.mass)+Math.sqrt(b.mass))**2)continue;
    a.x+=(b.x-a.x)*b.mass/(a.mass+b.mass);a.mass=Math.min(12,a.mass+b.mass);b.mass=0
   }
  }
 }
 runs=runs.filter(a=>a.mass>.044&&a.y<rect[3]+22);
 let budget=Math.min(rv-runs.length,5);
 while(budget-->0)runs.push(water(uniform(rect[0],rect[2]),uniform(rect[1],rect[3]),.57+Math.random()**2.72*1.357));
 if(Math.random()<dt*(.6+limit()*2)&&runs.length){
  const a=runs[Math.floor(Math.random()*runs.length)];a.mass=Math.max(4.19,a.mass);a.hold=0
 }
}
function drop(a){
 const x=a.x,y=a.y,size=Math.sqrt(a.mass),r=size*scale*1.38;
 if(r<=0)return;
 if(a.trail.length>1){
  const pts=a.trail;
  ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);
  for(const p of pts)ctx.lineTo(p.x,p.y);
  ctx.lineTo(x,y);ctx.strokeStyle='rgba(176,222,244,.175)';
  ctx.lineWidth=Math.max(.65,r*.51);ctx.globalAlpha=clamp(1-(clock-pts.at(-1).t)/1.53);ctx.stroke()
 }
 const fade=clamp(a.age*3.1),ry=r*(a.stretch+Math.min(.59,a.v/194));
 if(size<.96){
  ctx.globalAlpha=fade*(.16+.136*size);ctx.fillStyle='#c1e9ff';ctx.beginPath();ctx.arc(x,y,r*.77,0,Math.PI*2);ctx.fill();return
 }
 ctx.save();ctx.globalAlpha=fade*.87;
 ctx.beginPath();ctx.moveTo(x,y-ry);
 ctx.bezierCurveTo(x+r*.87,y-ry,x+1.5*r,y+ry,x,y+ry);
 ctx.bezierCurveTo(x-1.4*r,y+ry,x-r*.9,y-ry,x,y-ry);ctx.closePath();
 ctx.clip();
 // Sample a wider, inverted patch of the actual distant city inside the droplet.
 const u=clamp(1-(x-.019*px*innerWidth*depth.value/100)/w,.05,.95);
 const v=clamp(1-y/h,.05,.95);
 ctx.drawImage(lens,u*lens.width-15,v*lens.height-19,30,38,x-r,y-ry,2*r,2*ry);
 ctx.fillStyle='rgba(0,14,21,.45)';ctx.fillRect(x-r,y-ry,2*r,1.15*ry);
 ctx.strokeStyle='#def6ff';ctx.lineWidth=Math.max(.74,r*.35);ctx.globalAlpha=fade*(.53+.43*Math.sin(a.seed)**2);
 ctx.beginPath();ctx.ellipse(x,y+.18*ry,.77*r,.65*ry,0,.64,2.45);ctx.stroke();
 ctx.fillStyle='#f9fcff';ctx.beginPath();ctx.ellipse(x-r*.34,y-ry*.41,r*.177,r*.288,.38,0,2*Math.PI);ctx.fill();
 ctx.restore()
}
function wet(dt){
 ctx.clearRect(0,0,w,h);
 if(!motion.checked||!limit())return;
 clock+=dt;
 const slant=.118+.041*Math.sin(clock*.61)+.018*Math.sin(clock*1.21);
 ctx.save();ctx.beginPath();ctx.rect(rect[0],rect[1],rect[2]-rect[0],rect[3]-rect[1]);ctx.clip();
 ctx.lineCap='round';
 for(let i=0;i<spray.length;i++){
  const a=spray[i],d=dt*a.speed*h;
  a.y+=d;a.x-=d*slant*a.dx;
  if(a.y>rect[3]+50||a.x<rect[0]){spray[i]=falling(false);continue}
  const len=a.length*h,dx=len*slant*a.dx;
  ctx.strokeStyle=a.z>.56?'#c3e1ea':'#90c5da';
  ctx.lineWidth=scale*(.66+.63*a.z);ctx.globalAlpha=a.alpha*(.63+limit()*.67);
  ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(a.x+dx*.67,a.y-len*.67);ctx.stroke();
  ctx.globalAlpha=a.alpha*.41;ctx.beginPath();ctx.moveTo(a.x+dx*.67,a.y-len*.67);ctx.lineTo(a.x+dx,a.y-len);ctx.stroke()
 }
 if(beads.checked){flow(dt);for(const a of runs)drop(a)}
 ctx.restore()
}
function tick(now){
 raf=0;
 if(document.hidden||host.paused||!active)return;
 if(now-maxFrame+1<1000/host.fps){wake();return}maxFrame=now;
 const changed=tx!==px||ty!==py;
 const dt=clamp((now-last)/1000,.001,.067);last=now;
 const easing=1-Math.exp(-dt*5.7);
 px+=(tx-px)*easing;py+=(ty-py)*easing;
 const moving=Math.abs(px-tx)+Math.abs(py-ty)>.0006;
 if(!moving){px=tx;py=ty}
 if(moving||changed)move();
 const raining=motion.checked&&limit()>0;
 if(raining&&now-lastWet>32){wet(Math.min(.067,(now-lastWet)/1000));lastWet=now}
 night.tick(now);wake()
}
function wake(){if(host.paused)return;if(!raf&&active&&!document.hidden)raf=requestAnimationFrame(tick)}
function animate(){
 if(!motion.checked||!limit())ctx.clearRect(0,0,w,h);
 if(!active)return;wake()
}
function aim(e){
 if(e.target?.closest?.('aside,#dock')||!+depth.value||document.body.classList.contains('interior')&&!document.body.classList.contains('view'))return;
 if(e.pointerType==='touch'){
  if(!touchStart)return;
  if(Math.hypot(touchStart.x-e.clientX,touchStart.y-e.clientY)>6)dragged=true;
  tx=clamp((touchStart.x-e.clientX)*3.2/innerWidth,-1,1);ty=clamp((touchStart.y-e.clientY)*3.2/innerHeight,-1,1)
 }else{
  tx=clamp(e.clientX/innerWidth*2-1,-1,1);ty=clamp(e.clientY/innerHeight*2-1,-1,1)
 }
 wake()
}
function center(){tx=ty=0;wake()}
addEventListener('pointermove',aim,{passive:true});
document.documentElement.addEventListener('pointerleave',center);addEventListener('blur',center);
addEventListener('pointerdown',e=>{dragged=false;if(e.pointerType==='touch'&&!e.target.closest('aside,nav,input,a')){touchStart={x:e.clientX,y:e.clientY};clearTimeout(fadeTouch)}},{passive:true});
function release(){if(touchStart){touchStart=null;fadeTouch=setTimeout(center,560)}}
addEventListener('pointerup',release);addEventListener('pointercancel',release);
function initAudio(){
 ac=new AudioContext();master=ac.createGain();master.gain.value=0;master.connect(ac.destination);
 rainLevel=ac.createGain();rainLevel.gain.value=0;rainLevel.connect(master);
 thunderLevel=ac.createGain();thunderLevel.gain.value=0;thunderLevel.connect(master);
 // Broadband rain and brief, unpitched water impacts. Nothing is streamed.
 const rate=ac.sampleRate,n=rate*19,buffer=ac.createBuffer(2,n,rate);
 for(let ch=0;ch<2;ch++){
  const data=buffer.getChannelData(ch);let low=0,mid=0;
  for(let i=0;i<n;i++){
   const white=Math.random()*2-1;
   low+=.017*(white-low);mid+=.23*(white-mid);
   data[i]=low*.51+mid*.093+white*.015
  }
  for(let j=0;j<2450;j++){
   const offset=Math.random()*n|0,gain=.035*Math.random()**2,len=rate*(.006+Math.random()*.055)|0;
   let x=0;
   for(let k=0;k<len;k++){x+=(Math.random()*2-1-x)*.54;data[(offset+k)%n]+=gain*x*(1-k/len)**3}
  }
 }
 const rain=ac.createBufferSource();rain.buffer=buffer;rain.loop=true;rain.connect(rainLevel);rain.start()
}

let rainLevel,thunderLevel;
function rumble(delay){
 if(!ac||!playing||+$('#thunder').value===0)return;
 // Broad band, low-passed noise with staggered arrivals and decaying echoes.
 const rate=ac.sampleRate,len=Math.floor(rate*6.5);
 const buf=ac.createBuffer(2,len,rate);
 const bursts=[[0,.95,1.49],[.37,.54,1.04],[.92,.57,1.06],[1.73,.34,1.1],[2.73,.2,.95]];
 for(let ear=0;ear<2;ear++){
  let x=0,y=0,fizz=0;const samples=buf.getChannelData(ear);
  for(let i=0;i<len;i++){
   const t=i/rate-ear*.016,n=Math.random()*2-1;
   x+=.027*(n-x);y+=.026*(x-y);fizz+=.155*(n-fizz);
   let gain=0;
   for(let j=0;j<bursts.length;j++){
    const b=bursts[j],s=t-b[0];if(s>0)gain+=b[1]*(1-Math.exp(-s*26))*Math.exp(-s*b[2]);
   }
   samples[i]=Math.tanh(2.35*y+.16*fizz*Math.exp(-t*3))*gain*(.74+.22*Math.sin(9.8*t+Math.sin(t*13.1)))*Math.min(1,(len-i)/rate*2)
  }
 }
 const src=ac.createBufferSource();src.buffer=buf;src.connect(thunderLevel);src.onended=()=>src.disconnect();src.start(ac.currentTime+delay)
}
function updateSound(){
 const want=Boolean(values.sound);
 if(want&&!ac){try{initAudio()}catch{return}}
 playing=want;if(!ac)return;
 if(host.paused||document.hidden){if(ac.state==='running')ac.suspend().catch(()=>{});return}
 if(want&&ac.state==='suspended')ac.resume().catch(()=>{});
 master.gain.setTargetAtTime(want?1:0,ac.currentTime,.19);
 rainLevel.gain.setTargetAtTime(want&&values.motion?values.volume/100:0,ac.currentTime,.18);
 thunderLevel.gain.setTargetAtTime(want?values.thunder/100:0,ac.currentTime,.18)
}
function placeCurtains(){
 // Independent left and right returns, slightly overlapping when closed.
 const tall=portrait.matches,l=(1-values.left/100),r=(1-values.right/100);
 $('#curtainL').style.transform='translateX('+(-l*(tall?48:43))+'%) scaleX('+(1-.13*l)+')';
 $('#curtainR').style.transform='translateX('+(r*(tall?48:44))+'%) scaleX('+(1-.13*r)+')';
 const closed=(values.left+values.right)/200;
 $('#scene').style.setProperty('--light',values.light/100*(1-.17*closed*closed));
 scene.classList.toggle('lit',values.lamp);$('#keycurtains').setAttribute('aria-pressed',closed>.73)
}
async function loadRoom(force=false){
 const k=portrait.matches?'p':'d',who=values.person?values.actor:'empty';
 const lit=values.lamp, next=k+who+lit;
 if(!force&&next===roomKey)return;
 const id=++themeId,refit=lensId!==k||!canvasReady;
 roomKey=next;
 const entries={
  '#sill img':lit?'frame':'frame-off','#table img':lit?'lit':'dark',
  '#bed img':who+(lit?'':'-off')
 };
 if(refit)Object.assign(entries,{'#city img':'city','#drape img':'drape','#curtainL':'left','#curtainR':'right'});
 const pending=await Promise.all(Object.entries(entries).map(async([sel,name])=>{
  const url='assets/'+k+'-'+name+'.png',old=$(sel);
  if(old.src===new URL(url,document.baseURI).href)return null;
  const img=new Image();img.src=url;img.alt='';await img.decode();return {old,img,sel}
 })).catch(()=>null);
 if(id!==themeId)return;
 if(!pending){roomKey='';notify(t('missing'));return}
 for(const part of pending){
  if(!part)continue;
  const {old,img,sel}=part;
  if(refit||old===city){
   old.setAttribute('src',img.getAttribute('src'));
  }else{
   const wrap=old.parentNode;
   if(!wrap)continue;
   wrap.querySelectorAll('.fading').forEach(f=>f.remove());
   wrap.insertBefore(img,old);
   old.classList.add('fading');setTimeout(()=>old.remove(),380)
  }
 }
 lensId=k;placeCurtains();if(refit||force)fit()
}
function preferDock(){
 const show=demo||!host.engine||values.dock;
 $('#dock').hidden=!show||tucked;
 if($('#dock').hidden)$('#panel').hidden=true;
 $('#source').textContent=t(host.engine?'engine':'local')
}
function setUi(){
 translatePanel();
 for(const [id,p] of Object.entries(controls)){
  if(p.type==='file'||id==='dock')continue;
  const e=$('#'+id);
  if(p.type==='bool')e.checked=values[id];else e.value=values[id];
  if(p.type==='slider')$('#'+id+'-value').textContent=values[id]+(id==='dwell'?'s':'%')
 }
 for(const id of ['lamp','person'])$('#key'+id).setAttribute('aria-pressed',values[id]);
 preferDock()
}
function normal(id,v){
 const p=controls[id];
 if(p.type==='bool')return v===true||v==='true'||v===1||v==='1';
 if(p.type==='slider')return Number.isFinite(+v)?Math.min(p.max,Math.max(p.min,Math.round(+v))):p.value;
 if(p.type==='combo')return p.options.some(o=>o.value===String(v))?String(v):p.value;
 return String(v||'')
}
function change(patch,local=false){
 const before=values.intensity;
 for(const [id,raw] of Object.entries(patch)){
  if(!Object.hasOwn(controls,id))continue;
  const v=normal(id,raw);
  if(controls[id].type==='file'){
   if(v!==values[id])changeFile(id,v,false)
  }else if(id==='actor'&&local)values.person=true;
  values[id]=v
 }
 setUi();Broadcast.options(values);placeCurtains();
 if(local&&!host.engine)try{localStorage.setItem('rr47.web.v1',JSON.stringify(Object.fromEntries(Object.entries(values).filter(([k])=>controls[k].type!=='file'))))}catch{}
 if(!+depth.value)px=py=tx=ty=0;
 if(active){night.refresh();if(before!==values.intensity)seed();move();animate()}
 updateSound();loadRoom()
}
// Store only files explicitly selected in the stand-alone viewer. Engine paths stay in its own preferences.
function storage(fn){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('Rainroom47-billboards',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('art');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('art','readwrite');
   const result=fn(tx.objectStore('art'));tx.oncomplete=()=>{db.close();resolve(result.result)};tx.onabort=()=>reject(tx.error)
  }
 })
}
function engineURL(path){
 let s=path.replace(/\\/g,'/').replace(/^file:\/+/i,'').replace(/^([A-Za-z])%3A/i,'$1:');
 if(!/^[a-z]:\//i.test(s))throw Error('Local images only');
 return 'file:///'+s.replace(/#/g,'%23').replace(/\?/g,'%3F')
}
async function changeFile(id,data,save){
 const token=(newFiles[id]||0)+1;newFiles[id]=token;
 let url='',name='';
 try{
  if(typeof data==='string'&&data){
   url=engineURL(data);name=data.split(/[\\/]/).pop();
   try{name=decodeURIComponent(name)}catch{}
  }else if(data){url=URL.createObjectURL(data);name=data.name}
  await Broadcast.replace(id,url);
  if(token!==newFiles[id])return;
  $('#'+id+'-title').textContent=name||t('choose');$('#'+id+'-clear').disabled=!data;
  if(save&&!host.engine)await storage(store=>data?store.put(data,id):store.delete(id)).catch(()=>notify(t('temporary')))
 }catch{if(token===newFiles[id])notify(t('invalid'))}
 finally{if(url.startsWith('blob:'))URL.revokeObjectURL(url)}
}
$('#open').onclick=()=>$('#panel').hidden=!$('#panel').hidden;
$('#exit').onclick=()=>$('#panel').hidden=true;
$('#hide').onclick=()=>{tucked=true;preferDock();notify(t('restore'))};
$('#keylamp').onclick=()=>change({lamp:!values.lamp},true);
$('#keyperson').onclick=()=>change({person:!values.person},true);
$('#keycurtains').onclick=()=>change(values.left+values.right>145?{left:17,right:14}:{left:100,right:100},true);
$('#reset').onclick=()=>{
 for(const id in controls)if(controls[id].type==='file'){changeFile(id,null,true);$('#'+id).value=''}
 change({...defaults,dock:host.engine,language:values.language},true);notify(t('done'))
};
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.key==='Escape')$('#panel').hidden=true;
 if(e.key.toLowerCase()==='h'){tucked=!$('#dock').hidden;values.dock=true;preferDock()}
});
addEventListener('pointerdown',()=>{if(playing&&ac?.state==='suspended')ac.resume().catch(()=>{})});
addEventListener('resize',()=>{clearTimeout(applyTick);applyTick=setTimeout(()=>loadRoom(true),80)});
host.pause=()=>{if(host.paused||document.hidden){cancelAnimationFrame(raf);raf=0}else{last=performance.now();wake()}updateSound()};
document.addEventListener('visibilitychange',host.pause);
host.receive=props=>{
 const patch={};for(const id in props)if(controls[id]&&props[id]&&'value'in props[id])patch[id]=props[id].value;
 if('dock'in patch)tucked=false;
 change(patch)
};
if(host.engine)host.receive(host.pending);
else{
 let prefs={};try{prefs=JSON.parse(localStorage.getItem('rr47.web.v1')||'{}')}catch{}
 if(reduced.matches)prefs={depth:0,displays:false,beacons:false,trains:false,motion:false,wind:0,...prefs};
 change(prefs);
 for(const id in controls)if(controls[id].type==='file')
  storage(store=>store.get(id)).then(data=>{if(data&&!newFiles[id]&&!host.engine)changeFile(id,data,false)}).catch(()=>{})
}
