// Afterglow | Original instrumental. Run with node synth.mjs (no dependencies).
// MIDI pitches, quarter-note positions. All oscillators, rooms and noises live here.
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {scores} from './scores.mjs'
const id=process.argv.slice(2).find(s=>!s.startsWith('--'))||'afterglow'
if(id!=='afterglow'&&!Object.hasOwn(scores,id))throw Error('Unknown song')
const score=scores[id]
const file=new URL('./'+id+'.wav',import.meta.url)
const SR=32000, bpm=score?.bpm||80, B=60/bpm, N=(score?.duration||98)*SR, tau=2*Math.PI
const {sin,cos,exp,sqrt,abs,min,max,tanh,log10}=Math
const seed=score?.seed||0x51ea7e, sample=s=>Math.round(s*SR)
// Gently lean into the second half of each bar, arriving on time at each downbeat.
const beat=b=>sample(B*b+.015*sin(b*Math.PI/2)+.008*sin(b*Math.PI))
let state=seed
function rand(){
  state=(state+0x6D2B79F5)>>>0
  let z=state
  z=Math.imul(z^(z>>>15),z|1)
  z^=z+Math.imul(z^(z>>>7),z|61)
  return ((z^(z>>>14))>>>0)/4294967296
}
const noise=()=>2*rand()-1, hz=n=>440*2**((n-69)/12)
const sat=x=>min(1,max(0,x)), smooth=x=>sat(x)**2*(3-2*sat(x))
const lp=f=>1-exp(-tau*f/SR), db=x=>20*log10(max(1e-9,x))
const channel=()=>new Float32Array(N), pair=()=>[channel(),channel()]
const keys=pair(), air=pair(), voice=pair(), picks=pair(), low=pair()
const drums=pair(), perc=pair(), sea=pair(), wash=pair(), echo=pair()
const duck=channel(), pan=p=>[sqrt(1-p),sqrt(1+p)]
// Interpolated periodic tables keep bright oscillators band limited.
function table(weights){
  const a=new Float32Array(4097)
  for(let j=0;j<4096;j++) for(let h=0;h<weights.length;h++)
    a[j]+=weights[h]*sin(tau*(h+1)*j/4096)
  return a
}
function osc(a,p){
  const x=p*4096,i=x|0,k=i&4095
  return a[k]+(x-i)*(a[k+1]-a[k])
}
const harmonics=(n,f)=>Array.from({length:n},(_,j)=>f(j+1))
const silk=table(harmonics(23,h=>h**-1.06))
const reed=table([1,.52,.39,.15,.22,.10,.09,.084,.028,.04,.034,.014,.02,.009])
const round=table([1,.30,.14,.038,.046,.012,.007])
const woody=table([1,.47,.27,.14,.1,.089,.05,.026,.04,.043,.024,.013,.011,.01,.007,.006])
const wow=channel()
for(let i=0;i<N;i++){
  const t=i/SR
  wow[i]=1+.0012*sin(tau*.41*t)+.0008*sin(tau*.752*t)+.00034*sin(tau*5.12*t)
}
// Hammer, tine and resonating bar. A separate envelope for the damper.
function piano(b,n,v,p,len,bell=false,reverse=false){
  const f=hz(n)*(1+noise()*.0009),d=len*B,[l,r]=pan(p)
  const start=beat(b),end=min(N-start,sample(d+(reverse?0:bell?2:.65)))
  let ph=0,hit=0,wood=0
  for(let j=0;j<end;j++){
    const i=reverse?start+end-j-1:start+j,t=j/SR
    ph+=tau*f/SR*wow[i]
    const env=(1-exp(-t*(bell?118:82)))*exp(-t*(bell?.83:.62+f*.00085)-max(0,t-d)*(bell?3.6:10))
    const strike=exp(-t*10), index=(bell?.72:.43)*v*(.6*strike+.4*exp(-3*t))
    hit+=.5*(noise()-hit)
    wood+=.15*(hit-wood)
    const hammer=(wood*.19+.034*sin(tau*163*t))*v*exp(-t*48)*(1-exp(-400*t))
    const x=(sin(ph+index*sin(ph*(bell?2.003:1.001)))+.21*sin(ph*1.0028)
      +(.115+.13*strike)*sin(ph*2.002+.29*sin(ph*3.01))
      +(bell?.18:.09)*exp(-t*3.2)*sin(ph*(bell?3.994:5.013))
      +.075*hit*exp(-t*58))*env*v*(bell?.046:.059)*(reverse?smooth((end-j)/3000):1)
    // The unison strings drift apart in the tail. Higher partials decay first.
    const felt=.60*sin(ph*.9992)+.36*sin(ph*1.0016+.013*sin(5*t))
      +.38*exp(-t*.87)*sin(ph*2.0006)+.19*exp(-t*1.6)*sin(ph*3.0036)
      +.105*exp(-t*2.55)*sin(ph*4.009)+.066*exp(-t*3.8)*sin(ph*5.019)
    const key=bell||reverse?x:.32*x+.053*v*felt*env+.065*hammer
    keys[0][i]+=key*l; keys[1][i]+=key*r
  }
}
// Ensemble of independent string oscillators. Each side plays a different pair.
function strings(b,n,len,v,p){
  const start=beat(b),d=B*len,f=hz(n)/SR
  for(let c=0;c<2;c++){
    const out=air[c],level=.020*v*pan(p)[c], drift=rand()*tau
    const u=(c?1:-1), bright=lp(hz(n)*1.1)
    let a=rand(),a2=rand(),z=0,y=0
    for(let j=0;j<min(N-start,sample(d+2.15));j++){
      const t=j/SR,i=j+start
      a+=f*(wow[i]+u*.0032+.0016*sin(3.6*t+drift))
      a2+=f*(wow[i]-u*.0071+.0017*sin(2.8*t+drift))
      const e=(1-exp(-t*5))*exp(-max(0,t-d)*2.55)
      const cutoff=bright*(.83+.82*e+.33*sin(3*t+drift))
      z+=cutoff*(osc(silk,a)+.65*osc(silk,a2)-z)
      y+=cutoff*(z-y)
      out[i]+=y*e*level
    }
  }
}
function pick(b,n,len,v,p){
  const i0=beat(b),d=B*len,step=hz(n)/SR,[l,r]=pan(p)
  let ph=.2,y=0,z=0
  for(let j=0;j<min(N-i0,sample(d+.71));j++){
    const i=i0+j,t=j/SR
    ph+=step*(wow[i]+.009*exp(-t*49))
    const e=v*(1-exp(-t*480))*exp(-3.9*t-max(0,t-d)*10)
    const a=.11+.62*exp(-t*9)
    y+=a*(osc(woody,ph)+.16*noise()*exp(-t*147)-y)
    z+=a*(y-z)
    const x=.046*e*(z+.19*sin(tau*ph*2.007))
    picks[0][i]+=l*x;picks[1][i]+=r*x
  }
}
// A monophonic melody with scoops, delayed vibrato and a quiet double.
function sing(b,n,len,v,slide,mode,p=0){
  const i0=beat(b),d=B*len,f=hz(n)/SR,[l,r]=pan(p)
  const big=mode===1, harmony=mode===2,rate=4.75+rand()*.6
  let a=0,a1=.14,a2=.85,y=0,z=0
  for(let j=0;j<min(N-i0,sample(d+.68));j++){
    const t=j/SR,i=i0+j
    const vibrato=.0029*smooth((t-.116)/.29)*sin(tau*rate*t)
    const step=f*(wow[i]+vibrato+slide*.056*exp(-t*33)-.006*smooth((t-d+.055)/.19))
    a+=step;a1+=step*.995;a2+=step*1.004
    const pl=exp(-t*6),e=(1-exp(-t*(big?38:29)))*exp(-t*.36-max(0,t-d)*13)
    const br=(big?.14:.04)+.15*pl
    const core=(1-br)*osc(round,a)+br*osc(reed,a)
    const tinge=(.25*sin(tau*2.003*a)+.13*sin(tau*3.004*a))*pl
    const color=.22+.32*pl+(big?.16:0)
    y+=color*(core+tinge-y)
    z+=color*(y-z)
    const amp=v*(big?.064:harmony?.030:.056)*e
    const mid=z+(big?.21:.1)*sin(tau*a*.5)
    const spread=big?.19:.12
    voice[0][i]+=amp*l*(mid+spread*osc(reed,a1))
    voice[1][i]+=amp*r*(mid+spread*osc(reed,a2))
  }
}
function bass(b,n,len,v,glide=0){
  const i0=beat(b),d=len*B,step=hz(n)/SR
  let ph=0,y=0
  for(let j=0;j<min(N-i0,sample(d+.23));j++){
    const t=j/SR,i=j+i0,pluck=exp(-t*14)
    ph+=step*(1+.022*exp(-t*47)+glide*.057*exp(-t*28))
    const e=(1-exp(-t*155))*exp(-t*.36-28*max(0,t-d))*v
    y+=(.055+.19*pluck)*(osc(woody,ph)-y)
    const x=.116*e*tanh(.87*y+.42*sin(tau*ph))
    low[0][i]+=x;low[1][i]+=x
  }
}

// Kit. Separate body, skin, wires, handclaps and six inharmonic metal modes.
function kick(b,v=1){
  const i0=beat(b)
  let a=0,tick=0
  for(let j=0;j<sample(.66);j++){
    const t=j/SR,i=i0+j
    a+=tau/SR*(48+43*exp(-t*22)+119*exp(-t*103))
    tick+=.56*(noise()-tick)
    const x=.267*v*(1-exp(-t*1450))*exp(-t*9.7)*
      tanh(1.46*sin(a)+.29*sin(2*a)*exp(-t*15)+.18*tick*exp(-t*226))
    drums[0][i]+=x;drums[1][i]+=x
    duck[i]=max(duck[i],v*(1-exp(-t*420))*exp(-t*9.2))
  }
}
function snare(b,v,wide){
  const i0=beat(b),tone=184+noise()*6
  let a=0,h=0,l=0
  for(let j=0;j<sample(.61);j++){
    const i=i0+j,t=j/SR
    a+=tau/SR*(tone+126*exp(-t*66))
    const w=noise()
    h+=.79*(w-h);l+=.18*(h-l)
    const body=(sin(a)+.34*sin(a*1.73))*exp(-t*22)
    const x=.079*v*(1-exp(-t*1400))*(.9*body+1.17*(h-l)*exp(-t*14))
    drums[0][i]+=x;drums[1][i]+=x
    for(let c=0;c<2;c++){
      const s=t-.007-c*.004
      if(s<0)continue
      const cl=s<.025?exp(-(s%.011)*260):.63*exp(-(s-.025)*12)
      perc[c][i]+=(wide?.035:.018)*v*(noise()*.6+h-l)*cl
    }
  }
}
function metal(b,v,p,decay,shaker=false){
  const i0=beat(b),[l,r]=pan(p),k=1+.03*noise()
  let slow=0,fast=0,prev=0
  for(let j=0;j<min(N-i0,sample(decay*7));j++){
    const i=i0+j,t=j/SR,a=t*tau*k
    const ring=sin(a*4121)+sin(a*5339)+sin(a*6191)+sin(a*7054)+sin(a*8427)+sin(a*9781)
    const w=noise()+(shaker?0:.105*ring)
    slow+=.63*(w-slow);fast+=.91*(w-fast)
    const x=v*.068*(fast-slow-.39*prev)*(1-exp(-t*(shaker?96:2000)))*exp(-t/decay)
    prev=fast-slow
    perc[0][i]+=x*l;perc[1][i]+=x*r
  }
}
// A soft plucked answer. Each mode has its own decay and slight inharmonicity.
// Staggered thumb and finger attacks alternate across the stereo field.
function nylon(b,n,v,p) {
  const i0=beat(b+.016*noise()),f=hz(n),[l,r]=pan(p)
  const point=.18+.07*rand()
  for(let h=1;h<=9;h++){
    const partial=f*h*sqrt(1+.000065*h*h)
    const gain=.063*v*sin(Math.PI*point*h)/h**1.25
    const decay=1.45+.23*h*h
    for(let j=0;j<min(N-i0,sample(7/decay));j++){
      const t=j/SR,i=i0+j
      const x=gain*(1-exp(-210*t))*exp(-decay*t)*sin(tau*partial*(t+.00018*(1-exp(-45*t))))
      picks[0][i]+=x*l;picks[1][i]+=x*r
    }
  }
}

function flute(b,n,d,v,p){
  const [l,r]=pan(p),f=hz(n),start=beat(b),duration=d*B
  let phase=0,airflow=0,reed=0
  for(let j=0;j<Math.min(N-start,sample(duration+.55));j++){
    const t=j/SR,i=j+start
    phase+=tau*f/SR*(wow[i]-.008*exp(-22*t)+.0026*sin(28*t)*smooth(t/.55))
    airflow+=.21*(noise()-airflow);reed+=.086*(airflow-reed)
    const breath=(airflow-reed)*(.095+.28*exp(-15*t))
    const x=(sin(phase)+.145*sin(2*phase)+.048*sin(3*phase)+breath)*
      .048*v*(1-exp(-15*t))*exp(-.22*t)*(1-smooth((t-duration+.2)/.68))*(1+.028*sin(26*t))
    voice[0][i]+=x*l;voice[1][i]+=x*r
  }
}
if(score){
  score.play({piano,nylon,strings,bass,noise,flute})
  for(const channel of sea){
    let wind=0,foam=0
    for(let i=0;i<N;i++){
      const n=noise();wind+=.008*(n-wind);foam+=.078*(n-foam)
      channel[i]=(.0035+.003*sin(i/SR*.84))*(foam-wind)
    }
  }
}else{
// Surf: slow swells of several filtered noise bands. Rail joints pan past
// in pairs, with a longer resonant tail as the train recedes.
for(let c=0;c<2;c++){
  let a=0,b=0,m=0,h=0,deep=0
  for(let i=0;i<N;i++){
    const t=i/SR,w=noise(),u=t+c*.18
    a+=.038*(w-a);b+=.013*(a-b);deep+=.008*(b-deep)
    m+=.145*(w-m);h+=.48*(w-h)
    const tide=.5+.5*sin(.89*u+.55*sin(.44*u)+.36*sin(.231*u))
    const open=1-smooth((t-5)/6)+smooth((t-81)/9)+.52*exp(-(((t-46)/1.7)**2))
    sea[c][i]=(.44+open)*((b-deep)*.147+(a-b)*.044*tide+
      (m-a)*.032*tide**2+.008*(h-m)*tide**4)
  }
}
for(const [from,count,level] of [[0,12,1],[55,12,.9],[113,15,.63]]){
  for(let k=0;k<count;k++)for(const offset of [0,.135]){
    const i0=beat(from+k*.98+offset+.1),p=2*k/count-1,[l,r]=pan(.84*p)
    let y=0
    for(let j=0;j<sample(.41);j++){
      const i=i0+j,t=j/SR
      y+=.28*(noise()-y)
      const x=.031*level*(1-p*p)*(offset?.65:1)*(1-exp(-t*490))*
        (2.3*y*exp(-t*41)+.41*sin(tau*(349-32*p)*t)*exp(-t*22)+.21*sin(tau*823*t)*exp(-t*14))
      sea[0][i]+=l*x;sea[1][i]+=r*x
    }
  }
}
function swell(b,d,v){
  for(let c=0;c<2;c++){
    let y=0,z=0
    for(let j=-beat(d);j<beat(3);j++){
      const i=beat(b)+j,t=j/SR,e=t<0?(1+t/(B*d))**2:exp(-t*3)
      y+=(.058+.55*e)*(noise()-y);z+=.082*(y-z)
      sea[c][i]+=.019*v*e*(y-z)
    }
  }
}
for(const b of [16,48,64,96,112,120])swell(b,b===64?6:3,b===64?1.36:.78)
for(const [b,n] of [[14,71],[46,76],[61,74],[94,78],[110,71],[118,69]])piano(b,n,.88,.24,b===61?3:2,true,true)

// Bass note, then the actual keyboard voicing, low to high.
const chords={
 G:[31,50,57,59,66,69], A:[33,52,57,61,66,71], F:[30,49,52,57,61,69],
 B:[35,54,57,61,62,69], E:[28,47,54,55,62,66], S:[33,52,55,59,62,69],
 V:[33,52,55,57,61,69], C:[37,52,57,59,64,69], D:[38,54,57,61,64,69],
 X:[30,50,57,60,62,69], T:[34,49,54,58,64,68], R:[26,50,57,59,64,66],
 P:[30,50,57,61,64,69]
}
const chart=('G A F B  G A F B E F G S  B C P S  G A F B E S D X  G A T B  G A R R').split(/ +/)
for(let bar=0;bar<31;bar++){
  const b=4*bar,id=chart[bar], [root,...ch]=chords[id]
  const hook=bar>=16&&bar<28, intro=bar<4,outro=bar>=28, lift=bar>=12&&bar<16
  const last=bar===30, suspended=id==='S'
  function chord(pos,notes,v,len,pace){
    notes.forEach((n,k)=>piano(b+pos+pace*k+rand()*.012,n,v*(.93+noise()*.085),
      (n-60)*.023+noise()*.13,len))
  }
  chord(0,ch,hook?.83:intro||outro?1:.9,last?5.1:suspended?1.7:2.4,intro||outro?.041:.016)
  if(suspended)chord(2,chords.V.slice(1),.83,bar===15?.83:1.48,.015)
  else if(!last){
    if(intro||outro){
      chord(2.48,[ch[1],ch[3]],.66,1.25,.051)
      piano(b+3.24,ch[2]+12,.52,-.43,.53)
    }else{
      chord(1.51,[ch[1],ch[2],ch[3]],.49,.52,.024)
      chord(bar%2?2.77:2.52,ch.slice(1),.58,1,.014)
    }
  }
  ch.forEach((n,k)=>{
    const level=(hook?1.04:intro?.69:outro?.8:.82)*(k===4?.76:1)
    strings(b,n,last?5:suspended&&k===3?1.85:3.72,level,(k-2)*.14)
    if(suspended&&k===3)strings(b+2,61,1.52,level,.15)
  })
  if(hook||lift)strings(b,ch[2]+12,3.55,.54,.38)
  if(intro||outro){
    bass(b,root,last?4.45:3.34,bar===0?.35:.67)
    continue
  }
  const stop=bar===15||bar===27
  const run=hook||lift
  bass(b,root,run?1.26:1.45,1)
  bass(b+1.52,root+12,.37,.68)
  bass(b+2,root,bar%2?.58:.86,.9)
  if(!stop){
    const next=chords[chart[bar+1]][0]
    if(bar%2)bass(b+2.79,root+7,.42,.78)
    bass(b+3.5,bar%2?next+(root>next?2:-1):root+7,.41,.74,-1)
  }
  // A picked counter-rhythm grows from isolated offbeats to eighth notes.
  const arp=bar%2?[2,4,1,3,2,4,3,1]:[1,3,2,4,1,2,4,3]
  for(let k=0;k<8;k++){
    if(stop&&k>=6)break
    if(!run&&![1,6].includes(k))continue
    const m=arp[k],note=(suspended&&k>=4?chords.V[m+1]:ch[m])
    pick(b+k*.5+rand()*.021,note+(m<3?12:0),.37,
      (.56+rand()*.16)*(k%2?1:.77),(k%3===0?.53:-.46)+noise()*.15)
  }
  if(bar===12||bar===13){
    kick(b,.81);snare(b+2.027,.68,false)
    metal(b+1.5,.67,.38,.16)
    continue
  }
  const pattern=stop?[0]:hook?(bar%2?[0,1.76,2.77]:[0,1.5,2.5]):[0,2.53]
  pattern.forEach(k=>kick(b+k,k===0?1:k===2?.93:k%1===.5?.82:.74))
  // Leave every other backbeat open so the sustained keys can breathe.
  snare(b+2.036+noise()*.011,stop?.51:.85,hook)
  if(hook&&bar%4===2)snare(b+3.54,.26,false)
  for(let k=0;k<16;k++){
    if(stop&&k>=12)break
    const at=b+k*.25+(k%2?.034:0)+rand()*.013
    if(k%2===0){
      const open=k===14&&bar%2===0||hook&&k===6
      metal(at,(k%4?.94:.49)+noise()*.09,-.31+noise()*.11,open?.115:.037)
    }else if(hook&&k===7)metal(at,.5+rand()*.28,.52,.036,true)
  }
}
for(let k=0;k<4;k++)metal(14+k*.5,.34+.14*k,.33,.047)
for(const b of [16,64,96,112])metal(b,.74,.3,.46)


// The station chime foreshadows the chorus. Notes are [beat, MIDI, gate, velocity].
for(const [b,n,d,v] of [
  [.72,81,.67,.78],[1.5,83,.44,.79],[2,86,1.31,.9],[3.55,81,.38,.62],
  [4.5,83,.73,.74],[5.51,81,.43,.63],[6,76,1.26,.78],
  [9.01,78,.47,.72],[9.74,81,.64,.7],[11,85,.85,.77],[12.02,83,1.45,.8],
  [112.74,81,.65,.77],[113.51,83,.45,.8],[114,86,1.38,.91],
  [115.55,81,.4,.63],[116.52,83,.75,.79],[117.51,81,.42,.69],[118,76,1.3,.8],
  [120.11,78,1.8,.72],[121.54,81,.6,.61],[122.55,86,2.7,.57]
])piano(b,n,v,noise()*.32,d,true)

function phrase(start,mode,notes){
  let prev=notes[0][1]
  for(const [offset,n,d,v=1,s] of notes){
    const bend=s??min(.7,max(-1.1,(prev-n)*.23))-.16
    sing(start+offset+.012+noise()*.01,n,d,v*(1+noise()*.044),bend,mode,mode===2?-.34:.04)
    prev=n
  }
}
phrase(15,0,[
  [0,62,.44,.76],[.54,66,.42,.83],[1,69,1.34],[2.54,71,.42,.89],[3,69,.71],
  [4,66,.7,.87],[5,64,1.26],[6.52,61,.39,.84],[7,64,.72,.93],
  [8.53,66,.44,.83],[9,69,1.29],[10.55,73,.41],[11,71,.83,.96],
  [12,69,.47,.78],[12.51,66,1.47],[14.5,62,.37,.7],[15,66,.46,.81],
  [15.51,69,.36,.78],[16,71,.64,.93],[17,67,1.19],[18.52,66,.41,.86],
  [19,64,1.26],[20.53,66,.43,.82],[21,69,1.29],[22.51,73,.47,.97],
  [23,76,.96],[24,73,.4,.89],[24.54,69,.41,.84],[25,71,1.6],
  [27,69,.44,.85],[27.53,66,.39,.82],[28,62,.93,.94],[29,64,2.19]
])
phrase(48,0,[
  [0,66,1.18],[1.54,69,.36,.81],[2,71,1.19],[3.5,74,.42,.91],
  [4,73,1.55],[6,69,.71,.84],[7,64,.72,.82],[8,66,.63,.94],
  [9,69,.43,.9],[9.54,73,.45],[10,74,1.43],[11.52,76,.42,.87],[12,74,.92],[13,73,.85]
])
const refrain=[
  [-1,69,.42,.85],[-.5,71,.44,.94],[0,74,1.32,1.03,-1.28],
  [1.5,69,.43,.82],[2,71,.74],[3,66,.43,.88],[3.5,69,.4,.92],
  [4,76,1.16,1.04,-1.36],[5.27,74,.21,.76],[5.53,73,.47,.95],
  [6,71,.83],[7,69,.72,.92]
]
phrase(64,1,[...refrain,
  [8,73,.89],[9,69,.37,.89],[9.5,66,.47,.84],[10,69,1.13],
  [11.51,73,.4,.93],[12,74,1.18],[13.5,73,.45,.89],[14,71,1.4],
  [15.5,69,.41,.8],[16,67,.71],[17,71,.43,.93],[17.5,74,.43,.95],
  [18,78,1.2,1,-1.17],[19.5,76,.46,.85],[20,74,.68],[21,71,.46,.9],
  [21.5,69,.39,.84],[22,73,1.35],[23.5,76,.39,.91],[24,78,1.94,1.04],
  [26.24,76,.22,.78],[26.5,74,.54,.94],[27.25,73,.68,.9],
  [28,72,1.19],[29.5,69,.5,.9],[30,66,.73,.88]
])
phrase(96,1,[...refrain,
  [8,73,.8],[9,70,.45,.87],[9.5,73,.47,.97],[10,76,.8,1],
  [11,78,.7,.94],[12,74,1.28],[13.52,73,.39,.84],[14,71,1.65]
])
phrase(80,2,[
  [2,74,1.1],[3.5,73,.45],[4,71,.7],[5,67,.41],[6,69,1.28],
  [7.5,73,.41],[8,74,1.85],[10.5,71,.48],[12,69,1.23]
])
phrase(96,2,[
  [0,71,1.25],[1.5,66,.45],[2,67,.74],[3,62,.43],[3.5,66,.39],
  [4,73,1.13],[5.51,69,.42],[6,68,.81],[7,66,.64],
  [8,70,.76],[9,66,.43],[9.5,70,.45],[10,73,.84],[11,76,.66],
  [12,71,1.31],[13.5,69,.41],[14,66,1.54]
])
// A last low answer under the chimes.
phrase(112,0,[[2,59,1.34,.68],[3.54,62,.42,.62],[4,64,1.28,.73],
  [5.54,61,.36,.6],[6,57,1.33,.69],[8,62,2.7,.72]])

for(const b of [0,16,32,64,96,112]){
  for(const [at,n,v] of [[.06,50,.9],[.59,57,.7],[1.04,59,.86],[1.56,66,.83],
    [2.55,69,.93],[3.43,66,.55],[4.02,52,.92],[4.56,57,.7],[5.08,61,.84],
    [5.55,66,.69],[6.52,71,.74],[7.07,69,.65]]){
    nylon(b+at,n,v*(b===0||b===112?1.18:.8),at<4?-.49:.36)
  }
}
// An occasional distant shore bird, with a descending two-part call and a quiet reflection.
for(const [start,pitch,level,side] of [[2.82,1170,.0035,-.59],[7.1,939,.0027,.32],
  [45.6,1060,.0028,-.66],[90.12,1050,.0036,.54],[92.02,893,.0029,-.34]]){
  for(const [delay,dur,ratio,vol] of [[0,.48,1,1],[.53,.29,.84,.6],[.21,.55,1,.19]]){
    const [l,r]=pan(delay===.21?-side:side)
    let phase=0
    for(let j=0;j<sample(dur);j++){
      const i=sample(start+delay)+j,u=j/(SR*dur)
      phase+=tau*pitch*ratio*(1+.15*sin(4*u)-.27*u+.009*sin(41*u))/SR
      const x=level*vol*sin(Math.PI*u)**2*(sin(phase)+.13*sin(2*phase))
      sea[0][i]+=l*x;sea[1][i]+=r*x
    }
  }
}
// Bring back the first three notes on a distant, darker piano. The replies
// leave deliberate gaps in the lead and settle down an octave at the station.
for(const [b,n,v,d] of [
  [7.53,57,.6,1],[8.01,61,.58,1.8],[8.49,66,.7,2],[10.51,64,.6,1.28],
  [30.8,69,.47,1.9],[31.5,71,.52,1.4],[32.05,74,.51,2.3],
  [46.7,59,.71,2.4],[47.5,62,.61,1.5],[48,66,.71,3],
  [62.12,69,.51,2],[62.52,71,.47,1.5],[63.07,74,.49,2.6],
  [95.12,57,.58,1.5],[95.52,59,.49,2],[96.09,62,.6,2.5],
  [120.18,57,.71,3],[120.96,59,.56,2.6],[121.62,62,.66,4],[122.43,66,.42,3]
])piano(b,n,v,-.35,d)

// Low wheel rumble with two resonances, drifting down in pitch as it recedes.
for(const [start,duration,level] of [[.3,8,.0031],[81,14,.0045]]){
  let p=0,r=0,q=0
  for(let i=0;i<sample(duration);i++){
    const u=i/(duration*SR),pos=i+sample(start)
    p+=tau*(89-9*u+1.7*sin(8*u))/SR
    r+=.048*(noise()-r);q+=.009*(r-q)
    const pass=level*sin(Math.PI*u)**2*(.8+.18*sin(i/SR*10))
    const tone=pass*(.48*sin(p)+.34*sin(1.503*p)+4.5*(r-q))
    sea[0][pos]+=tone*(1.6-u)
    sea[1][pos]+=tone*(.6+u)
  }
}
}
// Short stereo tape repeats with cross feedback. Keep the low end dry.
const mix=pair()
for(let c=0;c<2;c++){
  for(let i=0;i<N;i++){
    const pump=duck[i],a=keys[c][i],s=air[c][i],v=voice[c][i],g=picks[c][i]
    const h=perc[c][i],k=drums[c][i],water=sea[c][i]
    const notes=a+s+g
    mix[c][i]=(1-.16*pump)*notes+v*(1-.14*pump)+k+h+water+low[c][i]*(1-.61*pump)
    echo[c][i]=.18*a+.228*v+.38*g
    wash[c][i]=a*.39+s*.41+v*.43+g*.36+h*.26+k*.096+water*.2
  }
}
const top=[0,0],bottom=[0,0]
for(let i=0;i<N;i++){
  for(let c=0;c<2;c++){
    const pos=i-beat(c?.75:.5)+6*sin(i*.00012+c)
    if(pos<0)continue
    const j=pos|0, source=echo[1-c]
    const x=source[j]+(pos-j)*(source[j+1]-source[j])
    top[c]+=.43*(x-top[c]);bottom[c]+=.052*(top[c]-bottom[c])
    const wet=top[c]-bottom[c]
    echo[c][i]+=wet*.32
    mix[c][i]+=wet
    wash[c][i]+=.53*wet
  }
}
// Modulated, damped 8-line feedback network with stereo input diffusion.
function room(){
  for(let c=0;c<2;c++){
    let bassCut=0
    const x=wash[c]
    for(let i=0;i<N;i++){
      bassCut+=.036*(x[i]-bassCut);x[i]-=bassCut
    }
    for(const length of [139,229,421,659]){
      const line=new Float32Array(length+c*32)
      let j=0
      for(let i=0;i<N;i++){
        const q=line[j]-.62*x[i]
        line[j]=x[i]+.62*q;x[i]=q
        if(++j===line.length)j=0
      }
    }
  }
  const lens=[1249,1553,1789,2017,2237,2447,2749,3109]
  const lines=lens.map(()=>new Float32Array(4096)),y=new Float64Array(8)
  const fb=lens.map(n=>.001**(n/SR/3.45))
  for(let i=0;i<N;i++){
    let total=0
    for(let k=0;k<8;k++){
      const pos=i+4096-lens[k]+5.5*sin(i*(.000071+.000018*k)+k*2)
      const a=pos|0,r=pos-a,line=lines[k]
      const tap=line[a&4095]*(1-r)+line[(a+1)&4095]*r
      y[k]+=.49*(tap-y[k]);total+=y[k]
    }
    for(let k=0;k<8;k++){
      const send=i>681?wash[k&1][i-681]:0
      lines[k][i&4095]=(k&2?-send:send)+fb[k]*(y[k]-.25*total)
    }
    const vol=.244*(1-.19*duck[i])
    mix[0][i]+=vol*(y[0]+y[2]-y[4]-y[6])
    mix[1][i]+=vol*(y[1]+y[3]-y[5]-y[7])
  }
}
room()


// Master bus. Gentle DC/rumble cut, broad high shelf, linked RMS levelling.
const cuts=score?[...score.chapters.map(c=>c[0]),score.duration]:[0,12,36,48,72,84,98]
const names=score?score.chapters.map(c=>c[1]):['Intro','Beat','Lift','Hook','Reprise','Outro']
function rms(x,start=0,end=N){
  let sum=0
  for(let i=start;i<end;i++)sum+=x[i]*x[i]
  return db(sqrt(sum/(end-start))).toFixed(1)
}
if(process.argv.includes('--stats')){
  for(const [name,[x]] of Object.entries({keys,air,voice,picks,low,drums,perc,sea,mix}))
    console.log(name,names.map((_,i)=>rms(x,sample(cuts[i]),sample(cuts[i+1]))).join(' '))
}
for(const x of mix){
  let s=0,h=0
  for(let i=0;i<N;i++){
    s+=.0032*(x[i]-s)
    h+=.31*(x[i]-s-h)
    x[i]=(x[i]-s)*.76+.24*h
  }
}
let energy=0,gr=1
for(let i=0;i<N;i++){
  const a=mix[0][i],b=mix[1][i]
  energy+=(.5*(a*a+b*b)-energy)*.0012
  const goal=min(1,(.032/(energy+1e-9))**.19)
  gr+=(goal-gr)*(goal<gr?.00145:.00019)
  const gain=gr*smooth(i/sample(.36))*smooth((N-i-1)/sample(3.4))
  mix[0][i]*=gain;mix[1][i]*=gain
}
// BS.1770 style loudness estimate with K weighting and two-stage gating.
function loudness(audio){
  const blocks=new Float64Array(Math.floor(N/(SR*.1)))
  const k=Math.tan(Math.PI*1681.97445/SR),q=k/.70717524
  const h=Math.tan(Math.PI*38.13547/SR),r=h/.500327
  const vh=10**(3.999844/20),vb=vh**.49966677
  for(const x of audio){
    let a=0,b=0,c=0,d=0
    for(let i=0;i<N;i++){
      const u=(x[i]-2*(k*k-1)*a-(1-q+k*k)*b)/(1+q+k*k)
      const v=(vh+vb*q+k*k)*u+2*(k*k-vh)*a+(vh-vb*q+k*k)*b
      b=a;a=u
      const w=(v-2*(h*h-1)*c-(1-r+h*h)*d)/(1+r+h*h)
      const out=w-2*c+d
      d=c;c=w
      blocks[Math.floor(i/3200)]+=out*out/12800
    }
  }
  const groups=[]
  for(let i=3;i<blocks.length;i++){
    const g=blocks[i]+blocks[i-1]+blocks[i-2]+blocks[i-3]
    if(g>1.173e-7)groups.push(g)
  }
  const mean=a=>a.reduce((x,y)=>x+y,0)/a.length
  return -.691+10*log10(mean(groups.filter(x=>x>mean(groups)/10)))
}
const audio=pair()
let gain=10**((-16-loudness(mix))/20)
for(let pass=0;pass<3;pass++){
  for(let c=0;c<2;c++)for(let i=0;i<N;i++){
    const x=mix[c][i]*gain
    audio[c][i]=x/(1+(x/.815)**4)**.25
  }
  gain*=10**((-16-loudness(audio))/20)
}
// Canonical PCM header and interleaved 16-bit little-endian samples, TPDF dither.
const wav=Buffer.alloc(44+N*4)
wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(2,22)
wav.writeUInt32LE(SR,24);wav.writeUInt32LE(SR*4,28);wav.writeUInt16LE(4,32)
wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(4*N,40)
for(let i=0;i<N;i++)for(let c=0;c<2;c++){
  const x=audio[c][i]
  assert(Number.isFinite(x)&&abs(x)<1)
  const dither=(rand()-rand())*sat(i/64)*sat((N-1-i)/64)
  wav.writeInt16LE(Math.round(x*32767+dither),44+i*4+c*2)
}
// Check quantized PCM, including intersample overs via 4x windowed sinc.
function verify(buf){
  assert(buf.length===44+4*N&&buf.length<13000000&&N/SR===(score?.duration||98))
  assert(buf.readUInt32LE(40)===buf.length-44&&buf.readUInt32LE(24)===32000)
  assert(buf.readUInt16LE(20)===1&&buf.readUInt16LE(22)===2&&buf.readUInt16LE(34)===16)
  const [L,R]=audio
  let peak=0,l2=0,r2=0,lr=0
  for(let i=0;i<N;i++){
    const l=L[i]=buf.readInt16LE(44+4*i)/32768,r=R[i]=buf.readInt16LE(46+4*i)/32768
    l2+=l*l;r2+=r*r;lr+=l*r;peak=max(peak,abs(l),abs(r))
  }
  let tp=peak
  for(const phase of [.25,.5,.75]){
    const kernel=harmonics(24,j=>{
      const x=j-12-phase
      return sin(Math.PI*x)/(Math.PI*x)*(.42+.5*cos(Math.PI*x/12)+.08*cos(Math.PI*x/6))
    })
    for(const a of audio)for(let i=11;i<N-12;i++){
      let x=0
      for(let j=0;j<24;j++)x+=kernel[j]*a[i+j-11]
      tp=max(tp,abs(x))
    }
  }
  const corr=lr/sqrt(l2*r2),balance=db(sqrt(l2/r2)),lu=loudness(audio)
  console.log(id,bpm,'BPM',seed)
  console.log('PCM stereo 16-bit',SR,'Hz',N/SR,'s',buf.length,'bytes')
  console.log('LUFS estimate',lu.toFixed(2),'peak dBFS',db(peak).toFixed(2),'4x dBTP',db(tp).toFixed(2),
    'correlation',corr.toFixed(3),'L/R dB',balance.toFixed(2))
  assert(peak<.9&&tp<.93&&abs(balance)<1&&corr>0&&corr<.995&&abs(lu+16)<.35)
  for(const a of audio)assert(a[0]===0&&a[N-1]===0)
  names.forEach((name,k)=>{
    const levels=audio.map(a=>rms(a,sample(cuts[k]),sample(cuts[k+1])))
    assert(levels.every(v=>Number(v)>-40))
    console.log(cuts[k],'-',cuts[k+1],name,'L/R RMS dBFS',...levels)
  })
}
verify(wav)
writeFileSync(file,wav)
const saved=readFileSync(file)
assert(saved.equals(wav))
console.log('Verified '+id+'.wav SHA-256',createHash('sha256').update(saved).digest('hex'))


// Keep the displayed waveform synchronized with the published render.
const analyseTrack=runInNewContext(readFileSync(new URL('envelope.js',import.meta.url),'utf8')+';analyseTrack')
const [left,right]=pair()
for(let i=0;i<N;i++){
  left[i]=saved.readInt16LE(44+i*4)/32768
  right[i]=saved.readInt16LE(46+i*4)/32768
}
const {bands,peaks}=analyseTrack(left,right,SR)
if(score){
  const data={title:score.title,headline:score.headline,story:score.story,chapters:score.chapters,arrangement:score.arrangement,bpm, duration:N/SR,audio:id+'.wav',id,peaks,bands}
  writeFileSync(new URL(id+'.js',import.meta.url),'const '+id+' = '+JSON.stringify(data)+';\n')
}else{
const metadata=new URL('release.js',import.meta.url)
writeFileSync(metadata,readFileSync(metadata,'utf8').replace(/bands: '[^']*'/,"bands: '"+bands+"'").replace(/peaks: \[[0-9,]+\]/,'peaks: '+JSON.stringify(peaks)))

}
