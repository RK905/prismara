// Filming helpers, eval'd in the game page after each load (see drive.mjs). Later definitions replace earlier ones:
// the last __rec (a 2D mirror canvas, one frame per two rendered) is the one in use. Fights: __melee / __mhunt,
// cameras: __gcam (game camera), __tq and __cam (free camera), __clear(r) to empty the area before a take.

const w=window.__world;
w.pixelRatio=()=>1; w.renderer.setPixelRatio(1); w.composer.setPixelRatio(1); window.dispatchEvent(new Event('resize'));
window.__anim=null;
(function loop(){ requestAnimationFrame(loop); if (window.__anim) window.__anim((performance.now()-window.__animT0)/1000); })();
window.__play=(fn)=>{window.__animT0=performance.now(); window.__anim=fn;};
window.__rec=(name,secs)=>{window.__recResult='recording'; const s=w.renderer.domElement.captureStream(30); const mr=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:45000000}); const ch=[]; mr.ondataavailable=e=>ch.push(e.data); mr.onstop=async()=>{try{const b=new Blob(ch,{type:'video/webm'}); const r=await fetch('http://localhost:8799/save?name='+name,{method:'POST',body:b}); window.__recResult=name+' '+b.size+' '+r.ok;}catch(e){window.__recResult='ERR '+e} window.__anim=null; w.input.setStick(0,0);}; mr.start(); setTimeout(()=>mr.stop(),secs*1000);};
window.__spd=1;
window.__steer=(dx,dz)=>{const s=Math.sin(w.yaw),c=Math.cos(w.yaw);const l=(Math.hypot(dx,dz)||1)/window.__spd;dx/=l;dz/=l;w.input.setStick(dx*c-dz*s, dx*s+dz*c);};
window.__goto=(x,z,tol=0.4,ms=15000)=>new Promise(res=>{const t0=performance.now();const id=setInterval(()=>{const dx=x-w.localPos.x,dz=z-w.localPos.z;if(Math.hypot(dx,dz)<tol||performance.now()-t0>ms){clearInterval(id);w.input.setStick(0,0);res([+w.localPos.x.toFixed(1),+w.localPos.z.toFixed(1)]);}else __steer(dx,dz);},30);});
w.__origCam=Object.getPrototypeOf(w).updateCamera.bind(w); w.updateCamera=function(dt){const c=window.__cam; if(!c) return w.__origCam(dt); const self=this.playerMeshes.get(this.localId); if(self) self.visible=true; this.camera.position.set(...c.pos); this.camera.lookAt(...c.look);};
window.__orbit=(cx,cy,cz,r,h,a)=>{window.__cam={pos:[cx+Math.sin(a)*r,h,cz+Math.cos(a)*r],look:[cx,cy,cz]};};
window.__look=(ox,oy,oz,lx,ly,lz)=>{const p=w.localPos; window.__cam={pos:[p.x+ox,p.y+oy,p.z+oz],look:[p.x+lx,p.y+ly,p.z+lz]};};

window.__fight=(id,secs,opt={})=>new Promise(res=>{const near=opt.near??3.2, far=opt.far??5, slots=opt.slots??[0,1,0,2,0,3]; let k=0, last=0; const t0=performance.now();
 const id2=setInterval(()=>{const W=window.__world; const m=W.mobMeshes.get(id); const t=(performance.now()-t0)/1000; if(!m||t>secs){clearInterval(id2);W.input.setStick(0,0);res(t);return;}
  const dx=m.position.x-W.localPos.x, dz=m.position.z-W.localPos.z, d=Math.hypot(dx,dz);
  if(d>far) __steer(dx,dz); else if(d<near) __steer(-dx,-dz); else W.input.setStick(0,0);
  W.facing=Math.atan2(dx,dz);
  if(d<far+1.5 && performance.now()-last>(opt.every??520)){ last=performance.now(); W.castSkill(slots[k++%slots.length]); }
 },40);});
window.__side=(id,dist=7.5,h=2.6,drift=0.04,flip=1)=>{const W=window.__world; const t0=performance.now(); let lx=null,lz=null; return ()=>{const m=W.mobMeshes.get(id); const q=W.localPos; let mx=lx??q.x, mz=lz??q.z; if(m){mx=m.position.x; mz=m.position.z; lx=mx; lz=mz;} const cx=(mx+q.x)/2, cz=(mz+q.z)/2; let ax=mz-q.z, az=-(mx-q.x); const l=Math.hypot(ax,az)||1; const a=Math.atan2(ax/l*flip,az/l*flip)+drift*(performance.now()-t0)/1000; window.__cam={pos:[cx+Math.sin(a)*dist,q.y+h,cz+Math.cos(a)*dist],look:[cx,q.y+0.9,cz]};};};

window.__alive=(id)=>{const s=window.__world.room.state.mobs.get(id); return !!s && s.hp>0;};
window.__fight=(id,secs,opt={})=>new Promise(res=>{const near=opt.near??3.6, far=opt.far??5.2, slots=opt.slots??[0]; let k=0, last=performance.now()+(opt.delay??0)-(opt.every??1200); const t0=performance.now(); let deadAt=0;
 const id2=setInterval(()=>{const W=window.__world; const m=W.mobMeshes.get(id); const t=(performance.now()-t0)/1000;
  if(!__alive(id) && !deadAt) deadAt=t;
  if(!m||t>secs||(deadAt&&t>deadAt+(opt.after??1.2))){clearInterval(id2);W.input.setStick(0,0);res([t,deadAt]);return;}
  if(deadAt){W.input.setStick(0,0);return;}
  const dx=m.position.x-W.localPos.x, dz=m.position.z-W.localPos.z, d=Math.hypot(dx,dz);
  if(d>far) __steer(dx,dz); else if(d<near) __steer(-dx,-dz); else W.input.setStick(0,0);
  W.facing=Math.atan2(dx,dz);
  if(d<far+1.5 && performance.now()-last>(opt.every??1200)){ last=performance.now(); W.castSkill(slots[k++%slots.length]); }
 },40);});

window.__tq=(id,yawA,dist=9,h=5.5,drift=0.03)=>{const W=window.__world; const t0=performance.now(); let lx=null,lz=null; let sx=null,sz=null; return ()=>{const m=W.mobMeshes.get(id); const q=W.localPos; let mx=lx??q.x, mz=lz??q.z; if(m&&__alive(id)){mx=m.position.x; mz=m.position.z; lx=mx; lz=mz;} let cx=(mx+q.x)/2, cz=(mz+q.z)/2; if(sx===null){sx=cx;sz=cz;} sx+=(cx-sx)*0.06; sz+=(cz-sz)*0.06; const a=yawA+drift*(performance.now()-t0)/1000; window.__cam={pos:[sx+Math.sin(a)*dist,q.y+h,sz+Math.cos(a)*dist],look:[sx,q.y+0.8,sz]};};};

window.__gcam=(id,dist=10,pitch=0.5,off=0.9,drift=0.04)=>{const W=window.__world; window.__cam=null; const t0=performance.now(); let y=null; return ()=>{const m=W.mobMeshes.get(id); const q=W.localPos; let base; if(m){base=Math.atan2(m.position.x-q.x,m.position.z-q.z)+Math.PI;} else base=W.yaw; const want=base+off+drift*(performance.now()-t0)/1000; if(y===null)y=want; let d=want-y; d=Math.atan2(Math.sin(d),Math.cos(d)); y+=d*0.04; W.yaw=y; W.pitch=pitch; W.distance=dist;};};

window.__hunt=async(ids,secs,opt={})=>{const t0=performance.now(); for(const id of ids){ const left=secs-(performance.now()-t0)/1000; if(left<=0.3) break; if(!__alive(id)) continue; const cam=__gcam(id,opt.dist??10,opt.pitch??0.5,opt.off??0.9); window.__anim=()=>cam(); await __fight(id,left,{...opt,after:opt.after??0.6}); } const W=window.__world; W.input.setStick(0,0);};

if(!window.__jumpWatch){window.__jumpWatch=setInterval(()=>{const W=window.__world; const p=W.localPos; const moving=Math.hypot(W.input.stickX,W.input.stickZ)>0.2; const lp=window.__lastP||[p.x,p.z]; const moved=Math.hypot(p.x-lp[0],p.z-lp[1]); window.__lastP=[p.x,p.z]; if(moving && moved<0.08){W.input.jumpHeld=true; setTimeout(()=>W.input.jumpHeld=false,180);} },220);}

// smooth melee: walk in once, hold position, turn gently, strike on a steady beat
window.__melee=(id,secs,opt={})=>new Promise(res=>{const reach=opt.reach??1.9, slots=opt.slots??[0,0,1,0,3], every=opt.every??650; let k=0, last=performance.now()+(opt.delay??0)-every; const t0=performance.now(); let deadAt=0; const W=window.__world;
 const id2=setInterval(()=>{const m=W.mobMeshes.get(id); const t=(performance.now()-t0)/1000;
  if(!__alive(id) && !deadAt) deadAt=t;
  if(!m||t>secs||(deadAt&&t>deadAt+(opt.after??1.0))){clearInterval(id2);W.input.setStick(0,0);res([+t.toFixed(1),+deadAt.toFixed(1)]);return;}
  if(deadAt){W.input.setStick(0,0);return;}
  const dx=m.position.x-W.localPos.x, dz=m.position.z-W.localPos.z, d=Math.hypot(dx,dz);
  if(d>reach+0.6) __steer(dx,dz); else if(d<reach) W.input.setStick(0,0);
  if(d<=reach+0.6){ let f=Math.atan2(dx,dz), df=Math.atan2(Math.sin(f-W.facing),Math.cos(f-W.facing)); W.facing+=df*0.25;
   if(performance.now()-last>every){ last=performance.now(); W.castSkill(slots[k++%slots.length]); } }
 },33);});
window.__mhunt=async(ids,secs,opt={})=>{const t0=performance.now(); for(const id of ids){ const left=secs-(performance.now()-t0)/1000; if(left<=0.3) break; if(!__alive(id)) continue; const cam=__gcam(id,opt.dist??9,opt.pitch??0.45,opt.off??0.9); window.__anim=()=>cam(); await __melee(id,left,{...opt,after:opt.after??0.6}); } window.__world.input.setStick(0,0);};
window.__fps=async(s=2)=>{let n=0;const t=performance.now();await new Promise(r=>{(function f(){n++;performance.now()-t<s*1000?requestAnimationFrame(f):r()})()});return n/s;};
window.__alive=(id)=>{const m=window.__world.room.state.mobs.get(id); return !!m && m.alive!==false && !(m.hp<=0);};

// headless capture: mirror each rendered frame onto a 2D canvas and record that one
(function(){const W=window.__world; if(W.composer.__mirrored) return; const src=W.renderer.domElement; const m=document.createElement('canvas'); m.width=src.width; m.height=src.height; const g=m.getContext('2d',{alpha:false}); window.__mirror=m; const orig=W.composer.render.bind(W.composer); W.composer.render=function(...a){const r=orig(...a); if(window.__mirrorOn){ if(m.width!==src.width||m.height!==src.height){m.width=src.width;m.height=src.height;} g.drawImage(src,0,0);} return r;}; W.composer.__mirrored=true;})();
window.__rec=(name,secs)=>{const W=window.__world; window.__recResult='recording'; window.__mirrorOn=true; const s=window.__mirror.captureStream(30); const mr=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:45000000}); const ch=[]; mr.ondataavailable=e=>ch.push(e.data); mr.onstop=async()=>{window.__mirrorOn=false; s.getTracks().forEach(t=>t.stop()); try{const b=new Blob(ch,{type:'video/webm'}); const r=await fetch('http://localhost:8799/save?name='+name,{method:'POST',body:b}); window.__recResult=name+' '+b.size+' '+r.ok;}catch(e){window.__recResult='ERR '+e} window.__anim=null; W.input.setStick(0,0);}; mr.start(); setTimeout(()=>mr.stop(),secs*1000);};

// kill every mob within r of rayen (not the ones listed in spare), until none are left nearby
window.__near=(r,spare=[])=>{const W=window.__world,q=W.localPos; const out=[]; for(const [id,m] of W.mobMeshes){ if(spare.includes(id)||!__alive(id)) continue; const d=Math.hypot(m.position.x-q.x,m.position.z-q.z); if(d<r) out.push([d,id]); } return out.sort((a,b)=>a[0]-b[0]).map(x=>x[1]);};
window.__clear=async(r=10,spare=[],ms=30000)=>{const t0=performance.now(); let n=0; while(performance.now()-t0<ms){ const ids=__near(r,spare); if(!ids.length) break; await __melee(ids[0],6,{every:350,slots:[0,1,0,3],after:0.2}); n++; } return n;};

// exact cadence: one recorded frame for every second rendered frame (the game runs at 60 here)
(function(){const W=window.__world; if(W.composer.__paced) return; const prev=W.composer.render; let n=0; W.composer.render=function(...a){const r=prev.apply(this,a); if(window.__mirrorOn && window.__recTrack && (n++ % 2 === 0)) window.__recTrack.requestFrame(); return r;}; W.composer.__paced=true;})();
window.__rec=(name,secs)=>{const W=window.__world; window.__recResult='recording'; window.__mirrorOn=true; const s=window.__mirror.captureStream(0); window.__recTrack=s.getVideoTracks()[0]; const mr=new MediaRecorder(s,{mimeType:'video/webm;codecs=vp9',videoBitsPerSecond:45000000}); const ch=[]; mr.ondataavailable=e=>ch.push(e.data); mr.onstop=async()=>{window.__mirrorOn=false; window.__recTrack=null; s.getTracks().forEach(t=>t.stop()); try{const b=new Blob(ch,{type:'video/webm'}); const r=await fetch('http://localhost:8799/save?name='+name,{method:'POST',body:b}); window.__recResult=name+' '+b.size+' '+r.ok;}catch(e){window.__recResult='ERR '+e} window.__anim=null; W.input.setStick(0,0);}; mr.start(); setTimeout(()=>mr.stop(),secs*1000);};

// log every cast while recording, as [slot, seconds into the clip], so captions can land on them
(function(){const W=window.__world; if(W.__castLogged) return; const orig=W.castSkill.bind(W); W.castSkill=function(i){ if(window.__recT0) (window.__casts=window.__casts||[]).push([i,+((performance.now()-window.__recT0)/1000).toFixed(2)]); return orig(i);}; W.__castLogged=true;})();
// one skill demo: pick the nearest live mob of `types`, stand off from it, frame both from the side, record, and cast
// `slot` first (then the basic attack). Slot 4 (the dash / blink / roll / step) is cast on the way in.
window.__take=async(name,slot,o={})=>{const W=window.__world; window.__cam=null; window.__anim=null;
 const pick=()=>{let best=null,bd=1e9; for(const [id,m] of W.room.state.mobs){ if(!__alive(id)||!(o.types||[m.type]).includes(m.type)||(o.skip||[]).includes(id)) continue; const mm=W.mobMeshes.get(id); if(!mm) continue; const d=Math.hypot(mm.position.x-W.localPos.x,mm.position.z-W.localPos.z); if(d<bd){bd=d;best=id;} } return best;};
 const id=o.id||pick(); if(!id) return 'no target';
 const m=W.mobMeshes.get(id); const stand=o.stand??7; let ux=W.localPos.x-m.position.x, uz=W.localPos.z-m.position.z; const ul=Math.hypot(ux,uz)||1; ux/=ul; uz/=ul;
 await __goto(m.position.x+ux*stand, m.position.z+uz*stand, 0.5, 8000);
 await __clear(o.clear??7,[id],20000); await __goto(m.position.x+ux*stand, m.position.z+uz*stand, 0.5, 6000);
 const mm=W.mobMeshes.get(id); if(!mm||!__alive(id)) return 'target gone';
 const dir=Math.atan2(mm.position.x-W.localPos.x, mm.position.z-W.localPos.z);
 for(let i=0;i<20;i++){ W.facing+=Math.atan2(Math.sin(dir-W.facing),Math.cos(dir-W.facing))*0.3; await new Promise(r=>setTimeout(r,33)); }
 const a=dir+(o.side??1)*(Math.PI/2-(o.front??0.45));
 __play(__tq(id,a,o.dist??8,o.h??3.2,o.drift??0.02)); await new Promise(r=>setTimeout(r,700));
 const secs=o.secs??5; window.__casts=[]; __rec(name,secs); window.__recT0=performance.now();
 await new Promise(r=>setTimeout(r,o.pre??400));
 if(slot===4){ const t1=performance.now(); while(performance.now()-t1<3000){ const q=W.mobMeshes.get(id); if(!q) break; const dx=q.position.x-W.localPos.x, dz=q.position.z-W.localPos.z; const d=Math.hypot(dx,dz); __steer(dx,dz); W.facing=Math.atan2(dx,dz); if(d<(o.dashAt??5)){ W.castSkill(4); break; } await new Promise(r=>setTimeout(r,33)); } }
 const left=secs-(performance.now()-window.__recT0)/1000-0.4;
 if(left>0.3) await __melee(id,left,{slots:slot===4?[0]:[slot,...(o.then??[0,0,0])],every:o.every??650,reach:o.reach??1.9,after:9,delay:o.delay??0});
 const rest=secs*1000+900-(performance.now()-window.__recT0); if(rest>0) await new Promise(r=>setTimeout(r,rest));
 window.__recT0=0; const p=W.room.state.players.get(W.room.sessionId);
 return {id, rec:window.__recResult, casts:window.__casts, hp:p.hp, alive:__alive(id)};
};

// a class showcase on one tough target: stay in reach, and fire `plan` = [[second, slot], ...] on schedule (each
// cast retried for up to 0.8 s until the game takes it). [second, "back", metres] steps away first (for a dash in).
window.__show=async(name,id,plan,o={})=>{const W=window.__world; window.__cam=null; window.__anim=null;
 const reach=o.reach??1.9; const secs=o.secs??14;
 const mm=()=>W.mobMeshes.get(id);
 const face=()=>{const m=mm(); if(!m) return; const f=Math.atan2(m.position.x-W.localPos.x,m.position.z-W.localPos.z); W.facing+=Math.atan2(Math.sin(f-W.facing),Math.cos(f-W.facing))*0.35;};
 if(o.clear!==0) await __clear(o.clear??9,[id],25000);
 // walk in to fighting range before the clip starts
 const t00=performance.now(); while(performance.now()-t00<10000){ const m=mm(); if(!m) return 'no target'; const dx=m.position.x-W.localPos.x, dz=m.position.z-W.localPos.z; if(Math.hypot(dx,dz)<=reach+0.3) break; __steer(dx,dz); await new Promise(r=>setTimeout(r,33)); } W.input.setStick(0,0);
 const m0=mm(); const dir=Math.atan2(m0.position.x-W.localPos.x, m0.position.z-W.localPos.z);
 __play(__tq(id,dir+(o.side??1)*(Math.PI/2-(o.front??0.45)),o.dist??7,o.h??3,o.drift??0.025)); await new Promise(r=>setTimeout(r,800));
 window.__casts=[]; __rec(name,secs); const t0=performance.now(); window.__recT0=t0;
 let back=null; const steps=plan.slice(); const done=[];
 while(performance.now()-t0<(secs-0.2)*1000){ const t=(performance.now()-t0)/1000; const m=mm(); if(!m||!__alive(id)) break;
  const dx=m.position.x-W.localPos.x, dz=m.position.z-W.localPos.z, d=Math.hypot(dx,dz);
  if(!back && o.kite && d<o.kite[0]) back={until:performance.now()+o.kite[1]*1000};
  if(back){ if(performance.now()<back.until){ __steer(-dx,-dz); } else { back=null; W.input.setStick(0,0); } }
  else if(d>reach+0.6 && !(steps[0]&&steps[0][1]===4&&steps[0][0]<=t+0.6)) __steer(dx,dz); else W.input.setStick(0,0);
  if(!back) face();
  const s=steps[0];
  if(s && t>=s[0]){ if(s[1]==='back'){ back={until:performance.now()+s[2]*1000}; steps.shift(); }
   else if(back && !s[2]) { /* finish backing off first */ }
   else { if(s[2]==='away'){ W.facing=Math.atan2(-dx,-dz); } const before=W.lastCast[s[1]]; W.castSkill(s[1]); if(W.lastCast[s[1]]!==before || t>s[0]+0.8){ done.push([s[1],+t.toFixed(2),W.lastCast[s[1]]!==before]); steps.shift(); } } }
  await new Promise(r=>setTimeout(r,33)); }
 W.input.setStick(0,0);
 const rest=secs*1000+900-(performance.now()-t0); if(rest>0) await new Promise(r=>setTimeout(r,rest));
 window.__recT0=0; const p=W.room.state.players.get(W.room.sessionId);
 return {rec:window.__recResult, done, hp:p.hp, alive:__alive(id)};
};

// intro: run along a line toward a camera that tracks ahead of the character, low and close
window.__runIn=async(name,from,to,o={})=>{const W=window.__world; window.__cam=null; window.__anim=null;
 await __goto(from[0],from[1],0.4,15000); if(__near(9).length) await __clear(9,[],20000); await __goto(from[0],from[1],0.4,8000);
 let ux=to[0]-from[0], uz=to[1]-from[1]; const l=Math.hypot(ux,uz); ux/=l; uz/=l;
 W.facing=Math.atan2(ux,uz); let sx=W.localPos.x, sz=W.localPos.z;
 const d=o.dist??4.2, h=o.h??1.5, side=o.side??0.9;
 __play(()=>{const q=W.localPos; sx+=(q.x-sx)*0.12; sz+=(q.z-sz)*0.12; window.__cam={pos:[sx+ux*d-uz*side,q.y+h,sz+uz*d+ux*side],look:[sx-ux*1.5,q.y+0.9,sz-uz*1.5]};});
 await new Promise(r=>setTimeout(r,600));
 const secs=o.secs??5; __rec(name,secs); const t0=performance.now();
 await new Promise(r=>setTimeout(r,o.pre??500));
 while(performance.now()-t0<(secs-(o.stopBefore??1.4))*1000){ __steer(ux,uz); await new Promise(r=>setTimeout(r,33)); }
 W.input.setStick(0,0); if(o.flourish!==undefined) W.castSkill(o.flourish);
 const rest=secs*1000+900-(performance.now()-t0); if(rest>0) await new Promise(r=>setTimeout(r,rest));
 return window.__recResult;
};
