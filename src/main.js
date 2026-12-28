import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';

const app=document.getElementById('app');
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;app.appendChild(renderer.domElement);renderer.domElement.className='game';
const scene=new THREE.Scene();scene.background=new THREE.Color(0x91bdd1);scene.fog=new THREE.Fog(0x91bdd1,35,180);
const camera=new THREE.PerspectiveCamera(52,innerWidth/innerHeight,.1,500);
const clock=new THREE.Clock();

const vehicleData=[
['Bicicleta oxidada',18,15,8,82,'#9a9a90'],['BMX / MTB',30,28,18,88,'#dc5b3b'],['Bicimoto',55,38,20,78,'#d9a41c'],['Ciclomotor 50cc',68,42,34,70,'#65a8a2'],['Moto 110–150cc',118,65,54,92,'#cf3d32'],['Enduro Trail',125,70,68,86,'#d4a52e'],['Naked Media',155,88,72,62,'#4e72a2'],['Superbike',230,98,86,42,'#f1eee7']
];
let selected=4, speed=0, distance=0, wheelAngle=0, wheelTime=0, mode='menu', cameraMode='follow', fallen=false, tutorial=false, cameraYaw=0, cameraPitch=.18, targetCameraYaw=0;
const keys={};

scene.add(new THREE.HemisphereLight(0xbfdcff,0x6a4d31,2));const sun=new THREE.DirectionalLight(0xffe1a3,2.8);sun.position.set(-30,60,20);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);

function mat(c,rough=1){return new THREE.MeshStandardMaterial({color:c,roughness:rough,flatShading:true})}
function mesh(g,m,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;scene.add(o);return o}

// road
document.body.insertAdjacentHTML('afterbegin',`<div class="ui"><div class="brand">WHEELIE<small>LINE</small></div><div class="menu" id="menu"><button id="garageBtn">01  Escoger vehículo</button><button id="tutorialBtn">02  Tutorial</button><button id="playBtn">03  Jugar</button></div><div class="corner"><button id="muteBtn">♪</button></div><div class="panel" id="panel"><div class="garageTitle">Garaje libre</div><button class="close menuClose">×</button><div class="vehicleList" id="vehicleList"></div><div class="specs" id="specs"></div></div><div class="hud" id="hud"><div class="controls">W / ↑ acelerar<br>S / ↓ freno trasero<br>A D inclinar<br>Arrastrar girar cámara</div><div class="records" id="records"></div><div class="speed" id="speed">0 <small>KM/H</small></div><div class="wheelie"><span>Wheelie</span><b id="wheelTime">0.0 s</b></div><div class="cameraModes"><button data-cam="follow" class="on">Trasera</button><button data-cam="side">Lateral</button><button data-cam="first">Manillar</button></div><div class="fall" id="fall">¡Caída!<br><button id="resetBtn">Volver a la recta</button></div></div><div class="touchControls"><button class="touchLeanL" data-key="a">←</button><button class="touchLeanR" data-key="d">→</button><button class="touchBrake" data-key="s">●</button><button class="touchGas" data-key="w">▲</button></div><div class="tutorialCard" id="tutorialCard"><b>TUTORIAL</b><br>Acelera, usa A/D para equilibrar y S para bajar la rueda</div></div>`);
const menuUI=document.querySelector('.menu'),panel=document.getElementById('panel'),hud=document.getElementById('hud');

function fillGround(){
  mesh(new THREE.PlaneGeometry(1000,1000),mat(0x9b9b66),0,-.02,0).rotation.x=-Math.PI/2;
  const road=mesh(new THREE.PlaneGeometry(16,1000),mat(0x343737),0,.01,0);road.rotation.x=-Math.PI/2;
  for(let z=-500;z<500;z+=12){const dash=mesh(new THREE.PlaneGeometry(.16,5),mat(0xe6e1c7),0,.025,z);dash.rotation.x=-Math.PI/2}
  for(let z=-500;z<500;z+=30){[-8,8].forEach(x=>{const post=mesh(new THREE.BoxGeometry(.12,2.5,.12),mat(0x9b8060),x,1.25,z);const arm=mesh(new THREE.BoxGeometry(1.8,.1,.1),mat(0x9b8060),x+(x<0?-.8:.8),2.45,z)})}
}
fillGround();

const scenery=[];
function addScenery(){
  for(let z=-160;z<220;z+=18){
    [-12,-18,12,18].forEach((side,i)=>{if(Math.random()<.55){const x=side+(Math.random()*4-2);if(i%2===0){const trunk=mesh(new THREE.CylinderGeometry(.12,.18,2,6),mat(0x70472d),x,1,z);const crown=mesh(new THREE.ConeGeometry(1.4,3.5,7),mat(i%2?0x3d6b3e:0x567c48),x,3.4,z)}else{mesh(new THREE.BoxGeometry(1.5,1.2,1.5),mat(0x8f6c3d),x,.6,z)}}});
  }
  for(let z=-180;z<220;z+=55){[-36,36].forEach(x=>{mesh(new THREE.ConeGeometry(9,18,7),mat(0x58705b),x,8,z);mesh(new THREE.ConeGeometry(7,14,7),mat(0x6a8270),-x*.7,7,z-15)})}
}
addScenery();

// sun/moon, clouds
const sunDisc=mesh(new THREE.CylinderGeometry(4,4,.4,8),mat(0xffcf55),-35,38,-150);sunDisc.rotation.x=Math.PI/2;
for(let i=0;i<8;i++)mesh(new THREE.BoxGeometry(8,1.4,2),mat(0xdde3d7),-70+i*24,30+Math.random()*8,-95-Math.random()*40);

let rider, bike, wheels=[];
function buildBike(){
  if(rider)scene.remove(rider);if(bike)scene.remove(bike);wheels=[];
  rider=new THREE.Group();bike=new THREE.Group();
  const col=vehicleData[selected][5];
  const frame=mat(col),dark=mat(0x17191a),metal=mat(0x8b9290),skin=mat(0xb88362);
  const scale=selected<2?0.82:1;
  bike.scale.setScalar(scale);
  function bm(g,m,p){const o=new THREE.Mesh(g,m);o.position.set(...p);o.castShadow=true;bike.add(o);return o}
  bm(new THREE.BoxGeometry(.12,.12,2.2),frame,[0,.65,0]);bm(new THREE.BoxGeometry(.12,.12,1.25),frame,[0,1.05,-.55]).rotation.x=.65;
  bm(new THREE.BoxGeometry(.18,.18,1.1),metal,[0,.62,1.05]).rotation.x=-.75;
  [-1,1].forEach(side=>{const torus=new THREE.Mesh(new THREE.TorusGeometry(.58,.09,6,14),dark);torus.position.set(0,.58,side*1.05);torus.rotation.y=Math.PI/2;torus.castShadow=true;bike.add(torus);wheels.push(torus)});
  bm(new THREE.CylinderGeometry(.07,.07,.7,6),dark,[0,1.1,.55]).rotation.z=Math.PI/2;
  bike.position.set(0,0,0);scene.add(bike);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.35,7,6),new THREE.MeshStandardMaterial({color:0xe3dfd1,flatShading:true}));head.position.set(0,2.05,.12);head.castShadow=true;rider.add(head);
  const helmet=new THREE.Mesh(new THREE.SphereGeometry(.38,7,6,0,Math.PI*2,0,Math.PI/2),mat(0x252829));helmet.position.set(0,2.22,.12);rider.add(helmet);
  const torso=new THREE.Mesh(new THREE.BoxGeometry(.75,1.1,.48),mat(0x202829));torso.position.set(0,1.35,.02);torso.rotation.x=.15;rider.add(torso);
  [-.32,.32].forEach(x=>{const leg=new THREE.Mesh(new THREE.CylinderGeometry(.12,.16,.95,6),mat(0x263b52));leg.position.set(x,.75,.35);leg.rotation.x=.75;rider.add(leg)});
  rider.position.set(0,.05,-.05);scene.add(rider);
}
buildBike();

function fillGarage(){const list=document.getElementById('vehicleList');list.innerHTML='';vehicleData.forEach((v,i)=>{const b=document.createElement('button');b.className='vehicle'+(i===selected?' selected':'');b.innerHTML=`<b>${v[0]}</b><span>${v[1]} km/h · ${v[2]} aceleración</span>`;b.onclick=()=>{selected=i;buildBike();fillGarage();fillSpecs();tryEngine()};list.appendChild(b)})}
function fillSpecs(){const v=vehicleData[selected];document.getElementById('specs').innerHTML=`<h3>${v[0]}</h3>${[['Velocidad punta',v[1]],['Aceleración',v[2]],['Peso',v[3]],['Facilidad wheelie',v[4]]].map(s=>`<div class="stat">${s[0]}<div class="bar"><i style="width:${s[1]}%"></i></div></div>`).join('')}<button class="rideButton" id="rideSelected">Jugar con este vehículo</button>`;document.getElementById('rideSelected').onclick=()=>startGame(false)}
fillGarage();fillSpecs();

let audioCtx,engineOsc,engineGain;
function tryEngine(){if(!audioCtx){audioCtx=new AudioContext();engineOsc=audioCtx.createOscillator();engineGain=audioCtx.createGain();engineOsc.type='sawtooth';engineOsc.frequency.value=70;engineGain.gain.value=.025;engineOsc.connect(engineGain).connect(audioCtx.destination);engineOsc.start()}else if(audioCtx.state==='suspended')audioCtx.resume();engineOsc.frequency.setTargetAtTime(55+speed*2+selected*8,audioCtx.currentTime,.05)}
function engineUpdate(){if(engineOsc&&audioCtx&&!muted){engineOsc.frequency.setTargetAtTime(45+speed*(selected<2?1.4:.75),audioCtx.currentTime,.05);engineGain.gain.setTargetAtTime(mode==='game'?.035:.012,audioCtx.currentTime,.08)}else if(engineGain)engineGain.gain.setTargetAtTime(0,audioCtx.currentTime,.05)}let muted=false;

document.getElementById('garageBtn').onclick=()=>{panel.classList.add('active');menuUI.style.display='none';document.querySelector('.brand').style.display='none';fillGarage();fillSpecs();tryEngine()};document.querySelector('.menuClose').onclick=()=>{panel.classList.remove('active');menuUI.style.display='flex';document.querySelector('.brand').style.display='block'};document.getElementById('playBtn').onclick=()=>startGame(false);document.getElementById('tutorialBtn').onclick=()=>startGame(true);document.getElementById('muteBtn').onclick=()=>{muted=!muted;document.getElementById('muteBtn').textContent=muted?'×':'♪';tryEngine()};
function startGame(t){mode='game';tutorial=t;menuUI.style.display='none';document.querySelector('.brand').style.display='none';panel.classList.remove('active');hud.classList.add('active');document.getElementById('tutorialCard').classList.toggle('active',t);speed=0;distance=0;wheelAngle=0;wheelTime=0;fallen=false;document.getElementById('fall').classList.remove('active');tryEngine();updateRecords()}
document.getElementById('resetBtn').onclick=()=>{fallen=false;speed=0;wheelAngle=0;document.getElementById('fall').classList.remove('active')};
document.querySelectorAll('[data-cam]').forEach(b=>b.onclick=()=>{cameraMode=b.dataset.cam;document.querySelectorAll('[data-cam]').forEach(x=>x.classList.remove('on'));b.classList.add('on')});

addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key==='Escape'&&mode==='game'){mode='menu';hud.classList.remove('active');menuUI.style.display='flex';document.querySelector('.brand').style.display='block';document.getElementById('tutorialCard').classList.remove('active')}});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
document.querySelectorAll('.touchControls button').forEach(b=>{const k=b.dataset.key;const down=e=>{e.preventDefault();keys[k]=true};b.addEventListener('pointerdown',down);b.addEventListener('pointerup',()=>keys[k]=false);b.addEventListener('pointerleave',()=>keys[k]=false)});
let dragging=false,lastX=0,lastY=0;renderer.domElement.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;lastY=e.clientY});addEventListener('pointerup',()=>dragging=false);addEventListener('pointermove',e=>{if(dragging){targetCameraYaw+=(e.clientX-lastX)*.008;cameraPitch=Math.max(-.15,Math.min(.55,cameraPitch+(e.clientY-lastY)*.004));lastX=e.clientX;lastY=e.clientY}});

function updateRecords(){const k='wheelie_'+selected;const r=JSON.parse(localStorage.getItem(k)||'{"distance":0,"speed":0,"wheelie":0}');document.getElementById('records').innerHTML=`Mejor distancia ${Math.floor(r.distance)} m<br>Máxima ${Math.floor(r.speed)} km/h<br>Wheelie ${r.wheelie.toFixed(1)} s`}
function saveRecord(){const k='wheelie_'+selected;const r=JSON.parse(localStorage.getItem(k)||'{"distance":0,"speed":0,"wheelie":0}');r.distance=Math.max(r.distance,distance);r.speed=Math.max(r.speed,speed);r.wheelie=Math.max(r.wheelie,wheelTime);localStorage.setItem(k,JSON.stringify(r))}

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.033),t=clock.elapsedTime;
  if(mode==='menu'){
    cameraYaw=t*.09;const rad=cameraYaw;camera.position.set(Math.sin(rad)*7,2.8,Math.cos(rad)*7);camera.lookAt(0,1,0);sunDisc.rotation.z=t*.01;
  }else{
    const accel=(keys.w||keys.arrowup)?1:0,brake=(keys.s||keys.arrowdown)?1:0;
    const max=vehicleData[selected][1];if(!fallen){speed+=(accel*(vehicleData[selected][2]/26)-brake*(18)*(speed>0?1:.2))*dt*10;speed=Math.max(0,Math.min(max,speed));distance+=speed/3.6*dt;
      const tilt=(keys.a||keys.arrowleft?-1:0)+(keys.d||keys.arrowright?1:0);
      wheelAngle+=((tilt*-.018)+(accel*.014)-brake*.025)*dt*18;wheelAngle*=1-dt*.45;wheelAngle=Math.max(-.18,Math.min(.68,wheelAngle));
      if(Math.abs(wheelAngle)>0.58){fallen=true;document.getElementById('fall').classList.add('active');saveRecord()}if(wheelAngle>.22&&accel)wheelTime+=dt;else wheelTime=Math.max(0,wheelTime-dt*.5);
    }
    const groundAngle=fallen?.9:wheelAngle;
    bike.rotation.x=-groundAngle;rider.rotation.x=-groundAngle*.95;
    bike.position.z=-.15;rider.position.z=-.15;
    wheels.forEach(w=>w.rotation.x-=speed*dt*.05);
    cameraYaw+=(targetCameraYaw-cameraYaw)*.08;if(!dragging&&!cameraYaw)cameraYaw*=.95;
    let cp=new THREE.Vector3(0,3.2,-7.5);if(cameraMode==='side')cp=new THREE.Vector3(-7,2.8,0);if(cameraMode==='first')cp=new THREE.Vector3(0,2.15,.15);
    cp.applyAxisAngle(new THREE.Vector3(0,1,0),cameraMode==='follow'?cameraYaw:0);camera.position.lerp(cp,1-Math.pow(.001,dt));camera.lookAt(0,1.2,0);
    camera.fov=52+(speed/max)*8;camera.updateProjectionMatrix();
    document.getElementById('speed').innerHTML=`${Math.floor(speed)} <small>KM/H</small>`;document.getElementById('wheelTime').textContent=wheelTime.toFixed(1)+' s';
  }
  engineUpdate();renderer.render(scene,camera);
}

function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}addEventListener('resize',resize);resize();animate();
