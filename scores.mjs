// The two companion pieces share the instrument rack, but each has its own
// metre, voicings, phrases, velocity map and rhythm. Times are in beats.
export const scores={
  driftwood:{
    title:'Driftwood',bpm:60,key:'F major',meter:'3/4',duration:96,seed:0xd01a,
    arrangement:'Nylon guitar, felt piano & bowed strings',
    headline:'A waltz for the walk home.',
    story:'A piece of driftwood turns in the foam, almost keeping time. On the walk back from the beach the tide follows us up the steps.\n\nThe guitar counts in threes. The piano comes in a little late, borrowing the last two notes of the previous phrase.',
    chapters:[[0,'On the sand'],[12,'The long way home'],[24,'Tide marks'],[48,'Salt on the steps'],[72,'Small circles'],[84,'Out to sea']],
    play:waltz
  },
  bluehour:{
    title:'Blue Hour',bpm:72,key:'E-flat major',meter:'4/4',duration:96,seed:0xb140,
    arrangement:'Glass keys, airy flute & soft bass',
    headline:'Before the first boat leaves.',
    story:'The lamps on the pier are still on. The first boat is a line of light, too far away to hear.\n\nA flute holds a note over changing chords. Listen for the glassy answer on the other side of the stereo field, then the same phrase an octave lower.',
    chapters:[[0,'Pier lights'],[10,'Awake'],[20,'Glass water'],[40,'First boat'],[60,'Open sky'],[80,'Daybreak']],
    play:dawn
  }
};
function waltz({piano,nylon,strings,bass,noise}){
  // Fmaj9, Am7/E, Dm9, Bbmaj7, then a plagal return.
  const chords={
    F:[41,48,57,64,67],A:[40,48,55,60,69],D:[38,45,53,60,64],
    B:[34,41,53,62,69],G:[43,50,58,65,69],C:[36,43,52,58,62],
    S:[36,43,53,58,62],E:[40,48,55,60,67],P:[41,48,57,60,65]
  };
  const bars='FADB GCSF FADB GCCF DABF GBSC FADB BP'.replaceAll(' ','');
  const lead=[
    [0,69,1.31],[1.48,67,.46],[2,65,2.55],[5,64,.73],
    [6,65,.61],[6.77,69,.89],[7.88,72,1.58],[9.63,70,.82],[10.57,69,.73],
    [12,67,1.42],[13.56,65,.4],[14.04,62,1.52],[16.58,64,.73],
    [17.62,67,.32],[18,65,1.63],[20,62,.69],[21,60,2.42]
  ];
  const bridge=[
    [0,72,1],[1.05,76,.62],[1.85,77,1.6],[4.04,76,.77],[5,72,.86],
    [6,74,1.43],[7.58,72,.74],[8.48,70,.38],[9,69,1.78],[11.28,65,.4],
    [12,67,.76],[13,70,1.1],[14.34,74,1.4],[16.45,72,.94],[18,70,1.46],
    [19.53,67,.64],[20.42,65,.51],[21,64,1.81],[23.52,67,.33]
  ];
  for(let i=0;i<bars.length;i++){
    const b=3*i, [r,f,m,h,a]=chords[bars[i]];
    const v=i<4?.76:i>=28?.57:i>15&&i<24?.99:.87;
    const notes=i%2?[r,m,f,h,a,h]:[r,f,h,m,a,h];
    for(let j=0;j<(i===29?4:6);j++){
      nylon(b+.034+j*.5+(j%2?.029:0)+noise()*.012,notes[j],v*[1.21,.77,.97,.62,.8,.63][j],-.33+j*.055)
    }
    if(i>=4&&i<28)bass(b+.02,r>40?r-12:r,2.07,.20+v*.1);
    if(i>=8&&i<28){
      strings(b+.04,m,2.78,v*.39,-.28);strings(b+.18,h,2.68,v*.42,.4)
    }
    if(i%4===3&&i<27)nylon(b+2.8,h+12,.29,.43)
  }
  for(const [start,phrase] of [[.25,lead.slice(0,6)],[12,lead.slice(12).map(([k,n,d])=>[k-12,n,d])],[24,lead],[48,bridge],[72,lead.slice(0,10)]]){
    for(const [k,n,d] of phrase){
      piano(start+k+.018+noise()*.014,n,.63+.12*noise(),.21,d);
      if(start===24&&k>5&&k<12)piano(start+k+.085,n-12,.21,-.36,d+.13)
    }
  }
  for(const [b,n,d] of [[84,65,1],[85.54,62,.94],[87,60,3],[87.7,65,3],[88.1,69,3],[89.4,72,3]])piano(b,n,.44,.14,d)
}
function dawn({piano,strings,bass,noise,flute}){
  // Two slow quarters of space between the chords and the flute pickup.
  const tones={
    E:[39,46,55,62,65],B:[38,46,53,60,65],C:[36,43,51,58,62],
    A:[32,39,51,55,60],F:[41,48,56,63,67],S:[34,41,51,56,60],
    D:[34,41,50,56,60],G:[43,50,58,62,65],R:[39,46,55,58,63]
  };
  const bars='EBA EBCAGF SD E EBCAGF CD E AEGF ASR'.replaceAll(' ','');
  for(let i=0;i<bars.length;i++){
    const [root,fifth,m,h,a]=tones[bars[i]],b=i*4;
    const feel=i<3?.72:i>=24?.65:i>=12&&i<18?1:.86;
    for(const [j,n] of [m,h,a].entries()){
      strings(b+.08+j*.09,n,3.65,feel*(j===2?.46:.73),[-.48,.39,.15][j]);
      piano(b+.11+j*.18,n,feel*(.42+noise()*.045),-.28,2.9,true)
    }
    piano(b+.04,root+12,.52*feel,.19,3.5);
    if(i>2&&i<25)bass(b+.02,root,3.5,.245*feel);
    if(i%3!==2&&i<25){
      piano(b+2.56,h+12,.45*feel,.43,1.83,true);
      piano(b+3.28,a+12,.27*feel,.33,1.54,true)
    }
    if(i===26)piano(b+2,75,.42,.23,4,true);
  }
  const call=[[.62,67,1.82],[2.89,70,.73],[4.07,72,2.01],[6.55,70,.74],
    [8.06,67,2.97],[11.59,63,.37],[12,65,1.42],[13.95,67,1.77],
    [16.56,70,1.3],[18.04,67,1.47],[20,65,2.43],[22.7,63,.89]];
  const rise=[[0,70,1.46],[1.75,75,1.62],[4.07,77,2.07],[6.45,74,.83],
    [8.09,75,2.29],[10.8,72,.82],[12.04,70,1.3],[13.72,72,1.82],
    [16.01,70,1.87],[18.47,67,1.16],[20.22,65,2.69]];
  for(const [offset,phrase] of [[12,call.slice(0,5)],[24,call],[48,rise],[72,call],[96,call.slice(0,5)]]){
    for(const [t,n,d] of phrase){
      const amp=offset===96?.44:offset===48?.83:.73;
      flute(offset+t,n,d,amp,-.12);
      if(offset===72||offset===96)piano(offset+t+.12,n-12,.39,.36,d+.32)
    }
  }
}
