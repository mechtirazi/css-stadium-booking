import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  createPitchTextures,
  createTrackTextures,
  createConcreteTextures,
  createCorrugatedRoofTextures,
  createSkyDomeTexture,
  createChessBorderTexture,
  createBackWallStripesTexture,
  createArabicFacadeTexture,
  createLedBoardTexture,
  createScoreboardTexture,
} from '../three/textures';
import { createExteriorEnvironment } from '../three/exteriorEnvironment';

const LETTER_C = ['01111', '11000', '11000', '11000', '11000', '11000', '01111'];
const LETTER_S = ['01111', '11000', '11000', '01110', '00011', '00011', '11110'];

function isSeatBlackCSS(row, col, totalCols) {
  // Outer flank blocks: real 3D Bianconeri chessboard pattern
  if (col < 10 || col >= totalCols - 10) {
    return (Math.floor(row / 2) + Math.floor(col / 2)) % 2 === 0;
  }
  // Center "C  S  S" across rows 2..8 (upright: row 8 = top, row 2 = bottom)
  const rIdx = row - 2;
  if (rIdx >= 0 && rIdx < 7) {
    const patternRow = 6 - rIdx;
    // C: cols 14..18, S: cols 26..30, S: cols 38..42 (aisles at 11, 22, 34, 46 never touch letters)
    if (col >= 14 && col <= 18) return LETTER_C[patternRow][col - 14] === '1';
    if (col >= 26 && col <= 30) return LETTER_S[patternRow][col - 26] === '1';
    if (col >= 38 && col <= 42) return LETTER_S[patternRow][col - 38] === '1';
  }
  return false;
}

function createGoal(width = 7.3, height = 2.6, depth = 2.2) {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.5 });

  [-width / 2, width / 2].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, height, 10), postMat);
    post.position.set(px, height / 2, 0);
    post.castShadow = true;
    group.add(post);
  });

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, width + 0.16, 10), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, height, 0);
  crossbar.castShadow = true;
  group.add(crossbar);

  const net = new THREE.Mesh(
    new THREE.BoxGeometry(width, height, depth, 10, 4, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.36 })
  );
  net.position.set(0, height / 2, -depth / 2);
  group.add(net);
  return group;
}

function createFloodlightTower(x, z) {
  const tower = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.75, roughness: 0.3 });

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.78, 30, 8), steelMat);
  mast.position.y = 15;
  mast.castShadow = true;
  tower.add(mast);

  const headGroup = new THREE.Group();
  headGroup.position.y = 30;
  headGroup.lookAt(0, 0, 0);

  const frameBack = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.6, 0.25), steelMat);
  headGroup.add(frameBack);

  const lampMat = new THREE.MeshBasicMaterial({ color: 0xe5e7eb });
  const podGeo = new THREE.CylinderGeometry(0.34, 0.28, 0.35, 10);
  podGeo.rotateX(Math.PI / 2);

  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 5; col++) {
      const pod = new THREE.Mesh(podGeo, lampMat);
      pod.position.set(-2.0 + col * 1.0, -1.2 + row * 0.8, 0.22);
      headGroup.add(pod);
    }
  }

  tower.add(headGroup);
  tower.position.set(x, 0, z);
  return { tower, lampMat };
}

export default function Stadium3D({
  selectedZoneId,
  onSelectZone,
  viewStage = 'overview',
  selectedSeat,
  onSelectSeat,
  cameraPreset,
  lightingMode = 'daylight',
  realPhotoUrl,
  panoMode,
  autoRotate = false,
  isRecordingReel = false,
  onReelComplete,
  moveActionRef,
  onReady,
}) {
  const mountRef = useRef(null);
  const cameraTargetRef = useRef({
    startPos: new THREE.Vector3(40, 21, -32),
    startTarget: new THREE.Vector3(-6, 3, 4),
    pos: new THREE.Vector3(40, 21, -32),
    target: new THREE.Vector3(-6, 3, 4),
    progress: 1,
    duration: 0.9,
    animating: false,
  });
  const controlsRef = useRef(null);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const reelRef = useRef({ active: isRecordingReel, startTime: null, recorder: null, chunks: [], onComplete: onReelComplete });
  reelRef.current.active = isRecordingReel;
  reelRef.current.onComplete = onReelComplete;
  const droneStartTimeRef = useRef(null);
  const zoneMeshesRef = useRef({});
  const seatMarkerRef = useRef(null);
  const seatRegistryRef = useRef([]);
  const stageRef = useRef({ viewStage, selectedZoneId });
  stageRef.current = { viewStage, selectedZoneId };
  const envObjectsRef = useRef({
    scene: null,
    ambient: null,
    dirLight: null,
    hemi: null,
    spotLights: [],
    lampMats: [],
    skyMat: null,
    skyTextures: {},
  });
  const photoObjectsRef = useRef({
    panoSphere: null,
    panoMat: null,
    stadiumGroup: null,
  });

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x5ba8de);
    scene.fog = new THREE.FogExp2(0x9bd6fb, 0.00055);

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.3, 650);
    camera.position.set(40, 21, -32);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.32;

    // 2027 Post-Processing Pipeline (RenderPass + Subtle HDR Bloom + OutputPass)
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.24, 0.4, 0.88);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    const skyTextures = {
      daylight: createSkyDomeTexture('daylight'),
      sunset: createSkyDomeTexture('sunset'),
      night: createSkyDomeTexture('night'),
    };
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTextures.daylight, side: THREE.BackSide });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(330, 32, 20), skyMat);
    scene.add(skyDome);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.maxPolarAngle = Math.PI / 2 - 0.015;
    controls.minDistance = 3;
    controls.maxDistance = 175;
    controls.autoRotateSpeed = 0.55;
    controls.target.set(-6, 3, 4);
    controlsRef.current = controls;

    const onControlStart = () => {
      cameraTargetRef.current.animating = false;
    };
    controls.addEventListener('start', onControlStart);

    const pressedKeys = new Set();
    const onKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      pressedKeys.add(e.code);
    };
    const onKeyUp = (e) => pressedKeys.delete(e.code);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    const hemi = new THREE.HemisphereLight(0xbae6fd, 0x78716c, 0.45);
    scene.add(hemi);

    const ambient = new THREE.AmbientLight(0xffffff, 0.15);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    // Angled Tunisian afternoon sun from West-South-West so Tribune roof & Virage cast crisp shadows onto the pitch
    dirLight.position.set(-68, 32, 24);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.bias = -0.0004;
    dirLight.shadow.normalBias = 0.025;
    dirLight.shadow.camera.near = 10;
    dirLight.shadow.camera.far = 210;
    dirLight.shadow.camera.left = -75;
    dirLight.shadow.camera.right = 75;
    dirLight.shadow.camera.top = 75;
    dirLight.shadow.camera.bottom = -75;
    scene.add(dirLight);

    const stadiumGroup = new THREE.Group();
    scene.add(stadiumGroup);

    // Architectural Sfax Exterior Environment (roads, stone parvis, Porte Principale, skyline & CSS MAN team bus)
    const { group: exteriorGroup, pitchTextures, update: updateExterior } = createExteriorEnvironment();
    stadiumGroup.add(exteriorGroup);

    // Track, Concrete & Roof PBR Textures (with Normal Maps)
    const trackTextures = createTrackTextures();
    const concreteTextures = createConcreteTextures('#d4d4d8');
    const roofTextures = createCorrugatedRoofTextures();

    // Running Track
    const trackShape = new THREE.Shape();
    const tw = 44;
    const th = 68;
    const tr = 12;
    trackShape.moveTo(-tw / 2 + tr, -th / 2);
    trackShape.lineTo(tw / 2 - tr, -th / 2);
    trackShape.quadraticCurveTo(tw / 2, -th / 2, tw / 2, -th / 2 + tr);
    trackShape.lineTo(tw / 2, th / 2 - tr);
    trackShape.quadraticCurveTo(tw / 2, th / 2, tw / 2 - tr, th / 2);
    trackShape.lineTo(-tw / 2 + tr, th / 2);
    trackShape.quadraticCurveTo(-tw / 2, th / 2, -tw / 2, th / 2 - tr);
    trackShape.lineTo(-tw / 2, -th / 2 + tr);
    trackShape.quadraticCurveTo(-tw / 2, -th / 2, -tw / 2 + tr, -th / 2);

    const trackGeo = new THREE.ExtrudeGeometry(trackShape, { depth: 0.25, bevelEnabled: false });
    trackGeo.rotateX(-Math.PI / 2);
    const trackMesh = new THREE.Mesh(
      trackGeo,
      new THREE.MeshStandardMaterial({ map: trackTextures.map, normalMap: trackTextures.normalMap, roughness: 0.9 })
    );
    trackMesh.position.y = -0.12;
    trackMesh.receiveShadow = true;
    stadiumGroup.add(trackMesh);

    // Main Natural Grass Pitch
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 50),
      new THREE.MeshStandardMaterial({ map: pitchTextures.map, normalMap: pitchTextures.normalMap, roughness: 0.86 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.16;
    pitch.receiveShadow = true;
    stadiumGroup.add(pitch);

    const redCarpet = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 5.5),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.8 })
    );
    redCarpet.rotation.x = -Math.PI / 2;
    redCarpet.rotation.z = Math.PI / 2;
    redCarpet.position.set(-19.5, 0.18, 0);
    stadiumGroup.add(redCarpet);

    // Goals & Corner Flags
    const northGoal = createGoal();
    northGoal.position.set(0, 0.16, -21.8);
    stadiumGroup.add(northGoal);

    const southGoal = createGoal();
    southGoal.rotation.y = Math.PI;
    southGoal.position.set(0, 0.16, 21.8);
    stadiumGroup.add(southGoal);

    [[-14.5, -21.8], [14.5, -21.8], [-14.5, 21.8], [14.5, 21.8]].forEach(([fx, fz]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.5, 6), new THREE.MeshStandardMaterial({ color: 0xffffff }));
      pole.position.set(fx, 0.9, fz);
      stadiumGroup.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.35), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide }));
      flag.position.set(fx + 0.25, 1.48, fz);
      stadiumGroup.add(flag);
    });

    // Detailed CSS & Visitor Substitution Benches + Central 4th Official TELEFUNKEN Podium (opaque two-tone canopy!)
    const createSubBenchTexture = (isCssHome) => {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 256;
      const ctx = c.getContext('2d');
      if (isCssHome) {
        // Two-tone opaque Bianconeri split: Black top + White bottom (matching real photo!)
        ctx.fillStyle = '#09090b';
        ctx.fillRect(0, 0, 1024, 128);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 128, 1024, 128);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 48px Oswald, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('CLUB SPORTIF SFAXIEN  •  CSSMOBILE', 512, 64);

        ctx.fillStyle = '#09090b';
        ctx.font = 'bold 48px serif';
        ctx.fillText('على جالها تلمّ رجالها', 512, 192);
      } else {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, 0, 1024, 128);
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(0, 128, 1024, 128);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 50px Oswald, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('VISITOR BENCH  •  STADE TAÏEB MHIRI', 512, 64);

        ctx.fillStyle = '#18181b';
        ctx.font = 'bold 42px Oswald, sans-serif';
        ctx.fillText('SFAX  •  TUNISIA', 512, 192);
      }
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.center.set(0.5, 0.5);
      t.rotation = -Math.PI / 2;

      if (isCssHome) {
        const logoImg = new Image();
        logoImg.onload = () => {
          const off = document.createElement('canvas');
          off.width = 110;
          off.height = 132;
          const octx = off.getContext('2d');
          octx.drawImage(logoImg, 0, 0, 110, 132);
          const imgData = octx.getImageData(0, 0, 110, 132);
          const d = imgData.data;
          const visited = new Uint8Array(110 * 132);
          const queue = [0, 109, (132 - 1) * 110, 110 * 132 - 1];
          while (queue.length) {
            const idx = queue.pop();
            if (visited[idx]) continue;
            visited[idx] = 1;
            const p = idx * 4;
            if (d[p] > 230 && d[p + 1] > 230 && d[p + 2] > 230) {
              d[p + 3] = 0;
              const x = idx % 110;
              const y = (idx - x) / 110;
              if (x > 0) queue.push(idx - 1);
              if (x < 109) queue.push(idx + 1);
              if (y > 0) queue.push(idx - 110);
              if (y < 131) queue.push(idx + 110);
            }
          }
          octx.putImageData(imgData, 0, 0);
          // Draw official CSS crest on both ends of the substitution bench bâche
          ctx.drawImage(off, 48, 62, 110, 132);
          ctx.drawImage(off, 866, 62, 110, 132);
          t.needsUpdate = true;
        };
        logoImg.src = '/images/css-logo.png';
      }

      return t;
    };

    const createTelefunkenTexture = () => {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 320;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#f4f4f5';
      ctx.fillRect(0, 0, 256, 320);
      // Red diamond TELEFUNKEN logo (matching real photo!)
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(128, 36);
      ctx.lineTo(220, 160);
      ctx.lineTo(128, 284);
      ctx.lineTo(36, 160);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 28px Oswald, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('TELE', 128, 138);
      ctx.fillText('FUNKEN', 128, 178);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.center.set(0.5, 0.5);
      t.rotation = -Math.PI / 2;
      return t;
    };

    const subSeatPanGeo = new THREE.BoxGeometry(0.46, 0.08, 0.42);
    const subSeatBackGeo = new THREE.BoxGeometry(0.46, 0.52, 0.08);
    const subFrameMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.3 });
    const glassSideMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.45,
      metalness: 0.3,
      side: THREE.DoubleSide,
    });

    [
      { z: -8.5, isCssHome: true, seatColor: 0xf4f4f5 },
      { z: 8.5, isCssHome: false, seatColor: 0x18181b },
    ].forEach(({ z, isCssHome, seatColor }) => {
      const benchGroup = new THREE.Group();

      // Curved Branded Opaque Canopy (thetaStart = PI/2..PI*1.15 puts shell ABOVE ground behind & over seats!)
      const canopyGeo = new THREE.CylinderGeometry(1.6, 1.6, 7.8, 18, 1, true, Math.PI * 0.5, Math.PI * 0.65);
      canopyGeo.rotateX(Math.PI / 2);
      const canopy = new THREE.Mesh(
        canopyGeo,
        new THREE.MeshStandardMaterial({
          map: createSubBenchTexture(isCssHome),
          roughness: 0.28,
          metalness: 0.15,
          side: THREE.DoubleSide,
        })
      );
      canopy.position.y = 0.25;
      canopy.castShadow = true;
      benchGroup.add(canopy);

      // Solid Opaque Side End-Panels + Steel Arch Ribs
      [-3.88, 0, 3.88].forEach((rz, idx) => {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(1.61, 0.045, 6, 16, Math.PI * 0.65), subFrameMat);
        rib.position.set(0, 0.25, rz);
        benchGroup.add(rib);

        if (idx !== 1) {
          const endPanel = new THREE.Mesh(new THREE.CircleGeometry(1.58, 14, 0, Math.PI * 0.65), glassSideMat);
          endPanel.position.set(0, 0.25, rz);
          benchGroup.add(endPanel);
        }
      });

      // Row of 8 Molded Bucket Seats inside the Bench facing -X (toward the pitch!)
      const sMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.4 });
      for (let i = 0; i < 8; i++) {
        const sz = -3.15 + i * 0.9;
        const pan = new THREE.Mesh(subSeatPanGeo, sMat);
        pan.position.set(0.32, 0.48, sz);
        benchGroup.add(pan);
        const back = new THREE.Mesh(subSeatBackGeo, sMat);
        back.position.set(0.52, 0.74, sz);
        back.rotation.z = 0.12;
        benchGroup.add(back);
      }

      // Steel Base Platform + Technical Area White Outline
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.14, 8.0), subFrameMat);
      base.position.set(0.35, 0.08, 0);
      benchGroup.add(base);

      benchGroup.position.set(19.0, 0.16, z);
      stadiumGroup.add(benchGroup);
    });

    // Central 4th Official TELEFUNKEN Podium between the two benches
    const fourthOfficialStand = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 1.55, 1.75),
      new THREE.MeshStandardMaterial({ map: createTelefunkenTexture(), roughness: 0.45 })
    );
    fourthOfficialStand.position.set(19.0, 0.94, 0);
    fourthOfficialStand.castShadow = true;
    stadiumGroup.add(fourthOfficialStand);

    const chessTextures = createChessBorderTexture();
    const chessMat = new THREE.MeshStandardMaterial({
      map: chessTextures.map,
      normalMap: chessTextures.normalMap,
      roughness: 0.45,
      metalness: 0.1,
    });
    const chessCapMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.6 });
    [
      [-21.2, 0.48, 0, 0.36, 0.78, 50],
      [21.2, 0.48, 0, 0.36, 0.78, 50],
      [0, 0.48, -31.2, 38, 0.78, 0.36],
      [0, 0.48, 31.2, 38, 0.78, 0.36],
    ].forEach(([cx, cy, cz, cw, ch, cd]) => {
      const chessWall = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), chessMat);
      chessWall.position.set(cx, cy, cz);
      chessWall.castShadow = true;
      chessWall.receiveShadow = true;
      stadiumGroup.add(chessWall);

      // Concrete top coping ledge on the chessboard wall
      const cap = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.08, 0.09, cd + 0.08), chessCapMat);
      cap.position.set(cx, cy + ch / 2 + 0.04, cz);
      stadiumGroup.add(cap);
    });

    const ledTex = createLedBoardTexture();
    const ledMat = new THREE.MeshBasicMaterial({ map: ledTex });
    [
      [-17.8, 0.6, 0, 0.22, 0.85, 48],
      [17.8, 0.6, 0, 0.22, 0.85, 48],
      [0, 0.6, -25.8, 34, 0.85, 0.22],
      [0, 0.6, 25.8, 34, 0.85, 0.22],
    ].forEach(([lx, ly, lz, lw, lh, ld]) => {
      const board = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, ld), ledMat);
      board.position.set(lx, ly, lz);
      stadiumGroup.add(board);
    });

    // Live Scoreboard Screens on Virage Nord & Virage Sud (front LED screen + structural steel back frame & bars)
    const scoreboardTex = createScoreboardTexture('00', '00');
    const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.65, roughness: 0.4 });
    const steelBarMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.75, roughness: 0.3 });

    const createScoreboardUnit = (posZ, rotY, scale = 1) => {
      const unit = new THREE.Group();
      unit.position.set(0, 14.5, posZ);
      unit.rotation.y = rotY;
      unit.scale.setScalar(scale);

      // Front LED Scoreboard Screen (pitch-facing side only)
      const frontScreen = new THREE.Mesh(
        new THREE.PlaneGeometry(14.5, 7.4),
        new THREE.MeshBasicMaterial({ map: scoreboardTex })
      );
      frontScreen.position.z = 0.42;
      unit.add(frontScreen);

      // Steel LED Cabinet Housing
      unit.add(new THREE.Mesh(new THREE.BoxGeometry(15.2, 8.1, 0.78), cabinetMat));

      // Structural Back Frame: 2 Vertical Support Pillars down to roof + 3 Horizontal Cross-Bars
      [-4.6, 4.6].forEach((bx) => {
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 10.6, 0.42), steelBarMat);
        vBar.position.set(bx, -1.2, -0.58);
        vBar.castShadow = true;
        unit.add(vBar);

        // Diagonal Steel Brace Strut anchoring top of frame to the Virage roof
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 9.6), steelBarMat);
        strut.position.set(bx, -1.6, -3.7);
        strut.rotation.x = 0.58;
        strut.castShadow = true;
        unit.add(strut);
      });

      [-2.4, 0, 2.4].forEach((by) => {
        const hBar = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.28, 0.32), steelBarMat);
        hBar.position.set(0, by, -0.55);
        unit.add(hBar);
      });

      return unit;
    };

    stadiumGroup.add(createScoreboardUnit(36.5, Math.PI, 1));
    stadiumGroup.add(createScoreboardUnit(-36.5, 0, 0.85));

    // 360° Real Photo Dome
    const panoMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide });
    const panoSphere = new THREE.Mesh(new THREE.SphereGeometry(120, 48, 32), panoMat);
    panoSphere.visible = false;
    scene.add(panoSphere);
    photoObjectsRef.current = { panoSphere, panoMat, stadiumGroup };

    // Stands + Real Molded 2-Part Bucket Seats (Seat Pan + Angled Backrest — NOT simple cubes!)
    const seatPanGeo = new THREE.BoxGeometry(0.54, 0.08, 0.44);
    const seatBackGeo = new THREE.BoxGeometry(0.54, 0.42, 0.08);
    seatBackGeo.rotateX(-0.14);
    const whiteSeatMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.4, metalness: 0.05 });
    const blackSeatMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.4, metalness: 0.08 });
    const backWallStripesTex = createBackWallStripesTexture();
    const clickableMeshes = [];
    const seatMeshes = [];
    const seatMetaMap = new Map();
    const allSeatsList = [];
    const zoneGroups = {};

    // Real 3D Animated Bucket-Chair Highlights (matches exact CSS Black/White chair color + spinning gold halo!)
    const createAnimatedChairHighlight = (defaultChairColor, ringColor) => {
      const grp = new THREE.Group();
      const chairMat = new THREE.MeshStandardMaterial({
        color: defaultChairColor,
        emissive: 0x000000,
        emissiveIntensity: 0.15,
        roughness: 0.3,
        metalness: 0.15,
      });
      const pan = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.44), chairMat);
      pan.position.set(0, 0.06, 0.05);
      grp.add(pan);

      const back = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.44, 0.08), chairMat);
      back.position.set(0, 0.28, -0.16);
      back.rotation.x = 0.14;
      grp.add(back);

      // Spinning segmented Gold Halo Ring under the lifted chair
      const haloRing = new THREE.Mesh(
        new THREE.RingGeometry(0.38, 0.48, 24, 1, 0, Math.PI * 1.6),
        new THREE.MeshBasicMaterial({ color: ringColor, side: THREE.DoubleSide })
      );
      haloRing.rotation.x = -Math.PI / 2;
      haloRing.position.y = 0.01;
      grp.add(haloRing);

      // Subtle inner gold disc glow
      const innerRing = new THREE.Mesh(
        new THREE.RingGeometry(0.24, 0.29, 24),
        new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
      );
      innerRing.rotation.x = -Math.PI / 2;
      innerRing.position.y = 0.015;
      grp.add(innerRing);

      grp.userData.chairMat = chairMat;
      grp.userData.haloRing = haloRing;
      grp.visible = false;
      return grp;
    };

    const seatMarker = createAnimatedChairHighlight(0xfacc15, 0xf59e0b);
    stadiumGroup.add(seatMarker);
    seatMarkerRef.current = seatMarker;

    const hoverSeatMarker = createAnimatedChairHighlight(0xf4f4f5, 0xd4af37);
    stadiumGroup.add(hoverSeatMarker);

    function buildLateralStand({ id, length, tiers, stepDepth, stepHeight, pos, rotY, hasSteelRoof }) {
      const group = new THREE.Group();
      group.position.set(pos[0], pos[1], pos[2]);
      group.rotation.y = rotY;
      const tierMeshes = [];
      const concreteMat = new THREE.MeshStandardMaterial({
        map: concreteTextures.map,
        normalMap: concreteTextures.normalMap,
        roughness: 0.85,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0.3,
      });

      const frontWall = new THREE.Mesh(new THREE.BoxGeometry(length, 1.1, 0.4), concreteMat);
      frontWall.position.set(0, 0.55, -0.5);
      group.add(frontWall);

      const fenceMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.7, roughness: 0.3 });
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.08, 0.08), fenceMat);
      topRail.position.set(0, 1.85, -0.5);
      group.add(topRail);

      for (let t = 0; t < tiers; t++) {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, stepHeight * (t + 1), stepDepth), concreteMat.clone());
        mesh.position.set(0, 0.8 + (stepHeight * (t + 1)) / 2, t * stepDepth);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { zoneId: id };
        group.add(mesh);
        clickableMeshes.push(mesh);
        tierMeshes.push(mesh);
      }

      const cols = 58;
      const whitePanTransforms = [];
      const whiteBackTransforms = [];
      const blackPanTransforms = [];
      const blackBackTransforms = [];
      const whiteMeta = [];
      const blackMeta = [];
      const dummy = new THREE.Object3D();

      for (let r = 0; r < tiers; r++) {
        const y = 0.8 + stepHeight * (r + 1) + 0.06;
        const z = r * stepDepth;
        for (let c = 0; c < cols; c++) {
          const lrCol = cols - 1 - c;
          if (lrCol === 11 || lrCol === 22 || lrCol === 34 || lrCol === 46) continue;
          const x = -length / 2 + 1.1 + (c / (cols - 1)) * (length - 2.2);

          dummy.position.set(x, y, z - 0.05);
          dummy.updateMatrix();
          const panM = dummy.matrix.clone();

          dummy.position.set(x, y + 0.22, z + 0.16);
          dummy.updateMatrix();
          const backM = dummy.matrix.clone();

          // Compute exact world position of this seat for eye-level POV
          const wp = new THREE.Vector3(x, y + 0.2, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
          const worldPos = [pos[0] + wp.x, pos[1] + wp.y, pos[2] + wp.z];
          const block = lrCol < 11 ? 1 : lrCol < 22 ? 2 : lrCol < 34 ? 3 : lrCol < 46 ? 4 : 5;
          const isBlack = isSeatBlackCSS(r, lrCol, cols);
          const meta = {
            zoneId: id,
            block,
            row: r + 1,
            seatNum: lrCol + 1,
            isBlack,
            pos: worldPos,
            target: [0, 1.2, 0],
          };
          allSeatsList.push(meta);

          if (isBlack) {
            blackPanTransforms.push(panM);
            blackBackTransforms.push(backM);
            blackMeta.push(meta);
          } else {
            whitePanTransforms.push(panM);
            whiteBackTransforms.push(backM);
            whiteMeta.push(meta);
          }
        }
      }

      const addSeatInst = (geo, mat, mats, metaArr) => {
        const inst = new THREE.InstancedMesh(geo, mat, mats.length);
        mats.forEach((m, i) => inst.setMatrixAt(i, m));
        inst.castShadow = true;
        inst.receiveShadow = true;
        group.add(inst);
        seatMeshes.push(inst);
        seatMetaMap.set(inst.uuid, metaArr);
      };
      addSeatInst(seatPanGeo, whiteSeatMat, whitePanTransforms, whiteMeta);
      addSeatInst(seatBackGeo, whiteSeatMat, whiteBackTransforms, whiteMeta);
      addSeatInst(seatPanGeo, blackSeatMat, blackPanTransforms, blackMeta);
      addSeatInst(seatBackGeo, blackSeatMat, blackBackTransforms, blackMeta);

      // Yellow staircase aisles only on the outer flanks (11 & 46), keeping C S S clean
      const stairMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.75 });
      [11, 46].forEach((aisleCol) => {
        const ax = -length / 2 + 1.1 + ((cols - 1 - aisleCol) / (cols - 1)) * (length - 2.2);
        for (let r = 0; r < tiers; r++) {
          const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, stepDepth * 0.95), stairMat);
          stepMesh.position.set(ax, 0.8 + stepHeight * (r + 1) + 0.05, r * stepDepth);
          group.add(stepMesh);
        }
      });

      const totalDepth = tiers * stepDepth;
      const topSeatY = 0.8 + tiers * stepHeight;

      const backWall = new THREE.Mesh(
        new THREE.BoxGeometry(length, topSeatY + 1.4, 0.6),
        new THREE.MeshStandardMaterial({
          map: hasSteelRoof ? backWallStripesTex : concreteTextures.map,
          normalMap: concreteTextures.normalMap,
          roughness: 0.8,
        })
      );
      backWall.position.set(0, (topSeatY + 1.4) / 2, totalDepth + 0.3);
      backWall.castShadow = true;
      group.add(backWall);

      if (hasSteelRoof) {
        const steelMat = new THREE.MeshStandardMaterial({ color: 0x27272a, metalness: 0.7, roughness: 0.35 });
        const roofHeight = topSeatY + 4.4;

        for (let i = 0; i < 6; i++) {
          const cx = -length / 2 + 2 + (i / 5) * (length - 4);
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), steelMat);
          col.position.set(cx, topSeatY + 2.2, totalDepth - 0.1);
          col.castShadow = true;
          group.add(col);

          const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.45, totalDepth + 4.5), steelMat);
          rafter.position.set(cx, roofHeight - 0.2, totalDepth / 2 - 1.2);
          rafter.rotation.x = 0.06;
          group.add(rafter);
        }

        const arabicSign = new THREE.Mesh(
          new THREE.BoxGeometry(8.5, 3.2, 1.2),
          new THREE.MeshStandardMaterial({ map: createArabicFacadeTexture(), roughness: 0.7 })
        );
        arabicSign.position.set(0, topSeatY + 0.4, totalDepth - 1.2);
        group.add(arabicSign);

        [-8.5, 8.5].forEach((px) => {
          const cabin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.6, 2.2), new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.4 }));
          cabin.position.set(px, topSeatY + 0.1, totalDepth - 1.2);
          group.add(cabin);
          const glass = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 1.4), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.1 }));
          glass.position.set(px, topSeatY + 0.4, totalDepth - 2.32);
          glass.rotation.y = Math.PI;
          group.add(glass);
        });

        // Realistic Hollow Ribbed Retractable Player Tunnel (open-ended with dark interior & steel arch ribs)
        const tunnelGroup = new THREE.Group();
        const tunnelShell = new THREE.Mesh(
          new THREE.CylinderGeometry(1.35, 1.35, 4.4, 16, 1, true, 0, Math.PI),
          new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.65, side: THREE.DoubleSide })
        );
        tunnelShell.rotation.z = Math.PI / 2;
        tunnelShell.rotation.y = Math.PI / 2;
        tunnelShell.castShadow = true;
        tunnelGroup.add(tunnelShell);

        // Dark recessed interior corridor at the back of the tunnel
        const tunnelBack = new THREE.Mesh(
          new THREE.CircleGeometry(1.32, 16, 0, Math.PI),
          new THREE.MeshBasicMaterial({ color: 0x09090b, side: THREE.DoubleSide })
        );
        tunnelBack.position.set(0, 0, 2.0);
        tunnelGroup.add(tunnelBack);

        // 6 Steel Accordion Arch Ribs + Side Base Rails
        const ribMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, metalness: 0.7, roughness: 0.35 });
        for (let i = 0; i < 6; i++) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(1.37, 0.045, 8, 18, Math.PI), ribMat);
          rib.position.set(0, 0, -2.1 + (i / 5) * 4.2);
          tunnelGroup.add(rib);
        }
        [-1.36, 1.36].forEach((rx) => {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 4.5), ribMat);
          rail.position.set(rx, 0.05, 0);
          tunnelGroup.add(rail);
        });

        tunnelGroup.position.set(0, 0.22, -2.1);
        group.add(tunnelGroup);

        // Whitewashed Concrete Vomitory Archway next to Press Cabins (matching Image 1!)
        const vomitoryArch = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 3.0, 1.2),
          new THREE.MeshStandardMaterial({ color: 0xf4f4f5, roughness: 0.75 })
        );
        vomitoryArch.position.set(-14.5, 2.2, totalDepth - 1.5);
        group.add(vomitoryArch);

        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(length + 2, 0.38, totalDepth + 5),
          new THREE.MeshStandardMaterial({ map: roofTextures.map, normalMap: roofTextures.normalMap, roughness: 0.45, metalness: 0.2 })
        );
        roof.position.set(0, roofHeight + 0.2, totalDepth / 2 - 1.2);
        roof.rotation.x = 0.06;
        roof.castShadow = true;
        group.add(roof);
      }

      stadiumGroup.add(group);
      zoneGroups[id] = tierMeshes;
    }

    function buildCurvedVirage({ id, centerZ, arcStart, arcEnd, innerRadius, tiers, stepDepth, stepHeight, hasCanopy }) {
      const group = new THREE.Group();
      group.position.set(0, 0, centerZ);
      const tierMeshes = [];
      const concreteMat = new THREE.MeshStandardMaterial({
        map: concreteTextures.map,
        normalMap: concreteTextures.normalMap,
        roughness: 0.85,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0.3,
      });

      const whitePanTransforms = [];
      const whiteBackTransforms = [];
      const blackPanTransforms = [];
      const blackBackTransforms = [];
      const whiteMeta = [];
      const blackMeta = [];
      const dummy = new THREE.Object3D();

      for (let t = 0; t < tiers; t++) {
        const rIn = innerRadius + t * stepDepth;
        const rOut = rIn + stepDepth;
        const h = 0.8 + stepHeight * (t + 1);

        const arcShape = new THREE.Shape();
        arcShape.absarc(0, 0, rOut, arcStart, arcEnd, false);
        arcShape.absarc(0, 0, rIn, arcEnd, arcStart, true);
        arcShape.closePath();

        const tierGeo = new THREE.ExtrudeGeometry(arcShape, { depth: h, bevelEnabled: false, curveSegments: 24 });
        tierGeo.rotateX(Math.PI / 2);
        const mesh = new THREE.Mesh(tierGeo, concreteMat.clone());
        mesh.position.y = h;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData = { zoneId: id };
        group.add(mesh);
        clickableMeshes.push(mesh);
        tierMeshes.push(mesh);

        const seatRadius = (rIn + rOut) / 2;
        const seatCount = 46;
        for (let s = 0; s < seatCount; s++) {
          if (s === 11 || s === 23 || s === 35) continue;
          const angle = arcStart + (s / (seatCount - 1)) * (arcEnd - arcStart);
          const sx = Math.cos(angle) * seatRadius;
          const sz = Math.sin(angle) * seatRadius;

          dummy.position.set(sx, h + 0.06, sz);
          dummy.lookAt(0, h + 0.06, 0);
          dummy.updateMatrix();
          const panM = dummy.matrix.clone();

          const bx = Math.cos(angle) * (seatRadius + 0.18);
          const bz = Math.sin(angle) * (seatRadius + 0.18);
          dummy.position.set(bx, h + 0.28, bz);
          dummy.lookAt(0, h + 0.28, 0);
          dummy.updateMatrix();
          const backM = dummy.matrix.clone();

          const block = s < 11 ? 1 : s < 23 ? 2 : s < 35 ? 3 : 4;
          const isBlack = (Math.floor(t / 2) + Math.floor(s / 3)) % 2 === 0;
          const meta = {
            zoneId: id,
            block,
            row: t + 1,
            seatNum: s + 1,
            isBlack,
            pos: [sx, h + 0.25, centerZ + sz],
            target: [0, 1.2, 0],
          };
          allSeatsList.push(meta);

          if (isBlack) {
            blackPanTransforms.push(panM);
            blackBackTransforms.push(backM);
            blackMeta.push(meta);
          } else {
            whitePanTransforms.push(panM);
            whiteBackTransforms.push(backM);
            whiteMeta.push(meta);
          }
        }
      }

      const addVirageInst = (geo, mat, mats, metaArr) => {
        const inst = new THREE.InstancedMesh(geo, mat, mats.length);
        mats.forEach((m, i) => inst.setMatrixAt(i, m));
        group.add(inst);
        seatMeshes.push(inst);
        seatMetaMap.set(inst.uuid, metaArr);
      };
      addVirageInst(seatPanGeo, whiteSeatMat, whitePanTransforms, whiteMeta);
      addVirageInst(seatBackGeo, whiteSeatMat, whiteBackTransforms, whiteMeta);
      addVirageInst(seatPanGeo, blackSeatMat, blackPanTransforms, blackMeta);
      addVirageInst(seatBackGeo, blackSeatMat, blackBackTransforms, blackMeta);

      // Yellow radial staircase aisles on Curved Virage
      const virageStairMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.75 });
      [11, 23, 35].forEach((aisleS) => {
        const angle = arcStart + (aisleS / 45) * (arcEnd - arcStart);
        for (let t = 0; t < tiers; t++) {
          const rMid = innerRadius + (t + 0.5) * stepDepth;
          const h = 0.8 + stepHeight * (t + 1);
          const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.12, stepDepth * 0.95), virageStairMat);
          stepMesh.position.set(Math.cos(angle) * rMid, h + 0.05, Math.sin(angle) * rMid);
          stepMesh.lookAt(0, h + 0.05, 0);
          group.add(stepMesh);
        }
      });

      const outerR = innerRadius + tiers * stepDepth + 0.4;
      const wallH = 0.8 + tiers * stepHeight + 1.4;
      const outerWall = new THREE.Mesh(
        new THREE.CylinderGeometry(outerR, outerR, wallH, 32, 1, true, arcStart - Math.PI / 2, arcEnd - arcStart),
        new THREE.MeshStandardMaterial({ map: concreteTextures.map, roughness: 0.8, side: THREE.DoubleSide })
      );
      outerWall.position.y = wallH / 2;
      outerWall.castShadow = true;
      group.add(outerWall);

      // Exterior Stadium Border Details: Angled Concrete Buttress Fins & Recessed Concourse Portals (matching aerial photo!)
      const buttressMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.78 });
      const portalMat = new THREE.MeshBasicMaterial({ color: 0x18181b });
      for (let b = 0; b <= 10; b++) {
        const ang = arcStart + (b / 10) * (arcEnd - arcStart);
        const bx = Math.cos(ang) * (outerR + 0.8);
        const bz = Math.sin(ang) * (outerR + 0.8);
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.45, wallH * 0.72, 1.8), buttressMat);
        fin.position.set(bx, wallH * 0.34, bz);
        fin.lookAt(0, wallH * 0.34, 0);
        fin.castShadow = true;
        group.add(fin);

        if (b % 2 === 1) {
          const px = Math.cos(ang) * (outerR + 0.08);
          const pz = Math.sin(ang) * (outerR + 0.08);
          const portal = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.5, 0.3), portalMat);
          portal.position.set(px, 1.25, pz);
          portal.lookAt(0, 1.25, 0);
          group.add(portal);
        }
      }

      if (hasCanopy) {
        const colMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.7 });
        const topY = 0.8 + tiers * stepHeight;
        const rCol = innerRadius + tiers * stepDepth - 0.5;
        for (let c = 0; c < 9; c++) {
          const ang = arcStart + 0.1 + (c / 8) * (arcEnd - arcStart - 0.2);
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.6, 0.55), colMat);
          col.position.set(Math.cos(ang) * rCol, topY + 1.8, Math.sin(ang) * rCol);
          group.add(col);
        }

        const canopyShape = new THREE.Shape();
        canopyShape.absarc(0, 0, innerRadius + tiers * stepDepth + 2, arcStart, arcEnd, false);
        canopyShape.absarc(0, 0, innerRadius - 1.5, arcEnd, arcStart, true);
        canopyShape.closePath();

        const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, { depth: 0.4, bevelEnabled: false, curveSegments: 28 });
        canopyGeo.rotateX(Math.PI / 2);
        const canopy = new THREE.Mesh(
          canopyGeo,
          new THREE.MeshStandardMaterial({ map: roofTextures.map, normalMap: roofTextures.normalMap, roughness: 0.45 })
        );
        canopy.position.y = topY + 3.6;
        canopy.castShadow = true;
        group.add(canopy);
      }

      stadiumGroup.add(group);
      zoneGroups[id] = tierMeshes;
    }

    buildLateralStand({ id: 'tribune', length: 48, tiers: 10, stepDepth: 1.05, stepHeight: 0.58, pos: [-23.5, 0, 0], rotY: -Math.PI / 2, hasSteelRoof: true });
    buildLateralStand({ id: 'pelouse', length: 48, tiers: 10, stepDepth: 1.05, stepHeight: 0.58, pos: [23.5, 0, 0], rotY: Math.PI / 2, hasSteelRoof: false });
    buildCurvedVirage({ id: 'virage_nord', centerZ: 17, arcStart: -Math.PI * 0.02, arcEnd: Math.PI * 1.02, innerRadius: 22.5, tiers: 9, stepDepth: 1.0, stepHeight: 0.56, hasCanopy: true });
    buildCurvedVirage({ id: 'virage_sud', centerZ: -17, arcStart: Math.PI * 0.98, arcEnd: Math.PI * 2.02, innerRadius: 22.5, tiers: 9, stepDepth: 1.0, stepHeight: 0.56, hasCanopy: false });
    zoneMeshesRef.current = zoneGroups;
    seatRegistryRef.current = allSeatsList;

    // 4 Floodlight Towers
    const spotLights = [];
    const lampMats = [];
    [[-28, -38], [28, -38], [-28, 38], [28, 38]].forEach(([tx, tz]) => {
      const { tower, lampMat } = createFloodlightTower(tx, tz);
      stadiumGroup.add(tower);
      lampMats.push(lampMat);

      const spot = new THREE.SpotLight(0xfffbeb, 0, 130, Math.PI / 3.4, 0.45, 1.2);
      spot.position.set(tx, 30, tz);
      spot.target.position.set(0, 0, 0);
      stadiumGroup.add(spot);
      stadiumGroup.add(spot.target);
      spotLights.push(spot);
    });

    envObjectsRef.current = { scene, ambient, dirLight, hemi, spotLights, lampMats, skyMat, skyTextures };

    // Dedicated focus spotlight for selected stand (dims other stands when zoomed into a stand)
    const standFocusLight = new THREE.SpotLight(0xfffbeb, 0, 95, Math.PI / 2.6, 0.45, 1.0);
    stadiumGroup.add(standFocusLight);
    stadiumGroup.add(standFocusLight.target);
    envObjectsRef.current.standFocusLight = standFocusLight;

    // Raycaster
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    let hoveredZone = null;
    const applyStandHighlights = (hoverId) => {
      Object.entries(zoneMeshesRef.current).forEach(([zId, meshes]) => {
        const isHovered = zId === hoverId;
        meshes.forEach((mesh) => {
          if (isHovered) {
            mesh.material.color.setHex(0xfef3c7); // Soft warm champagne-gold hover tint (easy on the eyes)
            mesh.material.emissive.setHex(0xd4af37);
            mesh.material.emissiveIntensity = 0.28;
          } else {
            mesh.material.color.setHex(0xffffff);
            mesh.material.emissive.setHex(0x000000);
            mesh.material.emissiveIntensity = 0;
          }
        });
      });
    };

    const onPointerMove = (e) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const { viewStage: curStage, selectedZoneId: curZone } = stageRef.current;

      // Locked in Seat POV until user clicks X — no cursor interaction or camera movement
      if (curStage === 'seat') {
        hoverSeatMarker.visible = false;
        renderer.domElement.style.cursor = 'default';
        return;
      }

      // Step 2 ('stand'): allow hovering individual 3D chairs in the selected stand
      if (curStage === 'stand') {
        const seatHits = raycaster.intersectObjects(seatMeshes, false);
        if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
          const metaArr = seatMetaMap.get(seatHits[0].object.uuid);
          const seatMeta = metaArr?.[seatHits[0].instanceId];
          if (seatMeta && seatMeta.zoneId === curZone) {
            const seatId = `${seatMeta.zoneId}-${seatMeta.row}-${seatMeta.seatNum}`;
            if (!hoverSeatMarker.visible || hoverSeatMarker.userData.lastSeatId !== seatId) {
              hoverSeatMarker.scale.setScalar(0.8);
              hoverSeatMarker.userData.lastSeatId = seatId;
              hoverSeatMarker.userData.baseY = seatMeta.pos[1] + 0.24;
              // Match the real CSS Black or White color of the hovered chair!
              hoverSeatMarker.userData.chairMat.color.setHex(seatMeta.isBlack ? 0x18181b : 0xf4f4f5);
              hoverSeatMarker.userData.chairMat.emissive.setHex(0xd4af37);
              hoverSeatMarker.userData.chairMat.emissiveIntensity = 0.18;
            }
            hoverSeatMarker.position.set(seatMeta.pos[0], hoverSeatMarker.userData.baseY, seatMeta.pos[2]);
            hoverSeatMarker.lookAt(0, hoverSeatMarker.userData.baseY, 0);
            hoverSeatMarker.visible = true;
            renderer.domElement.style.cursor = 'pointer';
            return;
          }
        }
      }
      hoverSeatMarker.visible = false;

      // Step 1 ('overview'): highlight entire hovered stand in DENSE BLUE
      let hitZone = null;
      const standHits = raycaster.intersectObjects(clickableMeshes, false);
      if (standHits.length > 0) {
        hitZone = standHits[0].object.userData.zoneId;
      } else {
        const seatHits = raycaster.intersectObjects(seatMeshes, false);
        if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
          hitZone = seatMetaMap.get(seatHits[0].object.uuid)?.[seatHits[0].instanceId]?.zoneId || null;
        }
      }

      if (hitZone !== hoveredZone) {
        hoveredZone = hitZone;
        applyStandHighlights(curStage === 'overview' ? hoveredZone : null);
      }
      renderer.domElement.style.cursor = hitZone ? 'pointer' : 'grab';
    };

    const onPointerDown = (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerUp = (e) => {
      if (Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y) > 6) return;
      const { viewStage: curStage, selectedZoneId: curZone } = stageRef.current;

      // Locked in Seat POV until user clicks X
      if (curStage === 'seat') return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      // Step 2: when zoomed into a stand, clicking a chair enters Seat POV
      if (curStage === 'stand') {
        const seatHits = raycaster.intersectObjects(seatMeshes, false);
        if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
          const metaArr = seatMetaMap.get(seatHits[0].object.uuid);
          const seatMeta = metaArr?.[seatHits[0].instanceId];
          if (seatMeta && seatMeta.zoneId === curZone && onSelectSeat) {
            onSelectSeat(seatMeta);
            return;
          }
        }
      }

      // Step 1: clicking any stand (concrete tier OR seat on that stand) selects & zooms in
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        onSelectZone(hits[0].object.userData.zoneId);
        return;
      }
      const seatHits = raycaster.intersectObjects(seatMeshes, false);
      if (seatHits.length > 0 && seatHits[0].instanceId !== undefined) {
        const zId = seatMetaMap.get(seatHits[0].object.uuid)?.[seatHits[0].instanceId]?.zoneId;
        if (zId) onSelectZone(zId);
      }
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const forward = new THREE.Vector3();
    const right = new THREE.Vector3();
    const moveVec = new THREE.Vector3();
    const clock = new THREE.Clock();
    let animId;

    if (onReady) onReady();

    const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      ledTex.offset.x += 0.0012;
      updateExterior(elapsed);

      // Smooth 3D pop-up scale (2.2x), lift & spinning gold halo for hovered chair (no FOV zoom)
      if (hoverSeatMarker.visible) {
        const targetScale = 2.2 + Math.sin(elapsed * 4.5) * 0.08;
        hoverSeatMarker.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.22);
        hoverSeatMarker.position.y = (hoverSeatMarker.userData.baseY || 2) + 0.18 + Math.sin(elapsed * 4.5) * 0.06;
        if (hoverSeatMarker.userData.haloRing) {
          hoverSeatMarker.userData.haloRing.rotation.z = elapsed * 2.4;
        }
      }

      // Completely lock OrbitControls (rotate, zoom, pan) when seated in a chair until user clicks X
      const isSeated = stageRef.current.viewStage === 'seat';
      controls.enabled = !isSeated;
      controls.enableRotate = !isSeated;
      controls.enableZoom = !isSeated;
      controls.enablePan = !isSeated;

      if (!isSeated) {
        const activeAction = moveActionRef?.current;
        const speed = pressedKeys.has('ShiftLeft') || pressedKeys.has('ShiftRight') ? 0.85 : 0.42;
        moveVec.set(0, 0, 0);
        camera.getWorldDirection(forward);
        forward.y = 0;
        if (forward.lengthSq() > 0) forward.normalize();
        right.crossVectors(forward, camera.up).normalize();

        if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp') || activeAction === 'forward') moveVec.addScaledVector(forward, speed);
        if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown') || activeAction === 'backward') moveVec.addScaledVector(forward, -speed);
        if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft') || activeAction === 'left') moveVec.addScaledVector(right, -speed);
        if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight') || activeAction === 'right') moveVec.addScaledVector(right, speed);
        if (pressedKeys.has('KeyE') || pressedKeys.has('Space') || activeAction === 'up') moveVec.y += speed;
        if (pressedKeys.has('KeyQ') || pressedKeys.has('KeyC') || activeAction === 'down') moveVec.y -= speed;

        if (moveVec.lengthSq() > 0) {
          cameraTargetRef.current.animating = false;
          camera.position.add(moveVec);
          controls.target.add(moveVec);
          if (camera.position.y < 1.2) camera.position.y = 1.2;
        }
      }

      // Smooth cubic ease-in-out cinematic camera flight
      if (cameraTargetRef.current.animating) {
        const anim = cameraTargetRef.current;
        if (anim.progress === 0) {
          anim.startPos.copy(camera.position);
          anim.startTarget.copy(controls.target);
        }
        anim.progress = Math.min(1, anim.progress + dt / anim.duration);
        const k = easeInOutCubic(anim.progress);
        camera.position.lerpVectors(anim.startPos, anim.pos, k);
        // Subtle drone arc lift mid-flight
        camera.position.y += Math.sin(anim.progress * Math.PI) * 2.2;
        controls.target.lerpVectors(anim.startTarget, anim.target, k);
        if (anim.progress >= 1) anim.animating = false;
      }

      // 14-Second Choreographed Instagram Reel Camera Timeline (overrides normal controls while recording)
      if (reelRef.current.active) {
        if (reelRef.current.startTime === null) {
          reelRef.current.startTime = elapsed;
          reelRef.current.chunks = [];
          try {
            const stream = renderer.domElement.captureStream(60);
            const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : 'video/webm';
            const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
            rec.ondataavailable = (ev) => {
              if (ev.data.size > 0) reelRef.current.chunks.push(ev.data);
            };
            rec.onstop = () => {
              const blob = new Blob(reelRef.current.chunks, { type: mime });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'stade-taieb-mhiri-reel.webm';
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 4000);
              reelRef.current.onComplete?.();
            };
            rec.start();
            reelRef.current.recorder = rec;
          } catch {
            reelRef.current.onComplete?.();
          }
        }

        const rt = elapsed - reelRef.current.startTime;
        const setKeyframe = (p0, t0, p1, t1, alpha) => {
          const k = easeInOutCubic(Math.max(0, Math.min(1, alpha)));
          camera.position.set(
            THREE.MathUtils.lerp(p0[0], p1[0], k),
            THREE.MathUtils.lerp(p0[1], p1[1], k),
            THREE.MathUtils.lerp(p0[2], p1[2], k)
          );
          controls.target.set(
            THREE.MathUtils.lerp(t0[0], t1[0], k),
            THREE.MathUtils.lerp(t0[1], t1[1], k),
            THREE.MathUtils.lerp(t0[2], t1[2], k)
          );
        };

        if (rt < 3.5) {
          // 0-3.5s: High-altitude Champions League aerial sweep over Sfax & stadium
          setKeyframe([65, 52, -58], [0, 2, 0], [18, 22, -26], [-10, 4, 0], rt / 3.5);
        } else if (rt < 7.0) {
          // 3.5-7.0s: Swoop across Tribune d'Honneur (C S S) & player tunnel
          setKeyframe([18, 22, -26], [-10, 4, 0], [-2, 6.2, 8], [-24, 4, 0], (rt - 3.5) / 3.5);
        } else if (rt < 10.5) {
          // 7.0-10.5s: Glide out to the CSS MAN Alpha Bus in VIP Bay
          setKeyframe([42, 7.5, 42], [54, 2, 26], [65, 5.2, 34], [54, 2, 26], (rt - 7.0) / 3.5);
        } else if (rt < 14.0) {
          // 10.5-14.0s: Low pitch-side flyover looking toward Virage Nord Scoreboard
          setKeyframe([0, 3.2, -18], [0, 6, 36], [12, 16, -24], [0, 4, 10], (rt - 10.5) / 3.5);
        } else if (reelRef.current.recorder?.state === 'recording') {
          reelRef.current.recorder.stop();
          reelRef.current.startTime = null;
        }
      } else {
        if (reelRef.current.recorder?.state === 'recording') {
          reelRef.current.recorder.stop();
        }
        reelRef.current.startTime = null;
      }

      // Champions League Broadcast Drone Shot: Smooth 360° spiral descent from high aerial view down to pitch level
      if (!reelRef.current.active && autoRotateRef.current && !isSeated && !cameraTargetRef.current.animating) {
        if (droneStartTimeRef.current === null) droneStartTimeRef.current = elapsed;
        const dtDrone = elapsed - droneStartTimeRef.current;
        // Slow, majestic Champions League spiral: high sky (y=68, r=82) -> pitch (y=3.8, r=15)
        const wave = 0.5 - 0.5 * Math.cos(dtDrone * 0.16); // 0 -> 1 -> 0 smoothly
        const angle = dtDrone * 0.15 + 0.7;
        const radius = THREE.MathUtils.lerp(82, 15, wave);
        const height = THREE.MathUtils.lerp(68, 3.8, Math.pow(wave, 0.85));

        camera.position.set(Math.cos(angle) * radius, height, Math.sin(angle) * radius);
        controls.target.set(0, THREE.MathUtils.lerp(2.5, 1.4, wave), 0);
      } else {
        droneStartTimeRef.current = null;
      }

      controls.update();
      composer.render();
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();

      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            if (m.normalMap) m.normalMap.dispose();
            m.dispose();
          });
        }
      });
      Object.values(skyTextures).forEach((t) => t.dispose());
      composer.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) container.removeChild(renderer.domElement);
    };
  }, [onSelectZone, onSelectSeat, moveActionRef, onReady]);

  // Snap 3D Gold Seat Marker & Fly Camera to Eye-Level Seat POV when a chair is selected
  useEffect(() => {
    const marker = seatMarkerRef.current;
    if (!marker) return;
    if (!selectedSeat) {
      marker.visible = false;
      return;
    }

    // Find matching seat in registry if selected from UI (by zoneId, block, row)
    let seatPos = selectedSeat.pos;
    if (!seatPos) {
      const match =
        seatRegistryRef.current.find(
          (s) =>
            s.zoneId === selectedSeat.zoneId &&
            s.block === selectedSeat.block &&
            s.row === selectedSeat.row
        ) || seatRegistryRef.current.find((s) => s.zoneId === selectedSeat.zoneId);
      if (match) seatPos = match.pos;
    }

    if (seatPos) {
      marker.position.set(seatPos[0], seatPos[1] + 0.08, seatPos[2]);
      marker.lookAt(0, seatPos[1] + 0.08, 0);
      marker.scale.setScalar(1.35);
      marker.visible = true;
      cameraTargetRef.current.pos.set(seatPos[0], seatPos[1] + 0.85, seatPos[2]);
      cameraTargetRef.current.target.set(0, 1.2, 0);
      cameraTargetRef.current.progress = 0;
      cameraTargetRef.current.duration = 0.85;
      cameraTargetRef.current.animating = true;
    }
  }, [selectedSeat]);

  // 360° Photo Dome Texture
  useEffect(() => {
    const { panoMat } = photoObjectsRef.current;
    if (!panoMat || !realPhotoUrl) return;
    const loader = new THREE.TextureLoader();
    loader.load(realPhotoUrl, (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      panoMat.map = tex;
      panoMat.needsUpdate = true;
    });
  }, [realPhotoUrl]);

  useEffect(() => {
    const { panoSphere, stadiumGroup } = photoObjectsRef.current;
    if (!panoSphere || !stadiumGroup) return;
    panoSphere.visible = panoMode;
    stadiumGroup.visible = !panoMode;
  }, [panoMode]);

  useEffect(() => {
    if (controlsRef.current) {
      // Handled by custom Champions League spiral drone curve in animate()
      controlsRef.current.autoRotate = false;
    }
  }, [autoRotate]);

  // Dim non-selected stands & focus spotlight ONLY on the selected stand during 'stand' stage
  useEffect(() => {
    const groups = zoneMeshesRef.current;
    const isStandFocus = viewStage === 'stand';

    Object.entries(groups).forEach(([zId, meshes]) => {
      const isSelected = zId === selectedZoneId;
      meshes.forEach((mesh) => {
        if (isStandFocus && !isSelected) {
          mesh.material.color.setHex(0x8a8a93); // Gently dimmed non-selected stands
        } else {
          mesh.material.color.setHex(0xffffff);
        }
        mesh.material.emissive.setHex(0x000000);
        mesh.material.emissiveIntensity = 0;
      });
    });

    const { dirLight, hemi, standFocusLight } = envObjectsRef.current;
    if (dirLight && hemi && standFocusLight) {
      if (isStandFocus) {
        const focusMap = {
          tribune: { pos: [0, 22, 0], target: [-26, 3, 0] },
          pelouse: { pos: [0, 22, 0], target: [26, 3, 0] },
          virage_nord: { pos: [0, 22, 8], target: [0, 3, 30] },
          virage_sud: { pos: [0, 22, -8], target: [0, 3, -30] },
        };
        const cfg = focusMap[selectedZoneId] || focusMap.tribune;
        standFocusLight.position.set(...cfg.pos);
        standFocusLight.target.position.set(...cfg.target);
        standFocusLight.intensity = 45; // Subtle, balanced extra light on selected stand only
        dirLight.intensity = lightingMode === 'night' ? 0.28 : 1.05;
        hemi.intensity = lightingMode === 'night' ? 0.22 : 0.34;
      } else {
        standFocusLight.intensity = 0;
        dirLight.intensity = lightingMode === 'night' ? 0.38 : lightingMode === 'sunset' ? 1.45 : 1.45;
        hemi.intensity = lightingMode === 'night' ? 0.25 : 0.42;
      }
    }
  }, [selectedZoneId, viewStage, lightingMode]);

  useEffect(() => {
    if (!cameraPreset) return;
    cameraTargetRef.current.pos.set(...cameraPreset.pos);
    cameraTargetRef.current.target.set(...cameraPreset.target);
    cameraTargetRef.current.progress = 0;
    cameraTargetRef.current.duration = 0.95;
    cameraTargetRef.current.animating = true;
  }, [cameraPreset]);

  // 3-Mode Cinematic Lighting: Daylight | Sunset | Night
  useEffect(() => {
    const { scene, ambient, dirLight, hemi, spotLights, lampMats, skyMat, skyTextures } = envObjectsRef.current;
    if (!scene || !skyMat) return;

    skyMat.map = skyTextures[lightingMode] || skyTextures.daylight;
    skyMat.needsUpdate = true;

    if (lightingMode === 'night') {
      scene.background.setHex(0x07090e);
      scene.fog.color.setHex(0x07090e);
      scene.fog.density = 0.0014;
      scene.environmentIntensity = 0.16;
      hemi.color.setHex(0x334155);
      hemi.intensity = 0.25;
      ambient.intensity = 0.22;
      dirLight.color.setHex(0x93c5fd);
      dirLight.intensity = 0.38;
      dirLight.position.set(35, 55, 25);
      spotLights.forEach((s) => (s.intensity = 220));
      lampMats.forEach((m) => m.color.setHex(0xfff8e7));
    } else if (lightingMode === 'sunset') {
      scene.background.setHex(0xea580c);
      scene.fog.color.setHex(0xfdba74);
      scene.fog.density = 0.0009;
      scene.environmentIntensity = 0.28;
      hemi.color.setHex(0xfdba74);
      hemi.intensity = 0.42;
      ambient.intensity = 0.15;
      dirLight.color.setHex(0xfb923c);
      dirLight.intensity = 1.45;
      dirLight.position.set(-75, 22, 35);
      spotLights.forEach((s) => (s.intensity = 65));
      lampMats.forEach((m) => m.color.setHex(0xfef08a));
    } else {
      scene.background.setHex(0x5ba8de);
      scene.fog.color.setHex(0x9bd6fb);
      scene.fog.density = 0.00055;
      scene.environmentIntensity = 0.28;
      hemi.color.setHex(0xbae6fd);
      hemi.intensity = 0.42;
      ambient.intensity = 0.12;
      dirLight.color.setHex(0xfffbeb);
      dirLight.intensity = 1.45;
      dirLight.position.set(-68, 32, 24);
      spotLights.forEach((s) => (s.intensity = 0));
      lampMats.forEach((m) => m.color.setHex(0xe5e7eb));
    }
  }, [lightingMode]);

  return <div ref={mountRef} style={{ width: '100%', height: '100%' }} />;
}
