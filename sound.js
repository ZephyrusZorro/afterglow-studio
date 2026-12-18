'use strict';
// The original track uses native playback. Build the ambience graph only on demand.
let weather, idleTimer;
const surfInput=$('#surf'),rainInput=$('#rain'),nightInput=$('#night');
function layer(ctx,kind){
  const rate=24000, length=(kind==='sea'?23:kind==='night'?29:17)*rate;
  const buffer=ctx.createBuffer(2,length,rate);
  for(let c=0;c<2;c++){
    const samples=buffer.getChannelData(c);
    let deep=0,foam=0,breeze=0,high=0;
    for(let i=0;i<length;i++){
      const n=Math.random()*2-1, t=i/rate+c*.23;
      deep+=.018*(n-deep);foam+=.09*(n-foam);
      breeze+=.36*(n-breeze);high+=.69*(n-high);
      const swell=.5+.5*Math.sin(.91*t+.46*Math.sin(.56*t));
      const loopEdge=Math.min(1,i/2400,(length-i)/2400);
      samples[i]=loopEdge*(kind==='night'?
        (.55+.24*Math.sin(.71*t+.5*Math.cos(t*1.14)))*(foam-deep)+(.04+.045*swell)*(breeze-foam):
        kind==='sea'?
        (.21+.46*swell)*(foam-deep)+(.02+.13*swell**3)*(breeze-foam):
        .16*(high-breeze)+.09*(breeze-deep));
    }
    if(kind==='night'){
      // Brief cricket calls emerge through slow swells of leaves.
      for(let at=.7+c*.79;at<27.9;at+=1.62+Math.random()*2.23){
        const pitch=2150+Math.random()*520,volume=.006+.011*Math.random();
        const pulses=3+Math.floor(Math.random()*3);
        for(let p=0;p<pulses;p++){
          const offset=Math.floor((at+p*.078)*rate);
          for(let j=0;j<1200;j++){
            const t=j/rate;
            samples[offset+j]+=volume*Math.sin(Math.PI*j/1200)**2*
              Math.sin(6.283*pitch*t*(1+.41*t))*(1-p*.09);
          }
        }
      }
    }
    if(kind==='rain'){
      // Short resonances at irregular intervals suggest water hitting a canopy.
      for(let n=0;n<360;n++){
        const pos=Math.floor(Math.random()*(length-2000)),f=500+Math.random()*2350;
        const amount=.012+Math.random()**3*.08;
        for(let j=0;j<1600;j++){
          const t=j/rate;
          samples[pos+j]+=amount*Math.sin(6.283*t*f*(1+3*t))*(1-Math.exp(-900*t))*Math.exp(-95*t);
        }
      }
    }
  }
  const source=ctx.createBufferSource(),level=ctx.createGain();
  source.buffer=buffer;source.loop=true;level.gain.value=0;
  source.connect(level).connect(ctx.destination);source.start();
  return level.gain;
}
function prepareWeather(){
  if(!Number(surfInput.value)&&!Number(rainInput.value)&&!Number(nightInput.value))return;
  clearTimeout(idleTimer);
  try{
    if(!weather){
      const ctx=new (window.AudioContext||window.webkitAudioContext)();
      weather={ctx,sea:layer(ctx,'sea'),rain:layer(ctx,'rain'),night:layer(ctx,'night')};
    }
    if(weather.ctx.state==='suspended')weather.ctx.resume().catch(weatherError);
  }catch{weatherError()}
}
function weatherError(){
  $('#mixHint').textContent='Weather audio is unavailable here. The original player still works.';
}
function blend(){
  const ocean=Number(surfInput.value),rain=Number(rainInput.value),night=Number(nightInput.value);
  $('#nightLevel').value=night+'%';stage.style.setProperty('--night',night/100);
  $('#surfLevel').value=ocean+'%';$('#rainLevel').value=rain+'%';
  stage.style.setProperty('--rain',rain/100);
  $('#mixButton').classList.toggle('colored',ocean+rain+night>0);
  document.querySelectorAll('[data-levels]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.levels===[ocean,rain,night].join(',')));
  if(!weather)return;
  const master=audio.paused||audio.muted?0:audio.volume;
  clearTimeout(idleTimer);
  if(!master||!(ocean+rain+night)){
    idleTimer=setTimeout(()=>weather.ctx.suspend().catch(weatherError),500);
  }else if(weather.ctx.state==='suspended')prepareWeather();
  const time=weather.ctx.currentTime;
  weather.sea.setTargetAtTime(master*ocean*.004,time,master?.14:.018);
  weather.night.setTargetAtTime(master*night*.0039,time,master?.16:.018);
  weather.rain.setTargetAtTime(master*rain*.004,time,master?.14:.018);
}
function adjust(){
  if(!audio.paused)prepareWeather();blend();
}
$('#mixButton').onclick=()=>$('#mix').showModal();
$('#listen').onclick=()=>$('#play').click();

document.querySelectorAll('[data-levels]').forEach(button=>button.onclick=()=>{
  [surfInput.value,rainInput.value,nightInput.value]=button.dataset.levels.split(',');
  adjust();
});
surfInput.oninput=rainInput.oninput=nightInput.oninput=adjust;
for(const event of ['playing','pause','ended','volumechange','waiting','emptied']){
  audio.addEventListener(event,()=>{
    if(event==='waiting'&&weather){
      for(const gain of [weather.sea,weather.rain,weather.night])gain.setTargetAtTime(0,weather.ctx.currentTime,.04);
    }else blend();
  });
}
blend();
