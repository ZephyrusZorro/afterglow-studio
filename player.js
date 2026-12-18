'use strict';
const $ = sel => document.querySelector(sel);
const audio = $('#audio'), seek = $('#seek'), canvas = $('.track canvas');
const icons = {
  play:'M6 4.5Q6 2.5 8 3.6L21 11Q22.5 12 21 13L8 20.4Q6 21.5 6 19.5Z',
  pause:'M5 4h5v16H5zm9 0h5v16h-5z',
  sound:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  quiet:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  repeat:'M3 11V9q0-4 4-4h13m-4-3 4 3-4 3m5 5v2q0 4-4 4H4m4 3-4-3 4-3',
  share:'M12 15V2m-5 5 5-5 5 5M6 10H4v11h16V10h-2',
  down:'M12 3v18m-7-7 7 7 7-7', download:'M12 2v13m-5-5 5 5 5-5M4 16v5h16v-5',
  expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  close:'M5 5l14 14M5 19 19 5', external:'M5 19 19 5M7 5h12v12',
  sliders:'M2 7h4m4 0h12M2 17h12m4 0h4M6 4h4v6H6zm8 10h4v6h-4z'
};
function icon(key,size=19) {
  const solid = ['play','pause'].includes(key);
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${solid?'currentColor':'none'}" stroke="currentColor" stroke-width="${solid?0:1.8}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
}
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const clock = s => Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const slug = title => title.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60) || 'single';
const songs=typeof catalogue==='undefined'?[release]:catalogue;
const params=new URLSearchParams(location.search);
let selectedSong=songs.find(item=>item.id&&item.id===params.get('song'))||release;
let initialPosition=Number(params.get('t'));
let current=selectedSong,timer;
function releaseURL(song,seconds=0){
  const url=new URL(location.href);
  url.search='';url.hash='';
  if(songs.length>1&&song.id)url.searchParams.set('song',song.id);
  if(seconds>0)url.searchParams.set('t',seconds);
  return url;
}
if(songs.length>1){
  songs.forEach((song,i)=>{
    const button=document.createElement('button');
    const label=document.createElement('span');label.textContent=String(i+1).padStart(2,'0');
    button.append(label,song.title);
    button.setAttribute('aria-label',song.title);
    button.onclick=()=>{
      if(current===song)return;
      if(typeof canSwitch==='function'&&!canSwitch())return;
      const playing=!audio.paused;
      selectedSong=song;initialPosition=0;
      if(location.protocol.startsWith('http'))history.replaceState(null,'',releaseURL(song));
      populate(song);clearExport();render(song);
      if(playing)start();
    };
    $('#songs').append(button);
  });
}
function notify(message) {
  $('#toast').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').textContent='',3000);
}
// The seek surface always represents the entire recording. RMS peaks define
// its outline. Interpolated bass, body and air envelopes animate it during play.
const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
let hoverPos=-1;
const isStill=()=>document.documentElement.classList.contains('still');
function bandsAt(time) {
  const bands=current.bands||'';
  if(!bands.length||audio.paused||isStill())return [0,0,0];
  const frame=Math.max(0,Math.min(bands.length/3-1,time*25));
  const start=Math.floor(frame)*3, mix=frame%1;
  return [0,1,2].map(i=>{
    const a=alphabet.indexOf(bands[start+i]),b=alphabet.indexOf(bands[start+3+i]||bands[start+i]);
    return (a+(b-a)*mix)/63;
  });
}
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight, scale=Math.min(2,devicePixelRatio||1);
  if(!w)return;
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
  }
  const ctx=canvas.getContext('2d'),duration=audio.duration||1, t=audio.currentTime;
  const progress=Math.min(1,t/duration), head=3+progress*(w-6);
  const [bass,mid,air]=bandsAt(t);
  const active=!audio.paused&&!isStill();
  const phase=active?t:0;
  const count=Math.max(12,Math.floor(w/(w<220?3.3:4.25)));
  const gap=(w-6)/count,base=h*.55;
  const {sin,cos,exp,PI}=Math;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  const ink=ctx.createLinearGradient(0,0,w,0);
  ink.addColorStop(0,'#ff987d');ink.addColorStop(.58,'#ffcb97');ink.addColorStop(1,'#fff1a8');
  const sea=ctx.createLinearGradient(0,0,w,0);
  sea.addColorStop(0,'#fff4e5');sea.addColorStop(.65,'#d6dfff');sea.addColorStop(1,'#ceb8ee');
  // A travelling wake behind the bars, like the light reflected on the bay.
  for(let layer=0;layer<3;layer++){
    ctx.beginPath();
    for(let x=0;x<=w;x+=2){
      const u=x/w;
      const y=base+Math.sin(PI*u)*(3+5*layer+11*mid)*
        (.62*sin(13*u+layer*.88-phase*1.95)+.38*cos(24*u+layer+phase*2.43))-2;
      if(x===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
    }
    ctx.strokeStyle=layer===0?'#ffe3a4':layer===1?'#ff997e':'#c6c4ff';
    ctx.globalAlpha=(active?.45:.21)-layer*.044;ctx.lineWidth=1;ctx.stroke();
  }
  ctx.lineCap='round';
  for(let i=0;i<count;i++){
    const u=(i+.5)/count,x=3+(i+.5)*gap;
    const amp=(current.peaks[Math.floor(u*current.peaks.length)]||0)/255;
    const near=exp(-((u-progress)**2)*86);
    const hover=hoverPos<0?0:exp(-((u-hoverPos)**2)*230);
    const swing=(.5+.5*sin(phase*4.3-16*u))*bass+
      (.5+.5*cos(phase*5.4+21*u))*mid+.7*air*(.5+.5*sin(phase*8+68*u));
    const value=Math.min(base-6,1.6+amp*(active?12:23)+swing*9+near*(4+bass*6)+hover*6);
    const lit=x<head;
    ctx.strokeStyle=lit?ink:sea;
    ctx.lineWidth=gap*.59;
    ctx.globalAlpha=Math.min(1,(lit?.98:.74)+hover*.24+near*.2);
    ctx.beginPath();ctx.moveTo(x,base-value);ctx.lineTo(x,base+1);ctx.stroke();
    ctx.globalAlpha=lit?.61:.39;
    ctx.beginPath();ctx.moveTo(x,base+4);ctx.lineTo(x,base+4+value*.52);ctx.stroke();
    if(active&&i%3===0&&air+mid>.58){
      ctx.fillStyle=lit?'#ffcd99':'#fff1de';ctx.globalAlpha=.34+air*.45;
      ctx.beginPath();ctx.arc(x,Math.max(2,base-value-3-air*4),.86,0,PI*2);ctx.fill();
    }
  }
  ctx.globalAlpha=1;
  for(const [sec] of current.chapters.slice(1)){
    if(sec>=duration)continue;
    const x=3+sec/duration*(w-6);
    ctx.fillStyle=sec<t?'#ffc193':'#dae2ffad';
    ctx.beginPath();ctx.moveTo(x-2,h-3);ctx.lineTo(x,h-6);ctx.lineTo(x+2,h-3);ctx.fill();
  }
  function marker(x,hot){
    ctx.save();
    ctx.strokeStyle=hot?'#ffdfae':'#ffffffa6';ctx.fillStyle=hot?'#ffedc7':'#fff';
    ctx.lineWidth=hot?1.7:1;ctx.shadowColor='#ff925a';ctx.shadowBlur=hot?8:0;
    ctx.beginPath();ctx.moveTo(x,6);ctx.lineTo(x,h-8);ctx.stroke();
    ctx.beginPath();ctx.arc(x,base,hot?3+bass*1.2:2,0,PI*2);ctx.fill();ctx.restore();
  }
  if(progress>0)marker(head,true);
  if(hoverPos>=0&&Math.abs(hoverPos-progress)*w>3)marker(3+hoverPos*(w-6),false);
  $('#play').style.setProperty('--angle',progress*360+'deg');
  $('#play').style.setProperty('--beat',String(bass));
}
new ResizeObserver(draw).observe(canvas);
function update() {
  const seconds=audio.currentTime;
  $('#now').textContent=clock(seconds);
  seek.value=seconds;
  seek.setAttribute('aria-valuetext',clock(seconds)+' of '+$('#duration').textContent);
  draw();
}
function chapterIndex(){
  return current.chapters.findLastIndex(c=>audio.currentTime>=c[0]);
}
function skip(delta){
  const n=current.chapters.length;
  if(!n||!Number.isFinite(audio.duration))return;
  audio.currentTime=current.chapters[(Math.max(0,chapterIndex())+delta+n)%n][0];
  update();syncPlay();start();
}
$('#previous').onclick=()=>skip(-1);
$('#next').onclick=()=>skip(1);
const tip=$('#hoverTime');
seek.onpointermove=event=>{
  if(seek.disabled)return;
  const bounds=seek.getBoundingClientRect();
  // The native range thumb and the two canvas end margins are six pixels across.
  const fraction=Math.min(1,Math.max(0,(event.clientX-bounds.left-3)/Math.max(1,bounds.width-6)));
  hoverPos=fraction;
  const at=Math.round(fraction*audio.duration*100)/100;
  const cue=current.chapters.findLast(([sec])=>sec<=at);
  tip.textContent=clock(at)+(cue?' · '+cue[1]:'');
  draw();
  tip.hidden=false;
  const pad=Math.min(bounds.width/2,tip.offsetWidth/2);
  tip.style.left=Math.max(pad,Math.min(bounds.width-pad,fraction*bounds.width))+'px';
};
function clearTip(){hoverPos=-1;tip.hidden=true;draw()}
seek.onpointerleave=seek.onpointercancel=seek.onblur=clearTip;
seek.onpointerup=e=>{if(e.pointerType!=='mouse')clearTip()};
function syncPlay(){
  const label=audio.paused?'Play':'Pause';
  $('.hero').classList.toggle('playing',!audio.paused);
  $('#listen').textContent=audio.paused?'Play mix':'Pause mix';
  const index=chapterIndex();
  $('#cue').hidden=!current.chapters.length;
  const cue=current.chapters[index];
  const caption=cue ? String(index+1).padStart(2,'0')+'  /  '+cue[1] : 'Intro';
  if($('#cueText').textContent!==caption){
    $('#cueText').textContent=caption;
    if(!isStill()&&!audio.paused)waveLetters();
    if(!document.documentElement.classList.contains('still'))
      $('#cueText').animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:450});
  }
  if($('#play').getAttribute('aria-label')!==label){
  $('#play').innerHTML=icon(label.toLowerCase());
  if(!isStill())$('#play svg').animate([{transform:'scale(.66) rotate(-10deg)',opacity:.45},{transform:'scale(1.09)',offset:.68},{transform:'none',opacity:1}],{duration:315});
  $('#play').setAttribute('aria-label',label);
  $('#play').title=label+' (Space)';
  }
  document.querySelectorAll('#chapters button').forEach((b,i)=>{
    const active=!audio.paused && audio.currentTime>=current.chapters[i][0] &&
      audio.currentTime<(current.chapters[i+1]?.[0]??Infinity);
    if(String(active)!==b.getAttribute('aria-pressed')){
      b.setAttribute('aria-pressed',active);
      b.querySelector('i').innerHTML=icon(active?'pause':'play',15);
    }
  });
}
audio.onloadedmetadata=()=>{
  seek.max=audio.duration;
  seek.disabled=false;
  $('#duration').textContent=clock(audio.duration);
  const t=initialPosition;
  initialPosition=0;
  if(current===selectedSong && t>0 && t<audio.duration)audio.currentTime=t;
  syncPlay();
  update();
};
audio.ontimeupdate=()=>{update();syncPlay()};
audio.onpause=audio.onplay=audio.onended=()=>{syncPlay();draw()};
audio.onerror=()=>$('#error').textContent='Audio unavailable. Check the track file or try downloading it.';
async function start(){
  prepareWeather();
  try{await audio.play();$('#error').textContent=''}
  catch(e){if(e.name!=='AbortError') $('#error').textContent='Playback failed. Try the track download below.'}
}
$('#play').onclick=()=>audio.paused?start():audio.pause();
seek.oninput=()=>{audio.currentTime=Number(seek.value);update();syncPlay()};
seek.onkeydown=e=>{
  if(e.ctrlKey||e.altKey||e.metaKey||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  const direction=['ArrowLeft','ArrowDown'].includes(e.key)?-1:1;
  seek.value=audio.currentTime+direction*(e.shiftKey?1:5);
  seek.oninput();
};
$('#loop').onclick=()=>$('#loop').setAttribute('aria-pressed',audio.loop=!audio.loop);
let audibleVolume=.8;
audio.volume=audibleVolume;
function setLevel(level){
  const value=Math.max(0,Math.min(1,Math.round(level*100)/100));
  audio.volume=value;audio.muted=value===0;
  refreshVolume();
}
function refreshVolume(){
  const volume=audio.muted?0:audio.volume,quiet=volume===0;
  if(volume>0)audibleVolume=volume;
  $('#mute').innerHTML=icon(quiet?'quiet':'sound');
  $('#mute').setAttribute('aria-label',quiet?'Unmute':'Mute');
  $('#mute').title=(quiet?'Unmute':'Mute')+' (M)';
  $('#volume').value=volume;
  const percent=Math.round(volume*100)+'%';
  $('#volume').style.setProperty('--filled',percent);
  $('#volume').setAttribute('aria-valuetext',percent);
  $('#volRead').value=percent;
}
$('#volume').oninput=e=>setLevel(Number(e.target.value));
$('#quieter').onclick=()=>setLevel((audio.muted?0:audio.volume)-.05);
$('#louder').onclick=()=>setLevel((audio.muted?0:audio.volume)+.05);
$('#mute').onclick=()=>setLevel(audio.muted||!audio.volume?audibleVolume:0);
audio.onvolumechange=refreshVolume;
refreshVolume();
$('#focus').onclick=()=>{
  const hidden=$('.hero').classList.toggle('focus');
  $('#focus').innerHTML=icon(hidden?'close':'expand');
  $('#focus').title=hidden?'Show controls (F)':'Hide controls (F)';
  $('#focus').setAttribute('aria-label',$('#focus').title);
};
document.addEventListener('keydown',e=>{
  if($('dialog[open]')||e.ctrlKey||e.altKey||e.metaKey||e.target.matches('input,textarea,select'))return;
  const key=e.key.toLowerCase();
  if(key===' '&&!e.target.closest('button,a')){e.preventDefault();$('#play').click()}
  if(key==='m')$('#mute').click();
  if(key==='f'||(key==='escape'&&$('.hero').classList.contains('focus')))$('#focus').click();
});
function asset(a,type){
  a.href=current[type];
  a.download=slug(current.title)+'.'+(type==='cover'?current.imageType:current.format);
}
// Preserve the one-line signature even with wide letters or fallback fonts.
function fitTitle(){
  const el=$('#title');
  if(!el.classList.contains('lettered'))return;
  el.style.fontSize='';
  const width=el.parentElement.clientWidth-parseFloat(getComputedStyle(el.parentElement).paddingLeft);
  const size=parseFloat(getComputedStyle(el).fontSize);
  if(el.scrollWidth>width)el.style.fontSize=Math.floor(size*width/el.scrollWidth*.98)+'px';
}
window.addEventListener('resize',fitTitle);
function render(data) {
  const changed=current.audio!==data.audio||!audio.getAttribute('src');
  current=data;
  const inCollection=songs.length>1&&songs.includes(data);
  $('#songs').hidden=songs.length===1;
  $('#singleLabel').hidden=songs.length>1;
  $('.hero').dataset.song=inCollection?data.id||'afterglow':'';
  Array.from($('#songs').children).forEach((button,i)=>button.setAttribute('aria-pressed',songs[i]===data));
  document.title=data.title+' — '+data.artist+' · Lowlight';
  const heading=$('#title');
  heading.textContent=data.title;
  heading.setAttribute('aria-label',data.title);
  // Keep joining scripts, emoji clusters and long titles in a single text run.
  const lettering=/^[a-zA-Z][a-zA-Z ]{1,9}$/.test(data.title);
  heading.classList.toggle('lettered',lettering);
  if(lettering)heading.replaceChildren(...Array.from(data.title,(ch,i)=>{
    const span=document.createElement('span');
    span.textContent=ch;span.style.setProperty('--i',i);
    return span;
  }));
  heading.style.fontSize=data.title.length>10?'clamp(34px, 6.4vw, 92px)':'';
  if(lettering)fitTitle();
  $('#artist').textContent=data.artist;
  $('#date').dateTime=data.date;
  $('#date').textContent=new Date(data.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  const notesDate=$('#notesDate');
  notesDate.hidden=songs.length===1;notesDate.dateTime=data.date;notesDate.textContent=$('#date').textContent;
  $('#copyright').textContent='℗ '+data.date.slice(0,4)+' '+data.artist;
  $('#cover').src=data.cover;$('#cover').alt=data.customArt?data.title+' cover':data.alt;
  if(changed){
    clearTip();audio.pause();seek.disabled=true;$('#duration').textContent='–:––';
    audio.src=data.audio;$('#error').textContent='';
  }
  $('#headline').textContent=data.headline||(data.title==="Afterglow" && data.chapters.length?'The sound of the last train.':data.title);
  $('#story').textContent=data.story;
  $('dl').replaceChildren();
  for(const [role,name] of data.credits){
    const dt=document.createElement('dt'),dd=document.createElement('dd');
    dt.textContent=role;dd.textContent=name;$('dl').append(dt,dd);
  }
  $('#links').replaceChildren();
  for(const [name,url] of data.links){
    const a=document.createElement('a');a.textContent=name;
    if(['audio','cover'].includes(url)){
      asset(a,url);a.insertAdjacentHTML('beforeend',icon('download',16));
    }else{
      a.href=url;a.rel='noopener noreferrer';a.target='_blank';
      a.insertAdjacentHTML('beforeend',icon('external',16));
    }
    $('#links').append(a);
  }
  $('#chapters').replaceChildren();
  data.chapters.forEach(([time,title])=>{
    const b=document.createElement('button');
    b.innerHTML='<span>'+clock(time)+'</span><i></i>';
    b.lastChild.before(title);
    b.onclick=()=>{
      if(b.getAttribute('aria-pressed')==='true')audio.pause();
      else{audio.currentTime=time;start()}
    };
    $('#chapters').append(b);
  });
  asset($('#songFile'),'audio');asset($('#artFile'),'cover');
  $('#share').hidden=!songs.includes(data)||!['http:','https:'].includes(location.protocol);
  syncPlay();update();
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#share').onclick=()=>{
  $('#shareText').textContent=current.title+' — '+current.artist;
  const time=Math.max(0,Math.min(Math.floor(audio.currentTime),Math.ceil(audio.duration||1)-1));
  $('#at').textContent=clock(time);
  $('#stamp').checked=false;
  $('#stamp').onchange=()=>{
    $('#url').value=releaseURL(current,$('#stamp').checked?time:0).href;
  };
  $('#stamp').onchange();$('#shareBox').showModal();
};
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('#url').value);$('#shareBox').close();notify('Link copied')}
  catch{$('#url').select();$('#shareText').textContent='Copy the selected link using your device’s copy command.'}
};
// Keep interaction feedback short and cancel it for reduced motion.
function waveLetters(){
  if(isStill())return;
  document.querySelectorAll('#title span').forEach((el,i)=>{
    el.animate([{translate:'0 0'},{translate:'0 -.056em',color:'#ffd1a0',offset:.42},{translate:'0 0'}],
      {duration:760,delay:i*52,easing:'ease-in-out'});
  });
}
$('#title').addEventListener('pointerenter',waveLetters);
$('#title').addEventListener('pointerdown',waveLetters);
document.addEventListener('click',event=>{
  const el=event.target.closest('button,a');
  if(!el||isStill())return;
  el.animate([{scale:'1'},{scale:'.95',offset:.28},{scale:'1.02',offset:.72},{scale:'1'}],
    {duration:290,easing:'ease-out'});
});
render(selectedSong);
