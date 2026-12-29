// Synthetic test tone only. Never place fixtures in the real voice collection.
export function testWave(seconds=1,frequency=220){
  const b=Buffer.alloc(44+Math.round(32000*seconds));b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(16000,24);b.writeUInt32LE(32000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(b.length-44,40);
  for(let i=0;i<(b.length-44)/2;i++)b.writeInt16LE(Math.round(Math.sin(i*Math.PI*2*frequency/16000)*3500),44+i*2);return b;
}
