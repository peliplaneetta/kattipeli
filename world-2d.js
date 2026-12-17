/* Canvas 2D scene, parallax and hit coordinates. The simulation owns the game state. */
window.createWorld = function(host){
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  if(!ctx)throw Error('Canvas 2D is unavailable');
  host.append(canvas);
  const paint=createShellbayPaint(ctx);
  const {stroke,oval,rect,local,flower,leafy}=paint;
  const lerp=(a,b,t)=>a+(b-a)*t,clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const ease=(a,b,n)=>{const u=clamp((n-a)/(b-a),0,1);return u*u*(3-2*u);};
  function vec(x=0,y=0,z=0){return {x,y,z,set(a,b,c){this.x=a;this.y=b;this.z=c;},setScalar(v){this.set(v,v,v);}};}
  function node(x,y,z){return {visible:true,position:vec(x,y,z),rotation:vec(),scale:vec(1,1,1),add(...children){for(const c of children)c.parent=this;}};}
  function bag(){return {g:node(),lid:node(),contents:[node(),node(),node()]};}
  const outdoor=node(),indoor=node(),boat=node(12.4,.1,-.68);
  const cats=[0,1].map((i)=>{
    const c={i,facing:1,root:node(),torso:node(),head:node(),tail:node(),mouth:node(),worn:bag(),dropped:bag(),
      carry:node(),carried:node(),eyes:[node()],accessorySlot:{id:null},
      legs:Array.from({length:4},()=>({thigh:node(),ankle:node()}))};
    c.dropped.g.visible=false;c.carry.visible=false;outdoor.add(c.root,c.dropped.g);return c;
  });
  const lampLight=node(),selection=node(),can=node(3.1,0,-3.6),food=node();
  food.meal=0;
  const radioLed={material:{color:{value:'#52423b',set(value){this.value=value;}}}};
  const plots=Array.from({length:6},(_,i)=>{
    const x=-1.35+i*1.28,z=-4.6+(i%2)*.76;
    return {x,z,approach:[x-1.20,-2.62],stage:0,kind:i,plant:node()};
  });
  const roomLayout={
    sofa:{x:-6.6,z:-1.66,go:[-6.6,.03],y:3.34,label:'Sohva'},
    tree:{x:-11.86,z:-2.62,go:[-10.69,-1.76],y:2.88,label:'Raapimapuu'},
    litter:{x:11.87,z:-2.74,go:[11.87,-1.48],y:1.55,label:'Hiekkalaatikko'},
    cabinet:{x:8.28,z:-2.93},
    radio:{x:7.72,z:-2.93,go:[7.72,-1.74],y:2.42,label:'Radio'},
    lamp:{x:8.91,z:-2.93,go:[8.91,-1.74],y:1.67,label:'Lamppu'},
    food:{x:9.31,z:2.89,go:[9.31,4.03],y:.74,label:'Ruokakuppi'},
    water:{x:11.62,z:2.60,go:[11.62,3.74],y:.55,label:'Vesikuppi'},
    beds:[{x:-.20,z:2.21},{x:4.08,z:1.58}]
  };
  const shore=[[-13,-5],[-10,-9],[-6,-10],[0,-9],[4,-8],[7,-6],[8,-3],[9,0],[8,3],[6,6],[3,8],[-1,8.5],[-5,8],[-9,6.6],[-12,4],[-14,0]];
  const entrance={x:-7.48,z:-1.26};
  function footprint({x,z},halfWidth,back,front){return [x-halfWidth,x+halfWidth,z-back,z+front];}
  const obstacles={
    outside:[[-12.21,-2.68,-7.2,-2.05],[-1.95,6,-8,-3.33]],
    inside:[
      footprint(roomLayout.sofa,4.0,.62,.75),footprint(roomLayout.tree,.75,.66,.58),
      footprint(roomLayout.cabinet,1.27,.55,.69),footprint(roomLayout.litter,.78,.65,.66),
      ...roomLayout.beds.map(bed=>footprint(bed,1.82,.81,.95))
    ]
  };
  const treasures=[[0,1.6,4.7],[1,5.9,3.65],[2,3.8,5.67],[3,-1.5,5.16],[4,6.7,1.45],[0,.6,6.75],[1,-4.8,5.8],[3,5.2,.72],[2,-7.7,5.32]].map(([kind,x,z])=>({kind,x,z,g:node(x,.05,z)}));
  const cottage=new Image(),backdrop=new Image(),treeImage=new Image(),groundImage=new Image(),roomImage=new Image();
  cottage.src='simpukkalahti-mokki-2d.png';
  backdrop.src='simpukkalahti-tausta-2d.jpg';
  treeImage.src='simpukkalahti-puu-2d.png';
  groundImage.src='simpukkalahti-ranta-2d.jpg';
  roomImage.src='simpukkalahti-sisatila-2d.jpg';
  const roomSprites=['sohva','raapimapuu','radiopoyta','hiekkamaja','hilun-peti','hipsun-peti'].map(name=>{
    const art=new Image();
    art.src='simpukkalahti-'+name+'-2d.png';
    return art;
  });
  let width=1,height=1,dpr=1,center=-2.9,focusZ=0,zoomMode=0,overview=false;
  let unit=44,baseline=460,lane=.185,activeActor=null;
  let seed=6407;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const ready=i=>i.complete&&i.naturalWidth>0;
  const rugArt=wovenRug();
  function wovenRug(){
    const texture=document.createElement('canvas');
    texture.width=760;texture.height=171;
    const g=texture.getContext('2d');
    let fiberSeed=18726;
    const pick=()=>((fiberSeed=Math.imul(fiberSeed,1664525)+1013904223>>>0)/4294967296);
    const ellipse=(rx,ry)=>{g.beginPath();g.ellipse(380,84,rx,ry,0,0,Math.PI*2);};
    const cover=g.createLinearGradient(0,12,0,159);
    cover.addColorStop(0,'#b7837d');cover.addColorStop(.58,'#be9186');cover.addColorStop(1,'#a16d69');
    ellipse(354,67);g.fillStyle=cover;g.fill();
    g.save();ellipse(353,66);g.clip();
    for(const [rx,ry,c,l] of [[342,57,'#d7ad99',5],[330,49,'#845758',3],[318,42,'#e1b5a2',2],[307,37,'#a76f6d',3]]){
      ellipse(rx,ry);g.strokeStyle=c;g.lineWidth=l;g.stroke();
    }
    for(let i=0;i<94;i++){
      const a=i/94*Math.PI*2,x=380+337*Math.cos(a),y=84+54*Math.sin(a);
      g.beginPath();g.ellipse(x,y,3.8,1.52,Math.atan2(54*Math.cos(a),-337*Math.sin(a)),0,Math.PI*2);
      g.fillStyle=i%2?'#e7c1aa':'#a66e69';g.fill();
    }
    for(let k=-4;k<=4;k++){
      const x=380+k*65,y=84,large=k===0;
      g.save();g.translate(x,y);
      g.beginPath();g.moveTo(-26,0);g.quadraticCurveTo(-17,-9,0,large?-23:-15);
      g.quadraticCurveTo(17,-9,26,0);g.quadraticCurveTo(18,9,0,large?23:15);
      g.quadraticCurveTo(-17,9,-26,0);g.fillStyle=k%2?'#9b6163':'#d6a695';g.fill();
      g.strokeStyle='#e6bca9';g.lineWidth=1.8;g.stroke();
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        g.beginPath();g.ellipse(Math.cos(a)*7,Math.sin(a)*5,5.4,2.1,a,0,Math.PI*2);
        g.fillStyle=j%2?'#d8ae9c':'#f0c7ac';g.fill();
      }
      g.fillStyle='#956064';g.fillRect(-2,-1.7,4,3.4);g.restore();
    }
    g.lineWidth=.79;
    for(let i=0;i<9500;i++){
      const x=24+pick()*713,y=17+pick()*134;
      g.beginPath();g.moveTo(x,y);g.lineTo(x+(pick()-.48)*6,y+pick()*1.7);
      g.strokeStyle=pick()<.51?'#f7d8bd32':'#6d424a31';g.stroke();
    }
    g.restore();
    for(let i=0;i<490;i++){
      const a=i/490*Math.PI*2,r=355+pick()*4,x=380+Math.cos(a)*r,y=84+Math.sin(a)*(67+pick()*1.8);
      const p=1+pick()*7.8;
      g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a)*p*.42+(pick()-.5)*5,y+Math.sin(a)*p*.43,x+Math.cos(a)*p,y+Math.sin(a)*p*.68);
      g.lineWidth=.65+pick()*.82;g.strokeStyle=i%3?'#d8a99a':'#aa7b71';g.stroke();
    }
    return texture;
  }
  function size(){
    width=host.clientWidth||1;height=host.clientHeight||1;
    dpr=Math.min(devicePixelRatio,1.65);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    canvas.style.width=width+'px';canvas.style.height=height+'px';
  }
  new ResizeObserver(size).observe(host);size();
  function cameraView(inside,dt,actor){
    activeActor=actor;
    const target=actor.cat.root.parent===boat?boat.position:actor.cat.root.position;
    const targetCenter=overview?(inside?0:-2.7):zoomMode===2?target.x:inside?
      clamp(target.x,-5.7,5.7):clamp(target.x-3,-9.6,10.4);
    const mix=Math.min(1,dt*6.4);
    center=lerp(center,targetCenter,mix);
    focusZ=lerp(focusZ,zoomMode===2?target.z:0,mix);
    const narrow=width<570;
    const screenUnits=zoomMode===2?6.6:overview?(inside?29:28):zoomMode===1?(narrow?10.4:15):
      inside?(narrow?16.2:25.7):(narrow?14.1:19);
    const framing=Math.min(width/screenUnits,height/(zoomMode===2?6.2:10.1));
    unit=lerp(unit,framing,mix);
    baseline=height*(zoomMode===2?.66:inside?.72:.69)-focusZ*unit*lane;
  }
  function project(x,y,z){
    const px=width/2+(x-center)*unit,py=baseline+z*unit*lane-y*unit*.86;
    return {x:px,y:py,visible:px>9&&px<width-9&&py>12&&py<height-9};
  }
  function ground(event){
    const b=canvas.getBoundingClientRect();
    return {x:(event.clientX-b.left-width/2)/unit+center,z:(event.clientY-b.top-baseline)/unit/lane};
  }
  function at(x,z,fn,y=0){
    const p=project(x,y,z),s=unit/46;
    if(p.x<-width*.6||p.x>width*1.6)return;
    local(p.x,p.y,s,fn);
  }
  function cover(image,shift,t){
    const s=Math.max((width+Math.abs(shift)*2+20)/image.width,height/image.height);
    const w=image.width*s,h=image.height*s,left=(width-w)/2+shift,top=(height-h)/2;
    ctx.drawImage(image,left,top,w,h);
    // Let the upper paint layers drift independently from the shoreline.
    for(let i=0;i<16;i++){
      const step=image.height*.61/16,r=i/16;
      const drift=Math.sin(t*.071+i*.15)*(1-r)**1.35*9;
      ctx.drawImage(image,0,i*step,image.width,step+1,left+drift,top+i*step*s,w,(step+1)*s);
    }
  }
  const plants=Array.from({length:740},()=>{
    const x=-13.6+rand()*22.25,z=-6.1+rand()*10.7;
    return {x,z,s:.42+rand()*.77,angle:rand()*8,palette:Math.floor(rand()*5),blossom:rand()<.16};
  });
  const pebbles=Array.from({length:210},()=>({x:-12+rand()*20,z:2.7+rand()*4.7,w:1+rand()*5.6,k:Math.floor(rand()*3)}));
  const stars=Array.from({length:96},()=>[rand(),rand()*.53,.6+rand()*1.25,rand()*8]);
  const cloudPuffs=Array.from({length:45},()=>[rand(),rand(),rand(),rand()]);
  const reflections=Array.from({length:130},()=>[rand(),rand(),rand(),rand()]);
  function sky(t,h){
    const night=ease(18.9,22.2,h)+(1-ease(4.5,7.4,h)),dusk=(1-ease(0,3.4,Math.abs(h-18.2)))*.75;
    const grad=ctx.createLinearGradient(0,0,0,height);
    grad.addColorStop(0,night>.34?'#253f65':'#78abc2');
    grad.addColorStop(.52,dusk>.22?'#f2c0a3':'#c6dbc7');
    grad.addColorStop(1,'#58978d');rect(0,0,width,height,grad);
    if(ready(backdrop))cover(backdrop,-center*width*.009,t);
    else{
      const cloudScale=width*.32;
      for(let j=0;j<4;j++){
        const x=width*(.05+j*.32)-center*width*.007+Math.sin(t*.078+j)*width*.029,y=height*(.18+(j%2)*.10);
        for(const [a,b,r,k] of cloudPuffs){
          const cy=y-cloudScale*(.40*b*(1-Math.abs(a-.5)));
          oval(x+cloudScale*(a-.5),cy,cloudScale*(.11+r*.16),cloudScale*(.045+k*.073),b>.38?'#f1e7d2':'#c8d3ce');
        }
      }
      for(let j=0;j<3;j++){
        ctx.save();ctx.translate(-center*j*2,height*(.45+j*.045));ctx.scale(width/1000,height/650);
        stroke('M -180 75 C 16 -45 112 4 181 35 C 293 5 293 -7 367 32 C 464 85 579 16 681 40 Q 790 24 865 0 Q 1020 -22 1200 58 L 1200 245 L -180 245 Z',['#86a9a1','#749d96','#608e83'][j]);
        ctx.restore();
      }
    }
    if(dusk)rect(0,0,width,height,'rgba(249,149,119,'+(dusk*.25)+')');
    if(night)rect(0,0,width,height,'rgba(17,29,64,'+(night*.74)+')');
    if(night>.2){
      ctx.globalAlpha=night;
      for(const [x,y,r,p] of stars)oval(width*x,height*y,r*(.64+.35*Math.sin(t+p)),r*.68,'#f4ecce');
      const moonX=width*.77-center*2,moonY=height*.19;
      const moonGlow=ctx.createRadialGradient(moonX,moonY,3,moonX,moonY,height*.085);
      moonGlow.addColorStop(0,'#e1e9d7');moonGlow.addColorStop(.22,'#d7e4ea80');moonGlow.addColorStop(1,'#d7e4ea00');
      oval(moonX,moonY,height*.085,height*.085,moonGlow);
      oval(moonX,moonY,height*.028,height*.028,'#f7eecf');
      ctx.globalAlpha=1;
    }
    return night;
  }
  function landShape(drop=0){
    const a=project(-14.07,0,-.53),b=project(-12.2,0,-7.65),c=project(-8,0,-5),d=project(-2,0,-6),e=project(4,0,-5),f=project(8.7,0,-.8),
      g=project(7.5,0,6.6),h=project(.8,0,8.2),i=project(-8.9,0,7.22),j=project(-12.62,0,5.61);
    const p=new Path2D(),s=unit/46;
    p.moveTo(a.x-drop*.33*s,a.y+drop*.15*s);
    p.bezierCurveTo(a.x-11*s,a.y-28*s,b.x,b.y,c.x,c.y-4*s);
    p.quadraticCurveTo(c.x+105*s,c.y-7*s,d.x,d.y);
    p.bezierCurveTo(e.x,e.y,f.x-48*s,f.y-26*s,f.x,f.y);
    p.bezierCurveTo(f.x+(37+drop*.52)*s,f.y+(21+drop*.25)*s,g.x+(20+drop*.51)*s,g.y+(-10+drop*.86)*s,g.x+drop*.37*s,g.y+drop*s);
    p.bezierCurveTo(h.x+96*s,h.y+drop*s,h.x-150*s,h.y+drop*s,i.x,i.y+drop*s);
    p.bezierCurveTo(i.x-58*s,i.y+drop*s,j.x+19*s,j.y+(11+drop)*s,j.x-drop*.34*s,j.y+drop*s);
    p.bezierCurveTo(j.x-38*s-drop*.56*s,j.y-15*s+drop*.86*s,a.x-8*s-drop*.43*s,a.y+19*s+drop*.3*s,
      a.x-drop*.33*s,a.y+drop*.15*s);
    p.closePath();return p;
  }
  function waterSurface(t,night){
    const floor=clamp(baseline+unit*.25,height*.42,height-4);
    const glow=ctx.createLinearGradient(0,floor,0,height);
    glow.addColorStop(0,night>.55?'#3e6d8000':'#82c4b000');
    glow.addColorStop(.42,night>.55?'#3e6d8070':'#82c4b075');
    glow.addColorStop(1,night>.55?'#233d62':'#4d928a');
    rect(0,floor,width,height-floor,glow);
    if(ready(backdrop)){
      const sourceY=backdrop.height*.71,sourceH=backdrop.height*.28,travel=Math.max(1,height-floor);
      for(let i=0;i<25;i++){
        const q=i/25,offset=Math.sin(t*.83+i*.44)*(2+i*.22);
        ctx.globalAlpha=(night>.45?.45:.76)*ease(0,.40,q+.016);
        ctx.drawImage(backdrop,0,sourceY+q*sourceH,backdrop.width,sourceH/25+1,
          -22+offset,floor+q*travel,width+44,travel/25+1.1);
      }
      ctx.globalAlpha=1;
    }
    for(const [u,v,r,k] of reflections){
      const x=((width+160)*u+t*(5+k*16)-center*3)%(width+160)-70;
      const y=floor+(height-floor)*v+Math.sin(t*.91+k*11)*2.1;
      const l=(12+55*r)*(.45+.55*Math.sin(t*.99+k*16)**2);
      ctx.globalAlpha=ease(.10,.56,v);
      ctx.strokeStyle=night>.5?'#b4cbe438':'#e5f1c451';ctx.lineWidth=.65+k*.78;
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+l*.5,y-1.4,x+l,y);ctx.stroke();
    }
    ctx.globalAlpha=1;
  }
  function land(t,night){
    const p=landShape(),sand=ctx.createLinearGradient(0,baseline-unit*1.75,0,baseline+unit*1.54);
    sand.addColorStop(0,'#7e985f');sand.addColorStop(.44,'#99a968');sand.addColorStop(.65,'#d3b48b');sand.addColorStop(1,'#dfbf9a');
    // Broad, translucent sand shelf under the shallows; keep the dry edge
    // and the submerged contours on the same curve as the animated foam.
    for(let i=12;i>0;i--){
      ctx.fillStyle=i>6?'#bedbc012':'#d6d5aa1c';
      ctx.fill(landShape(i*2.24));
    }
    ctx.save();ctx.clip(landShape(27));ctx.globalAlpha=.54;
    const waterline=ctx.createLinearGradient(0,baseline+unit*.68,0,baseline+unit*2.08);
    waterline.addColorStop(0,'#79b7ae00');waterline.addColorStop(.52,'#86c7b39d');waterline.addColorStop(1,'#75bbc29c');
    rect(0,baseline+unit*.6,width,height,waterline);ctx.restore();
    ctx.fillStyle=sand;ctx.fill(p);
    ctx.save();ctx.clip(p);
    if(ready(groundImage)){
      const left=project(-15,0,-8),right=project(9,0,8.35),span=right.x-left.x;
      ctx.globalAlpha=.88;
      ctx.drawImage(groundImage,left.x,left.y,span,right.y-left.y+4);
      ctx.globalAlpha=1;
    }
    for(const {x,z,w,k} of pebbles){
      const p=project(x,0,z);
      oval(p.x,p.y,w*unit/48,(.8+k*.24)*unit/48,['#ad8e75','#ede0bb','#ba9e82'][k],-.17);
    }
    for(let i=0;i<plants.length;i++){
      const v=plants[i];
      if(ready(groundImage)&&i%3!==0&&!v.blossom)continue;
      const p=project(v.x,0,v.z);
      if(p.x<0||p.x>width)continue;
      if(v.blossom&&v.z>-.7){flower(p.x,p.y,unit/51*v.s,v.palette,t+v.angle);continue;}
      const s=unit/46*v.s,r=Math.sin(t*1.39+v.x*.67+v.angle)*4*s;
      ctx.fillStyle=['#556f4e','#6d8753','#879959','#acb475','#779464'][v.palette];
      ctx.beginPath();ctx.moveTo(p.x,p.y);
      ctx.quadraticCurveTo(p.x-5*s+r*.3,p.y-8*s,p.x-8*s+r,p.y-14*s);
      ctx.quadraticCurveTo(p.x+r*.3,p.y-11*s,p.x+2*s,p.y-4*s);
      ctx.quadraticCurveTo(p.x+5*s+r*.4,p.y-14*s,p.x+8*s+r,p.y-18*s);
      ctx.quadraticCurveTo(p.x+7*s,p.y-8*s,p.x+3*s,p.y);ctx.fill();
    }
    const damp=ctx.createLinearGradient(0,baseline+unit*.76,0,baseline+unit*1.58);
    damp.addColorStop(0,'#86aa9500');damp.addColorStop(.72,'#78a79b39');damp.addColorStop(1,'#87b1a26d');
    rect(0,baseline+unit*.7,width,unit,damp);
    ctx.restore();
    for(let i=0;i<3;i++){
      const gap=(i*4.8+2.6+Math.sin(t*1.13+i*1.11)*2.1)*unit/46;
      const tip=project(-14.07,0,-.53),left=project(-12.62,0,5.61),p1=project(-8.9,0,7.22),p2=project(.8,0,8.2),right=project(8.7,0,-.8),turn=project(7.5,0,6.6);
      ctx.setLineDash([31+i*5,10+i*7,6,13]);ctx.lineDashOffset=-t*(7+i*2);
      ctx.strokeStyle=night>.5?'#cdddeb6b':i===0?'#fff3d4b8':'#e6f4ce79';
      ctx.lineWidth=i===0?1.55:1;
      ctx.beginPath();ctx.moveTo(tip.x-gap*.33,tip.y+gap*.15);
      ctx.bezierCurveTo(tip.x-8*unit/46-gap*.43,tip.y+19*unit/46+gap*.3,
        left.x-38*unit/46-gap*.56,left.y-15*unit/46+gap*.86,left.x-gap*.34,left.y+gap);
      ctx.bezierCurveTo(left.x+19*unit/46,left.y+gap+11*unit/46,p1.x-58*unit/46,p1.y+gap,p1.x,p1.y+gap);
      ctx.bezierCurveTo(p2.x-150*unit/46,p2.y+gap,p2.x+96*unit/46,p2.y+gap,turn.x+gap*.35,turn.y+gap);
      ctx.bezierCurveTo(turn.x+20*unit/46+gap*.5,turn.y-10+gap,right.x+37*unit/46+gap*.5,right.y+21+gap*.25,right.x,right.y+gap*.14);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }
  function tree(x,z,s,t){
    at(x,z,()=>local(0,0,s,()=>{
      const shade=ctx.createRadialGradient(0,0,1,0,0,32);
      shade.addColorStop(0,'#35483775');shade.addColorStop(1,'#35483700');
      oval(0,1,34,8,shade);
      if(ready(treeImage)){
        const w=151,h=w*treeImage.height/treeImage.width;
        ctx.save();
        ctx.beginPath();ctx.rect(-w*.8,-h-15,w*1.6,h+15);ctx.clip();
        ctx.scale(x>-5?-1:1,1);
        ctx.rotate(.012*Math.sin(t*.92+x));
        ctx.drawImage(treeImage,-w*.5,-h+18,w,h);
        ctx.restore();
        for(let i=0;i<10;i++){
          const x=-19+i*4.1,y=(i%3)*1.45-1;
          ctx.save();ctx.translate(x,y);ctx.rotate(.12*Math.sin(t*1.16+i));
          stroke('M -1 1 Q -5 -5 -4 -9 Q -1 -6 0 -2 Q 3 -8 6 -10 Q 5 -4 2 1 Z',i%3?'#7b9257':'#9aab70');
          ctx.restore();
        }
        return;
      }
      stroke('M -14 0 Q -6 -37 -11 -74 L -34 -112 L -40 -141 L -30 -137 L -22 -114 L -5 -99 L -11 -142 L -5 -162 L 3 -156 L 4 -124 L 15 -117 L 46 -151 L 51 -144 L 37 -118 L 14 -92 Q 5 -51 11 -3 L 22 1 L 7 3 L -4 -4 Z','#756657','#4e5343',1.8);
      stroke('M -5 -7 Q 0 -48 -4 -80 Q -1 -107 -7 -132 M 18 -101 L 32 -119 M -9 -96 L -23 -111',null,'#b29568',2.2);
      ctx.save();ctx.translate(-2,-134);ctx.rotate(.032*Math.sin(t*1.07+x));
      const greens=['#385b4d','#4d7155','#587d54','#759361','#8e9c65','#a5ab70'];
      for(let i=0;i<17;i++){
        const a=i*2.39,r=20+i%6*7;
        leafy(Math.cos(a)*r*1.24,Math.sin(a)*r*.69,1.5+(.7*Math.sin(i+3)),greens,i);
      }
      for(let i=0;i<34;i++){
        const a=i*2.39,r=10+i%6*9;
        oval(Math.cos(a)*r*1.19,Math.sin(a)*r*.65-10,3.5+i%4*1.2,1.7+i%3,greens[2+i%4],a);
      }
      ctx.restore();
    }));
  }
  // Hand-painted terracotta flower pots placed at the foot of the cottage.
  function potArt(x,y,s,kind,t){
    const palettes=[
      {hi:'#ecb188',mid:'#ce8961',lo:'#a16044',shade:'#8e543daa',ink:'#6a3d2b',ring:'#94563c',lite:'#f8d0aa',moss:'#7c8f59'},
      {hi:'#f8eed7',mid:'#e4cfa5',lo:'#bfa67d',shade:'#a88f67aa',ink:'#7b6548',ring:'#b0976f',lite:'#fff9e8',moss:'#8a9867'},
      {hi:'#e9aa80',mid:'#c9815a',lo:'#98593e',shade:'#894e36aa',ink:'#653a29',ring:'#92543a',lite:'#f7c39c',moss:'#7c8f59'}
    ];
    const p=palettes[kind%3];
    local(x,y,s,()=>{
      oval(0,23.2,11.6,2.9,'#22342d55');
      // lush leaves rising behind the rim
      for(const [a,len,col] of [[-1.2,19,'#4f7450'],[-.62,24,'#5d8459'],[-.05,22,'#4c7454'],[.52,23,'#62885c'],[1.08,18,'#567c55']]){
        const tx=Math.sin(a)*len*.55,ty=-Math.cos(a)*len*.9-3;
        stroke(`M ${Math.sin(a)*2.8} -4 Q ${tx*.35-1} ${ty*.55} ${tx} ${ty}`,null,col,1.15);
        oval(tx*.86,ty*.84,3.8,1.8,col,a*.6,'#3b5c44');
        oval(tx*.86-.5,ty*.84-.4,1.7,.5,'#b6d09a66',a*.6);
      }
      // thrown clay body with a soft side gradient and a grounded foot
      const body=ctx.createLinearGradient(-12,0,12,0);
      body.addColorStop(0,p.hi);body.addColorStop(.38,p.mid);body.addColorStop(1,p.lo);
      stroke('M -10.9 -2.2 C -10.6 6 -9.4 14 -8.5 19.2 Q -8.2 22.8 -4.9 22.9 L 4.9 22.9 Q 8.2 22.8 8.5 19.2 C 9.4 14 10.6 6 10.9 -2.2 Z',body,p.ink,1);
      stroke('M 5.4 -2 C 5 6 4.4 13 3.9 22.4 Q 7.3 22 7.9 19 C 8.8 13 9.8 5 10.2 -2 Z',p.shade);
      // subtle potter's throwing lines, softened into the clay
      for(const [ry,rw] of [[4.4,10],[8.6,9.6],[12.8,9.2],[17,8.6]]){
        stroke(`M ${-rw} ${ry} Q 0 ${ry+1.5} ${rw} ${ry}`,null,p.ring+'4d',.5);
        stroke(`M ${-rw+1.4} ${ry+1} Q 0 ${ry+2.4} ${rw-1.4} ${ry+1}`,null,p.lite+'59',.4);
      }
      // mottled hand-thrown clay texture
      oval(-4.8,7,2.8,2.2,'#6b3b2726',.3);
      oval(3.2,13.6,2.2,1.6,'#6b3b2722',-.2);
      oval(-2.6,18.2,2,1.2,'#fff2dc26',.1);
      oval(4.6,8.4,1.3,2.8,'#fff2dc30',.12);
      oval(-5.6,13.2,1.4,2.2,'#6b3b2722',.15);
      // soft light reflection on the shoulder
      stroke('M -7.9 .6 Q -8.4 9 -6.8 18',null,p.lite+'cc',1.1);
      stroke('M -3.4 4.6 Q -3.9 9 -2.8 13',null,p.lite+'66',.5);
      // mineral speckles, a hairline crack and chipped spots
      for(const [dx,dy,dr] of [[-4.4,8,.6],[2.6,13.2,.55],[-1.2,17.8,.5],[4.2,4.8,.42],[-.8,10.4,.36]]) oval(dx,dy,dr,dr*.85,p.ring+'99');
      stroke('M 3.9 9.2 L 2.9 11.6 L 4 12.8 L 3.2 15.8 M 2.9 11.6 L 4.1 11.9',null,p.ink+'99',.5);
      // foot ring shading
      stroke('M -6.4 21.3 Q 0 23.3 6.4 21.3',null,p.ink+'77',.75);
      // moss, algae and damp weathering near the base
      oval(-5.8,21.1,3.2,1.2,p.moss+'cc',.18);
      oval(-6.5,20,1.9,.8,'#98a46ccc',.1);
      oval(4.4,22,2.2,.85,p.moss+'bb',-.1);
      // shaded band under the rolled lip
      stroke('M -10.4 1.1 Q 0 2.8 10.4 1.1',null,'#57332355',1.5);
      // rolled terracotta rim lip
      const rg=ctx.createLinearGradient(-13,0,13,0);
      rg.addColorStop(0,p.hi);rg.addColorStop(.42,p.lite);rg.addColorStop(.72,p.mid);rg.addColorStop(1,p.lo);
      stroke('M -13 -5.9 Q -14 -.2 -10.2 -.2 L 10.2 -.2 Q 14 -.2 13 -5.9 Q 0 -7.3 -13 -5.9 Z',rg,p.ink,1.05);
      stroke('M -11.9 -5.5 Q 0 -6.7 11.9 -5.5',null,p.lite,.85);
      stroke('M -10.4 -.9 Q 0 .6 10.4 -.9',null,'#5a352477',.7);
      stroke('M 10.8 -5.3 L 11 -1.7',null,p.ring,.65);
      stroke('M -4.2 -6.2 L -3.4 -5.4 M 6.2 -5.6 L 7 -5',null,p.ink,.5);
      // dark soil with small crumbs
      oval(0,-5.8,10.8,2.2,'#3f2d23',0,p.ink);
      oval(0,-6,9.6,1.7,'#5a4031');
      for(const [sx,sy] of [[-6,-6],[-2.4,-5.5],[2,-6.1],[5.4,-5.7],[7,-6.2]]) oval(sx,sy,.62,.36,'#7d5c42',.2);
      // leafy mound spilling over the rim
      for(const [lx,ly,la,len,col] of [[-8.6,-6.4,-1,5.6,'#6f9459'],[-6,-7,-.6,6.4,'#5d8550'],[-3.2,-7.2,-.3,5.8,'#7aa063'],[0,-7.3,0,6.2,'#5d8550'],[3.2,-7.2,.3,5.8,'#7aa063'],[6.2,-7,.6,6.4,'#5d8550'],[8.8,-6.4,1,5.6,'#6f9459']]){
        const dx=Math.sin(la)*len,dy=-Math.cos(la)*len,tx=lx+dx,ty=ly+dy;
        const cx=lx+dx*.42-1,cy=ly+dy*.55;
        const leaf=`M ${lx} ${ly} Q ${cx} ${cy} ${tx} ${ty} Q ${lx+dx*.55+2.2} ${ly+dy*.4} ${lx} ${ly} Z`;
        stroke(leaf,col,'#41613f',.55);
        stroke(`M ${lx} ${ly} Q ${lx+dx*.5} ${ly+dy*.62} ${tx} ${ty}`,null,'#b9d29b88',.45);
      }
      // trailing ivy spilling over the rim
      stroke('M -11.8 -4.4 Q -16.2 -1.6 -17 4.6 Q -13.4 1.8 -10.2 -1.6 Z','#7c9a68','#4e6f4a',.6);
      stroke('M -8.8 -3.8 Q -12.2 1.6 -11.4 8.4 Q -8 3.4 -6.6 -1.6 Z','#92ad7a','#587a52',.55);
      stroke('M -6.4 1.8 Q -8.4 4.6 -8 7.4 Q -6 5.2 -5.4 2.6 Z','#6b8d5b','#4a6c48',.5);
      stroke('M 11.6 -4.2 Q 15.8 -1.4 16.6 4.2 Q 13.2 1.6 10.2 -1.6 Z','#7c9a68','#4e6f4a',.6);
      stroke('M 8.8 -3.8 Q 11.6 1.4 10.6 7.2 Q 7.8 3 6.6 -1.6 Z','#8fa97a','#587a52',.55);
      // blossoms & stems
      if(kind%3===0){
        flower(-6.4,-7,.64,1,t+.4);
        flower(-2.4,-7.3,.76,1,t+1.3);
        flower(2.4,-7.2,.66,1,t+2.2);
        flower(6.4,-6.9,.56,2,t+2.8);
        flower(-9.4,-6.6,.52,2,t+1.8);
      }else if(kind%3===1){
        flower(-6.2,-7,.62,2,t+.2);
        flower(-1,-7.5,.74,2,t+1.1);
        flower(4.4,-7.3,.68,3,t+1.8);
        flower(8.4,-6.9,.52,2,t+2.6);
        flower(-9.4,-6.6,.48,4,t+2);
      }else{
        flower(-6.2,-7.2,.68,0,t+.5);
        flower(-1,-7.6,.78,4,t+1.4);
        flower(4.8,-7.3,.64,0,t+2.1);
        flower(8.8,-6.9,.52,4,t+2.8);
        oval(-12.6,4.2,2.1,1.8,'#f0bcc8',-.2,'#b0808a');
        oval(-12.6,4.2,.8,.75,'#f7e3b0',0);
        oval(-4.6,6.6,1.8,1.6,'#f4d0d6',.1,'#b58a92');
        oval(-4.6,6.6,.68,.62,'#f7e3b0',0);
      }
    });
  }
  function cottageArt(t,night){
    at(entrance.x,-2.31,()=>local(0,0,1.46,()=>{
      if(ready(cottage)){
        const w=317,h=w*cottage.height/cottage.width;
        ctx.drawImage(cottage,-w*.5,-h+13,w,h);
      }else{
        stroke('M -125 -13 L -128 -142 L 121 -145 L 126 -15 Z','#d6ae90','#725e51',2);
        stroke('M -144 -136 Q -100 -153 -71 -200 Q -8 -205 52 -206 L 131 -147 Q 147 -144 154 -136 Q 69 -135 -31 -140 Z','#678777','#45695e',2.2);
        stroke('M -140 -137 Q -3 -145 145 -136 M -105 -158 Q -8 -160 126 -149 M -90 -180 Q -8 -178 104 -166 M -76 -198 Q -8 -194 79 -188',null,'#94a68c',3.3);
        rect(55,-219,20,50,'#ac806c');rect(52,-221,26,6,'#946d60');
        for(const x of [-111,105]){
          rect(x,-132,8,117,'#b1876b');
          for(let j=0;j<7;j++)rect(x+14,-53+j*5.2,61,1,'#b78d6a');
        }
        stroke('M -20 -10 L -22 -105 Q 5 -109 24 -104 L 25 -11 Z','#8b9b80','#776b54',2.4);
        rect(-14,-91,28,34,'#c7dbc5');rect(-2,-91,3,35,'#ebd9b7');rect(-14,-76,28,2,'#ebd9b7');oval(16,-43,2.5,2.5,'#ebca84');
        for(const x of [-91,51]){
          rect(x,-108,42,45,'#ead8b4');rect(x+3,-106,36,39,night>.25?'#ecc283':'#a3bca9');
          rect(x+19,-106,2,41,'#e5d7b4');rect(x+3,-91,36,2,'#e5d7b4');
          rect(x-3,-65,48,5,'#9b795f');
          for(let j=0;j<6;j++)flower(x+j*7,-66,.47,j%5,t+j);
        }
        for(let i=0;i<4;i++)rect(-31-i*3,-16+i*4,66+i*6,4,['#ba9174','#bb9a7d'][i%2]);
      }
      // Three handmade flowering pots along the foot of the cottage
      potArt(-112,-4.4,1.02,0,t);
      potArt(108,-5.4,1,1,t+.6);
      potArt(94.5,2.4,.94,2,t+1.1);
      if(night>.15){
        ctx.globalAlpha=night;
        for(const x of [-35,36]){
          const glow=ctx.createRadialGradient(x,-54,2,x,-54,28);
          glow.addColorStop(0,'#ffe9bda0');glow.addColorStop(1,'#ffe9bd00');oval(x,-54,28,28,glow);
          oval(x,-54,3.5,4.4,'#ffe0a2');
        }
        ctx.globalAlpha=1;
      }
    }));
  }
  function plotArt(p,t){
    at(p.x,p.z,()=>{
      // soft shadow on the grass
      oval(0,3,40,5,'#2c2a2040',.03);
      // raised bed timber frame: back rim, plank front and corner posts
      const wood=ctx.createLinearGradient(0,-16,0,3);
      wood.addColorStop(0,'#c6a27b');wood.addColorStop(.45,'#b28a65');wood.addColorStop(1,'#8a6549');
      stroke('M -34 -16 L 29 -15 L 36 -7 L 32 2 L -35 2 L -39 -7 Z',wood,'#5c4332',1.25);
      // back rim highlight
      stroke('M -33.2 -15.4 L 28.4 -14.4',null,'#e7c69a99',.8);
      // soil inside the bed with damp centre and crumbs
      const soil=ctx.createLinearGradient(0,-15,0,-5);
      soil.addColorStop(0,'#4a3325');soil.addColorStop(1,'#6b4d37');
      stroke('M -31 -12.2 L 26 -11.2 L 30 -7 L -34 -7 Z',soil,'#3f2d21',.8);
      for(let j=0;j<12;j++)oval(-29+j*5.2,-9.6+Math.sin(j*2.7)*1.12,.95,.43,j%2?'#8f6c4e':'#4d3a2c',.2);
      for(const [sx,sy] of [[-24,-8.4],[-12,-10.4],[2,-8.8],[14,-10],[22,-8.2]]) oval(sx,sy,.55,.3,'#9b7a58',.1);
      // front face planks with a seam, grain, nail heads and worn edges
      const face=ctx.createLinearGradient(0,-7,0,2);
      face.addColorStop(0,'#b8916b');face.addColorStop(.55,'#a67f5d');face.addColorStop(1,'#8b674b');
      stroke('M -34.4 -6.8 L 33.8 -6.8 L 32 2 L -35 2 Z',face,'#5c4332',.9);
      stroke('M -35.8 -2.6 L 33 -2.6',null,'#4c362899',1.15);
      stroke('M -35.2 -1.7 L 32.4 -1.7',null,'#d9b48766',.65);
      for(const gy of [-4.6,-.6]){
        stroke(`M -31 ${gy} Q -16 ${gy-.9} -2 ${gy-.2} T 28 ${gy-.5}`,null,'#6f513b66',.55);
        stroke(`M -28 ${gy+.9} Q -10 ${gy+.2} 8 ${gy+.7} T 27 ${gy+.4}`,null,'#e2bf9166',.5);
      }
      // corner posts standing proud of the boards
      stroke('M -39 -7 L -35.2 -7 L -31.6 2 L -35.2 2 Z','#957053','#563e2f',.85);
      stroke('M 32.4 -7 L 36.4 -7 L 32.2 2 L 28.4 2 Z','#8c684d','#563e2f',.85);
      stroke('M -37.8 -6.4 L -34.2 -6.4 M 33.8 -6.4 L 35.8 -6.4',null,'#dcb98d88',.7);
      for(const [nx,ny] of [[-25,-4.5],[-8,-4.5],[10,-4.5],[25,-4.5],[-25,.2],[-8,.2],[10,.2],[25,.2]]){
        oval(nx,ny,.82,.62,'#3d3028',.1);oval(nx-.2,ny-.2,.32,.22,'#d7b58a99');
      }
      // moss & damp at the base corners
      oval(-33.6,1.4,3.6,1.3,'#7a915ecc',.12);
      oval(30.8,1.5,3.2,1.2,'#6f8757b8',-.1);
      oval(-28.6,.4,1.8,.7,'#95a56fb0',.06);
      // front lip highlight
      stroke('M -38.4 -6.5 L 35 -6.5',null,'#edd0a688',.75);
      if(!p.stage)return;
      const tone=['#b76571','#bd9770','#d27662','#e4bc6c','#74966c','#dd9868'][p.kind];
      for(let j=0;j<3;j++){
        ctx.save();ctx.translate((j-1)*15,-8);ctx.rotate(.087*Math.sin(t*1.45+j+p.x)+p.plant.rotation.z);
        const h=[0,12,19,29,35][p.stage]*(p.kind===3?1.31:p.kind===4?.65:1);
        ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-3,-h*.55,1,-h);
        ctx.strokeStyle='#5e8059';ctx.lineWidth=1.6;ctx.stroke();
        for(let k=0;k<p.stage+1;k++){
          const sign=k%2?-1:1,leafY=-5-h*.67*(k/(p.stage+1)),l=5.1+h*.17;
          ctx.save();ctx.translate(-.4,leafY);ctx.scale(sign,1);
          stroke(`M 0 0 Q ${l*.43} ${-l*.67} ${l} ${-l*.58} Q ${l*.88} ${-l*.10} ${l*.58} .15 Q ${l*.28} 2.1 0 0 Z`,k%2?'#8b9b64':'#699059','#57764d',.56);
          stroke(`M .4 -.08 Q ${l*.54} ${-l*.26} ${l*.87} ${-l*.5}`,null,'#afba78',.52);
          ctx.restore();
        }
        if(p.stage===3)for(let k=0;k<5;k++)oval(1+Math.cos(k*1.26)*3,-h+Math.sin(k*1.26)*2,2.25,1.9,'#f4d6ab');
        if(p.stage===4){
          if(p.kind===4){
            oval(2,-4,9,6,tone,0,'#496e55');
            for(let k=-1;k<=1;k++)oval(2+k*3.1,-4,1.1,4.5,'#a5ad6c',.23);
          }else if(p.kind===3){
            oval(3,-h*.69,4.3,9,tone,.14);
            for(let k=0;k<4;k++)oval(4,-h*.79+k*3,1.35,1.35,'#f8d68e');
          }else if(p.kind===1)oval(6,-2,7,3.5,tone,.1,'#8e745a');
          else if(p.kind===5){
            stroke('M -1 -8 Q 7 -10 8 -6 L 3 2 Z',tone,'#ae7757');
            oval(4,-10,2,4.5,'#80a06a',.6);
          }else{
            const y=-h*.58,fruit=ctx.createRadialGradient(3.7,y-1.6,.6,5,y,6);
            fruit.addColorStop(0,'#e8ad93');fruit.addColorStop(.51,tone);fruit.addColorStop(1,'#a8615c');
            if(p.kind===0){
              stroke(`M .5 ${y-3.1} Q 3.2 ${y-6.1} 6.7 ${y-4.9} Q 10.1 ${y-3.7} 10.1 ${y-.7}
                Q 9.5 ${y+2.7} 6.2 ${y+5.8} Q 4.7 ${y+7.5} 2.7 ${y+5.4} Q -.5 ${y+1.6} .5 ${y-3.1} Z`,fruit,'#a7655d',.62);
              for(let s=0;s<7;s++)oval(2.5+(s%3)*2.1,y-2.2+Math.floor(s/3)*2.55,.47,.74,'#e9c391',-.23);
            }else oval(5,y,5.7,5.06,fruit,.24,'#a7655d');
            stroke(`M 1.4 ${y-4.2} Q 3.6 ${y-5.8} 5 ${y-4.4} Q 6.8 ${y-6.8} 8.2 ${y-5.25} L 6 ${y-3.5} L 4.4 ${y-4} L 3.3 ${y-3.2} Z`,'#658254');
          }
        }
        ctx.restore();
      }
    });
  }
  function pierArt(t=0){
    at(9.9,-.68,()=>{
      // weathered pilings under the front edge
      for(const x of [-86,-52,-15,26,62,95,118]){
        stroke(`M ${x-2.4} 0 L ${x-1.2} 11 Q ${x+2} 14 ${x+5.4} 11 L ${x+6} 0 Z`,'#5c4738','#3c2f26',.8);
        stroke(`M ${x+.2} 2 Q ${x+1} 7 ${x+.8} 11`,null,'#8d7157',.65);
      }
      // water shadow and damp under the deck
      oval(14,7,124,8,'#21475a33');
      // front fascia beam
      stroke('M -94 -2 Q 6 -10 125 -4 L 125 2 Q 8 -2 -93 5 Z','#7a5c46','#4b372b',1.1);
      stroke('M -91 .4 Q 6 -7 122 -1.4',null,'#b08c67',.7);
      for(const x of [-66,-22,24,70]){
        oval(x,-1.4,.9,.9,'#40332b');
        oval(x-.25,-1.7,.35,.3,'#c9a57d',0);
      }
      // deck boards with gaps, grain, knots, nails and worn sheen
      const back=x=>-20-2.1*((x+92)/210)-6.8*Math.sin(Math.PI*clamp((x+92)/210,0,1));
      const front=x=>2-3.6*((x+92)/210)+1.1*Math.sin(Math.PI*clamp((x+92)/210,0,1));
      const tones=['#b38c68','#a8805f','#bd9772','#9f7858','#ab8463','#c29c77','#a27b5a','#b68f6b'];
      const planks=16,left=-93,right=121,stepW=(right-left)/planks;
      for(let i=0;i<planks;i++){
        const x0=left+i*stepW,x1=x0+stepW,xm=(x0+x1)/2,gap=.55;
        const wob=Math.sin(i*2.37+1.1)*.55,tl=x0+gap,tr=x1-gap;
        const p=new Path2D();
        p.moveTo(tl,back(tl)+wob);p.lineTo(tr,back(tr)+wob);
        p.lineTo(tr,front(tr)+wob*.4);p.lineTo(tl,front(tl)+wob*.4);p.closePath();
        const tone=tones[(i*3+Math.floor(Math.abs(Math.sin(i*5.1))*2))%tones.length];
        ctx.fillStyle=tone;ctx.fill(p);
        const pg=ctx.createLinearGradient(0,back(xm)-2,0,front(xm)+4);
        pg.addColorStop(0,'#3a281c26');pg.addColorStop(.35,'#fff1d233');pg.addColorStop(.75,'#00000000');pg.addColorStop(1,'#2b1d1440');
        ctx.fillStyle=pg;ctx.fill(p);
        ctx.strokeStyle='#4a3428';ctx.lineWidth=1.15;ctx.lineJoin='round';ctx.stroke(p);
        // dark gap and a thin lit lip beside it
        stroke(`M ${x1} ${back(x1)+wob} L ${x1} ${front(x1)+wob*.4}`,null,'#3d2b21',1.5);
        stroke(`M ${x1-1.2} ${back(x1)+3} L ${x1-1.2} ${front(x1)-2}`,null,'#e4c19855',.7);
        // wood grain following the board
        for(const [dx,alpha] of [[-3.4,.38],[.4,.3],[3.2,.34]]){
          const gx=xm+dx+Math.sin(i*1.7+dx)*.8;
          stroke(`M ${gx} ${back(gx)+3+wob} Q ${gx+Math.sin(i+dx)*1.4} ${(back(gx)+front(gx))*.5+wob} ${gx-.4} ${front(gx)-2.4+wob*.4}`,null,alpha>.35?'#5e433088':'#efcf9f66',.55);
        }
        // occasional knot and split board
        if(i%4===1){
          const kx=xm+1.2,ky=(back(xm)+front(xm))*.5+2;
          oval(kx,ky,1.7,1.1,'#6b4c37',.2);
          oval(kx,ky,.9,.55,'#4c3527',.2);
          oval(kx-.3,ky-.3,.35,.22,'#c9a57d88',.2);
        }
        if(i===4||i===11)stroke(`M ${xm+1.5} ${back(xm)+2} L ${xm-.6} ${back(xm)+9} L ${xm+1.2} ${front(xm)-4}`,null,'#3a2a2155',.7);
        // paired nail heads at both ends
        for(const [nx,ny] of [[x0+3.2,back(x0+3.2)+wob+3.2],[x1-3.2,back(x1-3.2)+wob+3],[x0+3.4,front(x0+3.4)+wob*.4-3.2],[x1-3.4,front(x1-3.4)+wob*.4-3]]){
          oval(nx,ny,.95,.72,'#3f312a',.15);
          oval(nx-.28,ny-.24,.4,.28,'#d6b38a99');
        }
      }
      // moss, damp and a wet sheen on the boards
      oval(-84,-18.8,14,4.6,'#7c945f70',-.15);
      oval(-88,-17.4,8,2.6,'#93a87370',.1);
      oval(112,-19.6,9,3.2,'#758f605c',.2);
      oval(-30,-3.6,20,3,'#d9edf029',.02);
      // overhanging seaweed strands at the front edge
      for(const [sx,len] of [[-74,9],[-71,6],[97,8],[101,5]]){
        const sy=front(sx)+1.2;
        stroke(`M ${sx} ${sy} Q ${sx-2} ${sy+len*.5} ${sx+1.5} ${sy+len} Q ${sx+3} ${sy+len*.5} ${sx+2.4} ${sy}`,null,'#5d7d55cc',1.5);
      }
      // front edge highlight
      stroke('M -91 1.2 Q 6 -6.8 120 -1.6',null,'#e2be8f66',.9);
      // wooden mooring cleats on the deck
      for(const x of [-47,57]){
        const y=front(x)-5.5;
        oval(x+.8,y+2.4,4.6,1.5,'#2c1f1838');
        stroke(`M ${x-1.8} ${y+2} L ${x-1.2} ${y-6} L ${x+2.8} ${y-6} L ${x+3.2} ${y+2} Z`,'#8a6850','#4a3528',.9);
        oval(x+.8,y-6,3.6,1.7,'#c7a176',0,'#5d4533');
        stroke(`M ${x-4.6} ${y-3.2} Q ${x+.8} ${y-5.2} ${x+6.2} ${y-3.2}`,null,'#7a5b45',2.2);
        stroke(`M ${x-4.4} ${y-3.8} Q ${x+.8} ${y-5.7} ${x+6} ${y-3.8}`,null,'#d3ae83',.7);
      }
      // sturdy timber pilings with end-grain caps, rope wraps and moss
      for(const [x,rope] of [[-72,false],[-20,true],[32,true],[84,false],[112,false]]){
        oval(x+6,-10,7,12,'#2c1f1826',.18);
        const pg=ctx.createLinearGradient(x-2,0,x+10,0);
        pg.addColorStop(0,'#a7825f');pg.addColorStop(.45,'#8c694d');pg.addColorStop(1,'#624836');
        stroke(`M ${x} -35 L ${x+7.4} -35 L ${x+8.4} 16 Q ${x+3.6} 18.4 ${x-1.2} 16 Z`,pg,'#3f2e24',1.15);
        stroke(`M ${x+2} -32 Q ${x+1.2} -8 ${x+2.4} 14 M ${x+5} -31 Q ${x+5.8} -6 ${x+4.6} 15`,null,'#4d372a66',.6);
        stroke(`M ${x+3.2} -30 Q ${x+2.7} -10 ${x+3.6} 8`,null,'#d3ad8166',.55);
        oval(x+3.7,-35,6.2,2.9,'#d2ad80',0,'#5d4433');
        oval(x+3.7,-35,4.1,1.8,'rgba(0,0,0,0)',0,'#9a7858');
        oval(x+3.7,-35,2,.9,'rgba(0,0,0,0)',0,'#9a785866');
        if(rope){
          for(let r=0;r<4;r++){
            const ry=-22+r*3.1;
            stroke(`M ${x-1.8} ${ry} Q ${x+3.5} ${ry+2.4} ${x+9.2} ${ry}`,null,'#c9b186',2);
            stroke(`M ${x-1.8} ${ry-.9} Q ${x+3.5} ${ry+1.5} ${x+9.2} ${ry-.9}`,null,'#7d6649',.7);
          }
          stroke(`M ${x+8.6} -12 Q ${x+12} -3 ${x+9.4} 4`,null,'#b49c74',1.4);
          oval(x+9.2,5.2,2,2.4,'#c2aa80',0,'#6f5c46');
        }
        oval(x+1.6,14.2,4.2,1.7,'#7a915ecc',.15);
        oval(x+6.8,13.6,2.2,1.2,'#667e5399',.1);
        oval(x+3.4,17.6,8.4,2.6,'#2a4f6255');
      }
      // mooring post beside the boat with coiled rope
      const mx=131;
      oval(mx,3,8.4,2.6,'#284b5e55');
      stroke(`M ${mx-3.2} -31 L ${mx+3.6} -31 L ${mx+4.2} 2 Q ${mx} 4.4 ${mx-3.8} 2 Z`,'#8e6a4e','#433225',1.1);
      stroke(`M ${mx-1.4} -29 Q ${mx-1.9} -12 ${mx-1} 1 M ${mx+1.8} -29 Q ${mx+2.2} -10 ${mx+1.6} 1`,null,'#4e382a66',.6);
      oval(mx+.2,-31,5.2,2.5,'#d3ae82',0,'#5a4232');
      oval(mx+.2,-31,3.1,1.4,'rgba(0,0,0,0)',0,'#9b7a59');
      for(let r=0;r<3;r++){
        const ry=-20+r*3;
        stroke(`M ${mx-4.4} ${ry} Q ${mx} ${ry+2.2} ${mx+5.2} ${ry}`,null,'#c7ae84',1.9);
        stroke(`M ${mx-4.4} ${ry-.8} Q ${mx} ${ry+1.4} ${mx+5.2} ${ry-.8}`,null,'#7a6348',.65);
      }
      stroke(`M ${mx+4} -14 Q ${mx+13} -8 ${mx+10} 1 Q ${mx+8} 6 ${mx+5} 1`,null,'#b79f77',1.6);
      stroke(`M ${mx+4} -14 Q ${mx+13} -8 ${mx+10} 1 Q ${mx+8} 6 ${mx+5} 1`,null,'#6f5c4566',.5);
      stroke(`M ${mx-10} 4.4 Q ${mx} 6.6 ${mx+10} 4.4`,null,'#dff3ee44',.9);
    });
  }
  function boatArt(t){
    const pos=boat.position;
    at(pos.x,pos.z,()=>{
      ctx.save();ctx.rotate(boat.rotation.z);ctx.scale(1.2,1.14);
      // soft shadow, reflection and little ripples on the water
      oval(2,16,124,15,'#265e7a30');
      oval(2,10,112,11,'#1f506a26');
      for(let i=0;i<4;i++){
        const yy=25+i*3.8,w=72-i*12+Math.sin(t*1.9+i)*5;
        stroke(`M ${-w} ${yy} Q 0 ${yy+2.2} ${w} ${yy-.6}`,null,i%2?'#e7f6f440':'#285a7045',1);
      }
      // clinker-built hull: overlapping wooden strakes clipped to the silhouette
      const hullPath='M -113 -11 Q -97 14 -52 24 L 50 24 Q 95 14 112 -11 Q 97 -19 70 -22 L -70 -22 Q -98 -19 -113 -11 Z';
      const hull=new Path2D(hullPath);
      ctx.save();ctx.clip(hull);
      ctx.fillStyle='#7a583f';ctx.fill(hull);
      const W=122,seams=[[-20,-27],[-10.5,-19.5],[-4,-12.5],[2.5,-6],[9,.5],[15.5,7],[21.5,13.5],[28,20.5],[35,28]];
      const ctrl=s=>2*s[1]-s[0];
      const bandCols=['#b18a65','#a67f5d','#997254','#8c674b','#805c43','#74523b','#684834','#5d4030'];
      const bandPath=(a,b)=>{
        ctx.beginPath();
        ctx.moveTo(-W,a[0]);ctx.quadraticCurveTo(0,ctrl(a),W,a[0]);
        ctx.lineTo(W,b[0]);ctx.quadraticCurveTo(0,ctrl(b),-W,b[0]);ctx.closePath();
      };
      for(let i=0;i<seams.length-1;i++){
        bandPath(seams[i],seams[i+1]);
        ctx.fillStyle=bandCols[i%bandCols.length];ctx.fill();
      }
      const bandLine=(i,f)=>{
        const e=lerp(seams[i][0],seams[i+1][0],f),m=lerp(seams[i][1],seams[i+1][1],f);
        return `M ${-W} ${e} Q 0 ${2*m-e} ${W} ${e}`;
      };
      // faded sea-green sheer stripe on the upper strake
      stroke(bandLine(1,.5),null,'#5e9493b8',2.2);
      // grain along every strake
      for(let i=0;i<seams.length-1;i++){
        stroke(bandLine(i,.3),null,'#3a281e55',.55);
        stroke(bandLine(i,.72),null,'#e4c0934d',.5);
      }
      // scuffs and sun-bleached patches
      oval(-58,-5,16,2.2,'#d9b38230',-.16);
      oval(74,5,13,2,'#d9b38228',.14);
      oval(22,14,22,2.4,'#4a322630',.02);
      // dark lap seams with a lit edge and rows of clinch nails
      for(let i=1;i<seams.length-1;i++){
        const s=seams[i],c=ctrl(s);
        stroke(`M ${-W} ${s[0]} Q 0 ${c} ${W} ${s[0]}`,null,'#3c2a20',1.35);
        stroke(`M ${-W} ${s[0]+1.1} Q 0 ${c+1.1} ${W} ${s[0]+1.1}`,null,'#d9b38455',.65);
        for(let k=0;k<13;k++){
          const u=.07+k*.072,x=W*(2*u-1);
          const y=(1-u)*(1-u)*s[0]+2*(1-u)*u*c+u*u*s[0];
          oval(x,y,.8,.62,'#372920',.1);
          oval(x-.22,y-.2,.3,.2,'#d6b48988');
        }
      }
      // damp waterline stain and a green weed band near the keel
      stroke('M -86 20 Q 0 21 86 20',null,'#4d5a4b55',2.4);
      stroke('M -80 22.2 Q 0 23 80 22.2',null,'#9fb0a02e',1.1);
      ctx.restore();
      stroke(hullPath,null,'#3f2c22',1.9);
      // gunwale rim
      const rim='M -104 -10 Q -92 10 -48 16 L 48 16 Q 92 10 104 -10 Q 86 -16 68 -18 L -68 -18 Q -86 -16 -104 -10 Z';
      const rimGrad=ctx.createLinearGradient(0,-18,0,17);
      rimGrad.addColorStop(0,'#cfa67a');rimGrad.addColorStop(.5,'#e0ba8b');rimGrad.addColorStop(1,'#c3976c');
      stroke(rim,rimGrad,'#684b38',1.35);
      stroke('M -98 -8 Q -88 7 -48 12.6 L 48 12.6 Q 88 7 98 -8',null,'#f0d2a566',.65);
      stroke('M -90 -12 Q -80 -2 -52 2 M 52 2 Q 80 -2 90 -12',null,'#9a735055',.6);
      for(const jx of [-46,40]){
        stroke(`M ${jx} -17 L ${jx+1.5} 15`,null,'#7d5c4466',.9);
        oval(jx+2.4,-12,.7,.55,'#4a362b');
        oval(jx+3,-2,.7,.55,'#4a362b');
      }
      // inner floor boards
      const floor='M -82 -8 Q -40 4 0 5 Q 40 4 82 -8 L 74 -14 Q 34 -4 0 -3 Q -34 -4 -74 -14 Z';
      const fg=ctx.createLinearGradient(0,-14,0,6);
      fg.addColorStop(0,'#d2ab7d');fg.addColorStop(.5,'#dfbb8c');fg.addColorStop(1,'#c79d70');
      stroke(floor,fg,'#7a5a43',1.1);
      stroke('M -78 -11 Q -38 0 0 1 Q 38 0 78 -11',null,'#9c775566',.6);
      stroke('M -76 -9 Q -38 2 0 3 Q 38 2 76 -9',null,'#9c775555',.6);
      // coiled mooring rope on the floor near the bow
      for(let r=0;r<3;r++) oval(54+r*.6,-4.4+r*.5,6-r*1.2,2.4-r*.4,'rgba(0,0,0,0)',.08,'#9c815d');
      oval(54,-5,2.2,1.1,'#4a362b55',0);
      // thwarts with knees, nails and grain
      for(const sx of [-38,38]){
        oval(sx,2,27,3,'#5e412f33');
        stroke(`M ${sx-25} -5 L ${sx-22} 3 L ${sx-18} 3 L ${sx-19} -5 Z`,'#8a674c','#4f392b',.8);
        stroke(`M ${sx+25} -5 L ${sx+22} 3 L ${sx+18} 3 L ${sx+19} -5 Z`,'#8a674c','#4f392b',.8);
        const seat=`M ${sx-29} -15.5 Q ${sx} -18.5 ${sx+29} -15.5 L ${sx+27} -4.4 Q ${sx} -7.2 ${sx-27} -4.4 Z`;
        const sg=ctx.createLinearGradient(sx-28,0,sx+28,0);
        sg.addColorStop(0,'#b88d62');sg.addColorStop(.5,'#d3aa7b');sg.addColorStop(1,'#b3885f');
        stroke(seat,sg,'#6b4d39',1.1);
        for(const dx of [-9,9]){
          stroke(`M ${sx+dx-1} -16.8 Q ${sx+dx} -11 ${sx+dx+1.4} -5.4`,null,'#7f5e4766',.7);
          stroke(`M ${sx+dx+.6} -16.4 Q ${sx+dx+1.6} -11 ${sx+dx+3} -5.7`,null,'#eac89b55',.55);
        }
        stroke(`M ${sx-24} -12 Q ${sx-8} -14.5 ${sx+8} -13.2 T ${sx+24} -11.6`,null,'#8b664866',.55);
        stroke(`M ${sx-22} -8 Q ${sx-4} -10 ${sx+14} -8.4`,null,'#e8c79b4d',.55);
        for(const nx of [sx-23,sx+23]){
          oval(nx,-7,.8,.62,'#3e2f27',.1);oval(nx-.2,-7.2,.3,.2,'#d6b48988');
        }
      }
      // mast with step block, tapered pole and rope wraps
      stroke('M -6 -17 L 6 -17 L 5.2 -11 L -5.2 -11 Z','#6f533d','#433124',1);
      oval(0,-11.4,5.6,1.7,'#8f6d50',0,'#433124');
      const mg=ctx.createLinearGradient(-3,0,3,0);
      mg.addColorStop(0,'#c9a172');mg.addColorStop(.45,'#a47c58');mg.addColorStop(1,'#6d503b');
      stroke('M -2.9 -14 L -2.1 -95 L 2.1 -95 L 2.9 -14 Z',mg,'#432f23',1.1);
      stroke('M -1.3 -18 L -1 -92',null,'#ecd0a366',.6);
      stroke('M 1 -20 Q 1.5 -56 1.3 -92',null,'#4d372a66',.55);
      for(const [wy,ww] of [[-22,3.4],[-27,3],[-83,2.5],[-89,2.3]]){
        stroke(`M ${-ww} ${wy} Q 0 ${wy+1.6} ${ww} ${wy}`,null,'#c8ae83',1.9);
        stroke(`M ${-ww} ${wy-.8} Q 0 ${wy+.8} ${ww} ${wy-.8}`,null,'#806a4e',.65);
      }
      oval(0,-95.5,2.8,2.6,'#c8a172',0,'#4a3527');
      oval(-.7,-96.2,1,.9,'#efd3a8aa');
      // canvas sails with seams, stitching and a neat patch
      const mainG=ctx.createLinearGradient(4,-88,58,-40);
      mainG.addColorStop(0,'#fbf3e4');mainG.addColorStop(.55,'#f2e6d0');mainG.addColorStop(1,'#d9c8ac');
      stroke('M 4 -88 Q 46 -76 60 -46 Q 40 -52 4 -35 Z',mainG,'#b8a58a',1.25);
      stroke('M 5 -78 Q 24 -80 40 -66 M 5 -66 Q 28 -69 50 -57 M 5 -54 Q 24 -56 46 -52',null,'#c3b19588',.65);
      ctx.save();ctx.setLineDash([2.2,2]);
      stroke('M 8 -38 Q 32 -46 56 -46',null,'#b39d8199',.7);
      ctx.restore();
      stroke('M 4 -40 L 12 -42 L 4 -35 Z','#e3cfad','#b29c80',.7);
      ctx.save();ctx.translate(28,-58);ctx.rotate(-.28);
      stroke('M -5 -4 L 6 -5 L 7 5 L -4 6 Z','#e6d2b1','#b29c80',.8);
      for(const [a,b,c,d] of [[-6,-3,-3,-3],[-6,0,-3,0],[2,-5,2,-2],[5,1,5,4]]) stroke(`M ${a} ${b} L ${c} ${d}`,null,'#8d775e',.8);
      ctx.restore();
      const jibG=ctx.createLinearGradient(-4,-84,-56,-42);
      jibG.addColorStop(0,'#fff8ec');jibG.addColorStop(.55,'#f5ebd8');jibG.addColorStop(1,'#ddceb4');
      stroke('M -4 -84 Q -44 -70 -56 -44 Q -32 -50 -4 -36 Z',jibG,'#bfae93',1.25);
      stroke('M -5 -74 Q -22 -75 -36 -62 M -5 -62 Q -26 -64 -45 -53 M -5 -51 Q -20 -52 -40 -48',null,'#c8b79c88',.65);
      ctx.save();ctx.setLineDash([2.2,2]);
      stroke('M -8 -39 Q -30 -46 -52 -44',null,'#b8a38999',.7);
      ctx.restore();
      stroke('M -4 -41 L -12 -42 L -4 -36 Z','#e6d3b3','#b29c80',.7);
      // luff lashings around the mast
      for(const y of [-82,-72,-62,-52,-42]) stroke(`M -3.6 ${y} Q 0 ${y+1.4} 3.6 ${y}`,null,'#b79d77',1.1);
      // pennant
      const flagG=ctx.createLinearGradient(0,-94,28,-84);
      flagG.addColorStop(0,'#efb0a6');flagG.addColorStop(1,'#d98f88');
      stroke('M 0 -93 Q 10 -95 28 -86 Q 14 -84 0 -78 Z',flagG,'#a86b6b',1);
      stroke('M 2 -89 Q 12 -90 21 -86.4',null,'#f9d2c966',.6);
      // standing & running rigging
      stroke('M 1 -92 Q 52 -70 104 -12',null,'#a98d6b',1.15);
      stroke('M -1 -92 Q -52 -72 -104 -12',null,'#a98d6b',1.15);
      stroke('M 0 -86 Q 30 -64 56 -40',null,'#c2ad8c',1.05);
      stroke('M 0 -82 Q -28 -62 -52 -40',null,'#c2ad8c',1.05);
      stroke('M 0 -90 Q 26 -62 40 -28',null,'#cbb89799',.9);
      // bow rope and knot
      stroke('M 107 -8 Q 120 -12 127 -23',null,'#94795d',1.6);
      stroke('M 106 -7 Q 118 -10 124 -18',null,'#d3b78b66',.6);
      oval(127,-24,2.6,2.1,'#c5ab80',0,'#6c563f');
      // masthead lantern with a warm halo
      const glow=ctx.createRadialGradient(96,-36,1,96,-36,16);
      glow.addColorStop(0,'#ffe9a566');glow.addColorStop(1,'#ffe9a500');
      oval(96,-36,16,16,glow);
      stroke('M 96 -16 L 96 -33',null,'#6d5642',1.4);
      stroke('M 90 -39 L 96 -34 L 102 -39',null,'#6d5642',1.2);
      stroke('M 91 -37 L 102 -37 L 100 -29 Q 96 -27 92 -29 Z','#ffe6a6','#8a6a4d',1);
      oval(96,-33,2.6,3.4,'#fff6cf');
      oval(96,-33,1.1,2.2,'#fffdf0');
      stroke('M 91 -28 L 101 -28',null,'#7d6046',1.2);
      // rope-wrapped fenders hanging over the side
      for(const bx of [-105,105]){
        stroke(`M ${bx} -13 L ${bx} -4`,null,'#8a735a',1.1);
        const bg=ctx.createLinearGradient(bx-5,0,bx+5,0);
        bg.addColorStop(0,'#d9bf94');bg.addColorStop(.5,'#bda078');bg.addColorStop(1,'#8f7657');
        oval(bx,1,4.6,5.8,bg,0,'#6e5842');
        stroke(`M ${bx-4.2} -2 Q ${bx} 1 ${bx+4.2} -2 M ${bx-4.4} 2 Q ${bx} 5 ${bx+4.4} 2 M ${bx-3} 5 Q ${bx} 7 ${bx+3} 5`,null,'#7d6549aa',.7);
        oval(bx+1.2,3,1.6,2.6,'#6f594188',.2);
      }
      // little wake lines
      stroke(`M -126 ${10+Math.sin(t*2)*2} Q -108 ${6+Math.sin(t*2+.6)*2} -92 ${10+Math.sin(t*2+1.2)*2}`,null,'#eaf7fb99',1.4);
      stroke(`M 92 ${10+Math.sin(t*2+.4)*2} Q 110 ${14+Math.sin(t*2+1)*2} 128 ${10+Math.sin(t*2+1.5)*2}`,null,'#eaf7fb88',1.2);
      ctx.restore();
    },pos.y);
  }
  function roomBackdrop(){
    const a=project(-13.1,0,-4.6),b=project(13.1,0,5.6);
    if(ready(roomImage)){
      const base=.674;
      const imageWidth=unit*38;
      const imageHeight=imageWidth*roomImage.naturalHeight/roomImage.naturalWidth;
      ctx.drawImage(roomImage,project(0,0,0).x-imageWidth*.5,a.y-imageHeight*base,imageWidth,imageHeight);
      return;
    }
    const g=ctx.createLinearGradient(0,0,0,b.y);
    g.addColorStop(0,'#8b746e');g.addColorStop(.59,'#d0a68d');g.addColorStop(1,'#b99177');rect(0,0,width,height,g);
    rect(a.x,a.y,b.x-a.x,height-a.y,'#bb977b');
    for(let i=0;i<24;i++){
      const x=a.x+i*(b.x-a.x)/24;
      stroke(`M ${x} ${a.y} L ${x-12} ${height} M ${x+9} ${a.y+height*.09} L ${x+7} ${a.y+height*.16}`,null,i%2?'#94725d':'#d0ac8d',1);
    }
    for(let i=0;i<10;i++){
      const y=a.y-i*height*.045;
      stroke(`M ${a.x} ${y} Q ${width*.52} ${y-3} ${b.x} ${y+2}`,null,i%2?'#a5806c':'#dcb79c',1);
    }
    at(.45,-4.42,()=>{
      rect(-106,-154,212,117,'#b98b6f');rect(-97,-146,194,103,'#a7c7b5');
      oval(-35,-62,61,20,'#839b83');
      rect(-3,-146,5,103,'#dbbd9b');rect(-95,-94,190,4,'#ddbd9a');
      stroke('M -106 -152 L -62 -149 Q -68 -99 -98 -47 L -116 -46 Z M 106 -152 L 61 -149 Q 67 -97 99 -47 L 116 -46 Z','#efdbb9','#b99176',1.7);
      rect(-112,-43,224,5,'#997760');
    });
  }
  function roomSprite(index,w,h){
    const art=roomSprites[index];
    if(!ready(art))return false;
    oval(0,0,w*.45,4.5,'#49362e43');
    ctx.drawImage(art,-w*.5,-h+2,w,h);
    return true;
  }
  function room(night){
    roomBackdrop();
    if(night>.08)rect(0,0,width,height,'rgba(39,35,65,'+(night*.48)+')');
    at(roomLayout.sofa.x,1.22,()=>{
      const shadow=ctx.createRadialGradient(0,0,2,0,0,194);
      shadow.addColorStop(.64,'#452e2c32');shadow.addColorStop(1,'#452e2c00');
      oval(0,2,196,25,shadow);
      ctx.drawImage(rugArt,-187.5,-29.5,375,59);
    });
    at(roomLayout.sofa.x,roomLayout.sofa.z,()=>{
      if(roomSprite(0,375,225))return;
      ctx.scale(3,3);
      stroke('M -57 -6 L -60 -37 Q -52 -49 -43 -45 L -38 -62 Q 0 -69 35 -57 L 38 -44 Q 55 -51 59 -38 L 55 -7 Q 0 2 -57 -6 Z','#98aa91','#6f7a68',1.8);
      oval(-19,-34,18,14,'#dab0a6',-.25,'#a68482');oval(20,-31,17,13,'#c7be9a',.27,'#939379');
      stroke('M -51 -17 Q 0 -9 51 -19',null,'#b7bda0',2);
    });
    at(roomLayout.tree.x,roomLayout.tree.z,()=>{
      if(roomSprite(1,73,113))return;
      rect(-28,-7,57,8,'#a47d61');rect(-5,-91,10,87,'#b7936d');
      for(let i=0;i<14;i++)rect(-5,-13-i*4.9,10,1.2,'#dec1a1');
      oval(0,-88,28,7,'#a9a284',0,'#847861');
      oval(13,-63,23,6,'#a9a284',0,'#847861');
      stroke('M -15 -92 Q -18 -101 -11 -105 L 12 -105 L 18 -94 Z','#d6b5a0','#94735e');
      stroke('M 17 -61 Q 21 -49 22 -41',null,'#d1ae90',1);oval(22,-40,4,4,'#c78390');
    });
    at(roomLayout.litter.x,roomLayout.litter.z,()=>{
      if(roomSprite(3,76,71))return;
      stroke('M -34 -27 Q -31 -60 -5 -64 Q 19 -67 34 -43 L 37 -5 Q 7 4 -34 -4 Z','#ba9d87','#846c5f',1.5);
      stroke('M -15 -6 L -16 -25 Q -13 -44 2 -45 Q 16 -41 17 -27 L 17 -5 Z','#6c5956','#917668',1.4);
      oval(0,-7,13,3,'#aa9787');
    });
    at(roomLayout.cabinet.x,roomLayout.cabinet.z,()=>{
      const illustrated=roomSprite(2,118,126);
      if(!illustrated){
        rect(-67,-52,135,9,'#9e7a65');rect(-58,-43,7,43,'#8f7060');rect(57,-43,7,43,'#8f7060');
        stroke('M -43 -52 L -43 -74 Q -27 -80 -7 -74 L -7 -52 Z','#b78278','#725f54',1.3);
        for(let i=0;i<5;i++)rect(-39,-70+i*2.9,13,1.1,'#795d58');
        oval(-15,-64,3,3,'#e5c4a0');
        stroke('M 40 -53 L 40 -90',null,'#986f5c',2);
        stroke('M 25 -84 L 29 -105 L 50 -105 L 56 -84 Z',lampLight.visible?'#f6d395':'#c8a188','#af886b',1.1);
      }
      oval(illustrated?-12:-11,illustrated?-89:-72,1.9,1.9,radioLed.material.color.value);
      if(lampLight.visible){
        const x=illustrated?30:40,y=illustrated?-110:-89;
        const glow=ctx.createRadialGradient(x,y,5,x,y,52);
        glow.addColorStop(0,night>.2?'#ffecb898':'#ffecb845');glow.addColorStop(1,'#ffecb800');oval(x,y,52,52,glow);
      }
    });
    roomLayout.beds.forEach(({x,z},i)=>at(x,z,()=>{
      if(roomSprite(4+i,177,96))return;
      oval(0,-12,78,33,i?'#b4b99a':'#c59b9c',0,'#866c66');
      oval(0,-18,60,21,'#dcc5a6',0,'#ad8a80');
      for(let j=0;j<9;j++)oval(-60+j*15,4+Math.sin(j*.38)*9,3,2,'#e4c2b0');
    }));
    for(const [kind,bowl] of [[0,roomLayout.food],[1,roomLayout.water]]){
      at(bowl.x,bowl.z,()=>paint.bowl(kind,food.visible?food.scale.x:0,food.meal));
    }
  }
  function catLayers(inside,t){
    const parent=inside?indoor:outdoor;
    const ordered=cats.filter(c=>c.root.parent===parent||c.root.parent===boat).sort((a,b)=>a.root.position.z-b.root.position.z);
    if(zoomMode===2&&ordered.length>1&&ordered[0]===activeActor?.cat)ordered.push(ordered.shift());
    for(const c of ordered){
      if(!c.root.visible)continue;
      const pos=c.root.position,onBoat=c.root.parent===boat;
      const actor=c===activeActor?.cat?activeActor:{gait:c.gait||0,act:c.action,speed:c.speed};
      if(Math.abs(Math.sin(c.root.rotation.y))>.20)c.facing=Math.sign(Math.sin(c.root.rotation.y));
      const x=pos.x+(onBoat?boat.position.x:0),z=pos.z+(onBoat?boat.position.z:0);
      if(c.dropped.g.visible&&c.dropped.g.parent===parent){
        const bag=c.dropped.g.position;
        at(bag.x,bag.z,()=>paint.backpack(0,-5,.82,c.i?'#94a98b':'#c48f8f',true));
      }
      const floor=onBoat?boat.position.y:0;
      const lift=pos.y+(onBoat?boat.position.y:0);
      const catPoint=project(x,lift,z),s=unit/46;
      const plot=actor.act?.type==='water'?actor.act.plot:null;
      const target=plot?project(plot.x,.20,plot.z):null;
      const stream=target?{x:(target.x-catPoint.x)/s,y:(target.y-catPoint.y)/s}:null;
      const tree=actor.act?.type==='scratch'?actor.act.tree:null;
      const trunk=tree?project(tree.x,1.08,tree.z):null;
      const scratch=trunk?{x:(trunk.x-catPoint.x)/s,y:(trunk.y-catPoint.y)/s}:null;
      at(x,z,()=>oval(0,1,31,4,'#302c3655'),floor);
      at(x,z,()=>{
        if(!onBoat&&activeActor?.cat===c&&zoomMode===2)oval(0,2,19,2.7,'#eee0ad75');
        paint.cat(c,actor,t,stream,scratch);
      },lift);
    }
  }
  // ---- Small water splashes when a cat walks along the water's edge ----
  const splashShore=shore.map(([x,z])=>({x,z}));
  function pointInShore(x,z){
    let hit=false;
    for(let i=0,j=splashShore.length-1;i<splashShore.length;j=i++){
      const a=splashShore[i],b=splashShore[j];
      if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;
    }
    return hit;
  }
  // Only the visible waterfront edges of the island (front beach and both flanks).
  const splashEdges=[];
  for(let i=0;i<splashShore.length;i++){
    const a=splashShore[i],b=splashShore[(i+1)%splashShore.length];
    if(Math.min(a.z,b.z)<-.4)continue;
    const dx=b.x-a.x,dz=b.z-a.z,len=Math.hypot(dx,dz);
    if(len<.01)continue;
    let nx=dz/len,nz=-dx/len;
    if(pointInShore((a.x+b.x)/2+nx*.2,(a.z+b.z)/2+nz*.2)){nx=-nx;nz=-nz;}
    splashEdges.push({ax:a.x,az:a.z,bx:b.x,bz:b.z,nx,nz,tx:dx/len,tz:dz/len,len});
  }
  function nearestSplashEdge(x,z){
    let best=null,bd=Infinity;
    for(const e of splashEdges){
      const dx=e.bx-e.ax,dz=e.bz-e.az;
      const u=clamp(((x-e.ax)*dx+(z-e.az)*dz)/(e.len*e.len),0,1);
      const px=e.ax+dx*u,pz=e.az+dz*u,d=Math.hypot(x-px,z-pz);
      if(d<bd){bd=d;best={d,px,pz,nx:e.nx,nz:e.nz,tx:e.tx,tz:e.tz};}
    }
    return best;
  }
  const splashes=[],ripples=[];
  const splashState=[{wasNear:false,emit:0,idle:0},{wasNear:false,emit:0,idle:0}];
  let lastSplashT=0;
  function addSplashDroplet(px,pz,nx,nz,tx,tz,power){
    const along=(Math.random()-.5)*.38,out=.05+Math.random()*.17;
    const vOut=(.1+Math.random()*.34)*power,vSide=(Math.random()-.5)*.85*power;
    splashes.push({x:px+tx*along+nx*out,z:pz+tz*along+nz*out,y:.012,
      vx:nx*vOut+tx*vSide,vz:(nz*vOut+tz*vSide)*1.5,vy:(.82+Math.random()*.78)*power,
      size:.7+Math.random()*1.15,age:0,life:.42+Math.random()*.3});
  }
  function addRipple(px,pz,nx,nz,tx,tz,strength=1){
    const along=(Math.random()-.5)*.34,out=.08+Math.random()*.14;
    ripples.push({x:px+tx*along+nx*out,z:pz+tz*along+nz*out,age:0,
      life:.62+Math.random()*.32,r0:2.4*strength,r1:(9.5+Math.random()*5)*strength});
  }
  function updateWaterSplashes(dt,night){
    for(const c of cats){
      const i=c.i,st=splashState[i];
      const onBoat=c.root.parent===boat||!c.root.visible;
      const x=c.root.position.x,z=c.root.position.z;
      const near=onBoat?null:nearestSplashEdge(x,z);
      const isNear=!!near&&near.d<.5;
      const speed=c.speed||0,moving=speed>.15;
      if(isNear){
        if(!st.wasNear){
          addRipple(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.9);
          for(let k=0;k<3;k++)addSplashDroplet(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.85);
        }
        if(moving){
          st.emit-=dt;
          while(st.emit<=0){
            addSplashDroplet(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.8+Math.min(1,speed/5)*.35);
            if(Math.random()<.4)addRipple(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.8);
            st.emit+=(speed>3.5?.042:.07)*(.7+Math.random()*.7);
          }
          if(speed>4.5&&Math.random()<.5)addSplashDroplet(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,1);
          st.idle=0;
        }else{
          st.emit=0;st.idle+=dt;
          if(st.idle>1.35){st.idle=0;addRipple(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.7);if(Math.random()<.5)addSplashDroplet(near.px,near.pz,near.nx,near.nz,near.tx,near.tz,.5);}
        }
      }else{st.emit=0;st.idle=0;}
      st.wasNear=isNear;
    }
    for(let i=splashes.length-1;i>=0;i--){
      const p=splashes[i];p.age+=dt;
      p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;p.vy-=7.2*dt;
      if(p.age>=p.life||p.y<-.03)splashes.splice(i,1);
    }
    for(let i=ripples.length-1;i>=0;i--){const r=ripples[i];r.age+=dt;if(r.age>=r.life)ripples.splice(i,1);}
    const s=Math.max(.62,unit/46);
    for(const r of ripples){
      const q=r.age/r.life,rad=(r.r0+(r.r1-r.r0)*q)*s,p=project(r.x,0,r.z);
      if(p.x<-40||p.x>width+40)continue;
      ctx.save();
      ctx.globalAlpha=(1-q)*(1-q)*(night>.5?.55:.82);
      ctx.strokeStyle=night>.5?'#cfe3ee':'#f4fdfa';
      ctx.lineWidth=Math.max(.8,1.15*s*(1-q*.4));
      ctx.beginPath();ctx.ellipse(p.x,p.y,rad,rad*.42,0,0,Math.PI*2);ctx.stroke();
      if(q<.55){
        ctx.globalAlpha*=.55;
        ctx.beginPath();ctx.ellipse(p.x,p.y,rad*.55,rad*.23,0,0,Math.PI*2);ctx.stroke();
      }
      ctx.restore();
    }
    for(const p of splashes){
      const q=p.age/p.life,fade=1-q*q,pr=project(p.x,p.y,p.z);
      if(pr.x<-20||pr.x>width+20)continue;
      const rx=(1.15+p.size*1.05)*s,ry=rx*(1.25+.35*(1-q));
      ctx.save();
      ctx.globalAlpha=Math.max(0,fade)*(night>.5?.72:.94);
      ctx.fillStyle=night>.5?'#d7e9f4':'#f6fdff';
      ctx.beginPath();ctx.ellipse(pr.x,pr.y,rx,ry,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle=night>.5?'#9fc7dc':'#bfe8ea';
      ctx.globalAlpha*=.55;
      ctx.beginPath();ctx.ellipse(pr.x+rx*.25,pr.y+ry*.28,rx*.62,ry*.58,0,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }
  }
  function environment(t,h,inside){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const night=sky(t,h);
    if(inside){
      splashes.length=0;ripples.length=0;
      for(const st of splashState){st.wasNear=false;st.emit=0;st.idle=0;}
      lastSplashT=t;room(night);
    }else{
      waterSurface(t,night);
      land(t,night);
      tree(-11.5,-4.2,1.43,t);tree(-10.1,-5.0,1.11,t);tree(-3.28,-4.95,1.20,t);tree(4.5,-3.6,1.25,t);
      cottageArt(t,night);
      const path=project(-2.28,0,-2.62),pathEnd=project(5.83,0,-2.62);
      ctx.save();
      ctx.strokeStyle='#c2b582a3';ctx.lineWidth=unit*.22;ctx.lineCap='round';
      ctx.beginPath();ctx.moveTo(path.x,path.y);
      ctx.bezierCurveTo(path.x+unit*2,path.y-unit*.15,pathEnd.x-unit*1.25,pathEnd.y+unit*.13,pathEnd.x,pathEnd.y);ctx.stroke();
      ctx.restore();
      for(const p of plots)plotArt(p,t);
      at(-2.31,-4.7,()=>stroke('M 0 4 L 0 -35 Q 14 -40 32 -35 L 31 -21 L 0 -22', '#d2ad8b','#826f5c',1.3));
      at(3.1,-3.6,()=>{if(can.visible)paint.wateringCan(0,0,.82);});
      for(const a of treasures)if(a.g.visible)at(a.x,a.z,()=>paint.shell(0,0,a.kind===1?.92:1,a.kind));
      pierArt(t);if(boat.visible)boatArt(t);
      const sdt=clamp(t-lastSplashT,0,.05);lastSplashT=t;updateWaterSplashes(sdt,night);
      if(night){
        rect(0,baseline-unit*4,width,height,'rgba(22,39,64,'+(night*.35)+')');
        for(let i=0;i<18;i++){
          const a=i*2.393,x=-3+Math.sin(a)*5+Math.sin(t*.49+i)*.44;
          at(x,Math.cos(a)*2,()=>{ctx.globalAlpha=night*(.25+.75*Math.sin(t*.96+i)**2);oval(0,0,2,2,'#f8e6a3');ctx.globalAlpha=1;},.25+(i%6)*.18);
        }
      }
    }
    catLayers(inside,t);
    if(!inside&&night>.2)rect(0,0,width,height,'rgba(31,46,74,'+(night*.14)+')');
  }
  return {renderer:{domElement:canvas},outdoor,indoor,cats,boat,selection,plots,treasures,obstacles,shore,entrance,can,food,roomLayout,lampLight,radioLed,
    ground,project,cameraView,environment,meadowHeight:()=>0,screenDirection:(x,z)=>{const m=Math.hypot(x,z)||1;return {x:x/m,z:z/m};},
    grow(p,stage,kind){p.stage=stage;p.kind=kind;},
    accessory(slot,id){slot.id=id;},
    zoom(){zoomMode=(zoomMode+1)%3;if(zoomMode)overview=false;return zoomMode;},
    side(){overview=!overview;zoomMode=0;return overview;},
    isPortrait(){return zoomMode===2;}
  };
};
