import * as THREE from 'three';

const app=document.querySelector('#app');
app.innerHTML=`<div id="hud"><div id="brand">DRIFT<span>LAND</span></div><div id="stats"><b id="speed">0</b><small>KM/H</small><em id="objective">Find the amber beacons</em></div><div id="minimap"><canvas id="map" width="190" height="190"></canvas></div></div><div id="toast">CHECKPOINT 1/8</div><div id="controls"><div class="group"><button data-key="ArrowLeft">◀</button><button data-key="ArrowRight">▶</button></div><div class="group"><button data-key="ArrowDown">▼</button><button class="gas" data-key="ArrowUp">▲</button></div></div>`;

const style=document.createElement('style');style.textContent=`*{box-sizing:border-box}body{margin:0;overflow:hidden;background:#7dbcf4;font-family:Arial,sans-serif;color:white}canvas{display:block}#hud{position:fixed;inset:0;pointer-events:none}#brand{position:absolute;left:28px;top:22px;font-weight:900;font-size:24px;letter-spacing:-1px;text-shadow:0 2px 10px #0005}#brand span{color:#ffc928}#stats{position:absolute;left:28px;bottom:28px;text-shadow:0 2px 8px #0008}#stats b{font-size:58px;font-style:italic}#stats small{font-weight:bold;margin-left:5px}#objective{display:block;font-size:13px;margin-top:-4px;text-transform:uppercase;letter-spacing:1px}#minimap{position:absolute;right:22px;top:22px;width:190px;height:190px;border:3px solid #ffffff55;border-radius:50%;overflow:hidden;background:#243b25cc;box-shadow:0 5px 25px #0005}#toast{position:absolute;left:50%;top:95px;transform:translate(-50%,-20px);font-weight:900;letter-spacing:2px;opacity:0;transition:.25s;text-shadow:0 2px 12px #000}#toast.show{opacity:1;transform:translate(-50%,0)}#controls{position:absolute;inset:auto 18px 20px;display:none;justify-content:space-between;pointer-events:none}.group{display:flex;gap:10px}button{width:62px;height:62px;border:1px solid #fff7;border-radius:50%;background:#182b32a8;color:white;font-size:22px;pointer-events:auto;touch-action:none}button.gas{background:#ffc928d9;color:#1b2325}@media(pointer:coarse),(max-width:800px){#controls{display:flex}#stats{bottom:105px}#stats b{font-size:42px}#minimap{width:130px;height:130px}#map{width:130px;height:130px}#objective{max-width:180px}}`;document.head.appendChild(style);

const scene=new THREE.Scene();scene.background=new THREE.Color(0x89c5ef);scene.fog=new THREE.Fog(0x89c5ef,260,650);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,1000);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;document.body.prepend(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xcce7ff,0x557044,2));const sun=new THREE.DirectionalLight(0xfff1c4,3);sun.position.set(-100,180,-80);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-180;sun.shadow.camera.right=180;sun.shadow.camera.top=180;sun.shadow.camera.bottom=-180;scene.add(sun);

const ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),new THREE.MeshStandardMaterial({color:0x6a9550,roughness:1}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;scene.add(ground);

function mat(c){return new THREE.MeshStandardMaterial({color:c,roughness:.8})}
function box(w,h,d,c,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);return m}

// Road network
const roadMat=mat(0x374149);
function road(x,z,w,d,r=0){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),roadMat);m.rotation.set(-Math.PI/2,r,0);m.position.set(x,.025,z);m.receiveShadow=true;scene.add(m);return m}
road(0,0,26,700);road(0,0,700,26);road(-190,120,22,430,.45);road(210,-150,22,480,-.55);
// roadside lines
function line(x,z,w,d,r=0){return box(w,.035,d,0xf2d85b,x,.04,z).rotation.set(0,r,0)}
for(let i=-340;i<341;i+=22){box(.12,.05,10,0xe9e3c8,i,.06,0);box(10,.05,.12,0xe9e3c8,0,.06,i)}

// terrain details: forests, rocks, houses, towers
const random=new THREE.MathUtils.seededRandom;
function seeded(n){let s=n; return()=>{s=(s*9301+49297)%233280;return s/233280}}
const rand=seeded(7);
for(let i=0;i<150;i++){let x=(rand()-.5)*900,z=(rand()-.5)*900;if(Math.abs(x)<35||Math.abs(z)<35||(Math.abs(x+190)<25&&z>-110&&z<370)||(Math.abs(x-210)<25&&z>-420&&z<100))continue;const h=7+rand()*9;const trunk=box(1.2,h,1.2,0x67452d,x,h/2,z);const crown=new THREE.Mesh(new THREE.ConeGeometry(5+rand()*3,h*.9,7),mat(i%3?0x2d713a:0x3b7d43));crown.position.set(x,h+4,z);crown.castShadow=true;scene.add(crown)}
for(let i=0;i<35;i++){const x=(rand()-.5)*800,z=(rand()-.5)*800;if(Math.abs(x)<30||Math.abs(z)<30)continue;const r=2+rand()*5;const rock=new THREE.Mesh(new THREE.DodecahedronGeometry(r,0),mat(0x777c72));rock.position.set(x,r*.7,z);rock.scale.y=.7;rock.castShadow=true;scene.add(rock)}
function house(x,z,c=0xded0ae){box(38,22,32,c,x,11,z);box(42,3,36,0x7a4d31,x,23,z);box(8,9,1,0x26394a,x,7,z+16.5);box(5,12,5,0x9ab0bd,x+10,6,z-16)}
house(-90,-100,0xe9dfc5);house(110,110,0xb9c6b1);house(-310,-220,0xd1b59a);house(300,250,0xcbd2ba);house(330,-310,0xe1c78e);

// checkpoint race loop
const checkpoints=[[-190,120],[210,-150],[110,110],[300,250],[-90,-100],[-310,-220],[330,-310],[0,300]];
const cpObjects=[];
for(let i=0;i<checkpoints.length;i++){const [x,z]=checkpoints[i];const g=new THREE.RingGeometry(6,8,32);const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:i===0?0xffc928:0x7b9c8a,transparent:true,opacity:.8,side:THREE.DoubleSide}));m.rotation.x=-Math.PI/2;m.position.set(x,2,z);scene.add(m);cpObjects.push(m);const pole=box(.5,12,.5,0xffda55,x,6,z);pole.castShadow=true}

// car
const car=new THREE.Group();const body=new THREE.Mesh(new THREE.BoxGeometry(5.2,1.5,9),mat(0xf26a3d));body.position.y=1.8;body.castShadow=true;car.add(body);const cabin=new THREE.Mesh(new THREE.BoxGeometry(4.5,1.5,4.2),mat(0x26353d));cabin.position.set(0,3.1,.2);cabin.castShadow=true;car.add(cabin);const spoiler=box(5,.25,.8,0x1d2528,0,3.6,-3.8);car.remove(spoiler);scene.remove(spoiler); // use local geometry instead
const spoilerMesh=new THREE.Mesh(new THREE.BoxGeometry(5,.25,.8),mat(0x1d2528));spoilerMesh.position.set(0,3.7,-3.8);car.add(spoilerMesh);
for(const x of [-3,3])for(const z of [-3,3]){const w=new THREE.Mesh(new THREE.CylinderGeometry(1.15,1.15,.8,16),mat(0x15191a));w.rotation.z=Math.PI/2;w.position.set(x,1,z);car.add(w)}
car.position.set(0,.1,25);scene.add(car);

let speed=0,heading=0,cpIndex=0,completed=false;const keys={};
addEventListener('keydown',e=>keys[e.key]=true);addEventListener('keyup',e=>keys[e.key]=false);
document.querySelectorAll('button').forEach(b=>{const k=b.dataset.key;const down=e=>{e.preventPreventDefault?.();keys[k]=true};b.addEventListener('pointerdown',e=>{e.preventDefault();keys[k]=true;b.setPointerCapture(e.pointerId)});b.addEventListener('pointerup',()=>keys[k]=false);b.addEventListener('pointercancel',()=>keys[k]=false)});

function toast(t){const el=document.querySelector('#toast');el.textContent=t;el.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove('show'),1400)}

function clamp(n,a,b){return Math.max(a,Math.min(b,n))}
function update(dt){const forward=keys.ArrowUp||keys.w||keys.W,back=keys.ArrowDown||keys.s||keys.S,left=keys.ArrowLeft||keys.a||keys.A,right=keys.ArrowRight||keys.d||keys.D;if(forward)speed+=22*dt;if(back)speed-=15*dt;if(!forward&&!back)speed*=Math.pow(.985,dt*60);speed=clamp(speed,-14,34);const steer=(left?1:0)-(right?1:0);if(Math.abs(speed)>1)heading+=steer*dt*1.5*(speed>=0?1:-1)*(clamp(Math.abs(speed)/10,.35,1));car.rotation.y=heading;car.position.x+=Math.sin(heading)*speed*dt;car.position.z+=Math.cos(heading)*speed*dt;car.position.x=clamp(car.position.x,-485,485);car.position.z=clamp(car.position.z,-485,485);document.querySelector('#speed').textContent=Math.round(Math.abs(speed)*7);const target=new THREE.Vector3(car.position.x-Math.sin(heading)*23,13,car.position.z-Math.cos(heading)*23);camera.position.lerp(target,.075);camera.lookAt(car.position.x,2,car.position.z);const [cx,cz]=checkpoints[cpIndex];if(car.position.distanceTo(new THREE.Vector3(cx,0,cz))<14){cpIndex++;if(cpIndex>=checkpoints.length){completed=true;toast('EXPEDITION COMPLETE');cpIndex=0}else toast(`CHECKPOINT ${cpIndex+1}/8`);cpObjects.forEach((o,i)=>o.material.color.set(i===cpIndex?0xffc928:0x7b9c8a))}}

const map=document.querySelector('#map'),ctx=map.getContext('2d');function drawMap(){ctx.clearRect(0,0,190,190);ctx.fillStyle='#344e32';ctx.fillRect(0,0,190,190);ctx.strokeStyle='#52605a';ctx.lineWidth=10;ctx.beginPath();ctx.moveTo(95,95);ctx.lineTo(95,2);ctx.moveTo(95,95);ctx.lineTo(188,95);ctx.moveTo(95,95);ctx.lineTo(95,188);ctx.moveTo(95,95);ctx.lineTo(2,95);ctx.stroke();ctx.fillStyle=completed?'#77e2a7':'#ffc928';checkpoints.forEach((p,i)=>{ctx.beginPath();ctx.arc(95+p[0]/485*88,95+p[1]/485*88,i===cpIndex?4:2,0,Math.PI*2);ctx.fill()});ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(95+car.position.x/485*88,95+car.position.z/485*88,4,0,Math.PI*2);ctx.fill()}

let last=performance.now();function animate(t){const dt=Math.min((t-last)/1000,.05);last=t;update(dt);cpObjects.forEach((o,i)=>{o.rotation.z+=dt*.5;o.position.y=2+Math.sin(t*.003+i)*.5});drawMap();renderer.render(scene,camera);requestAnimationFrame(animate)}requestAnimationFrame(animate);
addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});