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
let current = release, timer;
function notify(message) {
  $('#toast').textContent=message;
  clearTimeout(timer);
  timer=setTimeout(()=>$('#toast').textContent='',3000);
}
function draw() {
  const w=canvas.clientWidth, h=canvas.clientHeight, scale=devicePixelRatio||1;
  if (!w) return;
  if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
  }
  const ctx=canvas.getContext('2d'), peaks=current.peaks;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  const count=Math.floor(w/4), position=audio.currentTime/(audio.duration||1);
  for(let i=0;i<count;i++){
    const amp=peaks[Math.floor(i*peaks.length/count)]||0;
    const distance=i/count-position;
    const lift=audio.paused||document.documentElement.classList.contains('still')?0:
      Math.exp(-distance*distance*95)*(.5+.5*Math.sin(12*audio.currentTime-i*.7));
    const height=3+amp/255*(h-12)+lift*8;
    ctx.strokeStyle=i/count<=position?'#ffb592':'#fff6e7cf';
    ctx.lineWidth=2.1;
    ctx.lineCap='round';
    const x=(i+.5)*w/count;
    ctx.beginPath();ctx.moveTo(x,(h-height)/2);ctx.lineTo(x,(h+height)/2);ctx.stroke();
  }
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
  const fraction=Math.min(1,Math.max(0,(event.clientX-bounds.left)/bounds.width));
  tip.textContent=clock(fraction*audio.duration);
  tip.style.left=(fraction*100)+'%';tip.hidden=false;
};
seek.onpointerleave=seek.onpointercancel=()=>tip.hidden=true;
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
    if(!document.documentElement.classList.contains('still'))
      $('#cueText').animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:450});
  }
  if($('#play').getAttribute('aria-label')!==label){
  $('#play').innerHTML=icon(label.toLowerCase());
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
  const t=Number(new URLSearchParams(location.search).get('t'));
  if(current===release && t>0 && t<audio.duration) audio.currentTime=t;
  update();
};
audio.ontimeupdate=()=>{update();syncPlay()};
audio.onpause=audio.onplay=audio.onended=syncPlay;
audio.onerror=()=>$('#error').textContent='Audio unavailable. Check the track file or try downloading it.';
async function start(){
  try{await audio.play();$('#error').textContent=''}
  catch(e){if(e.name!=='AbortError') $('#error').textContent='Playback failed. Try the track download below.'}
}
$('#play').onclick=()=>audio.paused?start():audio.pause();
seek.oninput=()=>{audio.currentTime=Number(seek.value);update()};
$('#loop').onclick=()=>$('#loop').setAttribute('aria-pressed',audio.loop=!audio.loop);
$('#volume').oninput=e=>{audio.volume=Number(e.target.value);audio.muted=false};
$('#mute').onclick=()=>{
  if(!audio.volume){audio.volume=1;audio.muted=false}
  else audio.muted=!audio.muted;
};
audio.onvolumechange=()=>{
  const quiet=audio.muted||!audio.volume;
  $('#mute').innerHTML=icon(quiet?'quiet':'sound');
  $('#mute').setAttribute('aria-label',quiet?'Unmute':'Mute');
  $('#mute').title=(quiet?'Unmute':'Mute')+' (M)';
  $('#volume').value=quiet?0:audio.volume;
};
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
function render(data) {
  const changed=current.audio!==data.audio||!audio.getAttribute('src');
  current=data;
  document.title=data.title+' — '+data.artist+' · Lowlight';
  $('#title').textContent=data.title;
  $('#title').style.fontSize=data.title.length>10?'clamp(34px, 6.4vw, 92px)':'';
  $('#artist').textContent=data.artist;
  $('#date').dateTime=data.date;
  $('#date').textContent=new Date(data.date+'T12:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'});
  $('#copyright').textContent='℗ '+data.date.slice(0,4)+' '+data.artist;
  $('#cover').src=data.cover;$('#cover').alt=data.alt;
  if(changed){
    audio.pause();seek.disabled=true;$('#duration').textContent='–:––';
    audio.src=data.audio;$('#error').textContent='';
  }
  $('#headline').textContent=data.title==="Afterglow" && data.chapters.length?'The sound of the last train.':data.title;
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
  $('#share').hidden=data!==release||!['http:','https:'].includes(location.protocol);
  syncPlay();update();
}
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#share').onclick=()=>{
  $('#shareText').textContent=current.title+' — '+current.artist;
  const time=Math.floor(audio.currentTime);
  $('#at').textContent=clock(time);
  $('#stamp').checked=false;
  $('#stamp').onchange=()=>{
    const url=new URL(location.href);url.search='';url.hash='';
    if($('#stamp').checked)url.searchParams.set('t',time);
    $('#url').value=url.href;
  };
  $('#stamp').onchange();$('#shareBox').showModal();
};
$('#copy').onclick=async()=>{
  try{await navigator.clipboard.writeText($('#url').value);$('#shareBox').close();notify('Link copied')}
  catch{$('#url').select();$('#shareText').textContent='Copy the selected link using your device’s copy command.'}
};
render(release);
