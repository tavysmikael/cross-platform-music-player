import { Buffer } from "node:buffer";

import { writeFileSync } from 'node:fs';
// Original deterministic ambient composition. No samples, external recording or voice.
const rate=22050, seconds=24, length=rate*seconds, buffer=Buffer.alloc(44+length*2);
buffer.write('RIFF');buffer.writeUInt32LE(buffer.length-8,4);buffer.write('WAVE',8);buffer.write('fmt ',12);buffer.writeUInt32LE(16,16);buffer.writeUInt16LE(1,20);buffer.writeUInt16LE(1,22);buffer.writeUInt32LE(rate,24);buffer.writeUInt32LE(rate*2,28);buffer.writeUInt16LE(2,32);buffer.writeUInt16LE(16,34);buffer.write('data',36);buffer.writeUInt32LE(length*2,40);
const chords=[[130.81,164.81,196],[110,130.81,164.81],[87.31,110,130.81],[98,123.47,146.83]];
for(let i=0;i<length;i++){const t=i/rate; const chord=chords[Math.floor(t/6)%4]; const envelope=Math.min(t/1.5,1,(seconds-t)/2);let sample=0;for(const f of chord)sample+=Math.sin(2*Math.PI*f*t)*0.14+Math.sin(2*Math.PI*f*2*t)*0.025;sample*=envelope*(0.7+0.3*Math.sin(Math.PI*(t%6)/6));buffer.writeInt16LE(Math.round(sample*24000),44+i*2);}
writeFileSync('public/audio/entre-luzes.wav',buffer);
