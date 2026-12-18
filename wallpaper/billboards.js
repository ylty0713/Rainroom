// Camera-matched LED projection with white-light passes from both Blender cameras.
const Broadcast=(()=>{
 const overrides=new Map(),tokens=new Map();
 let lastMode='',dwell=8,pinned='cycle',gain=1;
 const tile=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
 const tv=tile(544,272),screen=tv.getContext('2d'),panel=tile(324,384),ink=panel.getContext('2d');
 const gate=tile(324,384),layer=gate.getContext('2d');
 const imp=file=>Object.assign(new Image(),{src:'assets/'+file});
 const art=['print.png','ads.png'].map(imp);
 const strip=imp('optical-sheet.jpg');
 const masks={};
 for(const [key,[x,y,w,h]] of Object.entries(irradiance.rects)){
  masks[key]={mask:imp('light-'+key+'.png'),map:tile(w,h),x,y,w,h,tag:''}
 }
 const ready=Promise.all([...art,strip,...Object.values(masks).map(a=>a.mask)].map(img=>img.decode()));
 let lastSlot=-1,frame=-2,cards;
 const lamps=[[414,37],[289,84],[647,197],[986,126],[1215,141],[1662,76]];
 const lampsP=[[153,719],[311,654],[494,667],[854,614]];
 const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>clamp(x)**2*(3-2*clamp(x));
 const blend=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*t));
 const rgb=(arr,k)=>'rgba('+arr.join(',')+','+k+')';
 function diffuser(c,w,h,pitch){
  const g=c.createLinearGradient(w*.19,0,w*.8,h);
  g.addColorStop(0,'rgba(212,245,255,.17)');g.addColorStop(.53,'rgba(198,218,239,.068)');g.addColorStop(1,'rgba(187,211,227,.11)');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.fillStyle='rgba(8,28,51,.143)';
  for(let i=2;i<h;i+=pitch)c.fillRect(0,i,w,1);
  c.fillStyle='rgba(22,37,51,.13)';
  for(let x=0;x<w;x+=34)c.fillRect(x,0,1,h)
 }
 function artboard(image,width,height){
  const card=tile(width,height),g=card.getContext('2d');
  const sw=image.naturalWidth,sh=image.naturalHeight;
  g.imageSmoothingQuality='high';
  const cover=Math.max(width/sw,height/sh),contain=Math.min(width/sw,height/sh);
  g.filter='brightness(68%) saturate(52%) blur(12px)';
  g.drawImage(image,(width-sw*cover*1.12)/2,(height-sh*cover*1.12)/2,sw*cover*1.12,sh*cover*1.12);
  g.filter='saturate(62%) contrast(83%) brightness(112%) blur(.55px)';
  const k=cover/contain<1.26?cover:contain;
  g.drawImage(image,(width-sw*k)/2,(height-sh*k)/2,sw*k,sh*k);
  g.filter='none';diffuser(g,width,height,6);return card
 }
 function colour(card){
  try{
   const c=tile(12,12).getContext('2d');c.drawImage(card,0,0,12,12);
   const a=c.getImageData(0,0,12,12).data;
   return [0,1,2].map(i=>{
    const rgb=[0,0,0];let total=0;
    for(let k=i*192;k<i*192+192;k+=4){
     const w=1+(Math.max(a[k],a[k+1],a[k+2])-Math.min(a[k],a[k+1],a[k+2]))/40;
     for(let j=0;j<3;j++)rgb[j]+=w*a[k+j];total+=w
    }
    return rgb.map(v=>Math.min(248,Math.round(v/total*1.29)))
   })
  }catch{return [[142,173,206],[159,189,210],[132,161,196]]}
 }
 async function replace(key,url){
  const token=(tokens.get(key)||0)+1;tokens.set(key,token);
  if(url){
   const img=new Image();img.src=url;await img.decode();
   if(token!==tokens.get(key))return;
   const card=key==='centerad'?artboard(img,544,272):artboard(img,324,384);
   overrides.set(key,{card,colors:colour(card)})
  }else overrides.delete(key);
  cards=null;lastSlot=-1;frame=-1
 }
 function options(v){
  dwell=Number(v.dwell);pinned=v.pinned;gain=Number(v.screen)/100;
  if(pinned!==lastMode){lastSlot=-1;lastMode=pinned}
 }
 const hues=i=>overrides.get('poster'+i)?.colors||irradiance.poster[i];
 function mount(i){
  if(overrides.has('poster'+i))return overrides.get('poster'+i).card;
  const c=tile(324,384),g=c.getContext('2d');
  const src=art[+!!i],q=i?i-1:1,k=src.width/2;
  g.imageSmoothingQuality='high';
  g.filter='saturate(50%) contrast(79%) brightness(116%) blur(1.18px)';
  g.drawImage(src,k*(q%2)+3,k*(q>>1)+3,k-6,k-6,-2,-2,328,388);
  g.filter='none';g.fillStyle='rgba(218,232,240,.069)';g.fillRect(0,0,324,384);diffuser(g,324,384,6);return c
 }
 function programme(t){
  if(!cards)cards=Array.from({length:5},(_,i)=>mount(i));
  const fixed=pinned!=='cycle',slot=fixed?Number(pinned):Math.floor(t/dwell)%5,next=(slot+1)%5,progress=fixed?0:clamp((t%dwell-dwell+2)/2);
  const u=ease(progress);
  if(lastSlot!==slot||u>0){
   ink.drawImage(cards[slot],0,0);
   if(u>0){
    // A soft diagonal exposure crosses the LED modules. Stagger only the optical dissolve.
    layer.clearRect(0,0,324,384);layer.drawImage(cards[next],0,0);
    const offset=u*750-375;
    const g=layer.createLinearGradient(offset,153,offset+391,242);
    g.addColorStop(0,'#fff');g.addColorStop(.24,'rgba(255,255,255,.94)');
    g.addColorStop(.5,'rgba(255,255,255,.5)');g.addColorStop(.76,'rgba(255,255,255,.06)');g.addColorStop(1,'rgba(255,255,255,0)');
    layer.globalCompositeOperation='destination-in';layer.fillStyle=g;layer.fillRect(0,0,324,384);layer.globalCompositeOperation='source-over';
    ink.drawImage(gate,0,0);
    const edge=ink.createLinearGradient(offset,153,offset+391,242);
    edge.addColorStop(0,'#d7edff00');edge.addColorStop(.5,'#e8f3ff32');edge.addColorStop(1,'#e7f4ff00');
    ink.fillStyle=edge;ink.globalAlpha=Math.sin(progress*Math.PI);ink.fillRect(0,0,324,384);ink.globalAlpha=1
   }
   lastSlot=u>0?-1:slot
  }
  return hues(slot).map((row,k)=>blend(row,hues(next)[k],ease((u-.17-.055*k)*1.79)))
 }
 function bounce(c,width,type,colours){
  const m=masks[(width>1600?'d-':'p-')+type];
  if(!m.mask.naturalWidth)return;
  const tag=colours.join();
  if(m.tag!==tag){
   const g=m.map.getContext('2d');
   g.clearRect(0,0,m.w,m.h);g.drawImage(m.mask,0,0);
   g.globalCompositeOperation='source-in';
   const sky=g.createLinearGradient(0,m.h*.26,0,m.h*.74);
   colours.forEach((col,i)=>sky.addColorStop(i/2,rgb(col,1)));
   g.fillStyle=sky;g.fillRect(0,0,m.w,m.h);g.globalCompositeOperation='source-over';m.tag=tag
  }
  c.save();c.globalCompositeOperation='lighter';c.globalAlpha=type==='poster'?.73*gain:.48*gain;
  c.drawImage(m.map,m.x,m.y);
  if(type==='poster'){
   // Light scattered by the wet steel ledge and rain immediately below the panel.
   // The secondary haze follows the lower bank as its last LEDs change.
   const [,,,,cx,cy,r]=irradiance.rects[(width>1600?'d-':'p-')+type];
   c.translate(cx+r*.041,cy+r*.19);c.scale(r*.52,r*.28);
   const haze=c.createRadialGradient(0,0,0,0,0,1);
   haze.addColorStop(0,rgb(colours[2],.15));haze.addColorStop(.46,rgb(colours[2],.067));haze.addColorStop(1,rgb(colours[2],0));
   c.fillStyle=haze;c.fillRect(-1,-1,2,2)
  }
  c.restore()
 }
 const gradeCache=new WeakMap();
 function face(ctx,strip,w,h,source,colour){
  const n=strip.length-1,curved=n>4;
  if(gain!==1){
   const dark=gradeCache.get(source)||tile(source.width,source.height);
   gradeCache.set(source,dark);
   const q=dark.getContext('2d');q.filter='brightness('+gain+')';q.drawImage(source,0,0);q.filter='none';source=dark
  }
  // Leave the copy on the flat face. The side strips carry the outer bars of the film.
  const uv=curved?[0,.007,.009,.016,.025,.037,.059,.10,.46,.79,.839,.865,.883,.897,.91,.922,.933,.946,.96,.974,.988,1]:Array.from({length:n+1},(_,i)=>i/n);
  ctx.save();
  for(let j=curved?1:0;j<n;j++){
   const [[x,y],[l,m]]=strip[j],[[r,s]]=strip[j+1];
   const sw=(uv[j+1]-uv[j])*source.width,sh=source.height;
   ctx.setTransform(((r-x)*w+(j===n-1?0:.95))/sw,(s-y)*h/sw,(l-x)*w/sh,(m-y)*h/sh,x*w,y*h);
   ctx.drawImage(source,uv[j]*source.width,0,sw,sh,0,0,sw,sh);
   if(curved&&j<7){
    ctx.fillStyle='rgba(12,32,59,'+(.026*Math.abs(j-7.5))+')';ctx.fillRect(0,0,sw,sh)
   }
  }
  ctx.restore();
  const [[x,y],[,m]]=strip[0],[[r]]=strip[n];
  ctx.save();ctx.translate((r+x)*w*.5,(m+y)*h*.5);ctx.scale((r-x)*w,(m-y)*h);
  ctx.globalCompositeOperation='lighter';
  const scatter=ctx.createRadialGradient(0,0,.18,0,0,1.4);
  scatter.addColorStop(0,rgb(colour,.064));scatter.addColorStop(.39,rgb(colour,.102));
  scatter.addColorStop(.56,rgb(colour,.053));scatter.addColorStop(1,rgb(colour,0));
  ctx.fillStyle=scatter;ctx.fillRect(-1.4,-1.4,2.8,2.8);
  ctx.restore();
  if(curved){
   // One continuous viewing-angle mask in projected coordinates. No per-strip steps.
   ctx.save();ctx.beginPath();
   const edges=strip.slice(1);
   for(const [[u,v]] of edges)ctx.lineTo(u*w,v*h);
   for(let j=edges.length-1;j>=0;j--){
    const [u,v]=edges[j][1];ctx.lineTo(u*w,v*h)
   }
   ctx.closePath();ctx.clip();
   const shade=ctx.createLinearGradient(x*w,0,r*w,0);
   for(const [at,amount] of [[0,0],[.55,0],[.68,.018],[.76,.045],[.82,.082],[.88,.134],[.935,.206],[1,.322]]){
    shade.addColorStop(at,'rgba(6,13,27,'+amount+')')
   }
   ctx.fillStyle=shade;ctx.fillRect(x*w-2,y*h-4,(r-x)*w+4,(m-y)*h+8);ctx.restore()
  }
 }
 function draw(c,proj,w,h,t,offline,run,blink=true,signalTime=t){
  if(!proj.screens)return;
  const cue=CodexCycle.at(run?t:0),id=cue.source;
  if(overrides.has('centerad')){
   const {card,colors}=overrides.get('centerad');
   bounce(c,w,'codex',colors);face(c,proj.screens.codex,w,h,card,colors[1])
  }else if(strip.naturalWidth){
   if(frame!==cue.stamp){
    screen.imageSmoothingQuality='medium';
    screen.drawImage(strip,id%15*320,Math.floor(id/15)*160,320,160,0,0,tv.width,tv.height);
    CodexCycle.breathe(screen,cue.pulse);diffuser(screen,tv.width,tv.height,5);frame=cue.stamp
   }
   const color=irradiance.movie[id].map(v=>Math.round(v*(1-.09*cue.pulse)));
   bounce(c,w,'codex',[color,color,color]);face(c,proj.screens.codex,w,h,tv,color)
  }
  if(art.every(img=>img.naturalWidth)){
   const tones=programme(run?t:0).map(row=>blend(row,[197,214,227],.093));
   bounce(c,w,'poster',tones);face(c,proj.screens.poster,w,h,panel,tones[1])
  }
  if(overrides.has('rightad')){
   const {card,colors}=overrides.get('rightad');face(c,iris[w>1600?'d':'p'],w,h,card,colors[1])
  }
  if(!blink)return;
  c.save();
  (w>h?lamps:lampsP).forEach(([x,y],i)=>{
   const pulse=(.5+.5*Math.cos(Math.PI*2*signalTime*(10+i%4)/20+3.73*i))**5;
   c.globalCompositeOperation='source-over';
   c.fillStyle='rgba(14,29,47,'+(.8*(1-pulse))+')';c.beginPath();c.arc(x+.5,y+1,2.6,0,7);c.fill();
   c.globalCompositeOperation='lighter';
   const halo=c.createRadialGradient(x,y,0,x,y,17);
   halo.addColorStop(0,'#ff8270');halo.addColorStop(.17,'#ff1c20ad');halo.addColorStop(.5,'#f4162929');halo.addColorStop(1,'#bc071100');
   c.fillStyle=halo;c.globalAlpha=.08+.92*pulse;c.fillRect(x-17,y-17,34,34);c.globalAlpha=1
  });
  c.restore()
 }
 return {draw,ready,replace,options}
})();