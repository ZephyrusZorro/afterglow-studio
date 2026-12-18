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
  assert.equal(duration,82);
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
  for(input of ['No separator','Role |','x | javascript:alert(1)','x | https://a:b@example.org'])assert.throws(()=>rows('links'));
});
