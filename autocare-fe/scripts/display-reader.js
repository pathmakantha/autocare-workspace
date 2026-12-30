// Find connected LCD glyphs using local contrast. Rectify each row using its
// baseline and the observed lean of its vertical strokes before sampling segments.
function displayReading(gray, w, h) {
  const stride = w + 1, sums = new Float64Array(stride * (h + 1));
  for (let y = 0; y < h; y++) {
    let sum = 0;
    for (let x = 0; x < w; x++) {
      sum += gray[y*w+x];
      sums[(y+1)*stride+x+1] = sums[y*stride+x+1]+sum;
    }
  }
  const mask = new Uint8Array(w*h), ink = new Uint8Array(w*h);
  for (let y=5;y<h-5;y++) for(let x=5;x<w-5;x++) {
    const a=(y-5)*stride+x-5,b=(y+6)*stride+x-5;
    const mean=(sums[b+11]-sums[b]-sums[a+11]+sums[a])/121;
    if(gray[y*w+x]+18>=mean) continue;
    ink[y*w+x]=1;
    for(let j=-2;j<=2;j++) mask.fill(1,(y+j)*w+x-2,(y+j)*w+x+3);
  }
  const glyphs=[],queue=new Int32Array(w*h);
  for(let i=0;i<mask.length;i++) {
    if(!mask[i])continue;
    let count=1,left=w,right=0,top=h,bottom=0;
    mask[i]=0; queue[0]=i;
    for(let j=0;j<count;j++) {
      const p=queue[j], x=p%w,y=Math.floor(p/w);
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      for(const n of [p-1,p+1,p-w,p+w]) if(mask[n]){mask[n]=0;queue[count++]=n;}
    }
    if(bottom-top<12 || bottom-top>h*.7 || right-left>(bottom-top)*1.3)continue;
    glyphs.push({left,right,top,bottom, pixels:queue.slice(0,count).filter(p=>ink[p])});
  }
  if (glyphs.length > 90) return;
  const digits = {1110111:'0', '0010010':'1', '1011101':'2', '1011011':'3', '0111010':'4',
    '1101011':'5', '1101111':'6', '1010010':'7', '1111111':'8', '1111011':'9'};
  const answers = new Map();
  for (const slope of [-.75,-.625,-.5,-.375,-.25,-.125,0,.125,.25,.375,.5,.625,.75]) for(const lean of [-.3,-.15,0,.15,.3]) {
    const found=[];
    for(const g of glyphs) {
      const pts=Array.from(g.pixels,p=>{const x=p%w,y=Math.floor(p/w),v=y-slope*x;return [x-lean*v,v]});
      if(!pts.length || pts.length>12000)continue;
      const us=pts.map(p=>p[0]),vs=pts.map(p=>p[1]);
      const u=Math.min(...us),v=Math.min(...vs),dw=Math.max(...us)-u,dh=Math.max(...vs)-v;
      if(dh<12 || dw/dh>.9)continue;
      let digit='1';
      if(dw/dh>.19) {
        const samples=[[.5,.05],[.08,.25],[.92,.25],[.5,.5],[.08,.75],[.92,.75],[.5,.95]];
        const bits=samples.map(([a,b])=>pts.some(([x,y])=>Math.abs((x-u)/dw-a)<.14 && Math.abs((y-v)/dh-b)<.09)?1:0).join('');
        digit=digits[bits];
      }
      if(digit)found.push({digit,u,v,dh,dw,g});
    }
    found.sort((a,b)=>a.u-b.u);
    for(const start of found) {
      const row=[start];
      for(const next of found) {
        const prev=row[row.length-1],gap=next.u-prev.u-prev.dw;
        if(gap<=0 || gap>start.dh*.85 || Math.abs(next.v-start.v)>start.dh*.18 || Math.abs(next.dh-start.dh)>start.dh*.22)continue;
        row.push(next);
      }
      if(row.length<4 || row.length>7 || row.every(n=>n.digit==='1'))continue;
      const value=row.map(n=>n.digit).join('');
      const prev=answers.get(value);
      answers.set(value,{value,count:(prev?.count||0)+1,x:row[0].g.left,y:Math.min(...row.map(n=>n.g.top)),width:row.at(-1).g.right-row[0].g.left,height:Math.max(...row.map(n=>n.g.bottom))-Math.min(...row.map(n=>n.g.top))});
    }
  }
  return [...answers.values()].sort((a,b)=>b.value.length-a.value.length || b.count-a.count)[0];
}
