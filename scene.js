'use strict';
// Draw light, weather and wildlife in the cover's coordinate system. The painting
// stays still. No pixel readback is needed, even in the exported document.
const stage = $('.hero'), sky = $('#sky'), art = $('#cover');
const pen = sky.getContext('2d'), motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
let motionOff = motionQuery.matches, visibleStage=true, frame=0, last=0, elapsed=0;
let nightAmount=0,rainAmount=0, impulse, geometry, energy=0;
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
  if(nightAmount>.01){
    for(const [a,b,c,d] of stars){
      const px=a*1340,py=b*276,blink=.5+.5*sin(t*(.5+d)+c*67);
      glow(px,py,2+d*4,'#daedff',nightAmount*blink**3*.67)
    }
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
    glow(px,py,4+6*d+nightAmount*7,'#ff9c51',(.45+.52*nightAmount)*brightness);
    pen.fillStyle='#ffe5a5';pen.globalAlpha=brightness*.87;
    pen.beginPath();pen.arc(px,py,.65+d*1.6,0,2*PI);pen.fill();
  }
}
function paint(ms){
  frame=0;
  if(document.hidden||!visibleStage||motionOff)return;
  frame=requestAnimationFrame(paint);
  if(ms-last<32)return;
  const dt=Math.min(.05,(ms-last)/1000);elapsed+=dt;last=ms;
  const {w,h,ratio}=geometry;
  pen.setTransform(ratio,0,0,ratio,0,0);pen.clearRect(0,0,w,h);
  const k=Math.floor(audio.currentTime/(audio.duration||1)*current.peaks.length);
  energy+=((audio.paused?0:(current.peaks[k]||0)/255)-energy)*.12;
  nightAmount+=(Number($('#night').value)/100-nightAmount)*.05;
  rainAmount+=(Number($('#rain').value)/100-rainAmount)*.05;
  if(!current.customArt){coast(elapsed);breeze(elapsed,dt)}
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

// Each lock has a fixed root and a tapered, flexible spine. The tangent
// responds to the breeze with progressively more lag toward the tip.
// Points are in the illustration's 1942 by 809 coordinate space.
function hairLock(points,width,phase,rim){
  const [a,b,c,d,e,f,g,h]=points;
  const spine=[];
  let x=a,y=b;
  for(let j=0;j<=18;j++){
    const u=j/18,v=1-u;
    const px=v**3*a+3*v*v*u*c+3*v*u*u*e+u**3*g;
    const py=v**3*b+3*v*v*u*d+3*v*u*u*f+u**3*h;
    spine.push({len:Math.hypot(px-x,py-y),rest:Math.atan2(py-y,px-x),
      width:width*Math.sin(Math.PI*u)**.86*(1-.6*u),u,angle:0,speed:0});
    x=px;y=py;
  }
  return {a,b,spine,phase,rim};
}
const locks=[
  hairLock([1545,199,1617,203,1631,271,1717,235],2.1,.42,'#fa8a63'),
  hairLock([1539,216,1590,238,1623,302,1707,261],8.4,.36,'#dc694d'),
  hairLock([1575,249,1636,301,1688,255,1712,308],5.3,.19,'#ea7250'),
  hairLock([1557,266,1591,301,1675,276,1688,345],10.6,.65,'#8c4455'),
  hairLock([1559,292,1600,316,1665,337,1702,305],6.2,.87,'#ba5560'),
  hairLock([1550,307,1588,339,1666,327,1640,372],9.4,1.12,'#864152'),
  hairLock([1535,321,1582,382,1626,357,1646,340],5.7,.86,'#9b4653'),
  hairLock([1528,341,1542,388,1594,396,1612,357],4.8,1.4,'#753f58'),
  hairLock([1502,346,1526,394,1557,405,1584,372],3.7,1.9,'#9f5460'),
  hairLock([1529,193,1585,167,1633,280,1705,208],.64,1.45,'#fa9865'),
  hairLock([1582,247,1664,304,1708,234,1724,298],.58,1.29,'#ff9660'),
  hairLock([1570,299,1681,302,1670,376,1715,328],.68,1.6,'#f5815f'),
  hairLock([1435,289,1426,320,1409,337,1397,336],1.35,1.68,'#813c43'),
  hairLock([1444,207,1399,217,1393,252,1392,271],1.8,2,'#ff9361')
];
function breeze(t,dt){
  const wind=.55*Math.sin(.84*t)+.38*Math.sin(1.81*t+.2)+.24*Math.sin(2.28*t);
  for(const {a,b,spine,phase,rim} of locks){
    let x=a,y=b;
    const left=[],right=[];
    for(const joint of spine){
      const {u,width,len,rest}=joint,lag=t-u*.91;
      const gust=.23*wind+.16*Math.sin(lag*2.24+phase)+.068*Math.sin(lag*4.05+phase);
      const target=u*(gust-.13*rainAmount);
      joint.speed+=(92*(target-joint.angle)-14*joint.speed)*dt;
      joint.angle+=joint.speed*dt;
      const dx=Math.cos(rest+joint.angle),dy=Math.sin(rest+joint.angle);
      x+=len*dx;y+=len*dy;
      left.push([x+width*dy,y-width*dx]);right.push([x-width*dy,y+width*dx]);
    }
    pen.globalAlpha=.97;pen.fillStyle='#1c1b33';
    pen.beginPath();pen.moveTo(a,b);
    for(const point of left)pen.lineTo(...point);
    for(let i=right.length-1;i>=0;i--)pen.lineTo(...right[i]);
    pen.closePath();pen.fill();
    const light=pen.createLinearGradient(a,b,x,y);
    light.addColorStop(0,'transparent');light.addColorStop(.64,rim);light.addColorStop(1,rim);
    pen.globalAlpha=.85;pen.lineWidth=1.08;pen.strokeStyle=light;
    pen.beginPath();pen.moveTo(a,b);
    for(const point of left)pen.lineTo(...point);
    pen.stroke();
  }
  pen.globalAlpha=1;
}
