// The moving scenery shares the camera and the coordinates of its rendered plate.
const night = (() => {
 const el = id => document.getElementById(id);
 const sky=el('clouds'),skyCtx=sky.getContext('2d',{alpha:false}),transit=el('transit'),pen=transit.getContext('2d'),lcd=el('lcd'),dial=lcd.getContext('2d');
 const number=id=>Number(el(id).value)/100, enabled=id=>el(id).checked;
 const lim=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
 const mix=(a,b,t)=>a+(b-a)*t;
 const fade=x=>x*x*(3-2*x);
 const rand=(a,b)=>a+Math.random()*(b-a);
 let fw=0,fh=0,portraitMode=false,proj,lightPoints=[],lastTime='',flashOrigin,bolt=[];
 let airTime=0,time=0,lastFrame=0,lastSky=-1,nextBolt=16,flashAt=-20,nextTrain=1.6,leaves=-30,drift=0;
 // Draw the digits in exactly the plane of the blank physical display, not a fixed overlay.
 const segments=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
 function screenPoint(x,y){
  const a=proj.lcd,u=x/226,v=y/104;
  return [0,1].map(i=>mix(mix(a[0][i],a[1][i],u),mix(a[3][i],a[2][i],u),v)*(i?lcd.height:lcd.width))
 }
 function polygon(c,points,color){
  c.fillStyle=color;c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);c.closePath();c.fill()
 }
 function drawClock(){
  if(!proj)return;
  const now=new Date();if(location.search==='?film')now.setHours(23,47);const digits=[now.getHours(),now.getMinutes()].map(v=>('0'+v).slice(-2)).join('');
  if(lastTime===digits)return;
  lastTime=digits;lcd.dataset.localTime=digits.slice(0,2)+':'+digits.slice(2);
  dial.clearRect(0,0,lcd.width,lcd.height);
  const dark='#13222c',ink='#243543';
  for(let i=0;i<4;i++){
   const cx=[35,81,145,191][i];
   for(const [key,dx,cy,vert] of [['a',0,16,0],['b',16,34,1],['c',16,70,1],['d',0,88,0],['e',-16,70,1],['f',-16,34,1],['g',0,52,0]]){
    const shape=[[-16,0],[-11.7,-4.6],[11.7,-4.6],[16,0],[11.7,4.6],[-11.7,4.6]];
    polygon(dial,shape.map(([u,v])=>screenPoint(cx+dx+(vert?v:u),cy+(vert?u:v))),segments[Number(digits[i])].includes(key)?dark:'rgba(44,53,55,.055)')
   }
  }
  for(const y of [38,66])polygon(dial,[[108,y-5],[118,y-5],[118,y+5],[108,y+5]].map(([x,y])=>screenPoint(x,y)),ink)
 }
 setInterval(drawClock,1000);
 document.addEventListener('visibilitychange',drawClock);
 // Low-resolution volumetric-looking cloud field, with independently advected octaves.
 const lattice=Float32Array.from({length:65536},()=>Math.random());
 function n(x,y){
  let i=Math.floor(x),j=Math.floor(y),f=fade(x-i),g=fade(y-j);
  let a=i&255,b=(i+1)&255,c=(j&255)*256,d=((j+1)&255)*256;
  return mix(mix(lattice[c+a],lattice[c+b],f),mix(lattice[d+a],lattice[d+b],f),g)
 }
 let field;
 function clouds(){
  let W=sky.width,H=sky.height;
  const data=field.data;
  for(let j=0;j<H;j++){
   const y=j/H,y2=portraitMode?(y-.142)*1.95:y;
   const z=lim((y2+.052)/.445);
   for(let i=0;i<W;i++){
    let x=i/W,x2=(portraitMode?x*.49:x)*5.7;
    let yy=y2*12,xx=x2-drift;
    let v=.45*n(xx,yy)+.26*n(2.1*xx-.5*drift,2.14*yy+.48)+.16*n(4.63*xx+drift,4.19*yy)+.085*n(xx*8,yy*8)+.045*n(17*xx,17*yy);
    let value=(v-.48)*(.9-.35*z),k=(j*W+i)*4;
    data[k]=5+31*z+value*48;data[k+1]=17+62*z+value*93;data[k+2]=36+99*z+value*140;data[k+3]=255
   }
  }
  skyCtx.putImageData(field,0,0)
 }
 function strike(manual=false){
  if(!proj)return;
  if(enabled('flash')&&time-flashAt>3.2){
   flashAt=time;
   const start=portraitMode?rand(.21,.71):rand(.375,.716);
   flashOrigin=[fw*start,fh*(portraitMode?.22:.095)];
   const root=[fw*start,fh*(portraitMode?.131:.004)];
   bolt=[];let p=root;
   for(let i=0;i<23;i++){
    const pt=[p[0]+rand(-.012,.011)*fw,p[1]+rand(.003,.011)*fh*(portraitMode?.66:1)];
    bolt.push([p,pt,1]);
    if(i%7===3){let t=pt;for(let j=0;j<7;j++){let q=[t[0]+rand(-.007,.003)*fw,t[1]+rand(.0009,.005)*fh];bolt.push([t,q,.38]);t=q}}
    p=pt
   }
  }
  nextBolt=time+rand(25,53);
  if(playing&&number('thunder')>0)rumble(manual?1.1:rand(1.55,3.9))
 }
 function lightning(){
  const t=time-flashAt;
  let f=enabled('flash')&&t>=0&&t<1.85?Math.sin(Math.min(1,t/.114)*Math.PI/2)*Math.exp(-t*2.95):0;
  if(f>.002){
   const [x,y]=flashOrigin;
   const grad=pen.createRadialGradient(x,y,0,x,y,fw*.375);
   grad.addColorStop(0,'rgba(190,215,255,'+f*.56+')');grad.addColorStop(1,'rgba(91,140,246,0)');
   pen.fillStyle=grad;pen.fillRect(0,0,fw,fh);
   pen.lineCap='round';pen.shadowColor='#94c8ff';pen.shadowBlur=9;
   for(let [a,b,width] of bolt){
    pen.beginPath();pen.lineWidth=width*1.6;pen.moveTo(...a);pen.lineTo(...b);
    pen.strokeStyle='rgba(220,246,255,'+f*.74*width+')';pen.stroke()
   }
   pen.shadowBlur=0
  }
  if(f>.002||scene.style.getPropertyValue('--pulse')!=='0')scene.style.setProperty('--pulse',f>.002?f.toFixed(3):'0')
 }
 function lights(){
  const k=number('windows');
  if(!k)return;
  for(const p of lightPoints){
   if(time>p.until){
    p.from=p.value;p.target=Math.random()**2;p.start=time;p.until=time+rand(3,29)
   }
   p.value=mix(p.from,p.target,fade(lim((time-p.start)/1.4)));
   if(p.value<.07)continue;
   pen.globalAlpha=k*p.value*.58;
   pen.fillStyle=p.warm?'#ffd192':'#99dcff';pen.fillRect(p.x,p.y,p.w,p.h)
  }
  pen.globalAlpha=1
 }
 // Each rigid carriage follows the curved viaduct. The four projected corners at every station
 // come from the Blender rail spline, including the bend and foreshortening.
 function sample(u,c){
  const v=lim(u*200+50,0,proj.track.length-1.001),a=Math.floor(v);
  return [0,1].map(i=>mix(proj.track[a][c][i],proj.track[a+1][c][i],v-a)*(i?fh:fw))
 }
 function point(t,x,z){
  const a=sample(t,0),b=sample(t,1),c=sample(t,2),d=sample(t,3);
  return [0,1].map(i=>mix(mix(a[i],b[i],x),mix(c[i],d[i],x),z))
 }
 // Measure arc length along the same plan curve as the bridge. Speed and car length
 // remain constant through the transition from the tangent into the bend.
 // A separate arc-length table keeps speed constant on the tighter return guideway.
 let reverse=false,nextReverse=false,originDistance=0;
 const lengths=[0,1].map(inbound=>{
  const table=[0];
  for(let i=1;i<=440;i++){
   const p=joint((i-51)/200,inbound),q=joint((i-50)/200,inbound);
   table.push(table[i-1]+Math.hypot(...p.map((x,k)=>q[k]-x)))
  }
  return table
 });
 function station(distance){
  const railDistance=lengths[+reverse];
  let lo=0,hi=railDistance.length-1;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(railDistance[mid]>distance)hi=mid;else lo=mid}
  return (lo-50+(distance-railDistance[lo])/(railDistance[hi]-railDistance[lo]))/200
 }
 function selectLine(inner){
  reverse=inner;originDistance=inner?lengths[1][6]:lengths[0][376]
 }
 function depart(){selectLine(nextReverse);nextReverse=!nextReverse;leaves=time;nextTrain=time+rand(22,32)}
 // Each road unit is 10 m. Transport in metres, then project to the same camera as the buildings.
 // An oscillation tied to position in the queue keeps separations positive at every speed.
 let driving=0;
 // Soft glints in road water are shaped by the lane perspective. Bake once per lamp colour.
 const glints=['255,41,25','255,247,231','255,76,13'].map(col=>{
  const tile=document.createElement('canvas');tile.width=tile.height=48;
  const c=tile.getContext('2d'),g=c.createRadialGradient(24,24,0,24,24,24);
  for(const [p,a] of [[0,.83],[.18,.42],[.44,.173],[.76,.045],[1,0]])g.addColorStop(p,'rgba('+col+','+a+')');
  c.fillStyle=g;c.fillRect(0,0,48,48);return tile
 });
 const traffic=Array.from({length:6},(_,lane)=>{
  let seed=57391+lane*191;
  const dice=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const cars=[],n=[81,74,59,87,75,55][lane];
  for(let j=0;j<n;j++){
   const bus=dice()<.063;
   cars.push({s:(j+.45*dice())*150/n,phase:dice()*Math.PI*2,
    len:bus?.73:.39+.15*dice(),width:bus?1.09:.79+dice()*.19,
    body:['#41536a','#a6b7c6','#172e41','#384963','#25334c','#5e6974'][Math.floor(dice()*6)],
    head:dice()<.24?'#ffdea8':'#dbfaff',power:.75+.25*dice()})
  }
  return cars
 });
 function trafficPass(dt){
  if(enabled('motion'))driving+=dt;
  pen.save();
  for(const [i,lane] of proj.lanes.entries()){
   const {points,dir,runs,speed}=lane;
   const approaching=dir<0,offset=driving*speed/36;
   for(const car of traffic[i]){
    const s=(car.s+dir*(offset+.128*Math.sin(driving*.72+car.phase))%150+150)%150;
    const part=runs.find(([a,b])=>s>a&&s<b);
    if(!part)continue;
    const j=Math.floor(s),p=points[j],q=points[j+1],d=s-j;
    const x=mix(p[0],q[0],d)*fw,y=mix(p[1],q[1],d)*fh;
    if(x<-8||x>fw+8||y>fh*.81)continue;
    const w=car.width*mix(p[2],q[2],d)*fw,dx=(q[0]-p[0])*fw,dy=(q[1]-p[1])*fh;
    const l=car.len*Math.abs(dy),fadeOut=lim(Math.min(s-part[0],part[1]-s)*3);
    const gain=fadeOut*(.44+.56*car.power)*lim(1.66-s*.009,.39,1);
    pen.save();pen.translate(x,y);pen.transform(1,0,dx/dy,1,0,0);
    pen.globalAlpha=gain*.77;
    pen.fillStyle='#111c2e';pen.fillRect(-w*.5,-l*.52,w,l+.97);
    pen.fillStyle=car.body;pen.fillRect(-w*.464,-l*.46,w*.928,l*.73);
    pen.fillStyle='#152535';pen.fillRect(-.406*w,-l*.01,.812*w,.32*l);
    pen.translate(0,l*.38+.48);
    const dim=approaching?'#bde6ff':'#ff2427',bright=approaching?car.head:'#ff6e52';
    pen.globalCompositeOperation='lighter';
    const glow=glints[+approaching];
    const sheen=.76+.18*Math.cos(s*3.7+car.phase);
    pen.globalAlpha=.85*gain;pen.drawImage(glow,-1.44*w,-.96*w,w*2.88,w*1.92);
    for(const sign of [-1,1]){
     const cx=w*.342*sign,sz=Math.max(1.25,w*.285);
     const spill=.7+w*.52+l*sheen*1.21;
     pen.globalAlpha=gain*.87*sheen;
     pen.drawImage(glow,cx-sz*1.06,-.29*spill,sz*2.12,spill*1.76);
     pen.globalAlpha=gain*.243;pen.fillStyle=dim;
     pen.fillRect(cx-sz*.39,sz*.5,sz*.78,spill*.61);
     pen.globalAlpha=gain;pen.fillStyle=bright;
     pen.fillRect(cx-sz*.57,-sz*.454,sz*1.14,sz*.91)
    }
    pen.restore()
   }
  }
  pen.restore()
 }
 // Same three indexed M47 shell meshes as the Blender scene. Rasterise only their
 // on-screen rectangle. This also works offline when WebGL is disabled.
 const stock=maglevMesh.map(([count,data])=>{
  const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0)),v=new DataView(bytes.buffer);
  const xyz=new Float32Array(count*6),indices=new Uint16Array((bytes.length-count*9)/2);
  for(let i=0;i<count;i++){
   for(let j=0;j<3;j++){
    xyz[6*i+j]=v.getInt16(i*9+j*2,true)*.0001;
    xyz[6*i+j+3]=bytes[i*9+6+j]
   }
  }
  for(let j=0;j<indices.length;j++)indices[j]=v.getUint16(9*count+2*j,true)*6;
  return {xyz,indices}
 });
 const layer=document.createElement('canvas'),layerCtx=layer.getContext('2d');
 const buffers=Array.from({length:10},(_,i)=>new Float32Array(stock[i===0?0:i===9?2:1].xyz.length));
 let zbuf=new Float32Array(),pixels;
 function joint(t,inner=reverse){
  const b=Math.min(t,.9);
  const grad=14.8371*Math.cos(3.61*b)-36*Math.max(0,t-.95);
  const offset=inner?(projections.d.inner/Math.hypot(22,grad)):0;
  return [offset*22-2.13+4.11*Math.sin(3.61*b)+14.8371*Math.cos(3.61*b)*(t-b)-18*Math.max(0,t-.95)**2,15+t*22-offset*grad,-2.313+.45*t]
 }
 function transform(a,b){
  const p=joint(a),q=joint(b),x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],h=Math.hypot(x,y),r=Math.hypot(h,z);
  return [0,1,3].flatMap(i=>{
   const [A,B,C,D]=proj.clip[i];
   return [(A*y-B*x)/h,(A*x+B*y+C*z)/r,(C*h-(A*x+B*y)*z/h)/r,A*p[0]+B*p[1]+C*p[2]+D]
  })
 }
 function project(M,x,y,z){
  const inv=1/(M[8]*x+M[9]*y+M[10]*z+M[11]);
  return [(1+(M[0]*x+M[1]*y+M[2]*z+M[3])*inv)*fw*.5,(1-(M[4]*x+M[5]*y+M[6]*z+M[7])*inv)*fh*.5]
 }
 function triangle(p,a,b,c,width,height,rgba){
  const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
  const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(width-1,Math.floor(Math.max(ax,bx,cx)));
  if(x0>x1)return;
  const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(height-1,Math.floor(Math.max(ay,by,cy)));
  if(y0>y1)return;
  const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,det=dx*ey-dy*ex;
  if(Math.abs(det)<.0001)return;
  const inv=1/det,ux=ey*inv,uy=-ex*inv,vx=-dy*inv,vy=dx*inv;
  for(let y=y0;y<=y1;y++){
   let u=(x0-ax)*ux+(y-ay)*uy,v=(x0-ax)*vx+(y-ay)*vy;
   for(let x=x0,k=y*width+x0;x<=x1;x++,k++,u+=ux,v+=vx){
    if(u<-.00001||v<-.00001||u+v>1.00001)continue;
    const w=1-u-v,depth=p[a+2]*w+p[b+2]*u+p[c+2]*v;
    if(depth<zbuf[k])continue;
    zbuf[k]=depth;
    const t=k*4;
    rgba[t]=p[a+3]*w+p[b+3]*u+p[c+3]*v;
    rgba[t+1]=p[a+4]*w+p[b+4]*u+p[c+4]*v;
    rgba[t+2]=p[a+5]*w+p[b+5]*u+p[c+5]*v;
    rgba[t+3]=255
   }
  }
 }
 // Continuous swept shadow on the guideway. A single mask is blurred at the edges,
 // then composited exactly once, even where two rigid cars meet on the bend.
 const contact=document.createElement('canvas'),shade=contact.getContext('2d');
 function castTrainShadow(visible,dir,x,y,w,h){
  const width=Math.ceil(w)+16,height=Math.ceil(h)+16;
  if(contact.width<width||contact.height<height){
   contact.width=Math.ceil(width/128)*128;contact.height=Math.ceil(height/64)*64
  }
  const first=visible[0],last=visible[visible.length-1];
  const a=first.a+dir*(first.i===0?.004:0),b=last.b-dir*(last.i===9?.004:0);
  const count=Math.max(4,Math.ceil(Math.abs(b-a)*135)),left=[],right=[];
  for(let j=0;j<=count;j++){
   const t=mix(a,b,j/count),M=transform(t,t+dir*.0005);
   const half=.389-.07*Math.pow(Math.abs(2*j/count-1),42);
   left.push(project(M,-half,0,.139));right.push(project(M,half,0,.139))
  }
  shade.clearRect(0,0,width,height);
  shade.beginPath();
  for(const [u,v] of left.concat(right.reverse()))shade.lineTo(u-x+8,v-y+8);
  shade.closePath();shade.fillStyle='#020910';shade.fill();
  pen.save();pen.globalAlpha=.55;pen.filter='blur('+Math.max(.72,fw*.00053)+'px)';
  pen.drawImage(contact,0,0,width,height,x-8,y-8,width,height);pen.restore()
 }
 function train(){
  if(!enabled('trains')){leaves=-30;nextTrain=time+1;return}
  if(time>=nextTrain)depart();
  const age=time-leaves;
  if(age<0||age>19.85)return;
  const dir=reverse?-1:1;
  let d=originDistance-dir*4.32*age;
  const visible=[],ss=2;
  let left=fw,right=0,top=fh,bottom=0;
  for(let i=0;i<10;i++){
   const length=i===0||i===9?2.56:2.04;
   const a=station(d),b=station(d+dir*length);d+=dir*(length+.064);
   if(Math.min(a,b)>=1.844||Math.max(a,b)<-.163)continue;
   const M=transform(a,b),mid=project(M,0,length*.5,.43);
   if(mid[0]<-fw*.24||mid[0]>fw*1.24||mid[1]>fh*1.16)continue;
   const {xyz,indices}=stock[i===0?0:i===9?2:1],out=buffers[i];
   const haze=lim((M[11]-17)/33)*.264;
   const nearSign=Math.exp(-((a-.58)**2)/.015),glassSign=Math.exp(-((a-.26)**2)/.032);
   for(let j=0;j<xyz.length;j+=6){
    const x=xyz[j],y=xyz[j+1],z=xyz[j+2],inv=1/(M[8]*x+M[9]*y+M[10]*z+M[11]);
    const u=(1+(M[0]*x+M[1]*y+M[2]*z+M[3])*inv)*fw*.5;
    const v=(1-(M[4]*x+M[5]*y+M[6]*z+M[7])*inv)*fh*.5;
    left=Math.min(left,u);right=Math.max(right,u);top=Math.min(top,v);bottom=Math.max(bottom,v);
    out[j]=u;out[j+1]=v;out[j+2]=inv;
    const lit=xyz[j+3]>201||xyz[j+4]>212;
    const factor=(1-haze)*(lit?1.04:.804);
    const wet=lit?0:lim((z-.74)*4.4);
    out[j+3]=xyz[j+3]*factor+haze*29+nearSign*wet*8;
    out[j+4]=xyz[j+4]*factor+haze*50+glassSign*wet*10;
    out[j+5]=xyz[j+5]*factor+haze*67+glassSign*wet*13+nearSign*wet*5
   }
   visible.push({out,indices,i,a,b,M})
  }
  if(!visible.length)return;
  left=Math.max(0,Math.floor(left)-2);right=Math.min(fw,Math.ceil(right)+2);
  top=Math.max(0,Math.floor(top)-2);bottom=Math.min(fh,Math.ceil(bottom)+2);
  const w=ss*(right-left),h=ss*(bottom-top);
  if(w<=0||h<=0)return;
  if(w>layer.width||h>layer.height||!pixels){
   layer.width=Math.max(layer.width,Math.ceil(w/256)*256);
   layer.height=Math.max(layer.height,Math.ceil(h/128)*128);
   pixels=layerCtx.createImageData(layer.width,layer.height);
   zbuf=new Float32Array(layer.width*layer.height)
  }
  const stride=layer.width,rgba=pixels.data;
  zbuf.fill(0,0,stride*h);rgba.fill(0,0,stride*h*4);
  pen.save();pen.lineJoin='round';pen.lineCap='round';
  castTrainShadow(visible,dir,left,top,w/ss,h/ss);
  for(const {out,indices,i,a,b,M} of visible){
   for(let j=0;j<out.length;j+=6){
    out[j]=(out[j]-left)*ss-.5;out[j+1]=(out[j+1]-top)*ss-.5
   }
   for(let j=0;j<indices.length;j+=4){
    const a=indices[j],b=indices[j+1],c=indices[j+2],d=indices[j+3];
    triangle(out,a,b,c,stride,h,rgba);triangle(out,a,c,d,stride,h,rgba)
   }
   const size=Math.max(1,fw*.714/M[11]);
   if(i===0||i===9){
    const rear=i===9,steps=rear?5:12;
    const origin=rear?b:a;
    const way=rear?-dir:dir;
    pen.globalCompositeOperation='lighter';
    for(let k=0;k<steps;k++){
     const t=origin-way*.005*k;
     pen.strokeStyle=rear?'rgba(255,71,15,'+(.36*(1-k/steps)**2)+')':'rgba(246,243,226,'+(.68*(1-k/steps)**2)+')';
     pen.lineWidth=size*(.034+.002*k);
     const m0=transform(t,t+way*.001),m1=transform(t-way*.006,t-way*.005);
     for(const x of [-.277,.277]){
      pen.beginPath();pen.moveTo(...project(m0,x,0,.145));pen.lineTo(...project(m1,x,0,.145));pen.stroke()
     }
    }
    pen.globalCompositeOperation='source-over'
   }
  }
  layerCtx.putImageData(pixels,0,0,0,0,w,h);
  pen.drawImage(layer,0,0,w,h,left,top,w/ss,h/ss);
  pen.globalCompositeOperation='lighter';
  for(const {i,M} of visible){
   const size=fw*.718/M[11];
   if(i===0||i===9){
    for(const s of [-1,1]){
     const [x,y]=project(M,.305*s,i===0?.077:2.483,.31);
     pen.globalAlpha=lim((i===0?M[9]:-M[9])*3+.2)*(i===0?.812:.62);
     pen.drawImage(glints[i===0?1:2],x-size*.37,y-size*.312,size*.74,size*.624);
     pen.globalAlpha*=.27;
     pen.drawImage(glints[i===0?1:2],x-size*.612,y-size*.058,size*1.224,size*.116)
    }
   }
  }
  pen.restore()
 }
 function fit(tall,w,h){
  portraitMode=tall;const id=tall?'p':'d';proj=projections[id];
  sky.width=tall?154:385;sky.height=tall?334:216;field=skyCtx.createImageData(sky.width,sky.height);clouds();
  fw=transit.width=tall?1170:2560;fh=transit.height=tall?2532:1440;
  lcd.width=tall?1380:2850;lcd.height=Math.round(lcd.width*h/w);lastTime='';drawClock();
  lightPoints=litBays[id].map(([x,y,warm])=>({x:x*fw,y:y*fh,warm,w:rand(1.2,3.15),h:rand(.74,1.75),from:0,value:0,target:Math.random()**2,start:time-1,until:time+rand(1,15)}));
  if(flashAt>0)flashAt=-10;refresh()
 }
 function refresh(){
  el('city').style.filter='brightness('+(0.72+.57*number('windows'))+')';
  if(!enabled('flash'))flashAt=-10
 }
 function tick(ms){
  if(!proj || ms-lastFrame<32)return;
  const dt=lim((ms-lastFrame)/1000,0,.115);lastFrame=ms;
  time+=dt;drift+=dt*.136*number('wind');
  if(time-lastSky>.093 && number('wind')>0){clouds();lastSky=time}
  if(time>=nextBolt&&enabled('motion')&&number('intensity')>.28&&(enabled('flash')||playing&&number('thunder')>0))strike();
  pen.clearRect(0,0,fw,fh);lights();
  if(enabled('displays'))airTime+=dt;
  Broadcast.draw(pen,proj,fw,fh,airTime,false,enabled('displays'),enabled('beacons'),time);trafficPass(dt);train();lightning()
 }
 // Fixed time stepping for offline capture, without a browser playback clock.
 function take(t,adOffset=0){
  time=t+.3;drift=(t+2)*.073;driving=t+2;leaves=t>=20?20:0;nextTrain=1e6;selectLine(t>=20);
  clouds();pen.clearRect(0,0,fw,fh);lights();
  Broadcast.draw(pen,proj,fw,fh,(t+adOffset+40)%40,true,true);
  trafficPass(0);train()
 }
 return {fit,tick,refresh,depart,strike,drawClock,take}
})();