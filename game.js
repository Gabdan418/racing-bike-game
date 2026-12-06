import * as THREE from 'three';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias:true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87a9bd);
scene.fog = new THREE.Fog(0x87a9bd, 180, 520);

const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 800);
scene.add(new THREE.HemisphereLight(0xc7e5ff, 0x3d4a32, 2.1));
const sun = new THREE.DirectionalLight(0xfff1d6, 3.2);
sun.position.set(-60, 100, 35); sun.castShadow=true;
sun.shadow.mapSize.set(2048,2048); sun.shadow.camera.left=-90; sun.shadow.camera.right=90;
sun.shadow.camera.top=90; sun.shadow.camera.bottom=-90; scene.add(sun);

const world = new THREE.Group(); scene.add(world);
const roadWidth = 24;

function curvePoint(t) {
  const x = 58 * Math.sin(t * 0.55) + 20 * Math.sin(t * 1.13);
  const z = t * 15;
  const y = 2 + 5 * Math.sin(t * 0.31) + 2.5 * Math.sin(t * 0.73);
  return new THREE.Vector3(x,y,z);
}
function curveTangent(t) { return curvePoint(t+0.01).sub(curvePoint(t-0.01)).normalize(); }

const roadShape = new THREE.Shape();
roadShape.moveTo(-roadWidth/2, -10); roadShape.lineTo(roadWidth/2,-10);
roadShape.lineTo(roadWidth/2,3300); roadShape.lineTo(-roadWidth/2,3300); roadShape.closePath();

// Terrain and road strips are sampled around a smooth 220 m course.
const roadMat = new THREE.MeshStandardMaterial({color:0x242a2c, roughness:.88});
const groundMat = new THREE.MeshStandardMaterial({color:0x527a43, roughness:1});
const roadVerts=[], roadIndices=[], terrainVerts=[], terrainIndices=[];
const samples=500;
for(let i=0;i<=samples;i++) {
  const t=i/samples*220;
  const c=curvePoint(t/15), tan=curveTangent(t/15);
  const side=new THREE.Vector3(-tan.z,0,tan.x).normalize();
  for(const s of [-1,1]) {
    const p=c.clone().addScaledVector(side,s*roadWidth/2); roadVerts.push(p.x,p.y,p.z);
    const g=c.clone().addScaledVector(side,s*70); terrainVerts.push(g.x,g.y-1.2,g.z);
  }
  if(i<samples) {
    const n=i*2; roadIndices.push(n,n+1,n+2,n+1,n+3,n+2);
    terrainIndices.push(n,n+1,n+2,n+1,n+3,n+2);
  }
}
function meshFrom(verts, indices, material) {
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3)); g.setIndex(indices); g.computeVertexNormals();
  const m=new THREE.Mesh(g,material); m.receiveShadow=true; m.castShadow=true; world.add(m); return m;
}
meshFrom(roadVerts,roadIndices,roadMat); meshFrom(terrainVerts,terrainIndices,groundMat);

// Curbs and start line.
const curbMat = new THREE.MeshStandardMaterial({color:0xecebe2,roughness:.7});
for(let i=0;i<=220;i+=4) {
  const c=curvePoint(i/15), tan=curveTangent(i/15), side=new THREE.Vector3(-tan.z,0,tan.x).normalize();
  for(const s of [-1,1]) {
    const p=c.clone().addScaledVector(side,s*(roadWidth/2+1));
    const curb=new THREE.Mesh(new THREE.BoxGeometry(.8,.25,4), curbMat); curb.position.copy(p); curb.position.y+=.12;
    curb.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),tan); world.add(curb);
  }
}
const lineMat=new THREE.MeshBasicMaterial({color:0xffffff});
for(let x=-roadWidth/2;x<roadWidth/2;x+=2) { const line=new THREE.Mesh(new THREE.PlaneGeometry(1.7,.25),lineMat); line.rotation.x=-Math.PI/2; line.position.set(x,curvePoint(.01).y+.03,curvePoint(.01).z); world.add(line); }

// Low-poly motorcycle assembled from simple parts.
const bike=new THREE.Group(); scene.add(bike);
const red=new THREE.MeshStandardMaterial({color:0xe83f32,metalness:.45,roughness:.28});
const dark=new THREE.MeshStandardMaterial({color:0x101418,metalness:.7,roughness:.35});
const tyre=new THREE.MeshStandardMaterial({color:0x090909,roughness:.95});
for(const z of [-1.05,1.05]) {
  const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.16,20),tyre); wheel.rotation.z=Math.PI/2; wheel.position.z=z*1.7; wheel.castShadow=true; bike.add(wheel);
}
const frame=new THREE.Mesh(new THREE.BoxGeometry(.65,.7,2.4),red); frame.position.y=.75; frame.castShadow=true; bike.add(frame);
const seat=new THREE.Mesh(new THREE.BoxGeometry(.58,.12,1),dark); seat.position.set(0,1.18,-.15); bike.add(seat);
const fork=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,1.5,10),dark); fork.rotation.x=.8; fork.position.set(0,.85,-1.15); bike.add(fork);
const handle=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.4,8),dark); handle.rotation.z=Math.PI/2; handle.position.set(0,1.25,-1.25); bike.add(handle);

const rider=new THREE.Group(); rider.position.set(0,1.35,-.25); bike.add(rider);
const suit=new THREE.Mesh(new THREE.CapsuleGeometry(.34,.55,4,8),red); suit.rotation.x=.35; suit.castShadow=true; rider.add(suit);
const helmet=new THREE.Mesh(new THREE.SphereGeometry(.31,16,12),dark); helmet.position.set(0,.55,-.35); helmet.castShadow=true; rider.add(helmet);

const keys={}; addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key==='Enter')startRun();if(e.key.toLower=='r')resetBike();});
addEventListener('keyup',e=>{keys[e.key.toLowerCase()]=false;});

let courseT=0, speed=0, heading=0, lateral=0, started=false, finished=false, startTime=0, elapsed=0;
const timeEl=document.getElementById('time'), speedEl=document.getElementById('speed'), bestEl=document.getElementById('best'), statusEl=document.getElementById('status');
let best=Number(localStorage.getItem('velocityTrialBest'))||0;
if(best) bestEl.textContent=formatTime(best);
function formatTime(ms){ const m=Math.floor(ms/60000), s=Math.floor(ms%60000/1000), u=Math.floor(ms%1000); return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}.${String(u).padStart(3,'0')}`; }
function resetBike(){ courseT=0;speed=0;lateral=0;heading=0;elapsed=0;finished=false;started=false;startTime=0;document.getElementById('startPanel').classList.remove('hidden');statusEl.textContent='PRESS ENTER TO START'; }
function startRun(){ if(finished||started)return; document.getElementById('startPanel').classList.add('hidden');started=true;startTime=performance.now();statusEl.textContent='SET YOUR PACE'; }
 document.getElementById('start').addEventListener('click',startRun);

const clock=new THREE.Clock();
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
addEventListener('resize',resize); resize();

function animate(){
  requestAnimationFrame(animate); const dt=Math.min(clock.getDelta(),.033);
  if(started&&!finished){
    elapsed=performance.now()-startTime; timeEl.textContent=formatTime(elapsed);
    const throttle=keys.w||keys.arrowup, brake=keys.s||keys.arrowdown;
    if(throttle) speed+=18*dt; else speed-=5*dt;
    if(brake) speed-=32*dt; speed=THREE.MathUtils.clamp(speed,0,72);
    const steer=(keys.a||keys.arrowleft?1:0)-(keys.d||keys.arrowright?1:0);
    heading+=steer*speed*.018*dt;
    lateral+=steer*speed*.035*dt*(1-Math.abs(lateral)*.012);
    lateral=THREE.MathUtils.clamp(lateral,-10.2,10.2);
    courseT+=speed*dt*.06;
    if(courseT>=220){ courseT=220;finished=true;speed=0; const final=elapsed;if(!best||final<best){best=final;localStorage.setItem('velocityTrialBest',final);bestEl.textContent=formatTime(best);}statusEl.textContent=`FINISH · ${formatTime(final)} · R TO RESET`; }
  }
  const curveT=Math.max(0,courseT/15); const center=curvePoint(curveT); const tangent=curveTangent(curveT);
  const side=new THREE.Vector3(-tangent.z,0,tangent.x).normalize(); const bikePos=center.clone().addScaledVector(side,lateral);
  bike.position.copy(bikePos); bike.position.y+=.12;
  bike.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),tangent);
  bike.rotateY(-heading);
  bike.rotateZ(THREE.MathUtils.clamp(-heading*.8,-.35,.35));

  const camOffset=new THREE.Vector3(0,5.2,-10).applyQuaternion(bike.quaternion);
  const target=camera.position.clone(); target.add(camOffset);
  camera.position.lerp(bikePos.clone().add(camOffset),1-Math.pow(.001,dt));
  const look=bikePos.clone().addScaledVector(tangent,12); look.y+=2; camera.lookAt(look);
  sun.position.set(bikePos.x-60,bikePos.y+100,bikePos.z+35);
  speedEl.textContent=`${String(Math.round(speed*3.6)).padStart(3,'0')} km/h`;
  renderer.render(scene,camera);
}
animate();
