// Render the current Workshop layers at a fixed 30 Hz. No desktop capture.
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright'), {once}=require('node:events'),{spawn}=require('node:child_process');
const src=path.resolve(__dirname,'../wallpaper'),base=path.resolve(process.env.RAINROOM_OUT||path.join(__dirname,'../output'));
const mode=process.argv[2]||'p',portrait=mode==='p',proof=process.argv.includes('--proof'),teaser=process.argv.includes('--teaser');
if(!['d','p'].includes(mode))throw Error('Choose d or p');
const dest=path.join(base,proof?'校样':'壁纸'),work=path.resolve(process.env.RAINROOM_TEMP||path.join(base,'intermediate'));
const who=teaser?{both:'双人预告'}:{reader:'晚读',dva:'D.Va'},kind=portrait?'竖屏':'横屏';
for (const dir of [work,dest])fs.mkdirSync(dir,{recursive:true});
const formats=portrait?[[1170,2532,'手机'],[1168,1460,'社交封面']]:[[2560,1440,'桌面']];
const nodes={},problems=[];
const server=http.createServer(async(req,res)=>{
 try{
  if(req.method==='POST'){
   if(req.headers.origin!=='http://127.0.0.1:'+server.address().port)throw Error('origin');
   const route=/^\/(reader|dva|both)\/(frame|still[01]|sample\d+)$/.exec(req.url);
   if(!route)throw Error('request');
   const [,actor,op]=route,parts=[];for await(const chunk of req)parts.push(chunk);
   const bytes=Buffer.concat(parts);
   if(op==='frame'){
    const node=nodes[actor];if(!node||node.ff.stdin.destroyed)throw Error('encoder stopped');
    if(!node.ff.stdin.write(bytes))await once(node.ff.stdin,'drain');
    if(++node.frames%120===0&&actor!=='reader')console.log(mode,node.frames,new Date().toISOString());
   }else if(op.startsWith('sample')&&proof){
    fs.writeFileSync(path.join(dest,mode+'-'+actor+'-'+op+'.jpg'),bytes);
   }else if(op.startsWith('still')){
    const [w,h,label]=formats[+op.at(-1)];
    const name=who[actor]+'-'+label+'-'+w+'x'+h+'.png';fs.writeFileSync(path.join(dest,name),bytes);console.log(name);
   }else throw Error('bad endpoint');
   res.end('ok');return
  }
  const file=path.resolve(src,'.'+req.url.split('?')[0]);
  if(!file.startsWith(src+path.sep)||!fs.statSync(file,{throwIfNoEntry:false})?.isFile()){res.writeHead(404).end();return}
  res.setHeader('Content-Type',({'.js':'text/javascript','.css':'text/css','.html':'text/html; charset=utf-8','.png':'image/png','.jpg':'image/jpeg'})[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).pipe(res)
 }catch(e){console.error(e);res.writeHead(500).end()}
});
async function run(){
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||undefined,headless:true,args:['--disable-gpu','--disable-background-networking']});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 try{
  const page=await browser.newPage({viewport:portrait?{width:1080,height:1920}:{width:1920,height:1080}});
  page.on('pageerror',e=>{console.error(e.message);problems.push(e.message)});
  await page.addInitScript(()=>{let s=41571;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);window.wallpaperRegisterAudioListener=()=>{}});
  await page.goto('http://127.0.0.1:'+server.address().port+'/index.html?film');
  await page.waitForSelector('#scene.ready',{timeout:30000});
  if(!proof)for(const actor of Object.keys(who)){
   const file=path.join(work,mode+'-'+actor+'.mp4');
   const ff=spawn(process.env.FFMPEG||'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-c:v','mjpeg','-threads','1','-framerate','30','-i','-','-an','-vf','scale=in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv,format=yuv420p','-color_primaries','bt709','-colorspace','bt709','-color_trc','bt709','-c:v','libx264','-threads','3','-preset','veryfast','-crf','15','-g','60','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']});
   nodes[actor]={ff,exit:once(ff,'exit'),frames:0}
  }
  await page.evaluate(async({mode,portrait,formats,proof,teaser})=>{
   window.wallpaperPropertyListener.setPaused(true);await Broadcast.ready;
   const make=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
   const load=async name=>{const im=new Image();im.src='assets/'+mode+'-'+name+'.png';await im.decode();return im};
   const bed={reader:document.querySelector('#bed img'),dva:await load('dva')};
   const [W,H]=formats[0],F=make(W,H),fg=F.getContext('2d'),back=make(W,H),bg=back.getContext('2d');
   // Pre-render the window frame and both returned linen curtains with the same
   // hinge positions, clipping polygon and exposure as the interactive scene.
   fg.drawImage(document.querySelector('#sill img'),0,0,W,H);
   fg.save();fg.beginPath();
   const clip=portrait?[[0,.15],[1,.193],[1,.55],[0,.58]]:[[0,0],[.91,0],[.91,.72],[0,.80]];
   for(const [x,y] of clip)fg.lineTo(x*W,y*H);fg.closePath();fg.clip();
   const l=1-values.left/100,r=1-values.right/100;
   fg.filter='brightness(.95)';fg.drawImage(document.querySelector('#curtainL'),-l*(portrait?.48:.43)*W,0,W*(1-.13*l),H);
   fg.filter='brightness(.91) sepia(.13)';fg.drawImage(document.querySelector('#curtainR'),r*((portrait?.48:.44)+.13)*W,0,W*(1-.13*r),H);
   fg.restore();
   const table=make(W,H),tb=table.getContext('2d');
   tb.drawImage(document.querySelector('#table img'),0,0,W,H);tb.drawImage(document.querySelector('#lcd'),0,0,W,H);
   const city=document.querySelector('#city img'),sky=document.querySelector('#clouds'),train=document.querySelector('#transit');
   const water=document.querySelector('#rain'),flowers=document.querySelector('#drape img');
   const [w,h]=portrait?[1080,1920]:[1920,1080],picture=make(w,h),stage=make(w,h);
   const stills=formats.map(([w,h])=>make(w,h));
   const blob=(cv,type='image/jpeg')=>new Promise(resolve=>cv.toBlob(resolve,type,.978));
   const send=async(id,part,data)=>{if(!(await fetch('/'+id+'/'+part,{method:'POST',body:data})).ok)throw Error('failed '+part)};
   function prep(time){
    wet(1/30);night.take(time);
    bg.drawImage(sky,0,0,W,H);bg.drawImage(city,0,0,W,H);bg.drawImage(train,0,0,W,H)
   }
   function lens(cv,time,move){
    const a=time*2*Math.PI/40, travel=move?Math.sin(a):0;
    const zoom=move?1.023-.012*Math.cos(a):1;
    const width=cv.width*zoom,height=width*H/W;
    const x=(cv.width-width)*.5,y=(cv.height-height)*(portrait?.455:.5);
    const k=move?cv.width*(portrait?.022:.011):0;
    return (ctx,plane,g)=>ctx.drawImage(plane,x+travel*g*k,y+Math.sin(a*2)*g*k*.35,width,height)
   }
   function set(ctx,draw){
    ctx.imageSmoothingQuality='medium';
    draw(ctx,back,-.31);draw(ctx,water,.26);draw(ctx,F,.26);draw(ctx,table,.32)
   }
   function finish(ctx,draw,id){draw(ctx,bed[id],.56);draw(ctx,flowers,.9)}
   motion.checked=true;intensity.value=58;beads.checked=true;document.querySelector('#trains').checked=true;seed();
   for(let n=0;n<55;n++)wet(1/30);
   const ids=teaser?[]:['reader','dva'];
   for(const id of ids){
    const t=portrait?(id==='reader'?9.1:9.33):(id==='reader'?8.62:8.85);
    prep(t);night.take(t,id==='reader'?0:8);
    bg.drawImage(sky,0,0,W,H);bg.drawImage(city,0,0,W,H);bg.drawImage(train,0,0,W,H);
    for(const [i,cv] of stills.entries()){
     const c=cv.getContext('2d',{alpha:false}),draw=lens(cv,t,false);
     set(c,draw);finish(c,draw,id);await send(id,'still'+i,await blob(cv,'image/png'));
    }
   }
   const st=stage.getContext('2d',{alpha:false}),c=picture.getContext('2d',{alpha:false});
   if(teaser){
    const [unlitFrame,darkTable,offReader,offDva]=await Promise.all(['frame-off','dark','reader-off','dva-off'].map(load));
    const frames=[unlitFrame,document.querySelector('#sill img')],tables=[darkTable,document.querySelector('#table img')];
    const left=document.querySelector('#curtainL'),right=document.querySelector('#curtainR'),dial=document.querySelector('#lcd');
    const eased=(x)=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
    const sample=make(w/2,h/2);
    const times=proof?[1,8.43,9,9.42,10.55,11.12,12.55,14.8,18]:Array.from({length:600},(_,i)=>i/30);
    for(const [i,t] of times.entries()){
     const first=t<10,id=first?'reader':'dva';
     const on=t<9.12||t>=12.25;
     const covered=eased((t-7.54)/1.66)*(1-eased((t-10.43)/1.54));
     const openness=1-covered,curtainL=l*openness,curtainR=r*openness;
     const zoom=1.037+.044*(.5-.5*Math.cos(t*Math.PI/10));
     const span=w*zoom,hh=span*H/W;
     const shift=w*(portrait?.013:.01)*Math.sin(t*Math.PI/10);
     const x=(w-span)*.5,y=(h-hh)*(portrait?.455:.5);
     const draw=(layer,k)=>c.drawImage(layer,x+k*shift,y,span,hh);
     prep(t+(first?6.47:13.66));
     draw(back,-.31);draw(water,.26);draw(frames[+on],.26);
     c.save();c.beginPath();
     for(const [u,v] of clip)c.lineTo(x+shift*.26+u*span,y+v*hh);
     c.closePath();c.clip();
     c.drawImage(left,x+shift*.26-curtainL*(portrait?.48:.43)*span,y,span*(1-.13*curtainL),hh);
     c.drawImage(right,x+shift*.26+curtainR*((portrait?.48:.44)+.13)*span,y,span*(1-.13*curtainR),hh);
     c.restore();
     draw(tables[+on],.32);draw(dial,.32);
     draw(on?bed[id]:(first?offReader:offDva),.56);draw(flowers,.9);
     const fade=eased((.52-Math.abs(t-10))/.46);
     c.fillStyle='rgba(3,8,14,'+Math.min(1,.18*covered+fade)+')';c.fillRect(0,0,w,h);
     if(proof){
      sample.getContext('2d').drawImage(picture,0,0,sample.width,sample.height);
      await send('both','sample'+i,await blob(sample))
     }else await send('both','frame',await blob(picture));
    }
    return
   }
   if(proof){
    const sm=make(w/2,h/2);
    for(const [index,t] of [0,8.8,18.7,28,34].entries()){
     const id=index%2?'dva':'reader';prep(t);const draw=lens(picture,t,true);set(c,draw);finish(c,draw,id);
     sm.getContext('2d').drawImage(picture,0,0,sm.width,sm.height);await send(id,'sample'+index,await blob(sm));
    }
    return
   }
   // Only the outside scene needs to dissolve at the loop boundary.
   const lead=[],N=24;
   for(let i=-N;i<1200;i++){
    const t=i/30;prep(t);const draw=lens(stage,t,true);set(st,draw);
    if(i<0){lead.push(await blob(stage));continue}
    if(i>=1200-N){
     const j=i-1200+N,m=(j+1)/N,entry=await createImageBitmap(lead[j]);
     st.globalAlpha=m*m*(3-2*m);st.drawImage(entry,0,0);entry.close();st.globalAlpha=1
    }
    for(const id of ids){
     c.drawImage(stage,0,0);finish(c,draw,id);await send(id,'frame',await blob(picture))
    }
   }
  },{mode,portrait,formats,proof,teaser});
  for(const {ff} of Object.values(nodes))ff.stdin.end();
  for(const {exit,frames} of Object.values(nodes))if((await exit)[0]!==0||frames!==(teaser?600:1200))throw Error('Frame count '+frames);
  if(problems.length)throw Error(problems.join('\n'));
  console.log(kind,'OK')
 }finally{for(const {ff} of Object.values(nodes))if(!ff.stdin.writableEnded)ff.stdin.end();server.close();await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
