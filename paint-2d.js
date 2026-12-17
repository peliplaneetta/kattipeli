/* Hand-drawn sprite paths. Coordinates are in the sprite's own 2D space. */
window.createShellbayPaint = function(ctx){
  const paths=new Map();
  const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
  const paintedCats=['hilu','hipsu'].map(name=>{
    const head=new Image(),body=new Image();
    head.src=name+'-kasvot-maalattu.png';
    body.src=name+'-vartalo-maalattu.png';
    return {head,body};
  });
  const ready=image=>image.complete&&image.naturalWidth>0;
  function stroke(spec,fill,ink,width=1){
    let p=paths.get(spec);
    if(!p){
      p=new Path2D(spec);
      if(paths.size>=400)paths.delete(paths.keys().next().value);
      paths.set(spec,p);
    }
    if(fill){ctx.fillStyle=fill;ctx.fill(p);}
    if(ink){ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round';ctx.stroke(p);}
  }
  function oval(x,y,rx,ry,c,angle=0,ink=null){
    ctx.beginPath();ctx.ellipse(x,y,rx,ry,angle,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
    if(ink){ctx.lineWidth=1;ctx.strokeStyle=ink;ctx.stroke();}
  }
  function rect(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
  function local(x,y,s,fn){ctx.save();ctx.translate(x,y);ctx.scale(s,s);fn();ctx.restore();}
  function flower(x,y,s,kind,t=0){
    const colors=[['#edb0b0','#b87683','#f8cebf'],['#bcb0ca','#8d789e','#e3d3de'],
      ['#f7e6bf','#c5b07a','#fff3d4'],['#e3a284','#be7669','#f5c2a2'],['#efc1b2','#c18b88','#fbe3d3']];
    const [c,shade,light]=colors[kind%5],tall=kind%5===1;
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);ctx.rotate(.105*Math.sin(t));
    stroke('M .4 .8 Q -1 -8 .9 -16 Q 1.4 -20 2 -24',null,'#687f50',1.06);
    stroke('M .4 -5 Q -2.4 -11 -9.1 -12.4 Q -8.1 -6.8 .4 -5 Z M .6 -10.6 Q 5.5 -15.7 9.2 -15.3 Q 6.7 -10 .6 -10.6 Z','#87965f','#657f50',.54);
    stroke('M -7.3 -11 Q -2.7 -8.4 -.8 -6.1 M 2 -11.1 Q 6 -13.1 8 -14.4',null,'#acb579',.55);
    if(tall){
      for(let j=0;j<5;j++){
        const yy=-19.5-j*2.35,a=j%2?1:-1,x=2+a*(3.25-j*.43);
        oval(x,yy,2.45-j*.22,1.73,c,a*.43,shade);
        oval(x-a*.35,yy-.5,1.15,.66,light,a*.33);
      }
    }else{
      ctx.translate(2,-23.9);
      ctx.scale(1,.75+kind*.037);
      const count=kind%5===2?9:5;
      for(let i=0;i<count;i++){
        ctx.save();ctx.rotate(i*Math.PI*2/count+.15);
        stroke('M -.9 1.1 Q -2.6 -2.1 -2.35 -4.25 Q -1.6 -6.15 .1 -5.95 Q 2.4 -6.1 2.48 -4.1 Q 2.26 -1.9 .96 1 Z',c,shade,.48);
        stroke('M 0 -1.8 Q -.4 -4 -.2 -5.2',null,light,.57);
        ctx.restore();
      }
      oval(0,0,2.4,1.95,'#d7aa69',0,'#a98055');
      for(let j=0;j<5;j++)oval(Math.cos(j*2.4)*1.41,Math.sin(j*2.4)*1.03,.49,.42,'#f2cd84');
    }
    ctx.restore();
  }
  function leafy(x,y,s,palette,seed){
    local(x,y,s,()=>{
      for(let i=0;i<7;i++){
        const a=i*2.39+seed,c=palette[(i+seed)%palette.length];
        oval(Math.cos(a)*8,Math.sin(a)*4,8+i%3*2,4.2,c,a*.42);
      }
    });
  }
  function coralSprig(x,y,s,color,ink){
    ctx.save();ctx.translate(x,y);ctx.scale(s,s);
    stroke('M 0 6 L 0 -4 M 0 0 Q -5 -3 -5 -9 M 0 -2 Q 5 -5 6 -11 M 0 -5 Q 2 -8 1 -12',null,ink,1.8);
    stroke('M 0 6 L 0 -4 M 0 0 Q -5 -3 -5 -9 M 0 -2 Q 5 -5 6 -11 M 0 -5 Q 2 -8 1 -12',null,color,1.1);
    ctx.restore();
  }
  function starfish(x,y,r,rot,color,ink){
    ctx.save();ctx.translate(x,y);ctx.rotate(rot);
    stroke(`M 0 ${-r} Q ${r*.24} ${-r*.36} ${r*.92} ${-r*.3} Q ${r*.38} ${r*.08} ${r*.58} ${r*.8} Q 0 ${r*.42} ${-r*.58} ${r*.8} Q ${-r*.38} ${r*.08} ${-r*.92} ${-r*.3} Q ${-r*.24} ${-r*.36} 0 ${-r} Z`,color,ink,.8);
    for(let i=0;i<5;i++){
      const a=-Math.PI/2+i*Math.PI*2/5;
      const rr=r*(i===0?.48:.42);
      oval(Math.cos(a)*rr,Math.sin(a)*rr,.65,.65,'#fff4e4',0,null);
    }
    oval(0,0,r*.18,r*.18,'#fff4e4',0,null);
    ctx.restore();
  }
  function shellFan(x,y,r,color,rib,rot=0){
    ctx.save();ctx.translate(x,y);ctx.rotate(rot);
    const bottom=r*.62;
    stroke(`M ${-r} ${bottom} Q ${-r*1.12} ${-r*.18} ${-r*.58} ${-r*.78} Q 0 ${-r*1.36} ${r*.58} ${-r*.78} Q ${r*1.12} ${-r*.18} ${r} ${bottom} Q 0 ${bottom+r*.36} ${-r} ${bottom} Z`,color,rib,.85);
    for(let i=-2;i<=2;i++){
      const a=i*.29,ex=Math.sin(a)*r*.94,ey=bottom-Math.cos(a)*r*1.36;
      stroke(`M 0 ${bottom-r*.05} L ${ex} ${ey}`,null,rib,.5);
    }
    stroke(`M ${-r*.8} ${bottom*.86} Q 0 ${bottom*1.1} ${r*.8} ${bottom*.86}`,null,'#fff4df99',.5);
    ctx.restore();
  }
  function spiralShell(x,y,r,color,ink,flip=1){
    ctx.save();ctx.translate(x,y);ctx.scale(flip,1);
    stroke(`M ${-r} ${r*.45} Q ${-r*1.1} ${-r*.3} ${-r*.45} ${-r*.72} Q 0 ${-r*1.1} ${r*.55} ${-r*.62} Q ${r*1.14} ${-r*.1} ${r*.8} ${r*.5} Q ${r*.3} ${r*.95} ${-r*.25} ${r*.68} Z`,color,ink,.75);
    stroke(`M ${r*.35} ${-r*.35} Q ${r*.65} 0 ${r*.25} ${r*.25} Q ${-r*.1} ${r*.35} ${-r*.2} 0 Q ${-r*.18} ${-r*.3} ${r*.14} ${-r*.25}`,null,ink,.6);
    ctx.restore();
  }
  function flowerHead(x,y,r,petal,ink,center='#f4d78c'){
    for(let i=0;i<5;i++){
      const a=i*Math.PI*2/5-.35;
      oval(x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,r*.55,r*.42,petal,a,ink);
    }
    oval(x,y,r*.32,r*.32,center,0,ink);
  }
  // g = head geometry: {top,width,neck}
  function accessory(id,g={top:-32,k:1,neck:14}){
    if(id===null||id===undefined)return;
    const k=g.k||1,top=g.top??-32,neck=g.neck??14;
    const pearl='#f8ecdc',pearlInk='#bda98f',gold='#e2c083',goldInk='#a4865a';
    if(id===0){
      // Helmikaulakoru: a curved strand of pearls with a shell pendant at the throat.
      ctx.save();ctx.translate(0,neck);
      stroke(`M ${-17*k} -2 Q ${-15*k} 8 ${0} ${10} Q ${15*k} 8 ${17*k} -2`,null,'#bca78e',2.2);
      stroke(`M ${-17*k} -2 Q ${-15*k} 8 ${0} ${10} Q ${15*k} 8 ${17*k} -2`,null,'#ead9c3',1.1);
      for(let j=0;j<11;j++){
        const t=j/10,x=(-17+34*t)*k,y=-2+Math.sin(t*Math.PI)*12;
        oval(x,y,2.45,2.45,pearl,0,pearlInk);
        oval(x-.65,y-.8,.8,.75,'#fffaf0',0,null);
      }
      oval(0,10.8,3.5,3.5,pearl,0,pearlInk);
      oval(-.9,9.8,1.1,1.0,'#fffaf0');
      ctx.restore();
    }else if(id===3){
      // Kaularusetti: a soft fabric bow tied under the chin.
      ctx.save();ctx.translate(0,neck+1);
      const rose='#d88fa0',roseInk='#96566a',roseLight='#f4c4cb';
      stroke('M 0 0 Q -6 -8 -14 -6 Q -19 -1 -14 4 Q -8 7 0 2 Z',rose,roseInk,1);
      stroke('M 0 0 Q 6 -8 14 -6 Q 19 -1 14 4 Q 8 7 0 2 Z',rose,roseInk,1);
      stroke('M -13 -4 Q -8 -4 -2 -1 M 13 -4 Q 8 -4 2 -1',null,roseLight,.9);
      stroke('M -2 2 Q -4 8 -7 13 L -2 11 L 0 4 Z',rose,roseInk,.9);
      stroke('M 2 2 Q 4 8 7 13 L 2 11 L 0 4 Z',rose,roseInk,.9);
      oval(0,1,3.3,3.7,'#e9a6b2',0,roseInk);
      oval(-.8,0,.9,.9,'#f9d7da');
      ctx.restore();
    }else if(id===1){
      // Pikkukruunu: starfish-and-coral pearl crown (reference top left).
      ctx.save();ctx.translate(0,top+7);ctx.scale(k,k);
      coralSprig(-17,-4,.72,'#c7b9df','#9486ad');
      coralSprig(17,-4,.72,'#c7b9df','#9486ad');
      coralSprig(-11,-2,.55,'#d9c6de','#a898b3');
      coralSprig(11,-2,.55,'#d9c6de','#a898b3');
      starfish(-15,-1,7.2,-.22,'#eca9a8','#b6787d');
      starfish(15,-1,7.2,.22,'#eca9a8','#b6787d');
      starfish(0,-7,10.5,.04,'#f0b9a1','#b7806c');
      stroke('M -21 3 Q -8 8 0 8 Q 8 8 21 3',null,'#bca78e',2.2);
      stroke('M -21 3 Q -8 8 0 8 Q 8 8 21 3',null,'#ead9c3',1.1);
      for(let j=0;j<9;j++){
        const t=j/8,x=-21+42*t,y=3+Math.sin(t*Math.PI)*5.2;
        oval(x,y,2.25,2.25,j%2?pearl:'#f2ddc4',0,pearlInk);
        oval(x-.55,y-.65,.7,.65,'#fffaf0');
      }
      ctx.restore();
    }else if(id===2){
      // Tiara: a lavender pearl tiara with a pink scallop fan and coral.
      ctx.save();ctx.translate(0,top+7);ctx.scale(k,k);
      coralSprig(-17,-3,.78,'#b8bbe0','#8588ad');
      coralSprig(17,-3,.78,'#b8bbe0','#8588ad');
      spiralShell(-16,1,5.4,'#dcc0de','#9e83a3',-1);
      spiralShell(16,1,5.4,'#dcc0de','#9e83a3',1);
      starfish(-9,0,4.4,-.3,'#d5b6e2','#9e82ad');
      starfish(9,0,4.4,.3,'#d5b6e2','#9e82ad');
      shellFan(0,-4,11,'#edc3d2','#b78799');
      oval(-17,-4,1.9,1.9,pearl,0,pearlInk);
      oval(17,-4,1.9,1.9,pearl,0,pearlInk);
      oval(0,-16,2.0,2.0,pearl,0,pearlInk);
      stroke('M -21 4 Q -8 9 0 9 Q 8 9 21 4',null,goldInk,2.2);
      stroke('M -21 4 Q -8 9 0 9 Q 8 9 21 4',null,gold,1.2);
      for(let j=0;j<9;j++){
        const t=j/8,x=-21+42*t,y=4+Math.sin(t*Math.PI)*5;
        oval(x,y,2.15,2.15,j%2?pearl:'#eed9e7',0,pearlInk);
        oval(x-.5,y-.6,.65,.6,'#fffaf0');
      }
      ctx.restore();
    }else if(id===4){
      // Kukkaseppele: a full pastel flower wreath resting over the head.
      ctx.save();ctx.translate(0,top+11);ctx.scale(k,k);
      stroke('M -25 6 Q -18 -12 0 -15 Q 18 -12 25 6',null,'#738d66',2.8);
      const leaves=[[-23,3,-.9],[22,3,.9],[-17,-5,-.6],[17,-5,.6],[-8,-12,-.35],[8,-12,.35]];
      for(const [lx,ly,rot] of leaves)oval(lx,ly,5.0,2.3,'#93aa80',rot,'#6d8762');
      const pos=[[-22,2,6.4,'#f3c2cc'],[-15,-4,6.0,'#f7e5bf'],[-7,-11,5.2,'#f7d0b8'],[0,-14,7.6,'#f3bcc9'],[7,-11,5.2,'#f7e5bf'],[15,-4,6.0,'#f3c2cc'],[22,2,6.4,'#f7d0b8']];
      for(const [fx,fy,fr,color] of pos)flowerHead(fx,fy,fr,color,'#b08b8c');
      for(const [px,py] of [[-18,-1],[18,-1],[-11,-9],[11,-9],[0,-5],[-4,-3],[4,-3]])oval(px,py,1.75,1.75,pearl,0,pearlInk);
      oval(-25,7,3.2,1.7,'#88a17a',-.5,'#67825e');
      oval(25,7,3.2,1.7,'#88a17a',.5,'#67825e');
      ctx.restore();
    }else if(id===5){
      // Simpukkakruunu: a warm golden shell crown with spiral shells and pearls.
      ctx.save();ctx.translate(0,top+7);ctx.scale(k,k);
      coralSprig(-17,-4,.8,'#a9b98f','#75875e');
      coralSprig(17,-4,.8,'#a9b98f','#75875e');
      spiralShell(-15,1,6.1,'#efc7a3','#ad7d58',-1);
      spiralShell(15,1,6.1,'#efc7a3','#ad7d58',1);
      starfish(-10,1,4.1,-.35,'#e8b29e','#aa7766');
      starfish(10,1,4.1,.35,'#e8b29e','#aa7766');
      shellFan(0,-4,11.6,'#f2d1a5','#b98d61');
      oval(0,-17,1.7,1.7,pearl,0,pearlInk);
      oval(-12,-10,1.6,1.6,pearl,0,pearlInk);
      oval(12,-10,1.6,1.6,pearl,0,pearlInk);
      stroke('M -21 4 Q -8 9 0 9 Q 8 9 21 4',null,goldInk,2.2);
      stroke('M -21 4 Q -8 9 0 9 Q 8 9 21 4',null,gold,1.2);
      for(let j=0;j<9;j++){
        const t=j/8,x=-21+42*t,y=4+Math.sin(t*Math.PI)*5;
        oval(x,y,2.15,2.15,j%2?pearl:'#f4ddbd',0,pearlInk);
        oval(x-.5,y-.6,.65,.6,'#fffaf0');
      }
      ctx.restore();
    }else if(id===6){
      // Hiuspinni: a pearl-tipped hairpin with a little shell on the side.
      const px=19*k,py=top+16;
      ctx.save();ctx.translate(px,py);ctx.rotate(.28);ctx.scale(k,k);
      stroke('M -10 8 L 7 -7',null,goldInk,2.3);
      stroke('M -10 8 L 7 -7',null,gold,1.3);
      oval(-10,8,2.8,2.8,'#f6e8d7',0,pearlInk);
      oval(-10.7,7.3,.8,.75,'#fffdf5');
      shellFan(7,-7,5.7,'#f0c9b3','#b48975',.55);
      oval(4,-10,1.45,1.45,pearl,0,pearlInk);
      ctx.restore();
    }
  }

  function backpack(x,y,s,color,open=false){
    local(x,y,s,()=>{
      stroke('M -13 8 Q -16 2 -12 -11 Q -2 -17 9 -11 Q 14 -5 13 10 Q 2 15 -12 11 Z',color,'#654c4a',1.2);
      stroke(open?'M -13 -8 Q -17 -16 -12 -22 Q -3 -20 11 -18 L 11 -9 Z':'M -13 -9 Q -1 -15 10 -10 L 13 -4 Q 2 1 -12 -4 Z',
        color,'#735753',1);
      stroke('M -8 6 Q -4 1 4 2 Q 8 3 9 9 Q 1 12 -8 9 Z','#e0af98','#785c55',.7);
      oval(0,-3,1.4,1.75,'#f0cf87');
      if(open){oval(-5,-9,4,3,'#c7989e');oval(2,-9,3,3,'#f2ded2');oval(6,-6,3,3,'#93a87e');}
    });
  }
  function face(c){
    const hipsu=c.i===1;
    const art=paintedCats[c.i].head;
    if(ready(art)){
      const w=hipsu?72:65,h=w*art.naturalHeight/art.naturalWidth,y=hipsu?-35:-47;
      ctx.drawImage(art,-w*.5,y,w,h);
      const blink=c.eyes[0].scale.y;
      if(blink<.62){
        const eyeY=y+h*(hipsu?.484:.544),xs=hipsu?[-.139,.165]:[-.160,.168];
        for(const offset of xs){
          const x=w*offset;
          const lid=ctx.createRadialGradient(x,eyeY,3.8,x,eyeY,8.15);
          lid.addColorStop(0,hipsu?'#efe0c8':'#3e322a');
          lid.addColorStop(.71,hipsu?'#e1cfb1':'#4a392e');
          lid.addColorStop(1,hipsu?'#e2d3bb00':'#51392d00');
          oval(x,eyeY,8.5,6.65,lid);
          stroke(`M ${x-4.9} ${eyeY+.7} Q ${x-.25} ${eyeY+3.1} ${x+4.9} ${eyeY+.45}`,null,hipsu?'#735e51':'#21191a',.91);
        }
      }
      if(c.mouth.scale.y>.026){
        const yM=y+h*(hipsu?.78:.786);
        oval(hipsu?1.31:-.1,yM+.49,1.97,.82,'#724b46',-.09);
      }
      accessory(c.accessorySlot.id,hipsu?{top:-31,k:1.06,neck:14}:{top:-34,k:1.04,neck:16});
      return;
    }
    const ink=hipsu?'#645956':'#30282b';
    const dark=hipsu?'#37333b':'#30292f';
    const head=ctx.createLinearGradient(-18,-29,16,19);
    head.addColorStop(0,hipsu?'#fff5df':'#514045');
    head.addColorStop(.52,hipsu?'#f5e9d8':'#3b3137');
    head.addColorStop(1,hipsu?'#d7c6bb':'#28262d');
    const muzzle=ctx.createLinearGradient(-9,-7,4,22);
    muzzle.addColorStop(0,'#fff5e3');muzzle.addColorStop(.55,'#f1e4d7');muzzle.addColorStop(1,'#decac2');
    const shape=hipsu?
      'M -24 -11 C -30 -19 -30 -28 -29 -33 Q -22 -34 -13 -25 Q -1 -30 11 -25 Q 20 -33 28 -33 Q 30 -28 26 -15 Q 31 -8 29 1 Q 28 9 23 12 L 24 14 L 19 14 Q 12 23 0 23 Q -13 22 -21 16 L -24 16 L -24 13 Q -32 9 -32 0 Q -32 -6 -24 -11 Z':
      'M -23 -12 Q -29 -23 -26 -41 Q -24 -43 -21 -39 Q -14 -31 -10 -27 Q 0 -29 10 -27 Q 16 -35 24 -41 Q 27 -40 27 -33 Q 28 -21 24 -13 Q 31 -6 29 2 L 32 6 L 28 8 L 28 13 L 23 13 L 23 16 L 17 17 Q 11 22 0 23 Q -11 23 -18 18 L -23 18 L -22 15 L -28 14 L -27 10 L -31 8 L -28 5 Q -31 -5 -23 -12 Z';
    stroke(shape,head,ink,1.35);
    const ear=ctx.createLinearGradient(0,-38,0,-12);
    ear.addColorStop(0,hipsu?'#d4a9a5':'#b38b90');
    ear.addColorStop(1,hipsu?'#a8787d':'#6a515a');
    stroke(hipsu?'M -27 -29 Q -23 -30 -17 -24 Q -21 -20 -24 -17 Q -27 -23 -27 -29 Z M 17 -24 Q 23 -29 27 -30 Q 27 -24 24 -17 Q 20 -23 17 -24 Z':
      'M -24 -36 Q -20 -33 -14 -25 L -22 -19 Q -25 -29 -24 -36 Z M 14 -25 Q 21 -34 24 -36 Q 25 -28 22 -19 Z',
      ear,hipsu?'#c5a5a1':'#684e58',.7);
    if(hipsu){
      stroke('M -23 -16 Q -20 -21 -14 -25 Q -4 -28 2 -25 Q 9 -27 14 -24 Q 18 -25 24 -18 Q 19 -17 17 -19 Q 13 -16 10 -20 Q 7 -17 3 -21 Q -.5 -18 -3 -20 Q -6.5 -17 -11 -19 Q -17 -15 -19 -17 Z',dark);
      stroke('M -1 -12 Q 1 -16 3 -12 L 4 -8 Q 7 -5 5 -2 L 4 0 L 6 2 L 3 6 L 0 9 L -3 8 L -6 4 L -4 0 L -5 -3 Q -2 -9 -1 -12 Z','#38313b');
      stroke('M -2 -9 Q 0 -12 1 -11 M -3 -5 L -1 -8 M 4 -3 L 3 0',null,'#5d5056',.7);
    }else{
      stroke('M -3 -24 L -1 -22 L 0 -26 L 2 -19 L 3 -14 L 5 -8 L 4 -5 Q 8 -1 9 2 Q 14 4 19 7 L 25 8 L 26 12 L 22 12 L 21 15 L 17 15 Q 8 23 0 23 Q -11 22 -17 18 L -21 18 L -22 15 L -26 14 L -24 11 L -27 9 Q -21 7 -15 5 L -10 1 Q -5 -2 -5 -8 L -4 -15 Z',muzzle);
      stroke('M -7 2 L -5 1 L -3 2 L -2 0 L 2 2 L 4 4 L 3 7 L 0 8 L -2 6 L -5 7 L -7 5 Z',dark);
      oval(8.7,9,2,1.15,dark,-.27);
      stroke('M -16 -18 L -13 -24 M 13 -25 L 17 -19 M -26 -3 L -23 -7 M 24 -7 L 27 -3',null,'#9b7a74',.65);
    }
    const blink=Math.max(.08,c.eyes[0].scale.y),shift=clamp(c.head.rotation.y*2,-1.25,1.25);
    for(const sign of [-1,1]){
      ctx.save();
      ctx.translate(sign*(hipsu?11.8:12.4)+(hipsu?.23:0),hipsu?-4:-5.5);
      ctx.rotate(sign*(hipsu?-.085:-.11));
      if(blink<.21)stroke('M -7.3 0 Q -1.3 4.5 6.2 .1',null,'#574448',1.33);
      else{
        ctx.scale(1,blink);
        const iris=ctx.createRadialGradient(-1.75,1,1,0,0,6.6);
        iris.addColorStop(0,hipsu?'#d6cc79':'#ddae68');
        iris.addColorStop(.69,hipsu?'#9cae70':'#b48550');
        iris.addColorStop(1,hipsu?'#687c58':'#745139');
        stroke('M -7.9 -1.5 Q -5.3 -7.7 .1 -7 Q 5.7 -7 7.7 -1.6 Q 6.5 5.5 .4 5.8 Q -6.4 6 -7.9 -1.5 Z',hipsu?'#776460':'#634c49','#30272b',1.02);
        oval(shift*.65,-.75,5.75,5.7,iris,0);
        oval(shift,-.9,3.55,4.7,'#29282d');
        oval(shift-1.6,-2.8,1.45,1.4,'#fff2dc',.2);
        oval(shift+1.3,1.2,.7,.62,'#ead2a9');
        stroke('M -7.5 -1.8 Q -4.8 -7.6 .1 -7 Q 5.3 -7.2 7.6 -2',null,'#31272b',1.26);
      }
      ctx.restore();
      ctx.save();ctx.scale(sign,1);
      stroke('M 11 9 Q 20 5 35 6 M 12 11 Q 22 9 38 11 M 11 12 Q 22 13 33 16',null,hipsu?'#9f867a':'#d6bfb2',.64);
      stroke('M 16 15 L 19 13 M 18 17 L 23 14 M 19 1 L 24 0 M 18 3 L 22 3',null,hipsu?'#d1bcb0':'#b49789',.55);
      stroke('M 17 -23 q 2.8 -4.2 5 -5.3 M 18.5 -22.1 q 2.3 -3.4 4.65 -4.6 M 19 -21.2 q 2.25 -2.35 4.9 -3.5',null,hipsu?'#f1d8cc':'#ceacaa',.45);
      for(let i=0;i<8;i++){
        const a=i/7,x=16+a*10.4,y=12-a*7.8;
        stroke(`M ${x} ${y} q 1.7 -.19 3.1 -1.11 M ${x-.7} ${y+1.4} q 1.55 .13 3.05 -.73`,
          null,hipsu?i%2?'#efe0d0':'#c3aea3':i%2?'#af9490':'#877170',.45);
      }
      oval(12,9.3,.75,.66,'#aa8d83');oval(14,11,.59,.56,'#b49a91');
      ctx.restore();
    }
    stroke('M -3.4 6 Q -.1 4.5 3.5 6 Q 3.3 8.3 .2 9.5 Q -2.6 8.6 -3.4 6 Z',hipsu?'#504047':'#46323b','#46343a',.6);
    stroke('M .1 9 L .1 12 Q -2.3 14.3 -5 12.6 M .1 12 Q 2.4 14.4 5.1 12.4',null,'#785e60',.79);
    if(c.mouth.scale.y>.026)oval(0,13.4,2.1,1.5,'#b67d82');
    accessory(c.accessorySlot.id,hipsu?{top:-29,k:.96,neck:12}:{top:-31,k:.96,neck:13});
  }
  function cat(c,actor,t,waterTarget,scratchTarget){
    const white=c.i?'#ebe4d9':'#f6eadb',dark=c.i?'#38353c':'#352c31',ink=c.i?'#655652':'#393034';
    const base=c.i?white:dark,light=c.i?'#f6ebd9':'#62504e';
    const pose=actor.act?.type,duck=c.head.rotation.x,squat=Math.max(0,.57-c.torso.position.y);
    const stretch=pose==='stretch'?.19*Math.sin(Math.PI*actor.act.elapsed/actor.act.duration):0;
    const lying=squat>.19,legLength=lying?13:25-squat*41;
    const scratching=scratchTarget!==null&&scratchTarget!==undefined;
    const croup=-legLength-(c.i?21:20),shoulder=croup-5-(scratching?11:0),faceY=shoulder-8+duck*16;
    const look=Math.sin(c.root.rotation.y),facing=Math.abs(look)<.20?c.facing:Math.sign(look);
    const spriteSpace=ctx.getTransform();
    const bodyArt=paintedCats[c.i].body,sprite=ready(bodyArt);
    function furTexture(shape,x,y,w,h,light){
      if(!sprite)return;
      const sx=(c.i?(light?.74:.49):(light?.86:.40))*bodyArt.naturalWidth;
      const sy=(c.i?(light?.55:.32):(light?.49:.42))*bodyArt.naturalHeight;
      ctx.save();
      ctx.clip(new Path2D(shape));
      ctx.globalAlpha=light?.58:.57;
      ctx.drawImage(bodyArt,sx,sy,95,82,x,y,w,h);
      ctx.restore();
    }
    function legFur(shape,x,top,foot,pawY,front,near){
      if(!sprite)return;
      ctx.save();
      ctx.clip(new Path2D(shape));
      const length=Math.hypot(foot-x,pawY-top);
      const w=bodyArt.naturalWidth,h=bodyArt.naturalHeight;
      const width=front?22:25;
      ctx.translate(x,top);
      ctx.rotate(Math.atan2(pawY-top,foot-x)-Math.PI/2);
      // Sample the painted coat in bands so the grain follows the limb.
      for(let i=0;i<12;i++){
        const q=i/11,offset=-5+q*(length+11);
        const pale=c.i?1:clamp((q-.56)/.35,0,1);
        const sample=(i%7)*10,strip=(length+11)/11+1.6;
        if(pale<1){
          ctx.globalAlpha=(1-pale)*(near?.74:.53);
          ctx.drawImage(bodyArt,.42*w,.43*h+sample,97,13,-width*.5,offset,width,strip);
        }
        if(pale>0){
          ctx.globalAlpha=pale*(near?.79:.61);
          ctx.drawImage(bodyArt,(c.i?.72:.87)*w,(c.i?.51:.46)*h+sample,78,13,-width*.5,offset,width,strip);
        }
      }
      ctx.globalAlpha=1;
      const volume=ctx.createLinearGradient(-width*.5,0,width*.5,0);
      volume.addColorStop(0,near?'#52394785':'#3e2d466d');
      volume.addColorStop(.34,'#75504716');
      volume.addColorStop(.55,near?'#fff0c52d':'#ead9bc21');
      volume.addColorStop(1,near?'#6a43344f':'#513b4b55');
      ctx.fillStyle=volume;
      ctx.fillRect(-width*.65,-9,width*1.3,length+21);
      ctx.restore();
    }
    let nozzle=null;
    ctx.save();
    ctx.scale(facing,1);
    ctx.scale(1+stretch,1);
    ctx.rotate(c.torso.rotation.x*.22);
    const scratch=scratching?ctx.getTransform().inverse().multiply(spriteSpace).
      transformPoint(new DOMPoint(scratchTarget.x,scratchTarget.y)):null;
    const wag=Math.sin(t*2.1+c.i*1.7)*4.5;
    const tailShape=`M -32 ${croup+9} Q -49 ${croup+9} -58 ${croup+2+wag} Q -67 ${croup-5+wag} -61 ${croup-18+wag} Q -58 ${croup-22+wag} -54 ${croup-19+wag} Q -51 ${croup-17+wag} -55 ${croup-10+wag} Q -58 ${croup-6+wag} -51 ${croup-1+wag} Q -44 ${croup+3} -31 ${croup+1} Z`;
    stroke(tailShape,dark,ink,.91);
    furTexture(tailShape,-68,croup-26,40,40,false);
    function leg(j,near){
      const front=j<2,offset=near?0:-4,x=(front?20:-27)+offset;
      const phase=((actor.gait/(2*Math.PI)+[0,.49,.59,.09][j])%1+1)%1;
      const stride=actor.speed>0?(actor.speed>3.7?1.12:1):0,stance=.65;
      const swing=clamp((phase-stance)/(1-stance),0,1);
      const travel=phase<stance?12-24*phase/stance:-12+24*swing*swing*(3-2*swing);
      const reach=front&&scratch;
      const foot=reach?scratch.x-5+(near?0:-3):x+travel*stride+(front?1:-1);
      const pawY=reach?scratch.y+(near?1:6)+Math.sin(actor.act.elapsed*13+j*Math.PI)*4.5:
        (lying?-1:near?0:-2)-Math.sin(swing*Math.PI)*8.5*stride;
      const top=front?shoulder+10:croup+8;
      const ankleX=reach?foot-9:foot-2.9,ankleY=pawY-(reach?4:7.8);
      const kneeX=x+(front?-4.6:8.2)+(foot-x)*(reach?.46:.30);
      const kneeY=reach?top+(ankleY-top)*.72+6:top+(ankleY-top)*.53+(front?1.5:-3.8);
      const width=front?5.4:7.8;
      const fur=ctx.createLinearGradient(x-6,top,foot+3,pawY);
      if(c.i){
        fur.addColorStop(0,near?'#c6af98':'#a89688');
        fur.addColorStop(.46,near?'#e1cfb9':'#baaa9a');
        fur.addColorStop(.81,near?'#e8d5b9':'#d0bcaa');
        fur.addColorStop(1,near?'#bfa58e':'#ac9687');
      }else{
        fur.addColorStop(0,near?'#4b3932':'#352c2c');
        fur.addColorStop(.65,near?'#3a302d':'#40332f');
        fur.addColorStop(.73,near?'#8f7865':'#6d5850');
        fur.addColorStop(.88,near?'#e3cfb2':'#bfa994');
        fur.addColorStop(1,near?'#c9b098':'#ad9585');
      }
      const legShape=`M ${x-width} ${top} Q ${kneeX-6} ${kneeY-6} ${kneeX-4} ${kneeY+1}
        Q ${ankleX-4.3} ${ankleY-4.8} ${ankleX-3.1} ${ankleY}
        Q ${foot-3.8} ${pawY+.1} ${foot+.3} ${pawY+.3}
        Q ${foot+9} ${pawY+.6} ${foot+8.1} ${pawY-2.9}
        Q ${foot+6.6} ${pawY-5.8} ${foot+2.6} ${pawY-5.8}
        L ${ankleX+3.1} ${ankleY-1}
        Q ${kneeX+5.9} ${kneeY+3.8} ${kneeX+5.7} ${kneeY-2.7}
        Q ${x+width+1} ${top+6.2} ${x+width-1} ${top-3.2} Z`;
      stroke(legShape,fur,sprite?'#684f3d85':ink,sprite?.49:.96);
      legFur(legShape,x,top,foot,pawY,front,near);
      if(!sprite){
      const sock=near?white:'#cab9ac';
      const sockShape=`M ${ankleX-3.2} ${ankleY-.4} Q ${ankleX+.4} ${ankleY-2.5} ${ankleX+3} ${ankleY-1}
        L ${foot+2.6} ${pawY-5.8} Q ${foot+8.2} ${pawY-5.7} ${foot+8.1} ${pawY-2.9}
        Q ${foot+9} ${pawY+.6} ${foot+.3} ${pawY+.3}
        Q ${foot-3.8} ${pawY+.1} ${ankleX-3.2} ${ankleY-.4} Z`;
      stroke(sockShape,sock,ink,.63);
      }
      stroke(`M ${foot+3.6} ${pawY-3.5} q 1.2 .9 .9 2
        M ${foot+5.8} ${pawY-3.6} q 1 .8 .7 1.9`,null,'#ad9689',.51);
      if(reach){
        ctx.save();ctx.globalAlpha=.75;
        stroke(`M ${foot+6} ${pawY-4} l 4 -2 M ${foot+7} ${pawY-1.6} l 4 -1 M ${foot+7} ${pawY+.6} l 3 -.5`,null,'#ead2ad',.76);
        ctx.restore();
      }
    }
    leg(0,false);leg(2,false);
    if(sprite){
      const w=c.i?86:84,h=w*bodyArt.naturalHeight/bodyArt.naturalWidth;
      leg(1,true);leg(3,true);
      ctx.drawImage(bodyArt,-43,croup+24-h,w,h);
    }else{
    const coat=ctx.createLinearGradient(-18,croup-4,-3,croup+30);
    coat.addColorStop(0,c.i?'#fff5e3':'#4a3b40');
    coat.addColorStop(.63,base);coat.addColorStop(1,c.i?'#d9cac0':'#2d2930');
    stroke(`M -38 ${croup+6} Q -30 ${croup-8} -11 ${croup-4} C 3 ${croup-1} 12 ${shoulder-7} 25 ${shoulder-2} Q 36 ${shoulder+5} 32 ${shoulder+17} Q 28 ${shoulder+29} 14 ${shoulder+28} C 4 ${croup+22} -7 ${croup+24} -15 ${croup+23} Q -26 ${croup+30} -35 ${croup+22} Q -43 ${croup+14} -38 ${croup+6} Z`,coat,ink,1.50);
    stroke(`M -36 ${croup+5} Q -22 ${croup-6} -9 ${croup-2} L -15 ${croup+3} L -22 ${croup+4} L -27 ${croup+7} Z`,light);
    if(c.i){
      stroke(`M -35 ${croup+1} Q -24 ${croup-6.1} -15 ${croup-2} Q -14.4 ${croup+2} -17 ${croup+6.6}
        Q -21.4 ${croup+9} -24 ${croup+6.6} Q -27.1 ${croup+11.7} -30.4 ${croup+10.2} Q -34 ${croup+11.8} -35 ${croup+10} Z`,dark);
      stroke(`M -4 ${croup-5} Q 2 ${croup-5} 8 ${croup-8} Q 11.6 ${croup+.4} 8 ${croup+4}
        Q 7 ${croup+6} 2 ${croup+8} Q -1.6 ${croup+5.9} -4 ${croup-5} Z`,dark);
    }
    leg(1,true);leg(3,true);
    if(!c.i)stroke(`M 15 ${shoulder} Q 21 ${shoulder-3} 29 ${shoulder+4} Q 34 ${shoulder+10} 29 ${shoulder+25} Q 27 ${shoulder+25} 26 ${shoulder+22} Q 25 ${shoulder+28} 22 ${shoulder+30} L 20 ${shoulder+25} Q 17 ${shoulder+29} 14 ${shoulder+29} L 13 ${shoulder+23} Q 10 ${shoulder+24} 7 ${shoulder+23} L 11 ${shoulder+15} L 8 ${shoulder+12} Z`,white,ink,1.1);
    ctx.save();ctx.globalAlpha=.73;
    for(let i=0;i<16;i++){
      const x=-30+i%8*6.2,y=croup+7+Math.floor(i/8)*9+Math.sin(i*1.14)*2.85;
      const len=c.i?3+(i%3)*1.25:4+(i%4)*1.32;
      stroke(`M ${x} ${y} q ${-len*.4} 2.4 ${-len} 3.4 M ${x+.9} ${y+1.9} q ${-len*.31} 2.1 ${-len*.84} 2.8`,
        null,c.i?i%3?'#dacbbe':'#fff5e3':i%3?'#685454':'#806666',.46);
    }
    if(!c.i)for(let i=0;i<8;i++){
      const x=13+i*2.15,y=shoulder+8+(i%3)*1.3;
      stroke(`M ${x} ${y} q -1.2 4.8 -4.1 ${8+(i%3)*1.25}`,null,i%2?'#c5aa9a':'#ead5c4',.52);
    }
    ctx.restore();
    }
    if(c.worn.g.visible)backpack(-8,croup-4,.65,c.i?'#94a98b':'#c48f8f');
    ctx.restore();
    ctx.save();
    ctx.translate(facing*(22+stretch*13),faceY);
    ctx.rotate(facing*(duck*.18+c.torso.rotation.x*.14));
    ctx.scale(c.i?.91:.86,c.i?.90:.87);
    face(c);
    if(c.carry.visible){
      ctx.save();ctx.translate(facing*18,14);ctx.scale(facing,1);
      ctx.rotate(c.carried.rotation.z*.85);
      wateringCan(0,13,.83,tip=>{nozzle=spriteSpace.inverse().transformPoint(tip);});
      ctx.restore();
    }
    ctx.restore();
    if(nozzle&&waterTarget&&pose==='water'){
      const progress=actor.act.elapsed/actor.act.duration;
      if(progress>.12&&progress<.93)waterTrail(nozzle,waterTarget,actor.act.elapsed);
    }
  }
  function waterTrail(from,to,elapsed){
    const mix=(a,b,t)=>a+(b-a)*t,sign=Math.sign(to.x-from.x)||1;
    const control={x:from.x+sign*11,y:from.y-4};
    ctx.save();
    ctx.lineCap='round';ctx.lineWidth=1.5;ctx.strokeStyle='#c9e6d9a8';
    ctx.beginPath();ctx.moveTo(from.x,from.y);
    ctx.quadraticCurveTo(control.x,control.y,to.x,to.y);ctx.stroke();
    for(let i=0;i<15;i++){
      const p=(elapsed*2.83+i/15)%1,q=1-p;
      const x=q*q*from.x+2*p*q*control.x+p*p*to.x;
      const y=q*q*from.y+2*p*q*control.y+p*p*to.y;
      oval(x+Math.sin(i*3.1)*p,y+Math.cos(i*2.3)*p,1.3,1.8,i%2?'#e4f2dc':'#acdbc9',.4*sign);
    }
    for(let i=0;i<5;i++){
      const p=(elapsed*3.1+i*.211)%1;
      oval(to.x+mix(0,(i-2)*3,p),to.y-5*Math.sin(Math.PI*p),1.18,1.32,'#dbe9ca');
    }
    ctx.restore();
  }
  function wateringCan(x,y,s,findSpout){
    local(x,y,s,()=>{
      stroke('M -9 -12 Q -25 -18 -23 -6 Q -23 1 -11 1 M 9 -4 L 25 -14 L 28 -12 L 12 0',null,'#628b7b',3);
      stroke('M -13 -19 Q 0 -23 12 -19 L 10 -2 Q 3 1 -13 -3 Z','#8bac95','#4d7268',1.25);
      oval(-.7,-19,12,2.75,'#aec7a1',0,'#62867a');
      oval(27,-14,2.9,2.7,'#c1d3ab',-.45);
      stroke('M -9 -16 L -8 -5 M -4 -16 L -3 -4',null,'#b8cdb0',1);
      if(findSpout)findSpout(ctx.getTransform().transformPoint(new DOMPoint(28.6,-14.5)));
    });
  }
  function bowl(water,level,meal){
    const glaze=water?'#92b9af':'#81a8b8',ink=water?'#587966':'#607b84';
    oval(0,2,24,7,'#5640382b');
    stroke('M -23 -13 Q -22 5 0 7 Q 22 5 23 -13 Z',glaze,ink,1.2);
    oval(0,-12,24,15,water?'#c5d6b7':'#d7cdb5',0,ink);
    oval(0,-12,20.5,12.3,water?'#a1c9bd':'#e9d8bd',0,water?'#9eb6a1':'#9faaa3');
    if(water){
      oval(.2,-12,17.1,9.3,'#83baae');
      stroke('M -14 -12 Q -9 -19 -1 -18 M 0 -7 Q 8 -6 15 -11 M -11 -9 Q -8 -7 -5 -8',null,'#d3e6cf',1.25);
      return;
    }
    for(let j=-2;j<=2;j++){
      const x=j*7,y=4-x*x*.013;
      oval(x,y,1.8,2.35,j%2?'#8f5e54':'#5a7c87',j*.18);
    }
    if(level<=0)return;
    ctx.save();
    ctx.beginPath();ctx.ellipse(0,-12,19.5,11.4,0,0,Math.PI*2);ctx.clip();
    ctx.globalAlpha=Math.min(1,level*3.5);
    function egg(x,y,s){
      local(x,y,s,()=>{
        stroke('M -8 3 Q -9 -1 -4 -4 Q 0 -9 5 -5 Q 11 -3 8 3 Q 5 8 -1 7 Q -6 7 -8 3 Z','#fff2d6','#ccad83',.85);
        oval(.7,.5,4.35,3.8,'#e7b45b',-.35);
        oval(-.6,-.65,2.3,1.45,'#f8d385',-.33);
      });
    }
    if(meal===0){
      oval(0,-12,19,10.7,'#bf875e');
      for(let j=0;j<20;j++){
        const x=-16+j*1.53,y=-12+Math.sin(j*2.4)*5.5;
        stroke(`M ${x} ${y} q 3.4 -3.2 4.9 .1 q 1.5 2.4 4.0 -0.5`,null,j%3?'#e4bc73':'#f1cb84',.76);
      }
      if(level>.21)for(let j=0;j<3;j++){
        const y=-16+j*4.05;
        oval(-7+j*2,y,7.2,3.6,'#94584f',-.44,'#70443c');
        oval(-7+j*2-.25,y-.18,6.45,3.23,'#d7928c',-.43);
        stroke(`M ${-11+j*2} ${y+1} q 4.5 .4 7.9 -3.5`,null,'#f1bfac',.72);
      }
      if(level>.36)egg(9,-15,.69);
      if(level>.17)for(let j=0;j<7;j++){
        oval(1+j*1.8,-6+Math.sin(j*2)*2.1,1.7,.98,j%2?'#8da96a':'#5e8b59',j*.47);
      }
    }else if(meal===1){
      if(level>.28)egg(-6,-12,1.06);
      for(let j=0;j<3;j++){
        oval(6+j*2.65,-14+j*2.8,3.65,3.25,'#b96955',-.25,'#965342');
        stroke(`M ${5+j*2.65} ${-16+j*2.8} l 1 1 l 2 -1`,null,'#799468',.85);
      }
      if(level>.49){
        const bacon='M -17 -16 Q -15 -19 -12 -15 Q -9 -12 -9 -9 Q -7 -5 -2 -5 L -3 -2 Q -8 -4 -11 -8 Q -12 -11 -16 -12 Z';
        stroke(bacon,'#b47060','#92564b',.7);
        stroke('M -15 -16 Q -12 -15 -11 -11 Q -9 -7 -5 -5',null,'#eeb29c',1.16);
      }
    }else{
      stroke('M -12 -14 L -8 -19 Q -4 -22 .5 -18 L 11 -14 Q 15 -11 11 -8 L 2 -4 Q -2 -2 -6 -5 L -14 -10 Z','#d6a86f','#9f744b',1.27);
      stroke('M -10 -13 L -7 -17 Q -3 -19 0 -16 L 10 -13 Q 12 -11 9 -9 L 1 -5 L -6 -7 L -12 -10 Z','#e7c68a');
      if(level>.28)egg(0,-13,.87);
    }
    ctx.restore();
  }
  function shell(x,y,s,kind){
    local(x,y,s,()=>{
      const colors=['#dba998','#e4c3b4','#d79075','#b79dbd','#8bad9f'];
      const shellInk=['#9c7066','#9a7a6e','#aa6959','#8f7795','#638880'][kind];
      const colorshift=ctx.createLinearGradient(-7,-8,6,6);
      colorshift.addColorStop(0,'#f6dcc0');colorshift.addColorStop(.55,colors[kind]);colorshift.addColorStop(1,shellInk);
      oval(.2,4.14,9.1,2.1,'#59423934');
      if(kind===2){
        stroke('M -1 -3 Q -1.8 -7 -.8 -10 Q .1 -11.6 1 -10 Q 2.1 -7.6 2.7 -4.3 Q 7.3 -5.7 9.8 -4.5 Q 11 -3.8 9.5 -2.8 L 5.05 .4 Q 7.6 3.2 7.3 6 Q 7 7.3 5.7 6.7 L .7 3.8 Q -3.6 6.8 -5.8 7 Q -7.35 7.2 -6.65 5.6 L -4.6 .8 Q -8.4 -1 -10.2 -3.1 Q -11.1 -4.3 -9.8 -4.5 Q -5.5 -4.95 -1 -3 Z',colorshift,shellInk,.83);
        for(let i=0;i<5;i++){
          const a=i*Math.PI*2/5;
          ctx.save();ctx.rotate(a+.09);
          stroke('M .1 -.8 Q .65 -3.25 .37 -7.3',null,'#b57663',.68);
          for(let j=0;j<4;j++)oval(.5+(j%2)*.69,-2.25-j*1.29,.49,.50,j%2?'#e7b192':'#f4c9a1');
          ctx.restore();
        }
      }else if(kind===4){
        stroke('M -10 1 Q -10 -1.3 -7.1 -4.3 Q -4 -7.95 -.7 -8.5 Q 1.4 -8.9 5.4 -6.7 Q 8 -5.8 9 -4.1 Q 10.1 -1.4 8.6 .4 L 5.1 3.4 Q 1.1 5 -3 4.8 Q -8 3.6 -10 1 Z',colorshift,shellInk,.82);
        stroke('M -6.8 -2.5 Q -3.9 -5.6 -1 -6.3 Q 1.7 -7 4.6 -5.4 M -5.7 .6 Q .2 3.2 5.6 .6',null,'#dfede2',.76);
        oval(4,-3.6,1.05,.64,'#e1eadc',-.28);
      }else{
        stroke('M -3 5 Q -7.7 3.3 -10.5 -1.9 Q -12 -4.6 -10.3 -5.8 Q -9.4 -6.9 -7.6 -6.6 Q -5.5 -9.3 -2.9 -8.6 Q -.95 -10.5 1.2 -9 Q 4 -9.9 5.8 -7.7 Q 8.7 -8 9.9 -5.5 Q 12 -5.15 11.1 -2.7 Q 8.1 2.1 3.9 4.7 Q .3 6.1 -3 5 Z',colorshift,shellInk,.9);
        for(let k=-4;k<=4;k++){
          const left=k*.6,x=k*2.35,yy=-7.65+Math.abs(k)*.66;
          stroke(`M ${left} 4 Q ${x*.88} ${yy*.61} ${x} ${yy}`,null,k%2?'#f2d4bd':'#e5bba4',.66);
        }
        stroke('M -8 -1.9 Q -.4 -6 8.5 -2.1 M -6.45 .31 Q -.4 -2.25 6.7 .13',null,'#a47b6f',.36);
        if(kind===1){
          const pearl=ctx.createRadialGradient(-1.7,-6.25,.25,0,-4.75,5.5);
          pearl.addColorStop(0,'#fff7e6');pearl.addColorStop(.52,'#f1e4d7');pearl.addColorStop(1,'#b6a8b7');
          oval(0,-4.45,4.7,4.44,pearl,-.14,'#bea6a4');oval(-1.36,-6.08,1.22,.85,'#fff4de');
        }
      }
    });
  }
  return {stroke,oval,rect,local,flower,leafy,cat,backpack,wateringCan,shell,bowl};
};

