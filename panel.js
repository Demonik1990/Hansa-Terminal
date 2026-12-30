(()=>{
 const opts={timeZone:'Europe/Moscow'};
 const time=new Intl.DateTimeFormat('ru-RU',{...opts,timeStyle:'medium',hourCycle:'h23'});
 const day=new Intl.DateTimeFormat('ru-RU',{...opts,day:'2-digit',month:'long',year:'numeric'});
 function tick(){
  const now=new Date();
  document.querySelector('#msk').textContent=time.format(now)+' МСК';
  document.querySelector('#date').textContent=day.format(now)
 }
 tick();setInterval(tick,1000);
 // Static contour lines on the terminal's map.
 const canvas=document.querySelector('#terrain'),ctx=canvas.getContext('2d');
 canvas.width=1650;canvas.height=1050;
 ctx.strokeStyle='#e7ab60';ctx.lineWidth=1.1;
 for(const [x,y,a,b] of [[210,220,1.3,1],[1470,830,1.4,1.2],[820,1050,1.25,1],[1120,10,1.7,.8]]){
  for(let i=1;i<39;i++){
   ctx.beginPath();ctx.globalAlpha=i%5===0?.34:.17;
   for(let j=0;j<=480;j++){
    const t=j*Math.PI/240,r=(i+1)*11*(1+.135*Math.sin(t*3+x)+.11*Math.cos(5*t+i*.05)+.034*Math.cos(12*t+i*.11)+.017*Math.sin(21*t));
    ctx.lineTo(x+a*r*Math.cos(t)+i*2,y+b*r*Math.sin(t))
   }
   ctx.closePath();ctx.stroke()
  }
 }
})();
