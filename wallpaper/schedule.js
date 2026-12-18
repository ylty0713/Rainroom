// Codex screen. Four soft exposure breaths, then one complete ten-second spot.
const CodexCycle=(()=>{
 const rest=30,period=40;
 function at(seconds){
  const stamp=Math.floor(30*((seconds%period+period)%period)+.00001)%1200;
  const pulse=stamp>=900?0:.5-.5*Math.cos(stamp*(2*Math.PI/225));
  return {stamp,source:Math.max(0,stamp-900),pulse}
 }
 function breathe(ctx,pulse){
  if(pulse<=0)return;
  const {width:w,height:h}=ctx.canvas;
  // The artwork, camera and type stay exactly still. Only LED output changes.
  ctx.save();
  const tone=ctx.createRadialGradient(w*.22,h*.52,0,w*.22,h*.52,w*.76);
  tone.addColorStop(0,'rgba(7,13,31,.135)');tone.addColorStop(.53,'rgba(11,19,37,.071)');
  tone.addColorStop(1,'rgba(12,20,37,.032)');
  ctx.globalAlpha=pulse;ctx.fillStyle=tone;ctx.fillRect(0,0,w,h);ctx.restore()
 }
 return {at,breathe,rest,period}
})();