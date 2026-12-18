import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
const types={'collection.js':'text/javascript','bluehour.js':'text/javascript','driftwood.js':'text/javascript','bluehour.wav':'audio/wav','driftwood.wav':'audio/wav','envelope.js':'text/javascript','index.html':'text/html','style.css':'text/css','scene.js':'text/javascript','sound.js':'text/javascript','player.js':'text/javascript','release.js':'text/javascript','studio.js':'text/javascript','cover.png':'image/png','afterglow.wav':'audio/wav'};
const port=Number(process.env.PORT||4173);
createServer((req,res)=>{
  const name=req.url.split('?')[0].slice(1)||'index.html';
  if(!Object.hasOwn(types,name))return res.writeHead(404).end();
  let data;
  try{data=readFileSync(new URL(name,import.meta.url))}catch{return res.writeHead(404).end()}
  const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
  const start=range?Number(range[1]):0,end=Math.min(data.length-1,range?.[2]?Number(range[2]):Infinity);
  if(start>end)return res.writeHead(416,{'Content-Range':'bytes */'+data.length}).end();
  res.setHeader('Accept-Ranges','bytes');
  if(range)res.setHeader('Content-Range',`bytes ${start}-${end}/${data.length}`);
  res.writeHead(range?206:200,{'Content-Type':types[name],'Content-Length':end-start+1});
  res.end(data.subarray(start,end+1));
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
