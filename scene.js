'use strict';
// Draw light, weather and wildlife in the cover's coordinate system. The painting
// stays still. No pixel readback is needed, even in the exported document.
const stage = $('.hero'), sky = $('#sky'), art = $('#cover');
const pen = sky.getContext('2d'), motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
let motionOff = motionQuery.matches, visibleStage=true, frame=0, last=0, elapsed=0;
let rainAmount=0, impulse, geometry, energy=0;
const randoms = n => Array.from({length:n},()=>Array.from({length:5},()=>Math.random()));
const stars=randoms(110), glitter=randoms(240), drops=randoms(270), sparks=randoms(32);
function layoutScene(){
  const w=art.clientWidth,h=art.clientHeight,ratio=Math.min(1.6,devicePixelRatio||1);
  const scale=Math.max(w/1942,h/809);
  const [ox,oy]=getComputedStyle(art).objectPosition.split(' ').map(x=>parseFloat(x)/100);
  geometry={w,h,ratio,scale,x:(w-1942*scale)*ox,y:(h-809*scale)*oy};
  sky.width=Math.round(w*ratio);sky.height=Math.round(h*ratio);
  sky.style.height=h+'px';
}
new ResizeObserver(layoutScene).observe(art);
window.addEventListener('resize',layoutScene);
$('#focus').addEventListener('click',layoutScene);
layoutScene();
function glow(x,y,r,color,alpha){
  const g=pen.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,'transparent');
  pen.fillStyle=g;pen.globalAlpha=alpha;pen.fillRect(x-r,y-r,r*2,r*2);
}
function line(x,y,u,v,width,alpha,color){
  pen.globalAlpha=alpha;pen.strokeStyle=color;pen.lineWidth=width;
  pen.beginPath();pen.moveTo(x,y);pen.lineTo(u,v);pen.stroke();
}
function meteor(x,y,age){
  if(age<0||age>1.8)return;
  const strength=Math.sin(Math.PI*age/1.8);
  x-=age*210;y+=age*109;
  const stroke=pen.createLinearGradient(x,y,x+145,y-75);
  stroke.addColorStop(0,'#fff5d9');stroke.addColorStop(1,'transparent');
  line(x,y,x+145,y-75,1.8,strength,stroke);glow(x,y,8,'#def5ff',strength);
}
function coast(t){
  const {ratio,x,y,scale}=geometry;
  const {sin,cos,PI}=Math;
  pen.setTransform(ratio*scale,0,0,ratio*scale,ratio*x,ratio*y);
  for(const [a,b,c,d] of stars){
    const px=a*1400,py=b*365;
    if(px>1300&&py>145)continue;
    const pulse=(1+sin(t*(.6+1.7*d)+a*155))*.5;
    pen.fillStyle='#fff5e3';pen.globalAlpha=.08+.75*pulse**3;
    pen.fillRect(px,py,.6+c*1.7,.6+c*1.7);
    if(c>.92)glow(px,py,6,'#d9f5ff',pulse*.45);
  }
  pen.globalCompositeOperation='screen';
  glow(1232,252,186,'#ffc794',.19+.05*sin(t*.81)+.14*energy);
  glow(1185,523,196,'#ffb06a',.13+.06*sin(t*.93));
  glow(1761,143,61,'#ff9438',.4+.08*sin(t*1.4));
  // Reflections widen as the projected wave approaches the viewer.
  for(const [a,b,c,d,e] of glitter){
    const depth=b*b,py=558+depth*105+sin(t*1.4+e*74)*1.1;
    const px=1189+(a-.5)*(110+depth*129)+sin(t*.8+c*123)*(6+depth*11);
    const shine=(.5+.5*sin(t*(1.25+d*1.4)+c*98))**3;
    line(px,py,px+2+e*(6+16*depth),py-.35,.55+depth,.06+.8*shine,'#ffe1a2');
  }
  for(const [a,b,c,d] of stars){
    const px=543+770*a,py=570+92*b;
    line(px,py,px+7+15*d,py-.6,1,.14*(.5+.5*sin(t*1.6+90*c))**2,'#ffd8bb');
  }
  pen.globalCompositeOperation='source-over';
  // A tiny ferry crosses the horizon under the moon.
  const shipX=805+((t*4+268)%482);
  const fade=Math.min(1,(shipX-805)/32,(1287-shipX)/32);
  const shipY=566+sin(t*1.9)*.6;
  line(shipX,shipY,shipX+22,shipY,3,.82*fade,'#1c2037');
  line(shipX+5,shipY-2,shipX+15,shipY-2,3,.8*fade,'#272844');
  line(shipX+6,shipY-2,shipX+13,shipY-2,1,.84*fade,'#ffde97');
  glow(shipX+16,shipY-3,4,'#ff965a',fade*(.62+.32*sin(t*2)));
  // Vary the wing phase, spacing and altitude of each silhouette.
  for(let j=0;j<5;j++){
    const u=(t+12)%52, bx=1390-u*27+j*26, by=407-42*sin(u*.17)+sin(.56*t+j)*9+j%3*13;
    const size=6+2*cos(2*j), flap=sin(t*5+j*1.4)*size*.63;
    if(bx>1320)continue;
    pen.globalAlpha=Math.min(.72,(1320-bx)/80)*(1-rainAmount*.72);
    pen.strokeStyle='#22243e';pen.lineWidth=1.55;
    pen.beginPath();pen.moveTo(bx-size,by-flap);pen.quadraticCurveTo(bx-size*.36,by-2,bx,by+1);
    pen.quadraticCurveTo(bx+size*.32,by-2,bx+size,by-flap);pen.stroke();
  }
  meteor(1120,43,(t+1)%19);
  if(impulse)meteor(impulse.x,impulse.y,t-impulse.t);
  for(const [a,b,c,d] of sparks){
    const px=1942*((a+t*.015*(.4+c))%1),py=735-b*310+21*sin(t*.7+a*50);
    const brightness=(.5+.5*sin(t*1.2+c*66))**2*(1-rainAmount);
    glow(px,py,4+6*d,'#ff9c51',.45*brightness);
    pen.fillStyle='#ffe5a5';pen.globalAlpha=brightness*.87;
    pen.beginPath();pen.arc(px,py,.65+d*1.6,0,2*PI);pen.fill();
  }
}
function paint(ms){
  frame=0;
  if(document.hidden||!visibleStage||motionOff)return;
  frame=requestAnimationFrame(paint);
  if(ms-last<32)return;
  elapsed+=Math.min(.07,(ms-last)/1000);last=ms;
  const {w,h,ratio}=geometry;
  pen.setTransform(ratio,0,0,ratio,0,0);pen.clearRect(0,0,w,h);
  const k=Math.floor(audio.currentTime/(audio.duration||1)*current.peaks.length);
  energy+=((audio.paused?0:(current.peaks[k]||0)/255)-energy)*.12;
  rainAmount+=(Number($('#rain').value)/100-rainAmount)*.05;
  if(!current.customArt)coast(elapsed);
  pen.setTransform(ratio,0,0,ratio,0,0);
  if(rainAmount>.002){
    for(const [a,b,c,d] of drops){
      const y=((b+elapsed*(.62+c*.74))%1)*(h+40)-20;
      const x=a*(w+105)-y*.11;
      line(x,y,x-1-c*1.5,y+9+c*16,.5+c, rainAmount*(.09+d*.43),'#cbdeff');
    }
  }
  if(!audio.paused)draw();
}
function restart(){
  if(frame)cancelAnimationFrame(frame);
  frame=0;last=performance.now();
  if(motionOff){
    pen.resetTransform();pen.clearRect(0,0,sky.width,sky.height);draw();
  }else if(visibleStage&&!document.hidden)frame=requestAnimationFrame(paint);
}
document.addEventListener('visibilitychange',restart);
new IntersectionObserver(([entry])=>{
  visibleStage=entry.isIntersecting;restart();
}).observe(stage);
function motion(value){
  motionOff=value;
  document.documentElement.classList.toggle('still',motionOff);
  $('#motion').textContent=motionOff?'Enable motion':'Pause motion';
  restart();
}
motion(motionOff);
motionQuery.addEventListener('change',event=>motion(event.matches));
$('#motion').onclick=()=>motion(!motionOff);
stage.addEventListener('pointerdown',event=>{
  if(motionOff||event.target.closest('a,button,input')||current.customArt)return;
  const {x,y,scale}=geometry,bounds=art.getBoundingClientRect();
  const py=(event.clientY-bounds.top-y)/scale;
  if(py<380)impulse={x:(event.clientX-bounds.left-x)/scale,y:py,t:elapsed};
});
