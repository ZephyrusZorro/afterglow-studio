import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext, Script} from 'node:vm';

const read = file=>readFileSync(new URL(file,import.meta.url));
const html=read('index.html').toString();
const release=runInNewContext(read('release.js')+'\nrelease');
test('All browser scripts parse together and IDs are unique',()=>{
  const scripts=Array.from(html.matchAll(/<script src="([^"]+)"/g),m=>read(m[1]).toString());
  new Script(scripts.join('\n'));
  const ids=Array.from(html.matchAll(/\sid="([^"]+)"/g),m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const reserved of ['reset','submit','elements'])assert(!ids.includes(reserved));
  for(const match of scripts.join('').matchAll(/\$\('#([\w-]+)'\)/g))assert(ids.includes(match[1]),match[1]);
});
test('The cover is a real PNG and the WAV agrees with all cue points',()=>{
  assert.equal(read(release.cover).toString('ascii',1,4),'PNG');
  const wav=read(release.audio);
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  const duration=(wav.length-44)/wav.readUInt32LE(28);
  assert.equal(duration,98);
  let last=-1;
  for(const [time] of release.chapters){
    assert(time>last&&time<duration);
    last=time;
  }
  assert.equal(release.peaks.length,600);
  assert.equal(Math.max(...release.peaks),255);
});
test('Editor accepts HTTPS pairs and rejects malformed or unsafe destinations',()=>{
  const src=read('studio.js').toString();
  const rows=runInNewContext(src.slice(src.indexOf('function rows'),src.indexOf('function dataURL'))+';rows',
    {URL,field:()=>({value:input})});
  let input='Artist | https://example.org';
  assert.equal(rows('links')[0][1],'https://example.org/');
  for(input of ['No separator','Role |','x | https:example.org','x | https://example.org/hello world','x | javascript:alert(1)','x | https://a:b@example.org'])assert.throws(()=>rows('links'));
});

const editor=read('studio.js').toString();
const parse=runInNewContext(editor.slice(editor.indexOf('function seconds'),editor.indexOf("$('#capture')"))+';parseChapters');
test('Chapters require an opening cue, valid seconds and ascending in-track times',()=>{
  assert.equal(parse([['0:00','Intro'],['1:12','Reprise']],98)[1][0],72);
  for(const t of ['0:60','1:38','0:00','-1:00','45','1:02x'])
    assert.throws(()=>parse([['0:00','A'],[t,'B']],98));
  assert.throws(()=>parse([['0:01','No opening']],98));
  assert.equal(parse([],4).length,0);
});
test('Teasers have valid stereo PCM headers, end fades and a bounded tail',async()=>{
  const encode=runInNewContext(editor.slice(editor.indexOf('function encodeClip'),editor.indexOf('async function makeClip'))+';encodeClip',{Blob});
  const buffer={length:48000,sampleRate:16000,numberOfChannels:2,getChannelData:c=>new Float32Array(48000).fill(c?-.5:.5)};
  const file=encode(buffer,2,15);
  const bytes=Buffer.from(await file.arrayBuffer());
  assert.equal(bytes.length,44+16000*4);
  assert.equal(bytes.readUInt32LE(40),bytes.length-44);
  assert.equal(bytes.readInt16LE(44),0);
  assert.equal(bytes.readInt16LE(bytes.length-2),0);
  assert(bytes.readInt16LE(16044)>15000&&bytes.readInt16LE(16046)<-15000);
  assert.throws(()=>encode(buffer,3,15));
});
test('Offline export scripts parse together and do not require the editor',()=>{
  const code=['release.js','player.js','scene.js','sound.js'].map(f=>read(f).toString()).join('\n');
  assert(!code.toLowerCase().includes('</script'));
  new Script(code);
  const publicIds=html.replace(/<dialog id="studio"[\s\S]*?<\/dialog>/,'');
  for(const match of code.matchAll(/\$\('#([\w-]+)'\)/g))assert(publicIds.includes('id="'+match[1]+'"'),match[1]);
});
test('Generated waveform matches the actual stereo master',()=>{
  const wav=read(release.audio), n=(wav.length-44)/4;
  const energy=release.peaks.map((_,i)=>{
    const a=Math.floor(i*n/600),b=Math.floor((i+1)*n/600);
    let total=0;
    for(let k=a;k<b;k++)total+=wav.readInt16LE(44+4*k)**2+wav.readInt16LE(46+4*k)**2;
    return Math.sqrt(total/(b-a));
  });
  const high=Math.max(...energy);
  energy.forEach((v,i)=>assert.equal(Math.round(255*v/high),release.peaks[i]));
});

const analyse=runInNewContext(read('envelope.js').toString()+';analyseTrack');
test('All three motion bands follow the PCM master at 25 frames a second',()=>{
  const wav=read(release.audio),n=(wav.length-44)/4;
  const channels=[0,1].map(c=>Float32Array.from({length:n},(_,i)=>wav.readInt16LE(44+4*i+2*c)/32768));
  const result=analyse(...channels,wav.readUInt32LE(24));
  assert.equal(result.bands.length,98*25*3);
  assert.equal(result.bands,release.bands);
  assert.deepEqual([...result.peaks],[...release.peaks]);
});
test('Imported right-only, mono and silent recordings are handled explicitly',()=>{
  const blank=new Float32Array(8000);
  const tone=blank.map((_,i)=>i<4000?Math.sin(i*.1):0);
  const right=analyse(blank,tone,8000);
  const mono=analyse(tone,tone,8000);
  assert.deepEqual(right.peaks,mono.peaks);
  assert.equal(right.bands,mono.bands);
  assert.equal(Math.max(...right.peaks),255);
  assert.equal(Math.max(...right.peaks.slice(300)),0);
  assert.throws(()=>analyse(blank,blank,8000),/No usable/);
  assert.throws(()=>analyse(tone.slice(0,150),blank,8000),/quarter/);
});
test('Audio file downloads, responsive controls and weather levels are labelled',()=>{
  for(const id of ['seek','volume','surf','rain'])assert.match(html,new RegExp('<input [^>]*id="'+id+'"[^>]*aria-label="[^"]+"|<input [^>]*aria-label="[^"]+"[^>]*id="'+id+'"'));
  for(const file of ['audio','cover'])assert.ok(release.links.some(pair=>pair[1]===file));
  assert.ok(html.includes('name="viewport"'));
});
