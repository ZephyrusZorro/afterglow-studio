'use strict';
const form=$('#form'), field=name=>form.elements.namedItem(name);
function fillDefaults(){
  form.reset();
  for (const key of ['title','artist','date','story']) field(key).value=release[key];
  field('credits').value=release.credits.map(pair=>pair.join(' | ')).join('\n');
  $('#formError').textContent='';
}
fillDefaults();
$('#edit').onclick=()=>$('#studio').showModal();
function clearExport(){
  const link=$('#inspect');
  if(link.hasAttribute('href'))URL.revokeObjectURL(link.href);
  link.removeAttribute('href');
  link.hidden=true;
}
$('#restore').onclick=()=>{clearExport();fillDefaults();render(release);$('#studio').close();notify('Original release restored')};

function rows(name){
  return field(name).value.split('\n').filter(line=>line.trim()).map(line=>{
    const parts=line.split('|').map(part=>part.trim());
    if(parts.length!==2||parts.some(s=>!s))throw Error('Use one pair per line in '+name+', separated by |.');
    if(name==='links'){
      let address;
      try { address=new URL(parts[1]) } catch {}
      if(address?.protocol!=='https:'||address.username||address.password)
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
async function decodeTrack(file) {
  const ctx=new (window.AudioContext||window.webkitAudioContext)();
  try {
    const buffer=await ctx.decodeAudioData(await file.arrayBuffer());
    const ch=buffer.getChannelData(0), peaks=[];
    for(let i=0;i<600;i++){
      let peak=0;
      for(let j=Math.floor(i*ch.length/600);j<(i+1)*ch.length/600;j+=3)
        peak=Math.max(peak,Math.abs(ch[j]));
      peaks.push(peak);
    }
    const max=Math.max(...peaks)||1;
    return peaks.map(v=>Math.round(255*v/max));
  }catch{throw Error('Cannot decode this track. Try another WAV or MP3.')}
  finally{await ctx.close()}
}
async function draft(){
  const data={...release};
  for(const key of ['title','artist','date','story'])data[key]=field(key).value.trim();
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
    data.cover=img.src;data.alt=data.title+' cover';data.imageType=picture.type.split('/')[1];
  }
  if(music){
    const ext=music.name.split('.').pop().toLowerCase();
    if(!['wav','mp3'].includes(ext)||music.size>25000000)throw Error('Choose a WAV or MP3 up to 25 MB.');
    data.peaks=await decodeTrack(music);
    data.audio=await dataURL(new Blob([music],{type:ext==='mp3'?'audio/mpeg':'audio/wav'}));
    data.format=ext;data.chapters=[];
  }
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
  const [html,css,code,cover,audio]=await Promise.all([
    getFile('index.html'),getFile('style.css'),getFile('player.js'),embed(data.cover),embed(data.audio)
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
  js.textContent='const release = '+payload+';\n'+code;
  doc.body.append(js);
  const file=new Blob(['<!doctype html>\n',doc.documentElement.outerHTML],{type:'text/html'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(file);a.download=slug(data.title)+'.html';a.click();
  $('#inspect').href=a.href;
  $('#inspect').hidden=false;
}
form.onsubmit=async event=>{
  event.preventDefault();
  const exporting=event.submitter?.value==='export';
  const buttons=form.querySelectorAll('button');
  buttons.forEach(b=>b.disabled=true);
  $('#formError').textContent=exporting?'Preparing HTML…':'Checking release…';
  try{
    const data=await draft();
    clearExport();
    if(exporting)await standalone(data);
    render(data);
    $('#formError').textContent='';
    $('#studio').close();window.scrollTo(0,0);
    notify(exporting?'HTML export ready':'Local preview · reopen Studio editor to export');
  }catch(error){$('#formError').textContent=error.message}
  finally{buttons.forEach(b=>b.disabled=false)}
};
