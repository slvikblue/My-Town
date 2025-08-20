import * as THREE from 'https://unpkg.com/three@0.159.0/build/three.module.js';
import { OrbitControls } from 'https://unpkg.com/three@0.159.0/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.159.0/examples/jsm/loaders/GLTFLoader.js';

// Basic scene
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x071018);
const camera = new THREE.PerspectiveCamera(60, innerWidth/innerHeight, 0.1, 2000); camera.position.set(0,45,80);
const renderer = new THREE.WebGLRenderer({antialias:true}); renderer.setSize(innerWidth, innerHeight); renderer.setPixelRatio(Math.min(2, devicePixelRatio||1));
document.body.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;

// lights
scene.add(new THREE.HemisphereLight(0xbdd3ff,0x081018,0.6));
const dir = new THREE.DirectionalLight(0xffffff,0.9); dir.position.set(40,80,30); scene.add(dir);

// ground
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600,1600), new THREE.MeshStandardMaterial({color:0x08313a}));
ground.rotation.x = -Math.PI/2; scene.add(ground);

// groups
const cars = []; const pedestrians = []; const buildings = new THREE.Group(); scene.add(buildings);

// add simple buildings
function addBuilding(x,z,w,d,h,color){ const geo=new THREE.BoxGeometry(w,h,d); const mat=new THREE.MeshStandardMaterial({color:color||0x101720}); const m=new THREE.Mesh(geo,mat); m.position.set(x,h/2,z); buildings.add(m); return m; }
for(let x=-240;x<=240;x+=80){ for(let z=-240;z<=240;z+=80){ if(Math.random()<0.6) addBuilding(x+Math.random()*10-5,z+Math.random()*10-5,12+Math.random()*24,12+Math.random()*24,8+Math.random()*48); }}

// loader and audio
const gltfLoader = new GLTFLoader();
const listener = new THREE.AudioListener(); camera.add(listener);
const audioLoader = new THREE.AudioLoader();
const sirenBuf = {}; const engineBuf = {};
audioLoader.load('assets/sounds/siren_real.wav', b=>sirenBuf['wail']=b);
audioLoader.load('assets/sounds/engine_real.wav', b=>engineBuf['engine']=b);
audioLoader.load('assets/sounds/horn.wav', b=>sirenBuf['stomp']=b);
audioLoader.load('assets/sounds/stop.wav', b=>sirenBuf['stop']=b);

// spawn player car
const player = { obj:new THREE.Group(), inVehicle:false, vehicle:null, money:200 };
(function(){ const body=new THREE.Mesh(new THREE.BoxGeometry(3,1.2,5), new THREE.MeshStandardMaterial({color:0x66d38f})); body.position.y=0.6; player.obj.add(body); scene.add(player.obj); player.obj.position.set(0,0.6,0); })();

// spawn NPC cars
function spawnCar(role='civil'){
  const g=new THREE.Group();
  const mat=new THREE.MeshStandardMaterial({color:0xa0b3c9});
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.2,1,4.2), mat); body.position.y=0.6; g.add(body);
  // random pos
  const horizontal = Math.random()<0.5;
  if(horizontal){ g.position.set(-600+Math.random()*1200,0.6,(Math.round(Math.random()*6)-3)*48); } else { g.position.set((Math.round(Math.random()*6)-3)*48,0.6,-600+Math.random()*1200); g.rotation.y = Math.PI/2; }
  scene.add(g);
  const obj={obj:g,role:role,speed:2+Math.random()*2,stolen:false,fleeing:false,undercover:(role==='police' && Math.random()<0.25)};
  // attach engine sound when buffer available
  setTimeout(()=>{ if(engineBuf['engine']){ const s=new THREE.PositionalAudio(listener); s.setBuffer(engineBuf['engine']); s.setLoop(true); s.setRefDistance(30); s.setVolume(0.25); g.add(s); s.play(); } },500);
  cars.push(obj);
  return obj;
}
for(let i=0;i<40;i++) spawnCar();
for(let i=0;i<6;i++){ spawnCar('police'); }

// mini map draw
const mini=document.getElementById('miniCanvas'); const mctx=mini.getContext('2d');
function drawMini(){ mctx.fillStyle='#071018'; mctx.fillRect(0,0,160,160); mctx.fillStyle='#66d38f'; mctx.fillRect(78,78,4,4); }
drawMini();

function showToast(s){ const t=document.getElementById('toast'); t.textContent=s; t.style.opacity='1'; setTimeout(()=>t.style.opacity='0',1800); }

// interaction: steal nearest car
function stealNearestCar(){
  let closest=null, cd=1e9;
  for(const c of cars){ const d=c.obj.position.distanceTo(player.obj.position); if(d<cd){ cd=d; closest=c; } }
  if(closest && cd<6){ closest.stolen=true; closest.fleeing=true; showToast('Auto ukradeno!'); player.money+=80; } else showToast('Žádné auto nablízku'); 
}
window.addEventListener('keydown', e=>{ if(e.key==='e') stealNearestCar(); if(e.key==='v') enterNearestPolice(); });

// enter police vehicle
function enterNearestPolice(){
  let closest=null, cd=1e9;
  for(const c of cars){ if(c.role==='police'){ const d=c.obj.position.distanceTo(player.obj.position); if(d<cd){ cd=d; closest=c; } } }
  if(closest && cd<6){ player.inVehicle=true; player.vehicle=closest; showToast('Nastoupil jsi do policejního auta'); document.getElementById('policeControls').style.display='block'; }
  else showToast('Žádné policejní auto nablízku');
}

// police controls UI actions
document.getElementById('btnSiren').addEventListener('click', ()=>{
  if(!player.inVehicle) return showToast('Nejsi v policejním autě'); 
  const v=player.vehicle; if(!v.siren){ v.siren = new THREE.PositionalAudio(listener); const buf = sirenBuf['wail']||sirenBuf['stomp']; if(buf){ v.siren.setBuffer(buf); v.siren.setLoop(true); v.siren.setRefDistance(40); v.obj.add(v.siren); v.siren.play(); showToast('Siréna zapnuta'); } } else { try{ v.siren.stop(); v.obj.remove(v.siren); }catch(e){} v.siren=null; showToast('Siréna vypnuta'); }
});
document.getElementById('btnReveal').addEventListener('click', ()=>{
  if(!player.inVehicle) return showToast('Nejsi v policejním autě');
  const v=player.vehicle; v.revealed=true; // add light
  addPoliceLights(v.obj);
  showToast('Světla zapnuta');
});
document.getElementById('btnSpike').addEventListener('click', ()=>{ deploySpike(); });
document.getElementById('btnArrest').addEventListener('click', ()=>{ arrestNearest(); });

// spike strips
const spikes = [];
function deploySpike(){
  const pos = player.vehicle ? player.vehicle.obj.position.clone() : player.obj.position.clone();
  pos.z += 8;
  spikes.push(pos);
  showToast('Spike strip nasazen');
}

// arrest
function arrestNearest(){
  let target=null, td=1e9;
  for(const c of cars){ if(c.stolen){ const d=c.obj.position.distanceTo(player.vehicle?player.vehicle.obj.position:player.obj.position); if(d<td){ td=d; target=c; } } }
  if(target && td<10){ target.stolen=false; target.fleeing=false; showToast('Zadržen zloděj'); player.money+=50; } else showToast('Nic k zatčení blízko');
}

// police lights visual
function addPoliceLights(obj){
  // add two point lights
  const l1=new THREE.PointLight(0x2b6bff,1,10); l1.position.set(0,1.8,0.6);
  const l2=new THREE.PointLight(0xff2b2b,1,10); l2.position.set(0,1.8,-0.6);
  obj.add(l1); obj.add(l2);
  // animate blinking via userData
  obj.userData.lights = [l1,l2]; obj.userData.lightTimer=0;
}

// update NPC behavior
let last=performance.now();
function update(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  // NPC movement
  for(const c of cars){
    if(c.fleeing){ const dir=new THREE.Vector3().subVectors(c.obj.position, player.obj.position); dir.y=0; dir.normalize(); c.obj.position.addScaledVector(dir, dt*20); c.obj.rotation.y = Math.atan2(dir.x, dir.z); }
    else { const fwd = new THREE.Vector3(0,0,-1).applyQuaternion(c.obj.quaternion); c.obj.position.addScaledVector(fwd, dt*c.speed); if(Math.random()<0.01) c.obj.rotation.y += (Math.random()<0.5?-1:1)*Math.PI/2; }
    // spikes interaction
    for(const s of spikes){ if(c.obj.position.distanceTo(s)<3){ // puncture - stop car
        c.speed=0.5; c.fleeing=false; // play crash sound
        if(sirenBuf['stop']){ const sfx=new THREE.PositionalAudio(listener); sfx.setBuffer(sirenBuf['stop']); sfx.setRefDistance(20); c.obj.add(sfx); sfx.play(); setTimeout(()=>{ try{sfx.stop(); c.obj.remove(sfx);}catch(e){} },1200); }
    } }
    // police auto-detect stolen cars
    if(c.role==='police' && !c.chasing){
      // find nearest stolen
      let nearest=null, nd=1e9;
      for(const t of cars){ if(t.stolen){ const d=c.obj.position.distanceTo(t.obj.position); if(d<nd){ nd=d; nearest=t; } } }
      if(nearest && nd<250){ c.chasing=true; c.chaseTarget=nearest; if(!c.undercover){ if(!c.siren){ c.siren = new THREE.PositionalAudio(listener); const buf=sirenBuf['wail']||sirenBuf['stomp']; if(buf){ c.siren.setBuffer(buf); c.siren.setLoop(true); c.siren.setRefDistance(40); c.obj.add(c.siren); c.siren.play(); } } } }
    }
    // if chasing update target
    if(c.chasing && c.chaseTarget){ const dir=new THREE.Vector3().subVectors(c.chaseTarget.obj.position,c.obj.position); dir.y=0; if(dir.length()>2){ dir.normalize(); c.obj.position.addScaledVector(dir, dt*12); c.obj.rotation.y=Math.atan2(dir.x,dir.z); } else { // reached
        c.chasing=false; if(c.siren){ try{ c.siren.stop(); c.obj.remove(c.siren);}catch(e){} c.siren=null; }
        if(c.chaseTarget){ c.chaseTarget.fleeing=false; c.chaseTarget.stolen=false; showToast('Policie zadržela vozidlo'); player.money+=50; c.chaseTarget=null; }
    } }
    // lights blinking
    if(c.obj.userData.lights){ c.obj.userData.lightTimer += dt; if(c.obj.userData.lightTimer>0.5){ const tmp=c.obj.userData.lights; tmp[0].intensity = tmp[0].intensity>0?0:1; tmp[1].intensity = tmp[1].intensity>0?0:1; c.obj.userData.lightTimer=0; } }
  }
  // camera follow
  controls.target.lerp(player.obj.position,0.12);
  camera.position.lerp(new THREE.Vector3(player.obj.position.x- Math.sin(0)*30, player.obj.position.y+18, player.obj.position.z+Math.cos(0)*30), 0.08);
  renderer.render(scene,camera);
  requestAnimationFrame(update);
}
requestAnimationFrame(update);

// resize
window.addEventListener('resize', ()=>{ renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix(); });

// expose some to window for debug
window.game = { cars, player };
