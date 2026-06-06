// Generates FATHOM app icons (the ring + throat mark) as PNGs — no dependencies.
// Run: node scripts/gen-icons.mjs   (outputs to public/icons/)
import zlib from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
mkdirSync(OUT, { recursive: true });

const crcTable = (() => { const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320 ^ (c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
const crc32 = buf => { let c=0xffffffff; for (let i=0;i<buf.length;i++) c = crcTable[(c^buf[i])&0xff] ^ (c>>>8); return (c^0xffffffff)>>>0; };
const chunk = (type, data) => { const len=Buffer.alloc(4); len.writeUInt32BE(data.length,0); const body=Buffer.concat([Buffer.from(type,'ascii'), data]); const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(body),0); return Buffer.concat([len, body, crc]); };
function encodePNG(size, rgba){
  const sig=Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr=Buffer.alloc(13); ihdr.writeUInt32BE(size,0); ihdr.writeUInt32BE(size,4); ihdr[8]=8; ihdr[9]=6;
  const stride=size*4, raw=Buffer.alloc((stride+1)*size);
  for(let y=0;y<size;y++){ raw[y*(stride+1)]=0; rgba.copy(raw, y*(stride+1)+1, y*stride, y*stride+stride); }
  return Buffer.concat([sig, chunk('IHDR',ihdr), chunk('IDAT',zlib.deflateSync(raw,{level:9})), chunk('IEND',Buffer.alloc(0))]);
}

const INK=[14,12,30], MID=[32,24,58], GOLD=[244,207,134], VIOLET=[184,156,255];
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t, a[1]+(b[1]-a[1])*t, a[2]+(b[2]-a[2])*t];

function render(size, pad){
  const ss=4, rgba=Buffer.alloc(size*size*4), c=size/2, scale=1-pad;
  const ringR=0.40*size*scale, ringW=0.034*size*scale, dotR=0.12*size*scale, glowR=0.45*size*scale;
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    let r=0,g=0,b=0;
    for(let sy=0;sy<ss;sy++) for(let sx=0;sx<ss;sx++){
      const dx=x+(sx+0.5)/ss-c, dy=y+(sy+0.5)/ss-c, d=Math.hypot(dx,dy);
      let col=mix(MID, INK, Math.min(1, d/(size*0.62)));                 // radial depth
      col=mix(col, VIOLET, Math.exp(-Math.pow((d-glowR)/(0.10*size),2))*0.12); // soft halo
      const ringA=1-Math.min(1, Math.abs(d-ringR)/ringW); if(ringA>0) col=mix(col, GOLD, ringA);
      const dotA=Math.min(1, Math.max(0, (dotR-d)/(0.012*size)+0.5));    if(dotA>0) col=mix(col, GOLD, dotA);
      r+=col[0]; g+=col[1]; b+=col[2];
    }
    const n=ss*ss, i=(y*size+x)*4;
    rgba[i]=Math.round(r/n); rgba[i+1]=Math.round(g/n); rgba[i+2]=Math.round(b/n); rgba[i+3]=255;
  }
  return encodePNG(size, rgba);
}

writeFileSync(join(OUT,'icon-192.png'), render(192, 0.06));
writeFileSync(join(OUT,'icon-512.png'), render(512, 0.06));
writeFileSync(join(OUT,'icon-maskable-512.png'), render(512, 0.18));   // extra safe-zone padding
writeFileSync(join(OUT,'apple-touch-icon.png'), render(180, 0.10));
console.log('icons written to', OUT);
