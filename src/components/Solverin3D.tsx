"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { SolverinSprite, type SolverinMood } from "./SolverinSprite";
import "./solverin-3d.css";

export type Solverin3DProps = {
  mood: SolverinMood;
  walking: boolean;
  pointing: "left" | "right" | "none";
  speaking?: boolean;
  direction?: "left" | "right" | "front";
};
type Arm = {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  index: THREE.Group;
  fingers: THREE.Group[];
};
type Leg = { hip: THREE.Group; knee: THREE.Group; ankle: THREE.Group };
type Eye = { lid: THREE.Group; pupil: THREE.Group; brow: THREE.Group };
const PI = Math.PI;
const angle = (a: number) => a * PI / 180;
const damp = THREE.MathUtils.damp;
const clamp = THREE.MathUtils.clamp;

function material(color: string, roughness = .34, metalness = .06, clearcoat = .34) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness, clearcoat, clearcoatRoughness: .26 });
}
function mesh(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function oval(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  const m = mesh(parent, new THREE.SphereGeometry(1, 28, 20), mat, x, y, z);
  m.scale.set(rx, ry, rz);
  return m;
}
function capsule(parent: THREE.Object3D, mat: THREE.Material, radius: number, length: number, y: number) {
  return mesh(parent, new THREE.CapsuleGeometry(radius, Math.max(0,length-2*radius), 7, 16), mat, 0, y, 0);
}
function group(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}

/**
 * Extrude the real Solvera logo silhouette, not just a torus approximation.
 * The brand raster is 96×96 with a radius ≈35.5px, inner radius ≈20.2px;
 * three identical 100° arc sections, separated by the distinctive 20° gaps
 * at twelve o'clock and the two lower diagonals. Shape is the whole body.
 */
function logoGeometry(start: number, finish: number) {
  const outer = 1.02, inner = outer * (20.2 / 35.5);
  const a = angle(start), b = angle(finish);
  const s = new THREE.Shape();
  s.moveTo(outer * Math.cos(a), outer * Math.sin(a));
  s.absarc(0,0,outer,a,b,false);
  s.lineTo(inner * Math.cos(b), inner * Math.sin(b));
  s.absarc(0,0,inner,b,a,true);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s,{
    depth: .32, bevelEnabled: true, bevelSize: .033,
    bevelThickness: .042, bevelSegments: 4, curveSegments: 42,
    steps: 1,
  });
  geo.translate(0,0,-.16);
  geo.computeVertexNormals();
  return geo;
}

function createArm(body: THREE.Group, side: -1|1, mats: {
  limb: THREE.Material; joint: THREE.Material; glove: THREE.Material; cuff: THREE.Material; seam: THREE.Material;
}): Arm {
  const shoulder = group(body, side*.94, -.08, -.015);
  oval(shoulder,mats.joint,0,0,0,.115,.115,.115);
  capsule(shoulder,mats.limb,.078,.43,-.205);
  const elbow = group(shoulder,0,-.39,0);
  oval(elbow,mats.joint,0,0,0,.092,.092,.092);
  capsule(elbow,mats.limb,.075,.37,-.16);
  const wrist = group(elbow,0,-.31,0);
  // A soft-white cuff and sculpted full glove.
  oval(wrist,mats.cuff,0,-.025,0,.121,.064,.114);
  oval(wrist,mats.glove,0,-.112,.019,.133,.145,.088);
  const fingers: THREE.Group[]=[];
  for (let i=0;i<4;i++) {
    const f=group(wrist, (i-1.5)*.069, -.195, .022);
    const l=[.122,.146,.137,.103][i];
    capsule(f,mats.glove,.038,l,-l/2+.012);
    // Rounded tips and subtle finger divisions, rather than flat mitten silhouettes.
    fingers.push(f);
  }
  const thumb=group(wrist, -side*.112, -.085, .048);
  thumb.rotation.z=-side*.72;
  capsule(thumb,mats.glove,.046,.145,-.062);
  // A discreet glove seam gives it a toy-quality hand rather than a ball.
  const seamCurve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.08,-.107,.094),new THREE.Vector3(0,-.147,.111),new THREE.Vector3(.08,-.107,.094));
  mesh(wrist,new THREE.TubeGeometry(seamCurve,12,.006,5,false),mats.seam);
  return {shoulder,elbow,wrist,index:fingers[side===1?3:0],fingers};
}
function createLeg(body: THREE.Group, side: -1|1, mats: {
  limb: THREE.Material; joint: THREE.Material; shoe: THREE.Material; sole: THREE.Material; lace: THREE.Material; seam: THREE.Material;
}): Leg {
  const hip = group(body,side*.44,-.805,0);
  oval(hip,mats.joint,0,0,0,.10,.105,.105);
  capsule(hip,mats.limb,.083,.45,-.215);
  const knee=group(hip,0,-.44,0);
  oval(knee,mats.joint,0,0,0,.113,.097,.103);
  capsule(knee,mats.limb,.079,.435,-.2075);
  const ankle=group(knee,0,-.425,0);
  // Toe, heel and sole follow the same ankle pivot.
  oval(ankle,mats.sole,0,-.085,.10,.188,.071,.266);
  oval(ankle,mats.shoe,0,-.023,.098,.181,.118,.255);
  oval(ankle,mats.shoe,0,.035,-.055,.155,.127,.142);
  oval(ankle,mats.seam,0,-.061,-.072,.178,.036,.10);
  for (let i=0;i<2;i++) {
    const lace=oval(ankle,mats.lace,0,.055-i*.017,.10+i*.07,.108,.016,.023);
    lace.rotation.x=-.09;
  }
  return {hip,knee,ankle};
}
function createEye(face: THREE.Group,x:number, white:THREE.Material, outline:THREE.Material, iris:THREE.Material, black:THREE.Material, browMat:THREE.Material){
  const lid=group(face,x,.13,.221);
  oval(lid,outline,0,0,0,.147,.213,.084);
  oval(lid,white,0,0,.035,.126,.189,.075);
  const pupil=group(lid,.018,-.015,.103);
  oval(pupil,iris,0,0,0,.063,.103,.031);
  oval(pupil,black,.004,-.001,.02,.045,.073,.025);
  oval(pupil,white,.022,.045,.045,.023,.027,.014);
  oval(pupil,white,-.017,-.030,.044,.010,.013,.008);
  const brow=group(face,x,.395,.255);
  const curve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.12,0,0),new THREE.Vector3(0,.075,.008),new THREE.Vector3(.12,.014,0));
  mesh(brow,new THREE.TubeGeometry(curve,20,.025,8,false),browMat);
  return {lid,pupil,brow};
}
function createFace(body:THREE.Group){
  const face=group(body);
  const white=material("#fff6e8",.29,.01,.30);
  const outline=material("#33211a",.40,.02,.10);
  const iris=material("#6e3621",.3,.02,.4);
  const black=material("#1b1716",.24,.01,.32);
  const browMat=material("#fff2d1",.43,.01,.16);
  const eyes:Eye[]=[createEye(face,-.198,white,outline,iris,black,browMat),createEye(face,.198,white,outline,iris,black,browMat)];
  const smile=group(face,0,-.225,.292);
  const smileCurve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.173,.044,0),new THREE.Vector3(0,-.145,.029),new THREE.Vector3(.173,.044,0));
  mesh(smile,new THREE.TubeGeometry(smileCurve,32,.039,12,false),outline);
  mesh(smile,new THREE.TubeGeometry(smileCurve,32,.025,12,false),browMat,0,0,.025);
  const openMouth=group(face,0,-.245,.276);
  oval(openMouth,outline,0,0,0,.195,.125,.062);
  oval(openMouth,material("#fdf3dc",.30),0,.058,.039,.158,.043,.026);
  oval(openMouth,material("#ed7850",.40),.020,-.062,.040,.102,.048,.020);
  openMouth.visible=false;
  return {face,eyes,smile,openMouth};
}

function createSolverin(scene:THREE.Scene){
  const model=group(scene);
  const body=group(model,0,1.805,0);
  const orange=material("#ff6a00",.28,.09,.53);
  const sides=material("#b94707",.31,.09,.37);
  const limb=material("#d85c0b",.31,.05,.37);
  const joint=material("#b44b12",.39,.03,.25);
  const glove=material("#fff4df",.36,.01,.29);
  const cuff=material("#eee0c5",.39,.01,.24);
  const seam=material("#936348",.46,.01,.15);
  const shoe=material("#ff7905",.31,.06,.48);
  const sole=material("#fff2d9",.45,.01,.14);
  // Arc positions preserve negative space and three-piece mark topology.
  for(const [a,b] of [[-20,80],[100,200],[220,320]]){
    mesh(body,logoGeometry(a,b),[orange,sides]);
  }
  const arms=[createArm(body,-1,{limb,joint,glove,cuff,seam}),createArm(body,1,{limb,joint,glove,cuff,seam})];
  const legs=[createLeg(body,-1,{limb,joint,shoe,sole,lace:glove,seam}),createLeg(body,1,{limb,joint,shoe,sole,lace:glove,seam})];
  const face=createFace(body);
  return {model,body,arms,legs,...face};
}

export function Solverin3D(props:Solverin3DProps) {
  const host=useRef<HTMLDivElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const live=useRef(props);
  live.current=props;
  const [available,setAvailable]=useState(false);
  const [reduced,setReduced]=useState(false);

  useEffect(()=>{
    const mq=window.matchMedia("(prefers-reduced-motion: reduce)");
    const update=()=>setReduced(mq.matches);
    update();
    mq.addEventListener("change",update);
    return ()=>mq.removeEventListener("change",update);
  },[]);

  useEffect(()=>{
    const node=host.current, target=canvas.current;
    if(!node||!target||reduced||window.matchMedia("(prefers-reduced-motion: reduce)").matches){ setAvailable(false); return; }
    let renderer:THREE.WebGLRenderer;
    try {
      renderer=new THREE.WebGLRenderer({canvas:target,alpha:true,antialias:true,powerPreference:"low-power",premultipliedAlpha:true});
    }catch{
      setAvailable(false);return;
    }
    let disposed=false, raf=0, firstFrame=true;
    const scene=new THREE.Scene();
    const camera=new THREE.OrthographicCamera(-1.6,1.6,1.6,-1.6,.1,22);
    camera.position.set(.05,2.02,7.0);
    camera.lookAt(0,1.39,0);
    renderer.setClearColor(0x000000,0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.NoToneMapping;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFSoftShadowMap;

    scene.add(new THREE.HemisphereLight("#fff0d7","#634024",2.0));
    const key=new THREE.DirectionalLight("#fff4e6",3.2);
    key.position.set(-3,5,4.4);
    key.castShadow=true;
    key.shadow.mapSize.set(512,512);
    key.shadow.camera.left=-2.7;key.shadow.camera.right=2.7;
    key.shadow.camera.top=3.1;key.shadow.camera.bottom=-2.7;
    key.shadow.camera.near=.2;key.shadow.camera.far=14;
    key.shadow.normalBias=.025;
    scene.add(key);
    key.target.position.set(0,1.0,0);scene.add(key.target);
    const fill=new THREE.DirectionalLight("#d6e5ff",1.10);
    fill.position.set(3,2,1.5);scene.add(fill);
    const rim=new THREE.DirectionalLight("#ffb765",2.2);
    rim.position.set(2.6,3,-3.1);scene.add(rim);
    const shadow=mesh(scene,new THREE.PlaneGeometry(7,7),new THREE.ShadowMaterial({color:"#100906",opacity:.27}),0,-.028,0);
    shadow.rotation.x=-PI/2;shadow.castShadow=false;shadow.receiveShadow=true;
    const rig=createSolverin(scene);
    const size=()=> {
      const bounds=node.getBoundingClientRect();
      if(bounds.width<1||bounds.height<1)return;
      const aspect=bounds.width/bounds.height;
      const half=Math.max(1.67,1.67/aspect);
      camera.left=-half*aspect;camera.right=half*aspect;
      camera.top=half;camera.bottom=-half;
      camera.updateProjectionMatrix();
      renderer.setSize(Math.round(bounds.width),Math.round(bounds.height),false);
    };
    const observer=new ResizeObserver(size);
    observer.observe(node);size();

    const neutralY=1.805;
    let elapsed=0,prev=0,walkAmount=0,walkPhase=0,nextBlink=2.6,blinkStart=-10;
    let facing=0,lastMood:SolverinMood="happy",moodStart=0;
    const render=(ms:number)=>{
      if(disposed)return;
      const dt=prev?Math.min((ms-prev)/1000,.12):1/60;
      elapsed+=dt;prev=ms;
      const s=live.current;
      if(s.mood!==lastMood){moodStart=elapsed;lastMood=s.mood;}
      const targetWalk=s.walking?1:0;
      walkAmount=damp(walkAmount,targetWalk,10,dt);
      walkPhase+=dt*(7.9+walkAmount*1.7);
      const stepping=walkAmount;
      const travel=s.direction??(s.pointing==="none"?"front":s.pointing);
      const heading=travel==="left" ? -.74 : travel==="right" ? .74 : 0;
      // Give extended pointing hands/celebration poses extra lens room without clipping.
      const lens = !s.walking&&(s.pointing!=="none"||s.mood==="excited"||s.mood==="celebrate")?.84:1;
      const zoom = damp(camera.zoom,lens,7,dt);
      if (Math.abs(camera.zoom-zoom)>.0004){camera.zoom=zoom;camera.updateProjectionMatrix();}
      facing=damp(facing,heading*(s.walking?.98:.70),8,dt);
      rig.model.rotation.y=facing+(1-stepping)*Math.sin(elapsed*.85)*.055;
      // Grounded body movement: weight transfer follows the opposite planted foot.
      const happy=s.mood==="excited"||s.mood==="celebrate";
      const celebration=s.mood==="celebrate"? Math.max(0,Math.sin((elapsed-moodStart)*8.2))*.20:0;
      rig.body.position.y=neutralY+stepping*(.05*Math.abs(Math.sin(walkPhase))-.025)+(1-stepping)*(.014*Math.sin(elapsed*2.3)+celebration);
      rig.body.position.x=stepping*Math.sin(walkPhase)*.028;
      rig.body.rotation.z=damp(rig.body.rotation.z,(s.mood==="curious"?-.085:s.mood==="focused"?.045:0)+stepping*.045*Math.cos(walkPhase),8,dt);
      rig.body.rotation.x=damp(rig.body.rotation.x,stepping*.065+(happy?-.025:0),7,dt);

      for(let i=0;i<2;i++){
        const leg=rig.legs[i],arm=rig.arms[i],side=i===0?-1:1;
        const ph=walkPhase+i*PI;
        const swing=Math.sin(ph);
        // True hip / knee / ankle articulation; knee folds only on the lifted swing.
        const desiredHip=stepping*.70*swing;
        const desiredKnee=stepping*Math.max(0,-Math.cos(ph))*.75 + (1-stepping)*(.035+celebration*.75);
        leg.hip.rotation.x=damp(leg.hip.rotation.x,desiredHip,18,dt);
        leg.hip.rotation.z=damp(leg.hip.rotation.z,side*(.035+stepping*.04*Math.cos(ph)),12,dt);
        leg.knee.rotation.x=damp(leg.knee.rotation.x,desiredKnee,18,dt);
        // Roll the feet on lift-off and counter the joint angles during stance.
        leg.ankle.rotation.x=damp(leg.ankle.rotation.x,-leg.hip.rotation.x-leg.knee.rotation.x+stepping*.19*Math.max(0,Math.cos(ph)),18,dt);

        const pointsHere=(side===-1&&s.pointing==="left")||(side===1&&s.pointing==="right");
        const excitedArm=happy&&!s.walking? side*(s.mood==="celebrate"?2.10:1.18):0;
        const restingZ=side*(.37+.07*Math.sin(elapsed*2+i));
        const shoulderZ=pointsHere&&!s.walking?side*1.43:(s.mood==="celebrate"||s.mood==="excited")&&!s.walking?excitedArm:restingZ;
        arm.shoulder.rotation.z=damp(arm.shoulder.rotation.z,shoulderZ,12,dt);
        arm.shoulder.rotation.x=damp(arm.shoulder.rotation.x,-stepping*swing*.60+(pointsHere&&!s.walking?-.07:.06),12,dt);
        const elbowZ=pointsHere&&!s.walking?side*.05:happy&&!s.walking?side*.36:side*(.42-.20*stepping);
        arm.elbow.rotation.z=damp(arm.elbow.rotation.z,elbowZ,12,dt);
        arm.elbow.rotation.x=damp(arm.elbow.rotation.x,pointsHere&&!s.walking?-.10:-(.19+stepping*.20*Math.max(0,swing)),12,dt);
        arm.wrist.rotation.z=damp(arm.wrist.rotation.z,pointsHere&&!s.walking?side*.10:side*.03*Math.sin(elapsed*3),12,dt);
        for(const f of arm.fingers) {
          const ext=pointsHere&&!s.walking;
          const targetCurl=ext?(f===arm.index?-.06:1.75):(.23+Math.sin(elapsed*2+i)*.045);
          f.rotation.x=damp(f.rotation.x,targetCurl,15,dt);
          f.scale.y=damp(f.scale.y,ext&&f===arm.index?1.42:1,15,dt);
        }
      }
      // Keep the stance foot close to the ground as hip/knee flexion reduces leg reach.
      if(stepping>.01){
        const reach=Math.max(...rig.legs.map(leg=>.44*Math.cos(leg.hip.rotation.x)+.425*Math.cos(leg.hip.rotation.x+leg.knee.rotation.x)));
        rig.body.position.y-=stepping*clamp(.865-reach,0,.12);
      }
      // Eyelids and brows maintain expressive emotion while eyes look in travel direction.
      if(elapsed>nextBlink){blinkStart=elapsed;nextBlink=elapsed+3.1+Math.sin(elapsed*.53)*.8;}
      const blinkT=elapsed-blinkStart;
      const blink=blinkT<.18?Math.max(.07,Math.abs((blinkT-.09)/.09)):1;
      rig.eyes.forEach((eye,i)=>{
        const curious=s.mood==="curious";
        const focus=s.mood==="focused";
        const delight=s.mood==="celebrate";
        const yScale=(curious?1.10:focus?.87:delight?.77:1)*blink;
        eye.lid.scale.y=damp(eye.lid.scale.y,yScale,42,dt);
        const look=travel==="left"?-.045:travel==="right"?.045:Math.sin(elapsed*.76)*.013;
        eye.pupil.position.x=damp(eye.pupil.position.x,look,12,dt);
        eye.brow.rotation.z=damp(eye.brow.rotation.z,curious?(i===0?.22:-.08):focus?(i===0?-.28:.28):happy?(i===0?.10:-.10):0,12,dt);
        eye.brow.position.y=damp(eye.brow.position.y,curious?(i===0?.425:.373):focus?.354:happy?.425:.395,12,dt);
      });

      const talking=s.speaking===true;
      const mouthWave=clamp(.5+.28*Math.sin(elapsed*21)+.15*Math.sin(elapsed*36.7),0.12,1);
      const showOpen=happy||talking||s.mood==="curious";
      rig.openMouth.visible=showOpen;
      rig.smile.visible=!showOpen;
      rig.openMouth.scale.y=damp(rig.openMouth.scale.y,talking?.48+mouthWave*.75:happy?1.05:.42,22,dt);
      rig.openMouth.scale.x=damp(rig.openMouth.scale.x,s.mood==="curious"&&!talking?.55:happy?1.10:1,13,dt);

      try{renderer.render(scene,camera);}catch{disposed=true;setAvailable(false);return;}
      if(firstFrame){firstFrame=false;setAvailable(true);}
      raf=requestAnimationFrame(render);
    };
    const onLost=(e:Event)=>{e.preventDefault();disposed=true;cancelAnimationFrame(raf);setAvailable(false);};
    target.addEventListener("webglcontextlost",onLost);
    raf=requestAnimationFrame(render);
    return ()=>{
      disposed=true;cancelAnimationFrame(raf);observer.disconnect();
      target.removeEventListener("webglcontextlost",onLost);
      // Each owned geometry/material disposed once (some are shared by the limbs).
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
      scene.traverse(obj=>{ if(obj instanceof THREE.Mesh){geometries.add(obj.geometry);const mats=Array.isArray(obj.material)?obj.material:[obj.material];mats.forEach(m=>materials.add(m));} });
      geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
      key.shadow.map?.dispose();renderer.dispose();
    };
  },[reduced]);

  const rendered=available&&!reduced;
  return <div ref={host} className="sv-3d-host" aria-hidden="true" data-renderer={rendered?"webgl":"svg-fallback"}>
    <canvas ref={canvas} className="sv-3d-canvas" style={{visibility:rendered?"visible":"hidden"}}/>
    {!rendered&&<div className="sv-3d-fallback"><SolverinSprite {...props}/></div>}
  </div>;
}
