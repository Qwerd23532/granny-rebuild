import * as THREE from 'three';

const FLOOR_H=3.35, ROOM_X=[-8,0,8], ROOM_Z=[-3.8,3.8];
const ITEM_NAMES={
  flat_key:'Ключ от квартиры',blue_key:'Синий ключ',red_key:'Красный ключ',roof_key:'Ключ на крышу',basement_key:'Ключ в подвал',
  screwdriver:'Отвёртка',front_key:'Ключ от входа',fuse:'Предохранитель',door_handle:'Дверная ручка',
  rotor_part:'Деталь ротора',radio_battery:'Аккумулятор рации',valve:'Вентиль',drain_key:'Ключ от технического люка',
  safe_note:'Записка с кодом',spare_key:'Запасной ключ',basement_pass:'Пропуск в подвал'
};
const ITEM_COLORS={flat_key:0xd9b15b,blue_key:0x4389d5,red_key:0xc74747,roof_key:0xd6c6a1,basement_key:0x6a9c7d,screwdriver:0xe6a638,front_key:0xd6b76c,fuse:0xd9d7c8,door_handle:0x9b9b9b,rotor_part:0x788b91,radio_battery:0x6f9c63,valve:0x7d8b8c,drain_key:0x4f897e,safe_note:0xf0dfb8,spare_key:0xb78b4b,basement_pass:0x7b9b9c};
const DIFF={peaceful:{speed:0,range:0},easy:{speed:1.55,range:8},normal:{speed:2.05,range:11},hard:{speed:2.55,range:14},nightmare:{speed:3.0,range:17}};
const labelFloor=n=>n===-1?'ПОДВАЛ':n===5?'КРЫША':(n+1)+' ЭТАЖ';

export class Game{
  constructor(root,settings,onExit){
    this.root=root;this.settings=settings;this.onExit=onExit;this.disposed=false;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(settings.dark?0x171719:0x77716b);this.scene.fog=new THREE.Fog(settings.dark?0x171719:0x77716b,12,settings.dark?42:65);
    this.camera=new THREE.PerspectiveCamera(76,innerWidth/innerHeight,.08,120);this.camera.rotation.order='YXZ';
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));this.renderer.setSize(innerWidth,innerHeight);this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;root.appendChild(this.renderer.domElement);
    this.player={x:-8,z:3.8,floor:0,yaw:0,pitch:0,crouch:false,hidden:false};this.keys={};this.inventory=[];this.opened=new Set();this.colliders=[];this.targets=[];this.messages=[];this.messageTimer=0;this.granny={x:0,z:0,floor:0,mesh:null,mode:'patrol',timer:0,stun:0,patrol:0};this.elapsed=0;this.last=performance.now();this.caught=false;this.won=false;this.mapVisible=false;
    this.raycaster=new THREE.Raycaster();this.center=new THREE.Vector2(0,0);this.makeLights();this.buildBuilding();this.makeGranny();this.makeHud();this.bind();this.tick();
    this.showMessage('Ты проснулся в чужой квартире. Найди ключ и выберись в подъезд.',5);
  }
  floorY(n){return n*FLOOR_H}
  makeLights(){
    this.scene.add(new THREE.HemisphereLight(0xb7b2aa,0x211c1a,this.settings.dark?.45:1.0));
    const sun=new THREE.DirectionalLight(0xffdfbd,this.settings.dark?.55:1.35);sun.position.set(-8,18,8);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);this.scene.add(sun);
    const bulb=new THREE.PointLight(0xffc98d,this.settings.dark?1.1:0.35,24);bulb.position.set(0,4,0);this.scene.add(bulb);
  }
  mat(color,roughness=.88){return new THREE.MeshStandardMaterial({color,roughness})}
  box(x,y,z,w,h,d,color,opts={}){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),this.mat(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;this.scene.add(m);
    if(opts.solid!==false)this.colliders.push(new THREE.Box3().setFromObject(m));
    if(opts.target){m.userData=opts.target;this.targets.push(m)}
    return m;
  }
  wall(x,z,w,d,y,level){
    return this.box(x,y+1.45,z,w,2.9,d,0x71665d);
  }
  addTarget(mesh,data){mesh.userData=data;this.targets.push(mesh);return mesh}
  addItem(kind,x,z,floor,hidden=false){
    const y=this.floorY(floor)+.38;const group=new THREE.Group();group.position.set(x,y,z);
    const color=ITEM_COLORS[kind]||0xd8c6a3;
    const body=new THREE.Mesh(new THREE.BoxGeometry(.34,.13,.16),this.mat(color));body.castShadow=true;group.add(body);
    const ring=new THREE.Mesh(new THREE.TorusGeometry(.11,.025,6,12),this.mat(0x302722));ring.rotation.x=Math.PI/2;ring.position.y=.1;group.add(ring);
    group.visible=!hidden;this.scene.add(group);this.addTarget(body,{type:'item',kind,group,hidden});return group;
  }
  addContainer(x,z,floor,name,item,kind='drawer'){
    const y=this.floorY(floor);const body=this.box(x,y+.48,z,.82,.86,.62,kind==='wardrobe'?0x4a3730:0x73523c,{solid:false});
    const top=this.box(x,y+.93,z,.9,.09,.68,0x8c6547,{solid:false});
    this.addTarget(top,{type:'container',name,item,opened:false,kind,body,top});
    if(item)this.addItem(item,x,y?z+.1:z,floor,true);
    return body;
  }
  buildBuilding(){
    const levels=[-1,0,1,2,3,4,5];
    for(const f of levels)this.buildFloor(f);
    this.addApartmentContents();
    this.addSpecials();
  }
  buildFloor(f){
    const y=this.floorY(f),isBasement=f===-1,isRoof=f===5;
    const floorColor=isBasement?0x45413d:isRoof?0x5c5b57:0x756b61;
    const slab=new THREE.Mesh(new THREE.BoxGeometry(27,.22,15),this.mat(floorColor));slab.position.set(0,y-.12,0);slab.receiveShadow=true;this.scene.add(slab);
    const ceil=new THREE.Mesh(new THREE.BoxGeometry(27,.16,15),this.mat(isBasement?0x302d2b:0x504944));ceil.position.set(0,y+2.94,0);this.scene.add(ceil);
    // Внешний контур
    if(f===0){this.wall(-13,-3.8,.24,7.1,y,f);this.wall(-13,3.8,.24,7.1,y,f)}else this.wall(-13,0,.24,15,y,f);
    this.wall(13,0,.24,15,y,f);this.wall(0,-7.35,26,.24,y,f);this.wall(0,7.35,26,.24,y,f);
    // Стены между коридором и квартирами: оставляем проёмы под двери.
    for(const side of [-1,1]){
      const z=side*1.48;
      for(const cx of ROOM_X){
        this.wall(cx-2.8,z,2.55,.18,y,f);this.wall(cx+2.8,z,2.55,.18,y,f);
        const door=this.box(cx,y+1.08,z,1.28,2.16,.16,0x513a30,{solid:false});
        const lock=this.doorLock(f,cx,side);
        const collider=new THREE.Box3().setFromObject(door);this.addTarget(door,{type:'door',name:'Дверь квартиры',lock,opened:false,level:f,collider});
        this.colliders.push(collider);
      }
      this.wall(-4,side*4, .18,5.7,y,f);this.wall(4,side*4,.18,5.7,y,f);
    }
    // Лестничная площадка и переходы между этажами.
    const stair=this.box(11.45,y+1.0,0,1.25,2.0,1.1,0x665348,{solid:false});
    this.addTarget(stair,{type:'stairs',name:'Лестница',level:f});
    if(f===0){const hatch=this.box(9.8,y+1.0,0,1.0,2.0,1.0,0x55514b,{solid:false});this.addTarget(hatch,{type:'basementStairs',name:'Лестница в подвал'});}
    const rail=this.box(11.45,y+.65,1.12,2.2,1.1,.08,0x66544a,{solid:false});
    if(isRoof){
      this.box(0,y+.04,0,4,.08,4,0x55514b,{solid:false});
      this.box(0,y+.18,0,5,.16,5,0x393d3c,{solid:false});
      const heli=this.box(0,y+1.05,0,2.4,1.15,1.1,0x6b706c,{solid:false});
      this.addTarget(heli,{type:'exit',route:'helicopter',name:'Вертолёт'});
    }else if(isBasement){
      const exit=this.box(0,y+.7,5.7,1.6,1.8,.18,0x3e4c48,{solid:false});
      this.addTarget(exit,{type:'exit',route:'basement',name:'Технический выход'});
      this.box(0,y+.12,0,5,.24,3,0x514e49,{solid:false});
    }
    if(f===0){
      const front=this.box(-12.65,y+1.1,0, .18,2.2,1.35,0x553b32,{solid:false});
      this.addTarget(front,{type:'exit',route:'door',name:'Главная дверь'});
      this.colliders.push(new THREE.Box3().setFromObject(front));
    }
    // Окна и тёмные проёмы.
    for(const cx of ROOM_X)for(const side of [-1,1]){
      const win=this.box(cx,y+1.85,side*7.22,1.8,.9,.08,0x26323a,{solid:false});
      win.material.emissive=new THREE.Color(0x111820);
    }
  }
  doorLock(f,cx,side){
    if(f===0&&cx===-8&&side===1)return 'flat_key';
    if(f===1&&cx===0&&side===-1)return 'blue_key';
    if(f===3&&cx===8&&side===1)return 'red_key';
    if(f===4&&cx===8&&side===-1)return 'roof_key';
    if(f===2&&cx===-8&&side===-1)return 'basement_key';
    return null;
  }
  addApartmentContents(){
    // Мебель и контейнеры во всех квартирах.
    for(let f=0;f<=4;f++)for(let i=0;i<3;i++)for(const side of [-1,1]){
      const x=ROOM_X[i],z=side*3.85,y=this.floorY(f);
      this.box(x+1.5,y+.42,z,.9,.8,.55,0x604536,{solid:false});
      this.box(x+1.5,y+.86,z,.98,.08,.62,0x94704d,{solid:false});
      this.addContainer(x-1.6,z,f,'Ящик комода',(f===0&&i===0&&side===1)?'flat_key':null);
      this.addContainer(x-.4,z+side*.8,f,'Шкаф',null,'wardrobe');
      // В некоторых квартирах есть спрятанная панель за книжным шкафом.
      if(f===2&&i===2&&side===1){
        const shelf=this.box(x+1.3,y+1.1,z+side*1.7,1.15,2.2,.32,0x49342d,{solid:false});
        this.addTarget(shelf,{type:'secret',name:'Книжный шкаф',opened:false});
      }
    }
    // Начальная квартира: нужный ключ лежит в ящике.
    // Ключ от стартовой квартиры спрятан в ящике комода.
    // Основные ключи и предметы для исследования.
    const placements=[
      ['screwdriver',0,-2.8,-3.7],['blue_key',0,1.2,-4.2],['red_key',1,-9.3,4.1],
      ['roof_key',3,9.1,-4.1],['basement_key',0,-9.2,-4.2],
      ['front_key',1,-1.2,4.1],['fuse',2,1.1,4.2],['door_handle',3,1.1,-4.2],
      ['rotor_part',3,9.2,4.1],['radio_battery',4,-1.1,4.1],
      ['valve',-1,-3.2,1.2],['drain_key',-1,3.2,1.2],
      ['safe_note',2,8.8,4.1],['spare_key',0,1.2,-4.1],['basement_pass',4,-9.2,-4.1]
    ];
    for(const [kind,f,x,z] of placements)this.addItem(kind,x,z,f);
    // Дополнительные записки и небольшие находки.
    for(const p of [[-1,4.2,1],[1,-4.2,1],[2,4.2,-1],[3,-4.2,-1]])this.addItem('spare_key',p[1],p[2],p[0],true);
  }
  addSpecials(){
    for(const f of [1,3]){
      const vent=this.box(0,this.floorY(f)+.08,5.9,1.05,.12,.9,0x62615e,{solid:false});
      this.addTarget(vent,{type:'vent',name:'Винтовой люк',opened:false,level:f});
    }
    const safe=this.box(8,this.floorY(2)+.7,5.7,.8,1.1,.55,0x3b4145,{solid:false});
    this.addTarget(safe,{type:'safe',name:'Сейф',opened:false});
    const hiding=this.box(-8,this.floorY(0)+1.05,-5.7,1.1,2.1,.65,0x44332d,{solid:false});
    this.addTarget(hiding,{type:'hide',name:'Шкаф для укрытия'});
    // Тайная комната за стеной: отдельная маленькая ниша, открываемая отвёрткой.
    this.secretRoom={floor:2,x:18,z:0};
    this.box(18,this.floorY(2)-.08,0,6,.16,6,0x48423c,{solid:false});
    this.box(18,this.floorY(2)+1.4,-3,6,2.8,.18,0x4d4640,{solid:false});
    this.box(15,this.floorY(2)+1.4,0,.18,2.8,6,0x4d4640,{solid:false});
    this.box(21,this.floorY(2)+1.4,0,.18,2.8,6,0x4d4640,{solid:false});
    const panel=this.box(18,this.floorY(2)+1.1,2.9,1.25,2.2,.15,0x5b4639,{solid:false});
    this.addTarget(panel,{type:'vent',name:'Скрытая стеновая панель',opened:false,secret:true});
    this.addItem('spare_key',18,1.5,2,false);
  }
  makeGranny(){
    const g=new THREE.Group();const mat=(c)=>this.mat(c);
    const dress=new THREE.Mesh(new THREE.CylinderGeometry(.22,.42,1.05,12),mat(0x80528f));dress.position.y=.72;g.add(dress);
    const apron=new THREE.Mesh(new THREE.BoxGeometry(.34,.65,.05),mat(0xe9dfd0));apron.position.set(0,.68,.24);g.add(apron);
    const head=new THREE.Mesh(new THREE.SphereGeometry(.22,14,12),mat(0xd9b39a));head.position.y=1.42;g.add(head);
    const hair=new THREE.Mesh(new THREE.SphereGeometry(.235,12,8),mat(0xd7d4d0));hair.position.set(0,1.54,-.02);g.add(hair);
    const scarf=new THREE.Mesh(new THREE.BoxGeometry(.36,.12,.35),mat(0x9c303c));scarf.position.set(0,1.19,.02);g.add(scarf);
    for(const x of [-.08,.08]){const eye=new THREE.Mesh(new THREE.SphereGeometry(.025,8,8),mat(0x171313));eye.position.set(x,1.44,.2);g.add(eye)}
    for(const x of [-.2,.2]){const arm=new THREE.Mesh(new THREE.CylinderGeometry(.07,.08,.7,8),mat(0xd9b39a));arm.position.set(x,.85,.05);arm.rotation.z=x*1.8;g.add(arm)}
    g.position.set(0,this.floorY(0),0);g.visible=!!this.settings.granny;this.scene.add(g);this.granny.mesh=g;
  }
  makeHud(){
    const hud=document.createElement('div');hud.className='hud';hud.innerHTML=`
      <div class="topbar"><div class="chip" id="floor-label">1 ЭТАЖ</div><div class="chip" id="status">ИЩИ ВЫХОД</div><div class="chip" id="task">КВАРТИРА 01</div></div>
      <div class="crosshair"></div><div class="prompt" id="prompt">Кликни по экрану, чтобы начать</div><div class="message hidden" id="message"></div>
      <div class="bottom"><div class="inventory" id="inventory"></div><div class="chip" id="hint">WASD · E · SHIFT · C · ESC</div></div>`;
    this.root.appendChild(hud);this.hud=hud;this.prompt=hud.querySelector('#prompt');this.message=hud.querySelector('#message');this.invHud=hud.querySelector('#inventory');
    this.renderer.domElement.addEventListener('click',()=>{if(!this.paused&&!this.won&&!this.caught)this.renderer.domElement.requestPointerLock?.()});
  }
  bind(){
    this.onKey=e=>{if(e.code==='Escape'){e.preventDefault();this.togglePause();return}this.keys[e.code]=true;if(e.code==='KeyE'&&!e.repeat)this.interact();if(e.code==='KeyC'&&!e.repeat)this.player.crouch=!this.player.crouch};
    this.onUp=e=>{this.keys[e.code]=false};
    this.onMove=e=>{if(document.pointerLockElement===this.renderer.domElement&&!this.paused){this.player.yaw-=e.movementX*.002*this.settings.sensitivity;this.player.pitch-=e.movementY*.002*this.settings.sensitivity;this.player.pitch=Math.max(-1.35,Math.min(1.35,this.player.pitch))}};
    this.onResize=()=>{this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();this.renderer.setSize(innerWidth,innerHeight)};
    addEventListener('keydown',this.onKey);addEventListener('keyup',this.onUp);addEventListener('mousemove',this.onMove);addEventListener('resize',this.onResize);
  }
  has(kind){return this.inventory.includes(kind)}
  showMessage(text,time=2.6){this.message.textContent=text;this.message.classList.remove('hidden');this.messageTimer=time}
  nearestTarget(){
    this.raycaster.setFromCamera(this.center,this.camera);
    const hits=this.raycaster.intersectObjects(this.targets.filter(o=>o.visible!==false),true);
    for(const hit of hits){let o=hit.object;while(o&&!o.userData.type&&o.parent)o=o.parent;if(o?.userData.type&&hit.distance<3.6)return {object:o,distance:hit.distance}}
    return null;
  }
  interact(){
    if(this.paused||this.won||this.caught)return;
    const found=this.nearestTarget();if(!found){this.showMessage('Здесь нечего использовать.',1.4);return}
    const o=found.object,d=o.userData;
    if(d.type==='item'){this.inventory.push(d.kind);d.group.visible=false;this.targets=this.targets.filter(t=>t!==o);this.showMessage('Найдено: '+ITEM_NAMES[d.kind]);this.updateInventory();this.beep(720);return}
    if(d.type==='door'){
      if(d.opened){this.showMessage('Дверь уже открыта.');return}
      if(d.lock&&!this.has(d.lock)){this.showMessage('Заперто. Нужен предмет: '+(ITEM_NAMES[d.lock]||d.lock));return}
      d.opened=true;o.visible=false;this.colliders=this.colliders.filter(b=>b!==d.collider);this.showMessage('Дверь открыта.');this.beep(420);return;
    }
    if(d.type==='container'){
      if(d.opened){this.showMessage('Внутри больше ничего нет.');return}
      d.opened=true;d.top.rotation.x=-.8;d.top.position.y+=.22;
      const item=this.targets.find(t=>t.userData.type==='item'&&t.userData.kind===d.item);
      if(d.item&&item){item.parent.visible=true;item.userData.hidden=false;this.showMessage('Внутри что-то есть!')}
      else this.showMessage('Пусто. Осмотри другие комнаты.');
      return;
    }
    if(d.type==='safe'){
      if(!this.has('safe_note')){this.showMessage('Нужна записка с кодом от сейфа.');return}
      d.opened=true;o.rotation.y=.7;this.addItem('spare_key',8.2,5.5,2);this.showMessage('Сейф открыт. Внутри запасной ключ.');return;
    }
    if(d.type==='vent'){
      if(!d.opened){if(!this.has('screwdriver')){this.showMessage('Люк закреплён винтами. Нужна отвёртка.');return}d.opened=true;o.material.color.setHex(0x282522);this.showMessage('Винты откручены. Присядь и нажми E, чтобы пролезть.');return}
      if(!this.player.crouch){this.showMessage('Слишком низко. Присядь клавишей C.');return}
      if(d.secret){this.player.x=18;this.player.z=1.5;this.player.floor=2}else{this.player.floor=d.level===1?2:4;this.player.x=0;this.player.z=5.1}
      this.showMessage('Ты пролез через узкий проход.');return;
    }
    if(d.type==='secret'){
      if(!d.opened){d.opened=true;o.rotation.y=-.8;this.showMessage('Шкаф отодвинулся. За ним скрытая комната!');return}
      this.player.x=18;this.player.z=1.5;this.player.floor=2;return;
    }
    if(d.type==='stairs'){
      const next=this.player.floor===5?4:this.player.floor===-1?0:this.player.floor+1;
      this.player.floor=next;this.player.x=11.2;this.player.z=0;this.showMessage('Ты поднялся: '+labelFloor(next));return;
    }
    if(d.type==='basementStairs'){this.player.floor=-1;this.player.x=9.8;this.player.z=0;this.showMessage('Ты спустился в подвал.');return}
    if(d.type==='hide'){this.player.hidden=!this.player.hidden;this.showMessage(this.player.hidden?'Ты спрятался в шкафу. Нажми E ещё раз, чтобы выйти.':'Ты вышел из укрытия.');return}
    if(d.type==='exit'){this.tryEscape(d.route);return}
  }
  tryEscape(route){
    const needs=route==='door'?['front_key','fuse','door_handle']:route==='helicopter'?['roof_key','rotor_part','radio_battery']:['valve','drain_key','screwdriver'];
    if(route==='door'&&this.player.floor!==0||route==='helicopter'&&this.player.floor!==5||route==='basement'&&this.player.floor!==-1){this.showMessage('Ты находишься не у того выхода.');return}
    const missing=needs.filter(x=>!this.has(x));
    if(missing.length){this.showMessage('Не хватает: '+missing.map(x=>ITEM_NAMES[x]).join(', '),3.5);return}
    this.won=true;document.exitPointerLock?.();
    const title=route==='door'?'ПОБЕГ ЧЕРЕЗ ГЛАВНУЮ ДВЕРЬ':route==='helicopter'?'ПОБЕГ НА ВЕРТОЛЁТЕ':'ПОБЕГ ЧЕРЕЗ ПОДВАЛ';
    const desc=route==='door'?'Ты открыл главный замок, восстановил питание двери и выбрался на улицу. За спиной осталась пятиэтажка.':route==='helicopter'?'Вертолёт поднялся над крышей. Внизу бабуля выбежала на площадку, но здание осталось далеко позади.':'Ты открыл технический шлюз и выбрался из подвала по старому сервисному тоннелю.';
    this.overlay(title,desc,'ИГРАТЬ СНОВА',()=>this.onExit(),true);
  }
  togglePause(){
    if(this.won||this.caught)return;
    this.paused=!this.paused;
    if(this.paused){document.exitPointerLock?.();this.overlay('ПАУЗА','Исследуй здание, собирай предметы и не шуми.','ПРОДОЛЖИТЬ',()=>{this.paused=false;this.removeOverlay()})}
    else this.removeOverlay();
  }
  overlay(title,desc,button,action,menu=false){
    this.removeOverlay();const el=document.createElement('div');el.className='overlay';el.innerHTML='<div class="dialog"><h2></h2><p></p><button></button>'+(menu?'<button class="secondary">В ГЛАВНОЕ МЕНЮ</button>':'')+'</div>';
    el.querySelector('h2').textContent=title;el.querySelector('p').textContent=desc;el.querySelector('button').textContent=button;el.querySelector('button').onclick=action;
    if(menu)el.querySelectorAll('button')[1].onclick=()=>this.onExit();
    this.root.appendChild(el);this.overlayEl=el;
  }
  removeOverlay(){this.overlayEl?.remove();this.overlayEl=null}
  updateInventory(){this.invHud.innerHTML=this.inventory.map(k=>'<span class="item">'+ITEM_NAMES[k]+'</span>').join('')}
  beep(freq=520){try{const a=new AudioContext(),o=a.createOscillator(),g=a.createGain();o.frequency.value=freq;g.gain.value=.035*this.settings.volume;o.connect(g);g.connect(a.destination);o.start();o.stop(a.currentTime+.08);o.onended=()=>a.close()}catch{}}
  move(dt){
    if(this.paused||this.won||this.caught||this.player.hidden)return;
    const forward=(this.keys.KeyW||this.keys.ArrowUp?1:0)-(this.keys.KeyS||this.keys.ArrowDown?1:0);
    const side=(this.keys.KeyD||this.keys.ArrowRight?1:0)-(this.keys.KeyA||this.keys.ArrowLeft?1:0);
    if(!forward&&!side)return;
    const fast=(this.keys.ShiftLeft||this.keys.ShiftRight)&&!this.player.crouch;
    const speed=(this.player.crouch?1.25:fast?4.3:2.65)*dt;
    const len=Math.hypot(forward,side)||1,fx=Math.sin(this.player.yaw),fz=-Math.cos(this.player.yaw),rx=Math.cos(this.player.yaw),rz=Math.sin(this.player.yaw);
    const dx=(fx*forward+rx*side)/len*speed,dz=(fz*forward+rz*side)/len*speed;
    const tryMove=(x,z)=>{const p=new THREE.Vector3(x,this.floorY(this.player.floor)+1,z);const bb=new THREE.Box3(new THREE.Vector3(x-.22,p.y-.8,z-.22),new THREE.Vector3(x+.22,p.y+.5,z+.22));const inSecret=this.player.floor===2&&x>=14.2&&x<=21.8&&z>=-2.8&&z<=2.8;if(!inSecret&&(x<-12.4||x>12.4||z<-6.8||z>6.8))return false;return !this.colliders.some(b=>b.intersectsBox(bb))};
    if(tryMove(this.player.x+dx,this.player.z))this.player.x+=dx;
    if(tryMove(this.player.x,this.player.z+dz))this.player.z+=dz;
  }
  updateGranny(dt){
    if(!this.settings.granny||this.caught||this.won)return;
    const g=this.granny,p=this.player,diff=DIFF[this.settings.difficulty]||DIFF.normal;
    g.timer+=dt;if(g.stun>0){g.stun-=dt;return}
    if(g.floor!==p.floor){if(g.timer>9){g.floor=p.floor;g.x=11;g.z=0;g.timer=0}return}
    const dx=p.x-g.x,dz=p.z-g.z,dist=Math.hypot(dx,dz);
    const sees=!p.hidden&&dist<diff.range&&Math.abs(dx)<9;
    if(sees)g.mode='chase';else if(g.mode==='chase'&&g.timer>3)g.mode='patrol';
    let tx,tz,speed;
    if(g.mode==='chase'){tx=p.x;tz=p.z;speed=diff.speed}
    else{const points=[[-10,0],[0,0],[10,0],[0,0]];const q=points[g.patrol%points.length];tx=q[0];tz=q[1];speed=.8;if(Math.hypot(tx-g.x,tz-g.z)<.7){g.patrol=(g.patrol+1)%points.length;g.timer=0}}
    const vx=tx-g.x,vz=tz-g.z,l=Math.hypot(vx,vz)||1;g.x+=vx/l*speed*dt;g.z+=vz/l*speed*dt;
    g.mesh.position.set(g.x,this.floorY(g.floor),g.z);g.mesh.rotation.y=Math.atan2(vx,vz);
    if(sees&&dist<1.25){this.caught=true;document.exitPointerLock?.();this.overlay('БАБУЛЯ ТЕБЯ НАШЛА','Ты не успел скрыться. Попробуй другой маршрут и внимательнее исследуй квартиры.','ПОПРОБОВАТЬ СНОВА',()=>this.onExit(),true)}
  }
  updatePrompt(){
    const hit=this.nearestTarget();
    if(!hit){this.prompt.textContent=document.pointerLockElement===this.renderer.domElement?'':'Кликни по экрану, чтобы захватить мышь';return}
    const d=hit.object.userData;let t=d.name||'Осмотреть';
    if(d.type==='item')t='E — взять: '+ITEM_NAMES[d.kind];
    else if(d.type==='door')t=d.lock&&!this.has(d.lock)?'Заперто: '+(ITEM_NAMES[d.lock]||'нужен ключ'):'E — открыть дверь';
    else if(d.type==='container')t='E — открыть '+d.name;
    else if(d.type==='stairs')t='E — перейти на другой этаж';
    else if(d.type==='basementStairs')t='E — спуститься в подвал';
    else if(d.type==='vent')t=d.opened?'C + E — пролезть через люк':'E — открутить винты (нужна отвёртка)';
    else if(d.type==='exit')t='E — '+d.name+' (проверить предметы)';
    else if(d.type==='safe')t='E — открыть сейф';
    else if(d.type==='hide')t='E — спрятаться / выйти';
    else if(d.type==='secret')t='E — отодвинуть книжный шкаф';
    this.prompt.textContent=t;
  }
  tick=()=>{
    if(this.disposed)return;requestAnimationFrame(this.tick);
    const now=performance.now(),dt=Math.min(.04,(now-this.last)/1000);this.last=now;this.elapsed+=dt;
    this.move(dt);this.updateGranny(dt);
    this.camera.position.set(this.player.x,this.floorY(this.player.floor)+(this.player.crouch?1.05:1.62),this.player.z);this.camera.rotation.set(this.player.pitch,this.player.yaw,0);
    if(this.messageTimer>0){this.messageTimer-=dt;if(this.messageTimer<=0)this.message.classList.add('hidden')}
    this.updatePrompt();this.hud.querySelector('#floor-label').textContent=labelFloor(this.player.floor);this.hud.querySelector('#status').textContent=this.granny.mode==='chase'?'БАБУЛЯ ИЩЕТ ТЕБЯ':'ИССЛЕДУЙ ЗДАНИЕ';
    this.renderer.render(this.scene,this.camera);
  };
  dispose(){
    this.disposed=true;removeEventListener('keydown',this.onKey);removeEventListener('keyup',this.onUp);removeEventListener('mousemove',this.onMove);removeEventListener('resize',this.onResize);document.exitPointerLock?.();this.renderer.dispose();this.scene.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}});this.root.innerHTML='';
  }
}
