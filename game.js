/* Simulation and controls. The game runs entirely in this browser tab. */
(() => {
  const $=id=>document.getElementById(id);
  const names=['Hilu','Hipsu'];
  const cropNames=['Mansikka','Peruna','Tomaatti','Maissi','Vesimeloni','Porkkana'];
  const cropIcons=['🍓','🥔','🍅','🌽','🍉','🥕'];
  const finds=['Kampasimpukan kuori','Helmi','Meritähti','Lila simpukankuori','Merilasin pala'];
  const findIcons=['🐚','⚪','⭐','🐚','💎'];
  const styles=['Helmikaulakoru','Pikkukruunu','Tiara','Kaularusetti','Kukkaseppele','Simpukkakruunu','Hiuspinni'];
  const styleIcons=['◌','♛','♕','🎀','🌸','🐚','✿'];
  let world;
  try {world=createWorld($('scene'));} catch(error){
    $('scene').innerHTML='<div class="load-error">Selaimesi ei pystynyt avaamaan 2D-pelialuetta. Kokeile avata peli Chromessa, Edgessä tai Firefoxissa.</div>';
    console.error(error);return;
  }
  let saved={};
  try {saved=JSON.parse(localStorage.getItem('shellbay-v1'))||{};} catch {}
  let day=saved.day||1,hour=saved.hour??8,active=0,inside=false,panel='explore',sound=false,radioOn=false,track=-1;
  let boatDay=saved.boatDay||0,deadline=0,ride=0,aboard=[],asleep=false,noticeTimer=0,seedChoice=0,selectedItem=null,frameTime=0;
  let lampOn=saved.lampOn??true;
  const crafted=saved.crafted||[false,false];
  const plots=world.plots.map((_,i)=>saved.plots?.[i]||{kind:i,stage:i===0?4:i===1?2:0,wet:i===1?29:0,progress:0});
  const inventory=world.cats.map((_,i)=>saved.inventory?.[i]||{finds:[0,0,0,0,0],crops:[0,0,0,0,0,0],style:null});
  world.treasures.forEach((t,i)=>{t.picked=saved.picked?.[i]||0;t.g.visible=t.picked!==day;});
  const actors=world.cats.map((cat,i)=>({cat,i,x:i?-2.15:-.1,z:i?2.06:2.5,yaw:.24,path:[],at:null,act:null,
    gait:0,speed:0,idle:0,bag:false,nextVoice:Infinity,lastVoice:-1}));
  const keys=new Set();
  const audio=$('radio-audio');
  const catVoice=$('cat-voice');
  const catCalls=[
    ['hilu-aantely-1.wav','hilu-aantely-2.wav'],
    ['hipsu-aantely-1.wav','hipsu-aantely-2.wav']
  ];
  const tracks=[
    '73b3dea56af111fb7809ac45bb7f89b3.mp4',
    'd326ca1c0ec2b7789733a61fe6cba63f.mp4',
    'f819cc427daa910def429d13d4a49ee2.mp4'
  ];
  let ctx,breeze,stepTime=0,nextBird=0;
  let voicedActor=null,nextVoiceGap=0;
  const markers=new Map();
  function save(){
    try{localStorage.setItem('shellbay-v1',JSON.stringify({day,hour,boatDay,plots,inventory,crafted,lampOn,picked:world.treasures.map(t=>t.picked||0)}));}catch{}
  }
  function message(text){
    $('toast').textContent=text;$('toast').hidden=false;
    clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>$('toast').hidden=true,3300);
  }
  function tone(f,d=.15,v=.028,type='sine',end=f){
    if(!sound||!ctx)return;
    const o=ctx.createOscillator(),g=ctx.createGain(),now=ctx.currentTime;
    o.type=type;o.frequency.setValueAtTime(f,now);o.frequency.exponentialRampToValueAtTime(end,now+d);
    g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(v,now+.03);
    g.gain.exponentialRampToValueAtTime(.0001,now+d);o.connect(g).connect(ctx.destination);o.start();o.stop(now+d);
  }
  function noise(d=.18,gain=.09,frequency=410){
    if(!sound||!ctx)return;
    const b=ctx.createBuffer(1,Math.floor(ctx.sampleRate*d),ctx.sampleRate),data=b.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    const s=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),now=ctx.currentTime;
    s.buffer=b;f.type='lowpass';f.frequency.value=frequency;
    g.gain.setValueAtTime(gain,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);
    s.connect(f).connect(g).connect(ctx.destination);s.start();
  }
  function soundToggle(){
    sound=!sound;
    if(sound){
      for(const a of actors)a.nextVoice=frameTime+4+a.i*4+Math.random()*5;
    }else stopVoice();
    if(sound&&!ctx){
      const AudioContext=window.AudioContext||window.webkitAudioContext;
      if(AudioContext){
        ctx=new AudioContext();
        const b=ctx.createBuffer(1,ctx.sampleRate*5,ctx.sampleRate),data=b.getChannelData(0);
        let last=0;
        for(let i=0;i<data.length;i++){last=(last+Math.random()*.04-.02)/1.019;data[i]=last;}
        const s=ctx.createBufferSource();s.buffer=b;s.loop=true;
        const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=520;
        breeze=ctx.createGain();breeze.gain.value=0;
        s.connect(f).connect(breeze).connect(ctx.destination);s.start();
      }
    }
    if(sound&&ctx)ctx.resume().catch(()=>{});
    audio.muted=!sound;
    $('sound').classList.toggle('active',sound);
    $('sound').title=$('sound').ariaLabel=sound?'Mykistä äänet':'Laita äänet päälle';
  }
  function stopVoice(){
    catVoice.pause();
    voicedActor=null;
  }
  function canVoice(a){
    return sound&&!document.hidden&&!asleep&&a.cat.root.visible&&
      !['sleep','wake','litter','water','lift','eat','drink'].includes(a.act?.type);
  }
  function updateCatVoices(t){
    if(voicedActor){
      if(!canVoice(voicedActor)||catVoice.ended)stopVoice();
      else return;
    }
    if(!sound||document.hidden||asleep||t<nextVoiceGap||$('dialog').open)return;
    const a=actors.find(a=>t>=a.nextVoice&&canVoice(a)&&world.project(a.x,.65,a.z).visible);
    if(!a)return;
    const calls=catCalls[a.i];
    a.lastVoice=a.lastVoice<0?Math.floor(Math.random()*calls.length):(a.lastVoice+1)%calls.length;
    a.nextVoice=t+23+Math.random()*22;
    nextVoiceGap=t+6.5;
    catVoice.src=calls[a.lastVoice];
    catVoice.volume=radioOn?.61:inside?.48:.40;
    voicedActor=a;
    catVoice.play().catch(()=>{if(voicedActor===a)stopVoice();});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopVoice();});
  catVoice.addEventListener('ended',stopVoice);
  function openDialog(html){
    $('dialog-content').innerHTML=html;
    if(!$('dialog').open)$('dialog').showModal();
  }
  function help(){
    openDialog('<h2>Näin pelaat Simpukkalahdella</h2><p>Valitse Hilu tai Hipsu. Liiku klikkaamalla tai napauttamalla maata. Näppäimistöllä voit käyttää WASD- tai nuolinäppäimiä. Juokse pitämällä vaihtonäppäintä pohjassa.</p><p>Valitse esine, niin kissa kävelee sen luo. Rannalla voit poimia aarteen suoraan hiekalta. Näppäimistöllä voit poimia lähimmän aarteen painamalla E-näppäintä, kun pelialue on valittuna.</p><p>Päiväkirjasta löydät paikat, repun ja asusteet. Kastele taimet ja anna niiden kasvaa. Vene saapuu joka pelipäivä kello 9 ja odottaa 30 sekuntia.</p><p>Ota äänet käyttöön painamalla ♬. Käynnistä tai sammuta musiikki valitsemalla mökin radio. Puutarha, löydöt, asusteet ja pelipäivä tallentuvat tähän selaimeen.</p>');
  }
  function blocked(x,z){
    if(inside){
      if(x< -13.1||x>13.12||z< -4.45||z>5.56)return true;
    }else{
      const pier=x>=7.8&&x<11.94&&Math.abs(z+.68)<.67;
      let inShore=false;
      for(let i=0,j=world.shore.length-1;i<world.shore.length;j=i++){
        const [ax,az]=world.shore[i],[bx,bz]=world.shore[j];
        if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inShore=!inShore;
      }
      if(!pier&&!inShore)return true;
    }
    return world.obstacles[inside?'inside':'outside'].some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
  }
  function clearLine(x,z,tx,tz){
    const steps=Math.ceil(Math.hypot(tx-x,tz-z)/.22);
    for(let i=1;i<=steps;i++)if(blocked(x+(tx-x)*i/steps,z+(tz-z)*i/steps))return false;
    return true;
  }
  function route(actor,tx,tz){
    if(!blocked(tx,tz)&&clearLine(actor.x,actor.z,tx,tz))return [[tx,tz]];
    const unit=.4,key=(x,z)=>x+','+z;
    const sx=Math.round(actor.x/unit),sz=Math.round(actor.z/unit);
    const queue=[[sx,sz,null]],seen=new Set([key(sx,sz)]);
    let closest=queue[0],distance=Infinity;
    for(let i=0;i<queue.length;i++){
      const n=queue[i],[x,z]=n,d=Math.hypot(x*unit-tx,z*unit-tz);
      if(d<distance){distance=d;closest=n;}
      if(d<.58&&clearLine(x*unit,z*unit,tx,tz)){closest=n;break;}
      for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const nx=x+a,nz=z+b,k=key(nx,nz);
        if(seen.has(k)||blocked(nx*unit,nz*unit))continue;
        seen.add(k);queue.push([nx,nz,n]);
      }
    }
    const cells=[];
    for(let n=closest;n?.[2];n=n[2])cells.unshift([n[0]*unit,n[1]*unit]);
    if(clearLine(closest[0]*unit,closest[1]*unit,tx,tz))cells.push([tx,tz]);
    const path=[];let x=actor.x,z=actor.z;
    while(cells.length){
      let end=cells.length-1;
      while(end>0&&!clearLine(x,z,...cells[end]))end--;
      [x,z]=cells[end];path.push([x,z]);cells.splice(0,end+1);
    }
    if(!path.length && !blocked(tx,tz)) return [[tx,tz]];
    return path;
  }
  function parentFor(a,parent){
    parent.add(a.cat.root,a.cat.dropped.g);
  }
  function place(newInside){
    stopVoice();
    inside=newInside;
    for(const a of actors){
      parentFor(a,inside?world.indoor:world.outdoor);
      a.path=[];a.at=null;a.act=null;a.cat.root.visible=true;closeBag(a);
      a.x=inside?-.80+a.i*1.58:world.entrance.x+a.i*1.52;
      a.z=inside?4.7-a.i*.36:world.entrance.z+.3+a.i*.45;
      a.yaw=inside?Math.PI:.2;
    }
    renderMarkers();
    $('location').textContent=inside?'Mökki':'Simpukkalahti';
    $('home').innerHTML=inside?'&#8592; &nbsp; Palaa rannalle':'&#127968; &nbsp; Mene mökkiin';
    renderPanel();
  }
  function busy(){return asleep||aboard.length>0;}
  function start(a,type,duration,onEnd,extra={}){
    a.act={type,duration,elapsed:0,onEnd,...extra};
    if(voicedActor===a&&!canVoice(a))stopVoice();
    a.speed=0;
    setStatus(type,a);
  }
  function cancel(a){
    a.path=[];a.at=null;a.running=false;
    if(a.act?.type==='water'||a.act?.type==='lift')a.cat.carry.visible=false;
    if(a.act?.type==='litter')a.cat.root.visible=true;
    a.act=null;
    closeBag(a);
  }
  function go(x,z,onArrival=null,a=actors[active]){
    if(busy())return;
    if(a.act?.type==='sleep')return;
    cancel(a);
    a.path=route(a,x,z);
    a.at=onArrival?()=>{if(Math.hypot(a.x-x,a.z-z)<.7)onArrival(a);else message('Sinne ei pääse tassutellen.');}:null;
    if(a.path.length)setStatus(onArrival?'approach':'walk',a);
  }
  function face(a,x,z){a.yaw=Math.atan2(x-a.x,z-a.z);}
  function setStatus(label,a=actors[active]){
    if(a.i!==active)return;
    const nice={eat:'syö',drink:'juo',litter:'käy hiekkalaatikolla',scratch:'teroittaa kynsiään',plant:'kylvää siemeniä',water:'kastelee kasvimaata',harvest:'korjaa satoa',sleep:'nukahtaa',pickup:'poimii aarteen',lift:'nostaa kastelukannun',open:'avaa repun',close:'sulkee repun',rest:'lepää',sit:'istuu',groom:'pesee turkkiaan',stretch:'venyttelee',wake:'herää',inspect:'katselee ympärilleen',walk:'kävelee',run:'juoksee',approach:'on matkalla',ride:'nauttii veneretkestä',pack:'tutkii reppuaan'};
    $('status').innerHTML='<i></i> '+names[a.i]+' '+(nice[label]||'tutkii ympäristöä');
  }
  const home=()=>{
    if(inside) go(0,4.35,()=>place(false));
    else go(world.entrance.x,world.entrance.z,()=>place(true));
  };
  const pad=world.roomLayout.beds.map(({x,z})=>[x,z]);
  function sleep(a){
    const [x,z]=pad[a.i];
    go(x,z+1.24,cat=>{
      face(cat,x,z);
      start(cat,'sleep',hour>=19||hour<5?2.55:9,()=>{
        if(hour>=19||hour<5)nextMorning(cat);
        else{message(names[cat.i]+' otti pienet päiväunet.');start(cat,'wake',1);}
      },{bed:{x,z}});
    },a);
  }
  function refreshBeach(){
    world.treasures.forEach(t=>{if(t.picked<day)t.g.visible=true;});
    renderMarkers();
  }
  function nextMorning(a){
    asleep=true;
    stopVoice();
    start(a,'rest',12);
    $('fade').style.transitionDuration='6s';
    $('fade').style.opacity=1;
    setTimeout(()=>{
      if(hour>=12)day++;
      hour=7;growBy(34);deadline=0;refreshBeach();updateClock();save();
      $('fade').style.transitionDuration='2.6s';$('fade').style.opacity=0;
      start(a,'wake',2.45);
      setTimeout(()=>{asleep=false;message('Hyvää huomenta, '+names[a.i]+'!');},2500);
    },6200);
  }
  const furniture=Object.fromEntries(Object.entries(world.roomLayout).filter(([,item])=>item.label));
  function interact(type){
    const f=furniture[type];
    if(type==='radio'){
      toggleRadio();
      go(...f.go,a=>{face(a,f.x,f.z);start(a,'inspect',.85);});
      return;
    }
    go(...f.go,a=>{
      face(a,f.x,f.z);
      if(type==='food'){
        if(!world.food.visible){
          world.food.visible=true;world.food.scale.setScalar(1);world.food.position.y=0;
          world.food.meal=(world.food.meal+1)%3;message('Kuppi täytetty.');
        }
        start(a,'eat',4.1,()=>{world.food.visible=false;message(names[a.i]+' söi kupin tyhjäksi.');},{food:true});
      }else if(type==='water'){
        start(a,'drink',3.3,()=>message(names[a.i]+' joi vettä.'));
      }else if(type==='tree'){
        start(a,'scratch',4,()=>message('Olipa mukava venytellä ja raapia.'),{tree:f});
      }else if(type==='litter'){
        start(a,'litter',3.9,()=>{a.cat.root.visible=true;a.z=f.go[1];noise(.75,.16,460);},
          {entrance:f.go[1],rear:f.z});
      }else if(type==='lamp'){
        start(a,'inspect',.65,()=>{
          lampOn=!lampOn;world.lampLight.visible=lampOn;message(lampOn?'Lamppu sytytetty.':'Lamppu sammutettu.');save();
        });
      }else start(a,'sit',8);
    });
  }
  function updateRadio(){world.radioLed.material.color.set(radioOn?'#8fdb9d':'#52423b');}
  let radioRequest=0;
  function playRadioTrack(request){
    track=(track+1)%tracks.length;
    audio.src=tracks[track];
    audio.play().catch(()=>{
      if(request!==radioRequest)return;
      radioOn=false;updateRadio();message('Kappaleen toistaminen ei onnistunut.');
    });
  }
  function toggleRadio(){
    const request=++radioRequest;
    radioOn=!radioOn;
    updateRadio();
    if(!radioOn){audio.pause();message('Radio sammutettu.');return;}
    if(!sound)soundToggle();
    playRadioTrack(request);
    message('Radio soi.');
  }
  audio.addEventListener('ended',()=>{if(radioOn)playRadioTrack(radioRequest);});
  function updatePlot(i){world.grow(world.plots[i],plots[i].stage,plots[i].kind);}
  function growBy(dt){
    plots.forEach((p,i)=>{
      if(!p.wet||!p.stage||p.stage===4)return;
      const wasWatered=p.wet>8;
      p.progress+=Math.min(p.wet,dt);p.wet=Math.max(0,p.wet-dt);
      if(wasWatered&&p.wet<=8)renderMarkers();
      if(p.progress>=10){
        p.progress-=10;p.stage++;updatePlot(i);renderMarkers();save();
      }
    });
  }
  function visitPlot(i){
    const plot=world.plots[i],p=plots[i];
    const [px,pz]=plot.approach;
    if(p.stage===4){
      go(px,pz,a=>{
        face(a,plot.x,plot.z);
        start(a,'harvest',1.8,()=>{
          p.stage=0;p.wet=0;p.progress=0;
          inventory[a.i].crops[p.kind]++;
          updatePlot(i);renderMarkers();renderPanel();save();
          message(cropIcons[p.kind]+' '+cropNames[p.kind]+' sujahti reppuun.');
          tone(540,.35,.035,'sine',820);
        },{kind:p.kind});
      });
    }else if(p.stage){
      if(p.wet>8){message(cropNames[p.kind]+' kasvaa vielä. Palaa hetken kuluttua.');return;}
      go(3.1,-2.86,a=>{
        face(a,3.1,-3.6);
        start(a,'lift',1,()=>{
          go(px,pz,cat=>{
            face(cat,plot.x,plot.z);
            start(cat,'water',3.3,()=>{
              world.can.visible=true;cat.cat.carry.visible=false;p.wet=36;
              plot.plant.rotation.z=0;renderMarkers();message('Taimet kasteltu.');save();
            },{plot});
          });
          world.can.visible=false;a.cat.carry.visible=true;
        });
      });
    }else{
      const k=seedChoice;
      go(px,pz,a=>{
        face(a,plot.x,plot.z);
        start(a,'plant',1.6,()=>{
          if(p.stage)return;
          p.kind=k;p.stage=1;p.progress=0;updatePlot(i);renderMarkers();save();
          message('Siemenet kylvetty. Kastele taimet valitsemalla viljelyruutu.');
        });
      });
    }
  }
  function collect(t){
    if(!t.g.visible||inside)return;
    const z=t.z-.67;
    go(t.x,z,a=>{
      if(!t.g.visible)return;
      face(a,t.x,t.z);
      start(a,'pickup',1.25,()=>{
        if(!t.g.visible)return;
        t.g.visible=false;t.picked=day;inventory[a.i].finds[t.kind]++;
        save();renderPanel();renderMarkers();message('Löysit aarteen! '+findIcons[t.kind]+' '+finds[t.kind]);
        tone(610,.28,.036,'sine',890);
      });
    });
  }
  function closeBag(a){
    a.bag=false;
    a.cat.carry.visible=false;world.can.visible=true;
  }
  function bag(a=actors[active]){
    if(busy())return;
    if(a.bag){
      a.bag=false;start(a,'close',.95,()=>{closeBag(a);renderPanel();});renderPanel();return;
    }
    cancel(a);
    panel='bag';selectedItem=null;
    const g=a.cat.dropped.g;
    g.position.set(a.x+Math.sin(a.yaw)*.79,.16,a.z+Math.cos(a.yaw)*.79);
    g.rotation.y=a.yaw;
    start(a,'open',1.18,()=>{a.bag=true;renderPanel();setStatus('pack',a);});
    noise(.24,.09,1400);renderPanel();
  }
  function board(){
    if(inside){message('Veneeseen noustaan rannalta.');return;}
    if(deadline<=performance.now()){message('Vene saapuu joka päivä kello 9.');return;}
    if(aboard.length||ride>0)return;
    actors.forEach(cat=>{
      cancel(cat);
      const dockX=11.58-cat.i*.22,dockZ=-.72+cat.i*.16;
      go(dockX,dockZ,c=>{
        if(deadline<=performance.now()){message('Vene ehti jo lähteä.');return;}
        if(aboard.includes(c.i))return;
        face(c,13,-.68);
        start(c,'board',.9,()=>{
          if(aboard.includes(c.i))return;
          aboard.push(c.i);
          world.boat.add(c.cat.root);
          const slot=aboard.length-1;
          c.cat.root.position.set(slot===0?-1.04:1.04,-.045,slot===0?-.18:.16);
          c.yaw=.35;c.path=[];c.at=null;
          if(aboard.length===1){
            setStatus('ride',c);renderMarkers();tone(292,.48,.035,'sine',240);
            message(names[c.i]+' nousi veneeseen. Toinenkin kissa hyppää kyytiin.');
          }
          if(aboard.length>=actors.length){
            deadline=0;ride=.001;
            renderMarkers();message('Molemmat kissat ovat veneessä!');
          }
        },{board:true});
      },cat);
      cat.running=true;
    });
  }
  function advanceRide(dt){
    if(!aboard.length||ride<=0)return;
    ride+=dt;
    const f=Math.min(1,ride/24),p=f*Math.PI*2;
    world.boat.position.x=12.4+(1-Math.cos(p))*2.3;
    world.boat.position.z=-.68+Math.sin(p)*2.0;
    world.boat.rotation.y=.2*Math.sin(p);
    if(f<1)return;
    aboard.forEach((idx,i)=>{
      const a=actors[idx];
      parentFor(a,world.outdoor);
      a.x=11.35-i*.55;a.z=-.68+(i?-.25:.25);a.yaw=-Math.PI/2;
      a.path=[];a.at=null;a.act=null;a.cat.root.visible=true;
      setStatus('',a);
    });
    aboard.length=0;ride=0;
    world.boat.position.x=12.4;world.boat.position.z=-.68;world.boat.rotation.y=0;
    renderMarkers();message('Takaisin Simpukkalahdella.');
  }
  function applyStyle(i,id){
    inventory[i].style=id;world.accessory(actors[i].cat.accessorySlot,id);save();renderPanel();
  }
  function craft(id){
    const inv=inventory[active],needs=id===0?[0,2,0,0,0]:[1,1,0,1,0],slot=id===0?0:5;
    const ingredientForms=['kampasimpukan kuori','helmi','meritähti','lila simpukankuori','merilasin pala'];
    const text=needs.flatMap((n,i)=>n?[n+' '+(i===1&&n>1?'helmeä':ingredientForms[i])]:[]).join(' + ');
    const canCraft=needs.every((n,i)=>inv.finds[i]>=n);
    const previous=inv.style;
    world.accessory(actors[active].cat.accessorySlot,slot);
    const preview=active;
    openDialog('<h2>'+styleIcons[slot]+' '+styles[slot]+'</h2><p>Katso, miltä asuste näyttää pelialueella.</p><p>'+text+'</p><button class="action" id="make" '+(canCraft?'':'disabled')+'>Tee ja pue</button>');
    let complete=false;
    $('dialog').addEventListener('close',()=>{if(!complete)world.accessory(actors[preview].cat.accessorySlot,previous);},{once:true});
    $('make').onclick=()=>{
      if(!needs.every((n,i)=>inv.finds[i]>=n))return;
      needs.forEach((n,i)=>inv.finds[i]-=n);
      complete=true;crafted[id]=true;applyStyle(preview,slot);$('dialog').close();
      tone(780,.32,.034,'sine',1050);message('Asuste on valmis.');
    };
  }
  function renderCats(){
    $('cats').innerHTML=names.map((n,i)=>'<button class="cat-option '+(i===active?'chosen':'')+'" data-cat="'+i+'" aria-pressed="'+(i===active)+'"><img alt="" src="'+n.toLowerCase()+'.jpg"><span><strong>'+n+'</strong><small>'+(i?'Utelias rantatutkija':'Rauhallinen seikkailija')+'</small></span><b>'+(i===active?'●':'›')+'</b></button>').join('');
    $('cats').querySelectorAll('[data-cat]').forEach(b=>b.onclick=()=>{
      if(busy())return;
      active=Number(b.dataset.cat);selectedItem=null;renderCats();renderPanel();renderMarkers();setStatus(actors[active].act?.type||'');
    });
  }
  const item=(icon,title,sub,attr)=>'<button class="journal-item" '+attr+'><span>'+icon+'</span><span><strong>'+title+'</strong><small>'+sub+'</small></span><b>›</b></button>';
  function renderPanel(){
    document.querySelectorAll('[data-panel]').forEach(b=>{
      const sel=b.dataset.panel===panel;
      b.classList.toggle('selected',sel);b.setAttribute('aria-pressed',sel);
    });
    const target=$('panel'),a=actors[active],inv=inventory[active];
    if(panel==='explore'){
      target.innerHTML=item('⌂','Mökki','Ruokakupit, pedit ja radio','data-destination="home"')+
        item('✿','Kasvimaa','Kylvä, kastele ja korjaa satoa','data-destination="garden"')+
        item('🐚','Ranta','Etsi simpukoita ja muita aarteita','data-destination="shore"')+
        item('⚓','Retkivene','Saapuu päivittäin klo 9.00','data-destination="boat"')+
        '<div class="item-grid"><button data-pose="sit">Istu</button><button data-pose="rest">Käy makuulle</button><button data-pose="groom">Pese turkki</button><button data-pose="stretch">Venyttele</button></div>';
      target.querySelector('[data-destination=home]').onclick=home;
      target.querySelector('[data-destination=garden]').onclick=()=>{if(inside){home();return;}go(0,-2.32,()=>gardenMenu());};
      target.querySelector('[data-destination=shore]').onclick=()=>inside?home():go(1.3,4.25,()=>message('Poimi aarre klikkaamalla tai napauttamalla sitä hiekalla.'));
      target.querySelector('[data-destination=boat]').onclick=()=>inside?home():deadline>performance.now()?board():go(10.78,-.68,()=>message('Vene saapuu kello 9.'));
      target.querySelectorAll('[data-pose]').forEach(b=>b.onclick=()=>{
        if(busy())return;
        cancel(a);start(a,b.dataset.pose,b.dataset.pose==='rest'?12:4);
        if(b.dataset.pose==='rest')tone(53,1.3,.018,'triangle',47);
      });
    }else if(panel==='bag'){
      const items=inv.finds.map((n,i)=>({n,i,label:finds[i],icon:findIcons[i],type:'find'}))
        .concat(inv.crops.map((n,i)=>({n,i,label:cropNames[i],icon:cropIcons[i],type:'crop'}))).filter(o=>o.n);
      target.innerHTML='<button class="action" id="bag-toggle">'+(a.bag?'Sulje reppu':'Laske reppu maahan')+'</button>'+
        (a.bag?'<p class="panel-note">🪴 Siemenet ja puutarhavälineet</p>'+ (items.length?
          '<div class="item-grid">'+items.map(o=>'<button data-item="'+o.type+'-'+o.i+'">'+o.icon+' '+o.label+' ×'+o.n+'</button>').join('')+'</div>':
          '<p class="panel-note">Kerää aarteita rannalta tai poimi satoa kasvimaalta.</p>')+
          '<button class="action" id="seed-menu">Valitse siemenet</button><div id="item-detail"></div>':
          '<p class="panel-note">'+names[active]+' kantaa reppua.</p>');
      $('bag-toggle').onclick=()=>bag();
      if(a.bag){
        $('seed-menu').onclick=gardenMenu;
        target.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{selectedItem=b.dataset.item;itemDetail();});itemDetail();
      }
    }else{
      target.innerHTML='<div class="item-grid">'+styles.map((n,i)=>'<button data-style="'+i+'" aria-pressed="'+(inv.style===i)+'">'+styleIcons[i]+' '+n+'</button>').join('')+
        '<button data-style="none">Riisu</button></div><p class="panel-note">Tee asusteita</p>'+
        item('◌','Helmikaulakoru','2 helmeä','data-craft="0"')+item('🐚','Simpukkakruunu','Kampasimpukan kuori, helmi ja lila simpukankuori','data-craft="1"');
      target.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>applyStyle(active,b.dataset.style==='none'?null:Number(b.dataset.style)));
      target.querySelectorAll('[data-craft]').forEach(b=>b.onclick=()=>craft(Number(b.dataset.craft)));
    }
  }
  function itemDetail(){
    const detail=$('item-detail');
    if(!detail||!selectedItem)return;
    const [type,key]=selectedItem.split('-'),i=Number(key),pack=inventory[active];
    if(type==='find'){
      detail.innerHTML='<p class="panel-note">'+findIcons[i]+' '+finds[i]+' · Voit käyttää löytöjä Asusteet-välilehdellä.</p>';return;
    }
    if(!pack.crops[i])return;
    detail.innerHTML='<p class="panel-note">'+cropIcons[i]+' '+cropNames[i]+' ×'+pack.crops[i]+'</p><div class="item-grid"><button data-feed="0">Anna Hilulle</button><button data-feed="1">Anna Hipsulle</button></div>';
    detail.querySelectorAll('[data-feed]').forEach(b=>b.onclick=()=>{
      if(busy()||!pack.crops[i])return;
      const a=actors[Number(b.dataset.feed)];
      pack.crops[i]--;selectedItem=null;cancel(a);start(a,'eat',2.4,()=>message(names[a.i]+' söi herkun.'));
      save();renderPanel();
    });
  }
  function gardenMenu(){
    openDialog('<h2>Kasvimaa</h2><p>Valitse siemenet ja klikkaa tyhjää viljelyruutua. Kastele kylvös klikkaamalla ruutua uudelleen. Kypsä sato siirtyy reppuun.</p><div class="item-grid">'+cropNames.map((n,i)=>'<button data-seed="'+i+'" aria-pressed="'+(i===seedChoice)+'">'+cropIcons[i]+' '+n+'</button>').join('')+'</div>');
    $('dialog-content').querySelectorAll('[data-seed]').forEach(b=>b.onclick=()=>{
      seedChoice=Number(b.dataset.seed);$('dialog').close();message('Siemenet valittu: '+cropNames[seedChoice]);
    });
  }
  function marker(id,label,x,y,z,fn){
    let m=markers.get(id);
    if(!m){
      const b=document.createElement('button');b.className=id.startsWith('plot')?'marker marker-plot':'marker';$('markers').append(b);
      m={b};markers.set(id,m);
    }
    Object.assign(m,{x,y,z,used:true});m.b.textContent=label;m.b.onclick=fn;
  }
  function renderMarkers(){
    markers.forEach(m=>m.used=false);
    if(!inside&&aboard.length===0){
      marker('home','Mökki',world.entrance.x,3.35,world.entrance.z,home);
      const boatLabel=deadline>performance.now()?'Nouse veneeseen':'Laituri';
      marker('boat',boatLabel,10.6,.68,-.68,()=>deadline>performance.now()?board():go(10.7,-.68,()=>message('Vene saapuu kello 9.')));
    }
    markers.forEach(m=>{if(!m.used)m.b.hidden=true;});
  }
  function scenePoint(event){
    const bounds=$('scene').getBoundingClientRect();
    return {x:event.clientX-bounds.left,y:event.clientY-bounds.top,bounds};
  }
  function insideTargetAt(event){
    if(!inside)return null;
    const {x,y}=scenePoint(event);
    const targets=Object.entries(furniture).map(([id,f])=>({kind:'furniture',id,...f,top:f.y})).concat(
      pad.map(([bx,bz],i)=>({kind:'bed',index:i,x:bx,z:bz,top:1.42}))
    );
    let best=null,score=Infinity;
    for(const f of targets){
      const hw=f.kind==='bed'?1.9:f.id==='sofa'?4.05:f.id==='food'?.62:f.id==='water'?.62:f.id==='tree'?1.25:f.id==='litter'?.95:.8;
      const base=world.project(f.x,0,f.z,true),top=world.project(f.x,f.top,f.z,true);
      const left=world.project(f.x-hw,0,f.z,true).x,right=world.project(f.x+hw,0,f.z,true).x;
      if(x<left-8||x>right+8||y<top.y-22||y>base.y+16)continue;
      const d=Math.abs(y-(top.y+base.y)*.5)*.25+Math.abs(x-base.x);
      if(d<score){score=d;best=f;}
    }
    return best;
  }
  function plotAt(event){
    if(inside||busy())return null;
    const {x,y}=scenePoint(event);
    let best=null,score=Infinity;
    world.plots.forEach((p,i)=>{
      const base=world.project(p.x,0,p.z,false),top=world.project(p.x,1.15,p.z,false);
      const left=world.project(p.x-1.02,0,p.z,false).x,right=world.project(p.x+1.02,0,p.z,false).x;
      if(x<left||x>right||y>base.y+15||y<top.y-12)return;
      const d=Math.abs(x-base.x)+Math.abs(y-base.y)*.25;
      if(d<score){score=d;best=i;}
    });
    return best;
  }

  function updateClock(){
    const h=Math.floor(hour),min=Math.floor((hour-h)*60);
    const period=h<5||h>=20?'Yö':h<11?'Aamu':h<17?'Iltapäivä':'Ilta';
    $('period').textContent=period;
    $('sun-icon').textContent={Yö:'☾',Aamu:'☀',Iltapäivä:'☀',Ilta:'◐'}[period];
    $('date').textContent='Päivä '+day+' · '+String(h).padStart(2,'0')+'.'+String(min).padStart(2,'0');
  }
  function updateBoat(now){
    if(hour>=9&&hour<12&&boatDay!==day){
      boatDay=day;deadline=now+30000;save();renderMarkers();tone(420,.44,.037,'sine',640);
    }
    const seconds=Math.max(0,Math.ceil((deadline-now)/1000));
    $('event').hidden=seconds===0;
    if(seconds)$('event').textContent='VENE ON SAAPUNUT! Aikaa nousta kyytiin '+seconds+' s.';
    if(!seconds&&deadline){
      deadline=0;message('Vene lähti tältä päivältä. Huomenna pääset taas kyytiin!');renderMarkers();
    }
  }
  function updateActor(a,dt,t){
    const keyboard=a.i===active&&!busy()&&!$('dialog').open;
    const axisX=+(keys.has('d')||keys.has('arrowright'))-+(keys.has('a')||keys.has('arrowleft'));
    const axisZ=+(keys.has('s')||keys.has('arrowdown'))-+(keys.has('w')||keys.has('arrowup'));
    let moving=0;
    if(keyboard&&(axisX||axisZ)){
      if(a.path.length||a.at||a.act||a.bag||a.cat.carry.visible)cancel(a);
      const dir=world.screenDirection(axisX,axisZ);
      const speed=keys.has('shift')?5:2.6;
      if(dir.x&&!blocked(a.x+dir.x*speed*dt,a.z)){a.x+=dir.x*speed*dt;moving=speed;}
      if(dir.z&&!blocked(a.x,a.z+dir.z*speed*dt)){a.z+=dir.z*speed*dt;moving=speed;}
      a.yaw=Math.atan2(dir.x,dir.z);if(moving)setStatus(speed>4?'run':'walk',a);
    }else if(a.path.length){
      const [x,z]=a.path[0],distance=Math.hypot(x-a.x,z-a.z),speed=a.running?5:2.72;
      if(distance>.016){
        face(a,x,z);
        const s=Math.min(distance,speed*dt)/distance;
        a.x+=(x-a.x)*s;a.z+=(z-a.z)*s;moving=speed;
      }
      if(distance<=speed*dt+.016){a.x=x;a.z=z;a.path.shift();}
    }else if(a.at){
      const action=a.at;a.at=null;a.running=false;action();
    }
    if(!moving&&a.speed>0&&!a.act&&!a.path.length&&!a.at)setStatus('',a);
    a.speed=moving;
    if(moving){a.gait+=dt*moving*7.75;a.idle=0;}
    else a.idle+=dt;
    if(a.act){
      a.act.elapsed+=dt;
      if(a.act.elapsed>=a.act.duration){
        const f=a.act.onEnd;a.act=null;
        if(f)f();
        if(!a.act&&!a.path.length&&!a.bag&&!busy())setStatus('',a);
      }
    }else if(!busy()&&!a.bag&&!a.path.length&&a.idle>(a.i===active?39:12)){
      a.idle=0;
      if(a.i!==active&&Math.random()<.57){
        const x=a.x+(Math.random()-.5)*2.8,z=a.z+(Math.random()-.5)*3;
        if(!blocked(x,z))go(x,z,null,a);
      }else start(a,Math.random()<.5?'groom':'sit',3.3);
    }
    const c=a.cat,act=a.act,k=act?.type,e=act?.elapsed||0,q=act?e/act.duration:0;
    let lift=0,body=.57,pitch=0,neck=0,look=0,roll=0,legsLow=0,blink=1;
    const breath=Math.sin(t*3+a.i*2);
    const settle=Math.min(1,e*3);
    if(k==='eat'||k==='drink'){
      neck=settle*(.77+Math.sin(e*11)*.086);
      c.mouth.scale.y=.012+Math.max(0,Math.sin(e*13))*.028;
      if(k==='eat'&&act.food){
        world.food.position.y=-q*.045;world.food.scale.x=world.food.scale.z=Math.max(.08,1-q);
        if(Math.floor((e-dt)*4)!==Math.floor(e*4))noise(.1,.055,1350);
      }else if(Math.floor((e-dt)*3)!==Math.floor(e*3))tone(460,.09,.014,'sine',275);
    }else c.mouth.scale.y=.012;
    if(voicedActor===a&&!catVoice.paused){
      c.mouth.scale.y=.017+.022*Math.max(0,Math.sin(catVoice.currentTime*15));
    }
    if(k==='open'||k==='close'||k==='lift'||k==='pickup'||k==='plant'||k==='harvest'||k==='inspect'){
      neck=Math.sin(Math.PI*q)*(.64+(act.kind===1?.18:0));
      body-=Math.sin(Math.PI*q)*.11;
    }
    if(k==='water'){
      c.carried.rotation.z=Math.min(1,q*5,(1-q)*5)*.54;
      neck=-.13+Math.sin(e*3)*.035;
      if(Math.floor((e-dt)*5)!==Math.floor(e*5))noise(.28,.11,1150);
      const plant=act.plot.plant;
      plant.rotation.z=Math.sin(e*12)*.08*q;
    }else c.carried.rotation.z=0;
    if(k==='scratch'){pitch=-.78*settle;body+=.31*settle;neck=-.19;}
    if(k==='groom'){neck=.58+.14*Math.sin(e*9);look=.32*settle;legsLow=.14*settle;body-=.16*settle;}
    if(k==='stretch'){pitch=.27*Math.sin(q*Math.PI);body-=.19*Math.sin(q*Math.PI);neck=.23*Math.sin(q*Math.PI);}
    if(k==='sit'){body-=.165*settle;pitch=-.18*settle;legsLow=.22*settle;}
    if(k==='rest'||k==='sleep'||k==='wake'){
      const lying=k==='sleep'?Math.min(1,Math.max(0,(e-.95)*1.6)):k==='wake'?Math.max(0,1-q):settle;
      body-=.32*lying;pitch=.1*lying;roll=.18*lying;neck=.25*lying;legsLow=.77*lying;
      blink=Math.max(.04,1-lying*(k==='rest'?.82:1));
      if(k==='sleep'&&act.bed&&e<1.38){
        const f=Math.min(1,e/.82);
        if(!act.origin)act.origin={x:a.x,z:a.z,yaw:a.yaw};
        a.x=act.origin.x+(act.bed.x-act.origin.x)*f;
        a.z=act.origin.z+(act.bed.z-act.origin.z)*f;
        a.yaw=act.origin.yaw+Math.min(1,e/1.26)*Math.PI*1.1;
        lift=.125*f;moving=e<.82?2.45:0;
        if(e<.82)a.gait+=dt*16;
      }
      if(k==='sleep')lift=.125;
    }
    if(k==='litter'){
      a.cat.root.visible=q<.24||q>.83;
      const progress=q<.4?q/.4:q>.72?(1-q)/.28:1;
      a.z=act.entrance+(act.rear-act.entrance)*progress;
      if(q>.82)a.yaw=0;
      if(q<.24||q>.83){moving=1.6;a.gait+=dt*13;}
    }
    if(k==='board'){
      a.x=11.62+q*.85;lift=q*.36;moving=2;a.gait+=dt*14;
    }
    if(!aboard.includes(a.i)){
      const py=!inside&&a.x>8.85?.176:0;
      c.root.position.set(a.x,py+lift,a.z);
    }
    c.torso.position.y=body+breath*.017+(moving?Math.sin(a.gait*2)*.034:0);
    c.gait=a.gait;
    c.speed=a.speed;
    c.action=act;
    c.torso.rotation.set(pitch,0,roll);
    const delta=Math.atan2(Math.sin(a.yaw-c.root.rotation.y),Math.cos(a.yaw-c.root.rotation.y));
    c.root.rotation.y+=delta*Math.min(1,dt*11);
    c.head.rotation.x=neck+Math.sin(t*2+a.i)*.035;
    c.head.rotation.y=look+(moving?.035:.14)*Math.sin(t*1.01+a.i*2);
    c.tail.rotation.y=Math.sin(t*2.12+a.i)*(.21+(moving?.1:0));
    c.tail.rotation.x=.12+Math.sin(t*1.8+a.i)*.13;
    if(blink===1){const b=(t+a.i*.55)%4.5;if(b>4.33)blink=Math.max(.06,Math.abs(b-4.415)*12);}
    c.eyes.forEach(eye=>eye.scale.y=blink);
    c.legs.forEach(({thigh,ankle},i)=>{
      const phase=a.gait+[0,Math.PI,Math.PI,0][i],s=Math.sin(phase),stride=moving>3?.65:.44;
      thigh.rotation.x=moving?s*stride:legsLow*(i<2?-.96:.66);
      ankle.rotation.x=moving?Math.max(0,Math.cos(phase))*.57:legsLow*.54;
      thigh.position.y=.49-(moving?0:legsLow*.22);
      if(k==='scratch'&&i<2){
        thigh.position.y=.77;thigh.rotation.x=-1.52+.34*Math.sin(e*13+i*Math.PI);ankle.rotation.x=.27;
      }
      if((k==='plant'||k==='harvest'||k==='groom')&&i===1){
        thigh.rotation.x=-.64+Math.sin(e*(k==='harvest'?9:14))*.34;ankle.rotation.x=.6;
        thigh.position.y=.54;
      }
    });
    const displayingBag=a.bag||k==='open'||k==='close';
    let open=a.bag?1:k==='open'?Math.max(0,(q-.4)/.6):k==='close'?1-q:0;
    open=Math.max(0,Math.min(1,open));
    c.worn.g.visible=!(a.bag||(k==='open'&&q>.48)||(k==='close'&&q<.88));
    c.dropped.g.visible=displayingBag&&open>.08;
    c.dropped.lid.rotation.x=-open*1.42;
    c.dropped.contents.forEach((m,i)=>{m.visible=open>.38&&inventory[a.i].finds.concat(inventory[a.i].crops).filter(Boolean).length>i;});
    if(moving&&sound&&a.i===active&&t-stepTime>.22){
      noise(.13,.05,inside?490:a.z>2?1350:810);stepTime=t;
    }
  }
  function treasureAt(event){
    if(inside||busy())return null;
    const bounds=$('scene').getBoundingClientRect();
    const x=event.clientX-bounds.left,y=event.clientY-bounds.top;
    let best=null,smallest=event.pointerType==='touch'?21:13;
    for(const treasure of world.treasures){
      if(!treasure.g.visible)continue;
      const point=world.project(treasure.x,treasure.g.position.y+.11,treasure.z,false);
      if(point.x<0||point.x>bounds.width||point.y<0||point.y>bounds.height)continue;
      const distance=Math.hypot(point.x-x,point.y-y);
      if(distance<smallest){best=treasure;smallest=distance;}
    }
    return best;
  }
  $('scene').addEventListener('pointermove',event=>{
    const canvas=world.renderer.domElement;
    const interactive=inside?insideTargetAt(event):(treasureAt(event)||plotAt(event)!==null);
    canvas.style.cursor=interactive?'pointer':'';
  });
  $('scene').addEventListener('pointerdown',event=>{
    if(event.button!==0||busy()||$('dialog').open)return;
    $('viewport').focus({preventScroll:true});
    if(inside){
      const target=insideTargetAt(event);
      if(target){
        if(target.kind==='bed')sleep(actors[target.index]);
        else interact(target.id);
        return;
      }
    }else{
      const treasure=treasureAt(event);
      if(treasure){collect(treasure);return;}
      const plot=plotAt(event);
      if(plot!==null){visitPlot(plot);return;}
    }
    const a=actors[active],bounds=$('scene').getBoundingClientRect();
    const bagPoint=world.project(a.x,.98,a.z-.25,inside);
    if(Math.hypot(bagPoint.x-event.clientX+bounds.left,bagPoint.y-event.clientY+bounds.top)<12){
      bag(a);return;
    }
    const hit=world.ground(event,inside);
    if(hit&&!blocked(hit.x,hit.z))go(hit.x,hit.z);
  });
  const commands=['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift'];
  window.addEventListener('keydown',e=>{
    if(e.key.toLowerCase()==='e'&&document.activeElement===$('viewport')&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!$('dialog').open&&!inside&&!busy()){
      const a=actors[active];
      let closest=null,distance=1.35;
      for(const treasure of world.treasures){
        if(!treasure.g.visible)continue;
        const d=Math.hypot(treasure.x-a.x,treasure.z-a.z);
        if(d<distance){closest=treasure;distance=d;}
      }
      if(closest)collect(closest);
      return;
    }
    if(!commands.includes(e.key.toLowerCase())||$('dialog').open||e.altKey||e.ctrlKey||e.metaKey)return;
    keys.add(e.key.toLowerCase());e.preventDefault();
  });
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',()=>keys.clear());
  $('help').onclick=help;
  $('sound').onclick=soundToggle;
  $('zoom').onclick=()=>{
    const zoom=world.zoom();
    $('zoom').ariaLabel=$('zoom').title=['Lähennä','Näytä kissa lähikuvassa','Palauta näkymä'][zoom];
    if(zoom){
      $('side-view').setAttribute('aria-pressed','false');
      $('side-view').ariaLabel=$('side-view').title='Näytä koko lahti';
    }
  };
  $('side-view').onclick=()=>{
    const side=world.side();
    $('side-view').setAttribute('aria-pressed',String(side));
    $('side-view').ariaLabel=$('side-view').title=side?'Seuraa kissaa':'Näytä koko lahti';
    $('zoom').ariaLabel=$('zoom').title='Lähennä';
  };
  if(new URLSearchParams(location.search).get('nakyma')==='lahti')$('side-view').click();
  $('home').onclick=home;
  $('fullscreen').onclick=()=>{
    if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
    else if($('viewport').requestFullscreen)$('viewport').requestFullscreen().catch(()=>message('Koko näytön tila ei ole käytettävissä.'));
    else message('Koko näytön tila ei ole käytettävissä.');
  };
  document.querySelectorAll('[data-panel]').forEach(b=>b.onclick=()=>{
    panel=b.dataset.panel;selectedItem=null;renderPanel();
  });
  world.lampLight.visible=lampOn;
  inventory.forEach((v,i)=>world.accessory(actors[i].cat.accessorySlot,v.style));
  plots.forEach((_,i)=>updatePlot(i));
  updateRadio();renderCats();renderPanel();renderMarkers();updateClock();
  let prev=performance.now(),saveIn=0;
  function tick(now){
    const dt=Math.min(.05,Math.max(0,(now-prev)/1000));prev=now;frameTime+=dt;
    if(!asleep&&!$('dialog').open){
      hour+=dt*.04;
      if(hour>=24){
        hour-=24;day++;
        refreshBeach();save();
      }
      growBy(dt);updateClock();
    }
    updateBoat(now);
    advanceRide(dt);
    world.boat.visible=deadline>now||aboard.length>0||hour<9;
    world.boat.position.y=.03+Math.sin(frameTime*1.35)*.012;
    world.boat.rotation.z=Math.sin(frameTime*1.05)*.02;
    if(ride<=0&&aboard.length===0){
      world.boat.position.x=12.4;world.boat.position.z=-.68;world.boat.rotation.y=0;
    }
    actors.forEach(a=>updateActor(a,dt,frameTime));
    const a=actors[active];
    if(world.selection.parent!==(inside?world.indoor:world.outdoor))(inside?world.indoor:world.outdoor).add(world.selection);
    world.selection.position.set(a.x,inside?.087:a.x>8.85?.194:.061+world.meadowHeight(a.x,a.z),a.z);
    world.selection.visible=aboard.length===0&&a.cat.root.visible;
    world.cameraView(inside,dt,a);
    markers.forEach(m=>{
      if(!m.used)return;
      const p=world.project(m.x,m.y,m.z,inside);m.b.hidden=!p.visible||world.isPortrait();
      m.b.style.left=p.x+'px';m.b.style.top=p.y+'px';
    });
    if(ctx&&breeze){
      const gain=sound?(inside?.045:.19+Math.sin(frameTime*.59)*.045):0;
      breeze.gain.setTargetAtTime(gain,ctx.currentTime,.12);
      if(!inside&&hour>6&&hour<19&&frameTime>nextBird){
        nextBird=frameTime+7.5+Math.random()*5;
        tone(1480,.14,.026,'sine',2150);setTimeout(()=>tone(1680,.19,.021,'sine',1040),160);
      }
    }
    audio.volume=inside?.72:.16;
    updateCatVoices(frameTime);
    world.environment(frameTime,hour,inside);
    saveIn+=dt;if(saveIn>7){saveIn=0;save();}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();













