import * as THREE from 'three';
import { Batch } from './batch';
import { CS, WH, ItemKind } from './config';
import { ExitDef, Room, TrapDef } from './generator';
import { RNG } from './rng';

export interface TrapVisual { group: THREE.Group; moving?: THREE.Object3D; wire?: THREE.Object3D; cloud?: THREE.Object3D; board?: THREE.Object3D }
export interface ExtraExitVisual { gate: THREE.Object3D; parts: Partial<Record<ItemKind, { hide?: THREE.Object3D; show?: THREE.Object3D }>> }

/** Материалы дома используют vertexColors — одиночной плоскости нужен белый атрибут цвета,
 *  иначе она отрисуется чёрной. Экспортируется, чтобы тем же пользовались маски проёмов. */
export function paintWhite(geo: THREE.BufferGeometry) {
  const n = geo.getAttribute('position').count;
  const col = new Float32Array(n * 3).fill(1);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

const group = (parent: THREE.Object3D, mats: Record<string,THREE.Material>, fn: (b: Batch)=>void) => {
  const b = new Batch(); fn(b); const g = b.build(mats); parent.add(g); return g;
};

/** Тематические декорации секретных комнат. Мебель стоит отдельно; здесь только архитектура и реквизит. */
export function drawSecretRoom(B: Batch, rm: Room, rng: RNG) {
  const x0=rm.x*CS, z0=rm.y*CS, w=rm.w*CS, d=rm.h*CS;
  const cx=x0+w/2, cz=z0+d/2;
  const box=(mat:string,c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,ry=0)=>B.box(mat,c,x,y,z,sx,sy,sz,null,false,ry);
  const cyl=(mat:string,c:number,x:number,y:number,z:number,r:number,h:number)=>B.cyl(mat,c,x,y,z,r,r,h,null,10,false);
  if (rm.type==='m_archive') {
    box('wood',0x2c1b12,cx,0.8,cz,1.45,0.08,0.74);
    for(const sx of [-0.62,0.62]) for(const sz of [-0.28,0.28]) box('wood',0x2b1c14,cx+sx,0.38,cz+sz,0.07,0.76,0.07);
    for(let i=0;i<7;i++) box('flat',[0x7a292e,0x244f4c,0x35496f,0xb1904e][i%4],cx-0.5+i*0.15,0.88,cz,0.12,0.14,0.25,0.08*(i%3));
    box('flat',0xe7d7ae,cx+0.25,0.86,cz+0.25,0.34,0.008,0.28,0.12);
    for(const side of [-1,1]) {
      box('wood',0x3b2416,cx+side*(w/2-0.15),1.2,z0+0.35,0.17,2.4,0.6);
      for(let y=0.5;y<2.3;y+=0.45) box('wood',0x5f3e26,cx+side*(w/2-0.15),y,z0+0.42,0.22,0.045,0.75);
    }
    cyl('flat',0xd4af37,cx,1.02,cz+0.33,0.035,0.18);
  } else if (rm.type==='m_mirrorhall') {
    for(const side of [-1,1]) {
      const x=cx+side*Math.max(0.9,w/2-0.65);
      box('flat',0x222831,x,1.4,z0+0.12,0.8,2.3,0.12);
      box('flat',0xc2a66a,x,1.4,z0+0.2,0.74,2.2,0.025);
      box('flat',0x7b9ba8,x,1.4,z0+0.22,0.64,2.08,0.018);
      for(let k=0;k<5;k++) box('flat',0x516d7d,x-0.28+k*0.14,1.4,z0+0.24,0.025,2.0,0.012);
      box('flat',0x273a46,x,0.15,z0+0.2,1.0,0.3,0.45);
    }
    box('flat',0x1c2028,cx,0.035,cz,1.45,0.07,1.25);
    box('flat',0x7c8c98,cx,0.075,cz,1.3,0.02,1.1);
  } else if (rm.type==='m_ice') {
    for(let i=0;i<8;i++) {
      const sx=(i%2?1:-1), zz=(i<4?-1:1);
      const x=cx+sx*(w/2-0.45-rng.next()*0.4), z=cz+zz*(d/2-0.5-rng.next()*0.4);
      const h=0.55+rng.next()*0.85;
      const cone=new THREE.ConeGeometry(0.19+rng.next()*0.12,h,5);
      cone.translate(x,h/2+0.03,z);
      B.add('glass',cone,null,0x8fe1ea,false);
      box('flat',0x24465b,x,0.025,z,0.48,0.05,0.48);
    }
    box('flat',0x233d4a,cx,0.05,cz,1.2,0.1,0.9);
    box('flat',0x8fc9d1,cx,0.115,cz,0.7,0.06,0.5);
  } else if (rm.type==='m_lift') {
    // Машинная камера: шестерни, каркас и кабина лифта.
    for(const sx of [-0.95,0.95]) box('flat',0x333942,cx+sx,1.45,cz,0.1,2.9,0.18);
    box('flat',0x4d555f,cx,2.77,cz,2.1,0.18,0.3);
    for(const sx of [-0.62,0.62]) cyl('flat',0x8a6a2c,cx+sx,1.55,cz+0.18,0.035,2.5);
    for(const [x,y,r] of [[cx-0.42,1.5,0.42],[cx+0.44,2.08,0.3],[cx+0.42,1.06,0.21]]) {
      B.torus('flat',0xb49a50,x,y,cz+0.24,r,0.04,null);
      B.cyl('flat',0x7e6938,x,y,cz+0.28,0.07,0.07,0.12,null,10,false,Math.PI/2);
      for(let i=0;i<8;i++) { const a=i*Math.PI/4; box('flat',0xd4af37,x+Math.cos(a)*r,y+Math.sin(a)*r,cz+0.28,0.07,0.07,0.1); }
    }
    box('flat',0x192229,cx,0.35,cz+0.15,1.5,0.7,0.8);
    box('flat',0x53666e,cx,0.75,cz+0.15,1.6,0.08,0.9);
    box('flat',0x152025,cx,0.9,cz+0.18,1.2,0.2,0.55);
  } else if (rm.type==='m_crypt' && rm.secret) {
    for(const side of [-1,1]) {
      box('flat',0x3a3d43,cx+side*0.85,0.25,cz,0.45,0.5,0.6);
      box('flat',0x82734d,cx+side*0.85,0.52,cz,0.38,0.035,0.5);
      cyl('flat',0xe8d1a0,cx+side*0.85,0.65,cz,0.055,0.23);
      B.sph('glow',0xffad54,cx+side*0.85,0.8,cz,0.065,null,1.8,false);
    }
    box('flat',0x2a2524,cx,0.025,cz,1.5,0.05,1.0);
    box('flat',0x4b3030,cx,0.06,cz,1.25,0.04,0.8);
  }
}

/** Одна тайная дверь (зеркало/картина/рычаг/печать) — pivot задаётся снаружи.
 *  Подложка ВСЕГДА повторяет обои соседней стены, поэтому закрытый проём не отличим от стены,
 *  а зеркало и картина выглядят как обычный предмет интерьера, висящий на этой стене. */
export function drawSecretDoor(parent: THREE.Object3D, mats: Record<string,THREE.Material>, kind: string, wallMat?: THREE.Material) {
  const PW = 1.26, PH = WH, half = CS / 2;
  const wallPanel = (flip: boolean) => {
    const g = paintWhite(new THREE.PlaneGeometry(PW, PH));
    const uv = g.getAttribute('uv');
    const u0 = (half - PW / 2) / 1.2, u1 = (half + PW / 2) / 1.2;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      uv.setXY(i, flip ? u1 + (u0 - u1) * u : u0 + (u1 - u0) * u, v);
    }
    g.translate(flip ? -0.58 : 0.58, PH / 2, 0);
    return g;
  };
  const front = new THREE.Mesh(wallPanel(false), wallMat ?? mats.flat);
  front.position.z = 0.052; parent.add(front);
  const back = new THREE.Mesh(wallPanel(true), wallMat ?? mats.flat);
  back.rotation.y = Math.PI; back.position.z = 0.046; parent.add(back);

  // Рычаг и печать не рисуются на створке — механизм вынесен на стену рядом.
  if (kind === 'leverpass' || kind === 'sealpass') return;

  group(parent,mats,(b)=>{
    const box=(mat:string,c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>b.box(mat,c,x,y,z,sx,sy,sz,null,false);
    if(kind==='mirrorpass') {
      // Высокое зеркало в резной раме — обычный предмет интерьера.
      box('wood',0x6b4a24,0.58,1.24,0.075,1.0,2.0,0.06);
      box('flat',0xd4af37,0.58,1.24,0.112,0.92,1.92,0.03);
      box('flat',0x8fb4c4,0.58,1.24,0.134,0.82,1.82,0.018);
      box('flat',0xbcd8e4,0.44,1.52,0.146,0.18,1.1,0.01);
      box('flat',0x5d7f90,0.72,0.98,0.146,0.24,0.92,0.01);
      for(const y of [0.28,2.2]) box('flat',0xd4af37,0.58,y,0.13,0.98,0.08,0.04);
      b.sph('flat',0xd4af37,0.58,2.3,0.12,0.06,null,0.7,false,1.5,1);
    } else {
      // Портрет в золочёной раме — как другие картины особняка, только крупнее.
      box('wood',0x4a2f18,0.58,1.34,0.072,1.02,1.56,0.055);
      box('flat',0xc9a044,0.58,1.34,0.106,0.94,1.48,0.026);
      box('flat',0x8a6a2c,0.58,1.34,0.124,0.86,1.4,0.016);
      box('flat',0x241d22,0.58,1.34,0.136,0.78,1.32,0.014);
      box('flat',0x3a2f33,0.58,1.62,0.146,0.72,0.66,0.008);
      box('flat',0x2a2126,0.58,0.94,0.146,0.72,0.46,0.008);
      b.sph('flat',0x1e1a1e,0.58,1.12,0.156,0.27,null,1.1,false,1.25,0.45);
      box('flat',0xe8e2d2,0.58,1.31,0.162,0.3,0.09,0.01);
      b.sph('flat',0xc9a882,0.58,1.55,0.166,0.135,null,1.15,false,1,0.62);
      b.sph('flat',0x2b2226,0.58,1.65,0.16,0.145,null,0.6,false,1.1,0.62);
      box('flat',0x6b4a2c,0.58,1.44,0.168,0.09,0.05,0.01);
      box('flat',0x4a4046,0.38,1.7,0.15,0.08,0.44,0.006);
      box('flat',0xc9a044,0.58,0.62,0.126,0.3,0.08,0.016);
    }
  });
}

/** Настенный механизм тайного прохода — стоит РЯДОМ с дверью, а не на ней. */
export function drawSecretSwitch(parent: THREE.Object3D, mats: Record<string,THREE.Material>, kind: string) {
  group(parent,mats,(b)=>{
    const box=(mat:string,c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>b.box(mat,c,x,y,z,sx,sy,sz,null,false);
    if (kind === 'leverpass') {
      box('flat',0x3a3f47,0,1.35,0.03,0.26,0.42,0.06);
      box('flat',0x22262c,0,1.35,0.07,0.18,0.32,0.03);
      b.cyl('flat',0x8a949c,0,1.35,0.1,0.035,0.035,0.07,null,10,false,Math.PI/2);
      const arm=new THREE.CylinderGeometry(0.022,0.026,0.34,8);
      arm.rotateZ(-0.6); arm.translate(0.09,1.48,0.12);
      b.add('flat',arm,null,0xb59a44,false);
      b.sph('flat',0xd4af37,0.18,1.61,0.12,0.045,null,1,false);
      box('flat',0x6b7078,0,1.1,0.06,0.2,0.05,0.03);
    } else {
      box('flat',0x3a3f47,0,1.35,0.03,0.34,0.34,0.06);
      b.torus('flat',0xb59a44,0,1.35,0.09,0.12,0.022,null);
      b.cyl('flat',0x7e6938,0,1.35,0.1,0.04,0.04,0.06,null,10,false,Math.PI/2);
      for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4;box('flat',0xd4af37,Math.cos(a)*0.12,1.35+Math.sin(a)*0.12,0.11,0.04,0.04,0.03);}
      box('flat',0x2a3037,0,1.09,0.06,0.22,0.06,0.03);
    }
  });
}

/** Секретный побег: лифт с механической дверью, предохранителем и шестернями. */
export function buildLiftExit(holder: THREE.Group, mats: Record<string,THREE.Material>, _def: ExitDef): ExtraExitVisual {
  group(holder,mats,(b)=>{
    for(const sx of [-0.92,0.92]) b.box('flat',0x4a5058,sx,1.1,0,0.22,2.2,0.25,null,false);
    b.box('flat',0x555d66,0,2.16,0,2.1,0.18,0.28,null,false);
    b.box('flat',0x1a2228,0,0.03,0,1.9,0.06,0.7,null,false);
    for(let y=0.2;y<2;y+=0.3) b.box('flat',0x363e48,0,y,0.13,1.62,0.028,0.04,null,false);
  });
  const gate=new THREE.Group(); holder.add(gate);
  group(gate,mats,(b)=>{
    b.box('flat',0x1c2731,0,1.1,0.12,1.7,2.05,0.08,null,false);
    for(let x=-0.72;x<=0.72;x+=0.18) b.box('flat',0x78848e,x,1.1,0.2,0.025,1.94,0.04,null,false);
    b.box('flat',0x8a6a2c,0,1.35,0.24,1.65,0.08,0.1,null,false);
    b.box('flat',0xb59a44,0,1.35,0.3,0.4,0.14,0.06,null,false);
  });
  const lock=new THREE.Group(); holder.add(lock);
  group(lock,mats,(b)=>{ b.box('flat',0xb59a44,0.42,1.1,0.33,0.16,0.2,0.13,null,false); b.torus('flat',0x8a949c,0.42,1.22,0.34,0.06,0.014,null); });
  const gear=new THREE.Group(); holder.add(gear);
  group(gear,mats,(b)=>{
    b.torus('flat',0xc7a24b,-0.56,1.53,0.34,0.24,0.035,null);
    b.cyl('flat',0x7d683b,-0.56,1.53,0.34,0.06,0.06,0.12,null,10,false,Math.PI/2);
    for(let i=0;i<8;i++){const a=i*Math.PI/4;b.box('flat',0xd4af37,-0.56+Math.cos(a)*0.24,1.53+Math.sin(a)*0.24,0.34,0.08,0.08,0.08);}
  });
  const fuse=new THREE.Group(); holder.add(fuse);
  group(fuse,mats,(b)=>{ b.box('flat',0x283b33,0.56,1.55,0.34,0.2,0.34,0.1,null,false); b.box('glow',0x8fe0a0,0.56,1.55,0.4,0.11,0.22,0.05,null,false); });
  gear.visible=false; fuse.visible=false;
  return { gate, parts:{ lift_key:{hide:lock}, gear:{show:gear}, fuse:{show:fuse} } };
}

/** Ловушки: визуально читаемые, повторно срабатывают, не мешают проходу после обезвреживания. */
export function buildTrapVisual(t: TrapDef, mats: Record<string,THREE.Material>): TrapVisual {
  const group0=new THREE.Group(); group0.position.set(t.x,0,t.z); group0.rotation.y=t.rot*Math.PI/2;
  const out: TrapVisual={group:group0};
  if(t.kind==='crack') {
    // Настоящий провал: тёмная шахта с уходящими вниз стенками и обломками досок по краям.
    // Середина НЕ закрывается половицами — иначе дыру не видно и мостик не читается.
    group(group0,mats,(b)=>{
      b.box('flat',0x070605,0,-0.42,0,2.44,0.9,1.06,null,false);          // дно шахты
      for(const z of [-0.53,0.53]) b.box('flat',0x1a1310,0,-0.2,z,2.44,0.44,0.06,null,false);
      for(const x of [-1.22,1.22]) b.box('flat',0x1a1310,x,-0.2,0,0.06,0.44,1.06,null,false);
      b.quad('hole',0xffffff,[-1.2,0.014,-0.5,1.2,0.014,-0.5,1.2,0.014,0.5,-1.2,0.014,0.5],[0,0,1,0,1,1,0,1]);
      // обломки половиц: короткие торчащие огрызки с ближнего и дальнего края, не перекрывающие центр
      for(let i=0;i<9;i++){
        const x=-1.06+i*0.265, near=i%2===0;
        const len=0.2+((i*37)%5)*0.045;
        const g1=new THREE.BoxGeometry(0.2,len>0.3?0.032:0.028,len);
        g1.rotateX((near?1:-1)*0.16); g1.rotateY(((i*13)%5-2)*0.05);
        g1.translate(x,0.028,(near?-1:1)*(0.5-len/2));
        b.add('wood',g1,null,i%3?0x6b4a2f:0x5c3f28,false);
      }
      // рваная кромка и щепки вокруг провала
      for(let i=0;i<12;i++){
        const x=-1.12+i*0.2;
        b.box('flat',0x4b3727,x,0.026,-0.56,0.15,0.04,0.1,null,false,(i%3)*0.4);
        b.box('flat',0x3d2c1e,x+0.08,0.024,0.56,0.13,0.036,0.09,null,false,(i%4)*0.35);
      }
      for(let i=0;i<6;i++) b.box('flat',0x6b4a2f,-0.9+i*0.36,0.03,(i%2?0.72:-0.72),0.18,0.022,0.04,null,false,i*0.8);
    });
    // Мостик кладётся ВДОЛЬ прохода (ось Z): провал широк по X и узок по Z.
    const board=new THREE.Group(); group0.add(board);
    group(board,mats,(b)=>{
      for(const x of [-0.19,0.19]){
        b.box('wood',x<0?0xc4935f:0xb98a58,x,0.075,0,0.34,0.07,2.05,null,false);
        b.box('flat',0x8a5f36,x,0.112,0,0.06,0.008,2.0,null,false);
      }
      for(const z of [-0.78,0.78]){
        b.box('flat',0x5a3f29,0,0.108,z,0.78,0.03,0.11,null,false);
        for(const x of [-0.19,0.19]) b.sph('flat',0x4a5560,x,0.124,z,0.017,null,1,false);
      }
    }); board.visible=false; out.board=board;
  } else if(t.kind==='wire') {
    const wire=new THREE.Group(); group0.add(wire); out.wire=wire;
    group(wire,mats,(b)=>{
      for(const x of [-0.92,0.92]) { b.box('flat',0x2b2d31,x,0.25,0,0.05,0.5,0.05,null,false); b.sph('flat',0x6b6f76,x,0.52,0,0.035,null,1,false); }
      b.cyl('flat',0xbfc7ce,0,0.35,0,0.006,0.006,1.82,null,5,false,0,Math.PI/2);
      b.cyl('flat',0xbfc7ce,0,0.27,0,0.005,0.005,1.82,null,5,false,0,Math.PI/2);
      b.cyl('flat',0xd9a441,0.4,0.29,0,0.028,0.045,0.055,null,8,false);
    });
  } else if(t.kind==='pendulum') {
    group(group0,mats,(b)=>{ b.box('flat',0x3d4148,0,2.65,0,1.4,0.16,0.3,null,false); b.box('flat',0x242830,0,2.45,0,0.18,0.3,0.18,null,false); });
    const moving=new THREE.Group(); moving.position.y=2.55; group0.add(moving); out.moving=moving;
    group(moving,mats,(b)=>{ b.cyl('flat',0x8a949c,0,-0.88,0,0.012,0.012,1.75,null,6,false); b.box('flat',0x8a949c,0,-1.72,0,0.85,0.16,0.09,null,false); b.box('flat',0xc1c8ce,0,-1.86,0,0.98,0.05,0.12,null,false); });
  } else {
    group(group0,mats,(b)=>{ b.box('flat',0x252c31,0,0.04,0,1.12,0.08,1.12,null,false); for(let i=-2;i<=2;i++) b.box('flat',0x6b757c,0,0.09,i*0.18,1.02,0.02,0.05,null,false); });
    const cloud=new THREE.Group(); group0.add(cloud); out.cloud=cloud;
    const gasMat=new THREE.MeshBasicMaterial({color:0x7dd77b,transparent:true,opacity:0.18,depthWrite:false});
    for(let i=0;i<5;i++) { const p=new THREE.Mesh(new THREE.SphereGeometry(0.28,8,6),gasMat); p.position.set((i-2)*0.15,0.2+i*0.1,Math.sin(i)*0.15); p.scale.set(1,1.3,1); cloud.add(p); }
    cloud.visible=false;
  }
  return out;
}

/** Уникальные 3D-модели новых предметов (не используется баночный fallback). */
export function makeExtraItem(kind: ItemKind, mats: Record<string,THREE.Material>): THREE.Group | null {
  const B=new Batch(); const bx=(c:number,x:number,y:number,z:number,sx:number,sy:number,sz:number,ry=0)=>B.box('flat',c,x,y,z,sx,sy,sz,null,false,ry);
  if(kind==='scissors') {
    for(const s of [-1,1]) {
      const ring=new THREE.TorusGeometry(0.045,0.012,7,16); ring.rotateX(Math.PI/2); ring.translate(s*0.055,0.025,-0.075); B.add('flat',ring,null,0xd9b446,false);
      const g=new THREE.BoxGeometry(0.035,0.025,0.23); g.rotateY(s*0.12); g.translate(s*0.032,0.025,0.055); B.add('flat',g,null,0x9aa5ad,false);
    }
    B.sph('flat',0x454b52,0,0.026,0.005,0.023,null,1,false);
  } else if(kind==='flaregun') {
    bx(0xe36742,0,0.05,0,0.28,0.085,0.08); bx(0x343a42,0.12,0.07,0,0.075,0.09,0.08);
    bx(0x24282e,-0.12,0.025,0,0.08,0.06,0.08); bx(0x9aa5ad,0.21,0.075,0,0.1,0.045,0.055);
    const g=new THREE.BoxGeometry(0.09,0.16,0.07); g.rotateZ(-0.3); g.translate(-0.08,0.012,0); B.add('flat',g,null,0x2b1d16,false);
    B.torus('flat',0x8a949c,-0.08,0.05,0.045,0.04,0.008,null,Math.PI/2);
  } else if(kind==='flare') {
    B.cyl('flat',0xff844d,0,0.04,0,0.045,0.045,0.24,null,12,false,0,Math.PI/2);
    B.cyl('flat',0xb94a25,0.13,0.04,0,0.052,0.032,0.055,null,10,false,0,Math.PI/2);
    B.cyl('flat',0x6b747d,-0.14,0.04,0,0.055,0.055,0.045,null,10,false,0,Math.PI/2);
    bx(0xffe9b5,0.02,0.04,0.045,0.07,0.04,0.008);
  } else if(kind==='lift_key') {
    B.torus('flat',0x64b8a8,-0.08,0.02,0,0.04,0.012,null,Math.PI/2); bx(0x64b8a8,0.03,0.02,0,0.17,0.02,0.02);
    bx(0x64b8a8,0.09,0.02,0.025,0.025,0.02,0.05); bx(0x64b8a8,0.13,0.02,0.018,0.018,0.02,0.03);
  } else if(kind==='gear') {
    B.torus('flat',0xb59a44,0,0.035,0,0.095,0.025,null,Math.PI/2);
    B.cyl('flat',0x8a6a2c,0,0.035,0,0.033,0.033,0.05,null,10,false);
    for(let i=0;i<10;i++){const a=i*Math.PI/5; bx(0xd4af37,Math.cos(a)*0.105,0.035,Math.sin(a)*0.105,0.05,0.05,0.035,a);}
  } else if(kind==='fuse') {
    bx(0x283b33,0,0.04,0,0.17,0.065,0.055); bx(0x8fd0a8,0,0.04,0,0.11,0.045,0.045);
    bx(0x9aa5ad,-0.095,0.04,0,0.035,0.055,0.06); bx(0x9aa5ad,0.095,0.04,0,0.035,0.055,0.06);
  } else if(kind==='lens') {
    B.sph('glass',0xa8dce4,0,0.045,0,0.075,null,0.3,false,1.2,1.2);
    B.torus('flat',0xb59a44,0,0.045,0,0.075,0.015,null,Math.PI/2); bx(0x8a6a2c,0.09,0.045,0,0.065,0.02,0.025);
  } else if(kind==='salt') {
    for(let i=0;i<4;i++) { const g=new THREE.ConeGeometry(0.03,0.12+i*0.025,5); g.translate((i-1.5)*0.035,0.065+i*0.012,(i%2)*0.03); B.add('flat',g,null,i%2?0xd4e5dc:0x8fc9d1,false); }
  } else return null;
  const out=B.build(mats); out.scale.setScalar(kind==='flaregun'?1.55:1.75); return out;
}
