// Build-time optimization only. Never touch other artwork, never run on requests.
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const dir = path.resolve(__dirname, '../public/images');
const names = fs.readdirSync(dir).filter(n => /^topup(?:-?\d+)(?:-?(?:uah|tr|inr|zl))\.jpg$/i.test(n)).sort();
if (names.length !== 34) throw new Error('Expected exactly 34 approved top-up JPEGs, got ' + names.length);
let before=0, after=0;
for (const name of names) {
  const src=path.join(dir,name), tmp=path.join(dir,'.optimized-'+name);
  const size=fs.statSync(src).size;
  before+=size;
  try {
    const inputSize=execFileSync('identify',['-format','%wx%h',src],{encoding:'utf8'});
    // Preserve the whole card, aspect ratio and orientation. No enlargement or crop.
    execFileSync('convert',[src,'-auto-orient','-resize','900x900>','-strip','-sampling-factor','4:4:4','-quality','86','-interlace','Plane',tmp]);
    const n=fs.statSync(tmp).size;
    const outSize=execFileSync('identify',['-format','%wx%h',tmp],{encoding:'utf8'});
    if(n>0 && n<size) {fs.renameSync(tmp,src);after+=n;console.log('TOPUP '+name+' '+inputSize+' -> '+outSize+' '+size+' -> '+n+' bytes');}
    else {after+=size;console.log('TOPUP '+name+' kept original: '+size+' bytes');}
  } finally { if(fs.existsSync(tmp)) fs.unlinkSync(tmp); }
}
console.log('TOPUP TOTAL '+names.length+' JPEGs: '+before+' -> '+after+' bytes');
if(after>=before || after>8000000) throw new Error('Top-up image optimization did not meet the build size budget');
