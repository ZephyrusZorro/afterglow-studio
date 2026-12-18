'use strict';
const form=$('#form'), field=name=>form.elements.namedItem(name);
let base=selectedSong,dirty=false;
form.addEventListener('input',e=>{if(e.target.name)dirty=true});
function canSwitch(){return !dirty||confirm('Discard unsaved changes in the editor?')}
const statusLine=$('#formError');
function panel(id){
  for(const button of document.querySelectorAll('[data-panel]')){
    const selected=button.dataset.panel===id;
    button.setAttribute('aria-pressed',selected);
    document.getElementById(button.dataset.panel).hidden=!selected;
  }
  $('#audition').pause();
  $('#studio .pane').scrollTop=0;
  statusLine.textContent='';
}
for(const b of document.querySelectorAll('[data-panel]')) b.onclick=()=>panel(b.dataset.panel);
function populate(data){
  base=data;dirty=false;
  form.reset();
  invalidateClip();
  for(const key of ['title','artist','date','story'])field(key).value=data[key];
  field('credits').value=data.credits.map(pair=>pair.join(' | ')).join('\n');
  field('links').value=data.links.filter(pair=>!['cover','audio'].includes(pair[1])).map(pair=>pair.join(' | ')).join('\n');
  field('cues').value=data.chapters.map(([t,n])=>clock(t)+' | '+n).join('\n');
  $('#clipStart').value=clock(data.chapters[3]?.[0]||0);
  $('#mediaInfo').textContent=(data.customArt?'Custom cover':'Original cover')+' · '+data.format.toUpperCase()+' · '+clock(data.duration);
  panel('details');
}
$('#edit').onclick=()=>{
  $('#studio').showModal();
  panel('details');
};
$('#studio').addEventListener('close',()=>$('#audition').pause());
field('music').onchange=()=>{
  field('cues').value='';
  $('#clipStart').value='0:00';
  $('#mediaInfo').textContent='Track changed. Add new timestamps under Chapters.';
  invalidateClip();
};
function clearExport(){
  const link=$('#inspect');
  if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);
  link.removeAttribute('href');
  link.hidden=true;
}
$('#restore').onclick=()=>{if(!canSwitch())return;clearExport();populate(selectedSong);render(selectedSong);$('#studio').close();notify('Original release restored')};

function rows(name){
  return field(name).value.split('\n').filter(line=>line.trim()).map(line=>{
    const parts=line.split('|').map(part=>part.trim());
    if(parts.length!==2||parts.some(s=>!s))throw Error('Use one pair per line in '+name+', separated by |.');
    if(name==='links'){
      let address;
      try { address=new URL(parts[1]) } catch {}
      if(!/^https:\/\/[^/\s]/i.test(parts[1])||/[\s\\]/.test(parts[1])||address?.protocol!=='https:'||address.username||address.password)
        throw Error('Use a full https:// address without login details for each link.');
      parts[1]=address.href;
    }
    return parts;
  });
}
function dataURL(blob){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Cannot read this file.'));
    reader.readAsDataURL(blob);
  });
}
const tracks=new WeakMap();
async function decodeTrack(file) {
  if(tracks.has(file))return tracks.get(file);
  let buffer;
  try{
    const ctx=new OfflineAudioContext(2,1,44100);
    buffer=await ctx.decodeAudioData(await file.arrayBuffer());
  }catch{throw Error('Cannot decode this track. Try another WAV or MP3.')}
  const left=buffer.getChannelData(0),right=buffer.getChannelData(buffer.numberOfChannels>1?1:0);
  const result={...analyseTrack(left,right,buffer.sampleRate),duration:buffer.duration};
  tracks.set(file,result);
  return result;
}
async function draft(){
  const data={...base};
  for(const key of ['title','artist','date','story'])data[key]=field(key).value.trim();
  if(!/^\d{4}-\d\d-\d\d$/.test(data.date)||data.date<'1900-01-01'||data.date>'2200-12-31')throw Error('Choose a valid release date.');
  if(data.title!==base.title||field('music').files.length)delete data.headline;
  data.credits=rows('credits');
  data.links=rows('links');
  if(!data.title||!data.artist||!data.credits.length)throw Error('Enter a title, artist and at least one credit.');
  const picture=field('picture').files[0], music=field('music').files[0];
  if(picture){
    if(!['image/png','image/jpeg','image/webp'].includes(picture.type)||picture.size>6000000)
      throw Error('Choose a PNG, JPEG or WebP up to 6 MB.');
    const img=new Image();
    img.src=await dataURL(picture);
    try{await img.decode()}catch{throw Error('This image could not be opened.')}
    data.customArt=true;data.cover=img.src;data.alt=data.title+' cover';data.imageType=picture.type.split('/')[1];
  }
  if(music){
    const ext=music.name.split('.').pop().toLowerCase();
    if(!['wav','mp3'].includes(ext)||music.size>25000000)throw Error('Choose a WAV or MP3 up to 25 MB.');
    Object.assign(data,await decodeTrack(music));
    data.audio=await dataURL(new Blob([music],{type:ext==='mp3'?'audio/mpeg':'audio/wav'}));
    data.format=ext;data.chapters=[];
  }
  data.chapters=parseChapters(rows('cues'),data.duration);
  if(!data.links.length)data.links=[['Download '+data.format.toUpperCase(),'audio'],['Cover art','cover']];
  return data;
}
async function getFile(path,binary=false){
  const response=await fetch(path);
  if(!response.ok)throw Error('Missing '+path);
  return binary?dataURL(await response.blob()):response.text();
}
// Work from a clean document so draft fields and the editor never ship to listeners.
async function standalone(data){
  if(location.protocol==='file:')throw Error('Use the hosted editor or run node server.mjs to export.');
  const embed=path=>path.startsWith('data:')?path:getFile(path,true);
  const [html,css,code,scene,sound,cover,audio]=await Promise.all([
    getFile('index.html'),getFile('style.css'),getFile('player.js'),getFile('scene.js'),getFile('sound.js'),embed(data.cover),embed(data.audio)
  ]);
  const doc=new DOMParser().parseFromString(html,'text/html');
  doc.querySelectorAll('#studio,#edit,#inspect,script,link[rel=stylesheet],meta[property],#cover').forEach(el=>el.remove());
  const image=doc.createElement('img');image.id='cover';doc.querySelector('.hero').prepend(image);
  doc.title=data.title+' — '+data.artist;
  doc.querySelector('meta[name=description]').content=data.story.slice(0,155);
  const style=doc.createElement('style');style.textContent=css;doc.head.append(style);
  const js=doc.createElement('script');
  // HTML parsers recognize script end tags even inside JS strings.
  const payload=JSON.stringify({...data,cover,audio}).replaceAll('<','\\u003c');
  js.textContent='const release = '+payload+';\n'+[code,scene,sound].join('\n');
  doc.body.append(js);
  const file=new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);a.download=slug(data.title)+'.html';a.click();
  $('#inspect').href=a.href;
  $('#inspect').hidden=false;
}

// Chapters are integer seconds. Fail closed on ambiguous time strings.
function seconds(text){
  const match=/^(\d{1,4}):([0-5]\d)$/.exec(text.trim());
  if(!match)throw Error('Use minutes and seconds, for example 0:48.');
  return Number(match[1])*60+Number(match[2]);
}
function parseChapters(entries,duration){
  let previous=-1;
  return entries.map(([time,name],index)=>{
    const at=seconds(time);
    if(!index&&at!==0)throw Error('The first chapter must start at 0:00.');
    if(at<=previous||at>=duration)throw Error('Chapter '+time+' must follow the previous cue and be before '+clock(duration)+'.');
    if(name.length>52)throw Error('Keep chapter titles to 52 characters.');
    previous=at;
    return [at,name];
  });
}
function playerMatches(){
  const track=field('music').files[0];
  const matches=track?tracks.get(track)?.peaks===current.peaks:base.audio===current.audio;
  if(!matches)statusLine.textContent='Preview the selected track first to use its playback position.';
  return matches;
}
$('#capture').onclick=()=>{
  if(!playerMatches())return;
  const input=field('cues'),time=clock(audio.currentTime);
  input.value+=(input.value.trim()?'\n':'')+time+' | ';
  input.focus();
  input.setSelectionRange(input.value.length,input.value.length);
};
function invalidateClip(){
  const link=$('#clipFile');
  $('#audition').pause();
  if($('#audition').hasAttribute('src')){
    $('#audition').removeAttribute('src');$('#audition').load();
  }
  if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);
  link.removeAttribute('href');
  $('#clipResult').hidden=true;
}
$('#clipAt').onclick=()=>{if(!playerMatches())return;$('#clipStart').value=clock(audio.currentTime);invalidateClip()};
for(const input of [$('#clipStart'),$('#clipLength'),field('title')])input.addEventListener('input',invalidateClip);
$('#audition').onplay=()=>audio.pause();
audio.addEventListener('play',()=>$('#audition').pause());

function encodeClip(buffer,from,length){
  const rate=buffer.sampleRate,offset=Math.round(from*rate);
  const frames=Math.min(buffer.length-offset,Math.round(length*rate));
  if(frames<rate*.25)throw Error('Choose a start at least a quarter second before the end.');
  const channels=Array.from({length:Math.min(2,buffer.numberOfChannels)},(_,k)=>buffer.getChannelData(k));
  const stride=2*channels.length, bytes=frames*stride;
  const view=new DataView(new ArrayBuffer(44+bytes));
  const word=(i,v)=>view.setUint16(i,v,true),dword=(i,v)=>view.setUint32(i,v,true);
  function label(at,str){for(let k=0;k<str.length;k++)view.setUint8(at+k,str.charCodeAt(k))}
  label(0,'RIFF');dword(4,36+bytes);label(8,'WAVEfmt ');dword(16,16);
  word(20,1);word(22,channels.length);dword(24,rate);dword(28,rate*stride);
  word(32,stride);word(34,16);label(36,'data');dword(40,bytes);
  const fadeIn=Math.min(rate*.12,frames*.25),fadeOut=Math.min(rate*.65,frames*.25);
  for(let i=0;i<frames;i++){
    const gain=Math.sin(Math.min(1,i/fadeIn,(frames-1-i)/fadeOut)*Math.PI/2)**2;
    for(let c=0;c<channels.length;c++){
      const sample=channels[c][offset+i]*gain;
      view.setInt16(44+i*stride+2*c,Math.round(32767*Math.max(-1,Math.min(1,sample))),true);
    }
  }
  return new Blob([view.buffer],{type:'audio/wav'});
}
async function makeClip(data){
  const from=seconds($('#clipStart').value),length=Number($('#clipLength').value);
  if(from>=data.duration)throw Error('Start inside the track. Duration is '+clock(data.duration)+'.');
  const source=await fetch(data.audio);
  if(!source.ok)throw Error('Cannot read the selected audio.');
  const ctx=new OfflineAudioContext(2,1,44100);
  const buffer=await ctx.decodeAudioData(await source.arrayBuffer());
  const file=encodeClip(buffer,from,length);
  invalidateClip();
  const path=URL.createObjectURL(file);
  $('#audition').src=path;
  $('#clipFile').href=path;
  $('#clipFile').download=slug(data.title)+'-'+from+'s.wav';
  $('#clipResult').hidden=false;
  return 'Teaser ready · '+clock(from)+' – '+clock(Math.min(data.duration,from+length));
}
function releaseSheet(data){
  const parts=[data.title+' — '+data.artist,data.date,data.story,
    data.chapters.map(([t,title])=>clock(t)+' '+title).join('\n'),
    data.credits.map(pair=>pair.join(' · ')).join('\n'),
    data.links.filter(([,url])=>url.startsWith('https:')).map(pair=>pair.join(' — ')).join('\n')];
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([parts.filter(Boolean).join('\n\n')],{type:'text/plain;charset=utf-8'}));
  a.download=slug(data.title)+'-release.txt';a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  return 'Release text exported.';
}

// One explicit, device-local slot. Never restore media into the public view on load.
function draftStore(action,value){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('afterglow-studio-v2',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('releases');
    request.onerror=()=>reject(Error('Local storage is unavailable. Try Export HTML.'));
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('releases',action==='get'?'readonly':'readwrite');
      const store=tx.objectStore('releases');
      const op=action==='put'?store.put(value,'draft'):store[action]('draft');
      tx.oncomplete=()=>{db.close();resolve(op.result)};
      tx.onabort=()=>{db.close();reject(Error('Could not access the draft. Check available browser storage.'))};
    };
  });
}
function shelf(data){
  $('#recover').disabled=!data;
  $('#recover').textContent=data?'Load draft · '+data.title:'No saved draft';
  $('#forget').hidden=!data;
}
let busy=false;
async function runAction(job,progress){
  if(busy)return;
  busy=true;
  const buttons=Array.from(document.querySelectorAll('#studio :is(button,input,select,textarea):not(:disabled)'));
  buttons.forEach(button=>button.disabled=true);
  statusLine.textContent=progress;
  try{statusLine.textContent=await job()||''}
  catch(error){statusLine.textContent=error.message}
  finally{
    buttons.forEach(button=>button.disabled=false);
    busy=false;
  }
}
$('#studio').oncancel=event=>{if(busy)event.preventDefault()};
$('#recover').onclick=()=>runAction(async()=>{
  const data=await draftStore('get');
  if(!data)throw Error('This browser has no saved draft.');
  if(!canSwitch())return 'Open edits kept.';
  populate(data);
  return 'Loaded. Preview to view the saved release.';
},'Reading draft…');
$('#forget').onclick=async()=>{
  if(!confirm('Remove the saved copy on this device? Your open edits will stay.'))return;
  await runAction(async()=>{
    await draftStore('delete');return 'Saved draft removed.';
  },'Removing draft…');
  shelf(await draftStore('get'));
};
$('#cut').onclick=()=>runAction(async()=>makeClip(await draft()),'Rendering audio…');
$('#sheet').onclick=()=>runAction(async()=>releaseSheet(await draft()),'Preparing release text…');
form.onsubmit=event=>{
  event.preventDefault();
  const action=event.submitter?.value||'preview';
  runAction(async()=>{
    const data=await draft();
    if(action==='save'){
      await draftStore('put',data);
      dirty=false;shelf(data);
      return 'Draft saved on this device. You can load it after a refresh.';
    }
    clearExport();
    if(action==='export')await standalone(data);
    const untouched=!dirty&&songs.includes(base)&&field('title').value===base.title&&
      !field('music').files.length&&!field('picture').files.length&&
      JSON.stringify(data)===JSON.stringify(base);
    if(action==='export')dirty=false;
    render(untouched?base:data);
    $('#studio').close();window.scrollTo(0,0);
    notify(action==='export'?'HTML export ready':'Local preview · reopen Studio editor to export');
  },action==='export'?'Preparing HTML…':'Checking release…');
};
populate(selectedSong);
draftStore('get').then(shelf).catch(()=>$('#recover').textContent='Draft storage unavailable');
