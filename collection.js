'use strict';
// Each demo shares the original painting and artist. Only the selected track
// is requested. Single-file exports work with no collection script at all.
function companion(song){
  const credits=release.credits.map(([role,name])=>[
    role,role==='Arrangement'?song.arrangement:role==='Synthesis'?'Node.js / '+song.bpm+' BPM':name
  ]);
  return {...release,...song,credits};
}
const catalogue=[release,companion(driftwood),companion(bluehour)];
