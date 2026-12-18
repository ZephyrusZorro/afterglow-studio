'use strict';
// Three envelopes, sampled every 40 ms. A compact 6-bit alphabet keeps the
// complete motion data small and lets native media playback work offline.
function bandMap(left,right,rate){
  const count=Math.ceil(left.length*25/rate);
  const data=new Float32Array(count*3);
  const k1=1-Math.exp(-2*Math.PI*180/rate);
  const k2=1-Math.exp(-2*Math.PI*1900/rate);
  for(const samples of [left,right]){
    let low=0,body=0;
    for(let f=0;f<count;f++){
      let a=0,b=0,c=0;
      const end=Math.min(samples.length,Math.floor((f+1)*rate/25));
      for(let i=Math.floor(f*rate/25);i<end;i++){
        const x=samples[i];
        low+=k1*(x-low);body+=k2*(x-body);
        a+=low*low;b+=(body-low)**2;c+=(x-body)**2;
      }
      data[f*3]+=a;data[f*3+1]+=b;data[f*3+2]+=c;
    }
  }
  const scale=[0,0,0];
  data.forEach((v,i)=>scale[i%3]=Math.max(scale[i%3],v));
  const alphabet='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
  return Array.from(data,(v,i)=>alphabet[Math.round(63*(v/(scale[i%3]||1))**.42)]).join('');
}

function analyseTrack(left,right,rate){
  if(left.length<rate*.25)throw Error('Choose a track at least a quarter second long.');
  const energy=Array.from({length:600},(_,k)=>{
    const from=Math.floor(k*left.length/600),to=Math.floor((k+1)*left.length/600);
    let sum=0;
    for(let i=from;i<to;i++)sum+=left[i]**2+right[i]**2;
    return Math.sqrt(sum/(to-from));
  });
  const peak=Math.max(...energy);
  if(!Number.isFinite(peak)||!peak)throw Error('No usable sound found in this track.');
  return {peaks:energy.map(x=>Math.round(255*x/peak)),bands:bandMap(left,right,rate)};
}
