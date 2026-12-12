import * as THREE from 'three';
import {
  createBuildingTexture,
  createGroundTexture,
  createRoadTexture,
  createPitchTextures,
} from './textures';

/**
 * Architectural Paved Plaza Texture (interlocking stone pavers with subtle joints).
 */
function createPlazaTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 32) {
    for (let x = 0; x < 512; x += 32) {
      const shade = 148 + ((x * 7 + y * 13) % 18);
      ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 5})`;
      ctx.fillRect(x + 1, y + 1, 30, 30);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 18);
  return tex;
}

function createPalmFrondTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);

  // Central stem
  ctx.strokeStyle = '#4d7c0f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 512);
  ctx.quadraticCurveTo(128, 256, 128, 12);
  ctx.stroke();

  // Individual feathered leaflets along both sides of the frond
  for (let y = 30; y < 480; y += 11) {
    const t = y / 512;
    const span = Math.sin(t * Math.PI) * 110 + 12;
    ctx.strokeStyle = y % 22 === 0 ? '#365314' : '#3f6212';
    ctx.lineWidth = 4;

    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 - span * 0.55, y - 14, 128 - span, y + 18);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(128, y);
    ctx.quadraticCurveTo(128 + span * 0.55, y - 14, 128 + span, y + 18);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

let sharedFrondMat = null;
function getPalmFrondMaterial() {
  if (!sharedFrondMat) {
    sharedFrondMat = new THREE.MeshStandardMaterial({
      map: createPalmFrondTexture(),
      alphaTest: 0.35,
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
  }
  return sharedFrondMat;
}

function createPalmTree(x, z, scale = 1) {
  const palm = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f35, roughness: 0.95 });
  const frondMat = getPalmFrondMaterial();

  // Textured segmented curved trunk
  for (let s = 0; s < 7; s++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry((0.3 - s * 0.025) * scale, (0.36 - s * 0.025) * scale, 1.35 * scale, 8),
      trunkMat
    );
    seg.position.set(Math.sin(s * 0.22) * 0.22 * scale, (0.65 + s * 1.24) * scale, 0);
    seg.castShadow = true;
    palm.add(seg);
  }

  // Curved drooping PlaneGeometry for realistic arched palm fronds
  const frondGeo = new THREE.PlaneGeometry(1.9 * scale, 4.4 * scale, 1, 5);
  const posAttr = frondGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const norm = Math.max(0, (y + 2.2 * scale) / (4.4 * scale)); // clamp >= 0 to prevent Math.pow NaN
    posAttr.setZ(i, -Math.pow(norm, 1.8) * 1.35 * scale);
  }
  frondGeo.computeVertexNormals();

  const crownY = 8.9 * scale;
  for (let ring = 0; ring < 2; ring++) {
    const count = ring === 0 ? 8 : 6;
    for (let i = 0; i < count; i++) {
      const pivot = new THREE.Group();
      pivot.position.set(0.2 * scale, crownY + ring * 0.25 * scale, 0);
      pivot.rotation.y = (i / count) * Math.PI * 2 + ring * 0.35;

      const blade = new THREE.Mesh(frondGeo, frondMat);
      blade.position.set(0, 1.8 * scale, 0);
      blade.rotation.x = ring === 0 ? 0.95 : 0.48;
      blade.castShadow = true;
      pivot.add(blade);
      palm.add(pivot);
    }
  }

  palm.position.set(x, 0, z);
  return palm;
}

function createMediterraneanTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, 2.8 * scale, 7),
    new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 })
  );
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d5a27, roughness: 0.88 });
  [
    [0, 3.6, 0, 1.45],
    [-0.7, 3.2, 0.4, 1.05],
    [0.7, 3.3, -0.4, 1.1],
    [0, 4.3, 0.2, 1.0],
  ].forEach(([cx, cy, cz, r]) => {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r * scale, 1), foliageMat);
    puff.position.set(cx * scale, cy * scale, cz * scale);
    puff.castShadow = true;
    tree.add(puff);
  });

  tree.position.set(x, 0, z);
  return tree;
}

/**
 * Builds an architectural multi-part Sfax building (podium, projecting balconies, cornice, solar water heater).
 */
function createArchitecturalBuilding(w, h, d, mat, roofMat, hasPodium = true) {
  const bldg = new THREE.Group();

  if (hasPodium) {
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 3.2, d + 1.2), mat);
    podium.position.y = 1.6;
    podium.castShadow = true;
    podium.receiveShadow = true;
    bldg.add(podium);
  }

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  bldg.add(body);

  // Projecting 3D Balconies on mid/upper floors
  const balconyMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.8 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
  const floorStep = 3.2;
  for (let fy = 4.2; fy < h - 1.2; fy += floorStep) {
    const slab = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.22, 1.1), balconyMat);
    slab.position.set(0, fy, d / 2 + 0.55);
    slab.castShadow = true;
    bldg.add(slab);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 0.55, 0.08), railMat);
    rail.position.set(0, fy + 0.35, d / 2 + 1.06);
    bldg.add(rail);
  }

  // Architectural roof parapet, stairwell penthouse & Tunisian rooftop solar water heater
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.65, d + 0.5), roofMat);
  parapet.position.y = h + 0.32;
  bldg.add(parapet);

  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, 1.9, d * 0.34), roofMat);
  penthouse.position.set(w * 0.16, h + 1.1, -d * 0.12);
  penthouse.castShadow = true;
  bldg.add(penthouse);

  const solarPanel = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.08, 1.1),
    new THREE.MeshStandardMaterial({ color: 0x1e3a8a, metalness: 0.7, roughness: 0.2 })
  );
  solarPanel.position.set(-w * 0.2, h + 0.9, d * 0.15);
  solarPanel.rotation.x = 0.45;
  bldg.add(solarPanel);

  return bldg;
}

function createBusSideTexture(isRightSide) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  // Sleek matte black MAN coach body
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, 1024, 320);

  // Tinted upper panoramic windows
  const winGrad = ctx.createLinearGradient(0, 24, 0, 140);
  winGrad.addColorStop(0, '#1e293b');
  winGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = winGrad;
  ctx.fillRect(60, 26, 920, 110);

  // Subtle white diagonal graphic lines
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 2;
  for (let x = 220; x < 740; x += 180) {
    ctx.beginPath();
    ctx.moveTo(x, 320);
    ctx.lineTo(x + 95, 0);
    ctx.stroke();
  }

  if (isRightSide) {
    // 3 diagonal white stripes + giant "CSS" on rear right side (matching bottom of photo)
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 3; i++) {
      const bx = 55 + i * 74;
      ctx.beginPath();
      ctx.moveTo(bx, 320);
      ctx.lineTo(bx + 46, 320);
      ctx.lineTo(bx + 120, 0);
      ctx.lineTo(bx + 74, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#09090b';
    ctx.fillRect(50, 130, 235, 86);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'italic bold 78px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CSS', 168, 175);
  } else {
    // "SOCIOS CSS" + Official Crest on left side (matching top of photo)
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SOCIOS CSS', 905, 228);
  }

  // "Ad Vitam Eternam" script across center
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.font = 'italic 36px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Ad Vitam Eternam', 515, 195);

  // MAN badge near front
  ctx.fillStyle = '#d4d4d8';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.fillText('MAN', isRightSide ? 875 : 150, 205);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (!isRightSide) {
    const logoImg = new Image();
    logoImg.onload = () => {
      ctx.drawImage(logoImg, 755, 145, 76, 92);
      tex.needsUpdate = true;
    };
    logoImg.src = '/images/css-logo.png';
  }
  return tex;
}

function createBusRearTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 640;
  const ctx = canvas.getContext('2d');

  // Matte black rear coach body
  ctx.fillStyle = '#0c0d10';
  ctx.fillRect(0, 0, 512, 640);

  // Rear window
  ctx.fillStyle = '#18181b';
  ctx.fillRect(58, 36, 396, 150);
  ctx.strokeStyle = '#27272a';
  ctx.lineWidth = 4;
  ctx.strokeRect(58, 36, 396, 150);

  // MAN badge & ألفاباص (Alpha Bus)
  ctx.fillStyle = '#e5e7eb';
  ctx.font = 'bold 28px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAN', 256, 224);

  ctx.font = 'bold 22px serif';
  ctx.fillText('ألفاباص', 415, 224);

  // Engine hatch perforated vent holes
  ctx.fillStyle = '#050507';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 18; col++) {
      ctx.beginPath();
      ctx.arc(106 + col * 18, 286 + row * 14, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // www.css.org.tn banner
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(156, 344, 200, 28);
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.fillText('www.css.org.tn', 256, 364);

  // QR Code (left) & SOCIOS CSS (right)
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(128, 398, 66, 66);
  ctx.fillStyle = '#09090b';
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 6; x++) {
      if ((x + y) % 2 === 0 || (x * y) % 3 === 0) {
        ctx.fillRect(134 + x * 9, 404 + y * 9, 7, 7);
      }
    }
  }

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px Oswald, sans-serif';
  ctx.fillText('SOCIOS CSS', 338, 444);

  // Tunisian License Plate: 184 تونس 8918
  ctx.fillStyle = '#09090b';
  ctx.fillRect(166, 566, 180, 38);
  ctx.strokeStyle = '#d4d4d8';
  ctx.lineWidth = 2;
  ctx.strokeRect(166, 566, 180, 38);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('184 تونس 8918', 256, 591);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const logoImg = new Image();
  logoImg.onload = () => {
    ctx.drawImage(logoImg, 214, 58, 84, 102);
    tex.needsUpdate = true;
  };
  logoImg.src = '/images/css-logo.png';

  return tex;
}

function createCssTeamBus() {
  const bus = new THREE.Group();
  const blackPaint = new THREE.MeshStandardMaterial({ color: 0x0b0c0f, roughness: 0.25, metalness: 0.55 });
  const matteTrim = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.75, metalness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.92 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.15, metalness: 0.95 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });

  // Sculpted Aerodynamic MAN Coach Profile (ExtrudeGeometry with sloped windshield & curved roof brow)
  const profile = new THREE.Shape();
  profile.moveTo(-5.8, 0.52);
  profile.lineTo(5.5, 0.52);
  profile.quadraticCurveTo(5.95, 0.55, 5.95, 1.05);
  profile.lineTo(5.75, 2.75);
  profile.quadraticCurveTo(5.45, 3.55, 4.4, 3.62);
  profile.lineTo(1.2, 3.65);
  profile.quadraticCurveTo(-0.5, 3.58, -5.6, 3.55);
  profile.quadraticCurveTo(-5.9, 3.52, -5.9, 3.1);
  profile.lineTo(-5.9, 0.75);
  profile.quadraticCurveTo(-5.9, 0.52, -5.8, 0.52);

  const bodyGeo = new THREE.ExtrudeGeometry(profile, {
    depth: 2.55,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.08,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -1.275);
  bodyGeo.rotateY(-Math.PI / 2);

  const coachShell = new THREE.Mesh(bodyGeo, blackPaint);
  coachShell.castShadow = true;
  coachShell.receiveShadow = true;
  bus.add(coachShell);

  // High-Res Livery Panels on Left & Right Sides (Ad Vitam Eternam, CSS Stripes, SOCIOS CSS, Crest)
  const leftTex = createBusSideTexture(false);
  const rightTex = createBusSideTexture(true);

  const leftPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(11.3, 2.85),
    new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.3, metalness: 0.25 })
  );
  leftPanel.rotation.y = -Math.PI / 2;
  leftPanel.position.set(-1.37, 2.08, -0.05);
  bus.add(leftPanel);

  const rightPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(11.3, 2.85),
    new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.3, metalness: 0.25 })
  );
  rightPanel.rotation.y = Math.PI / 2;
  rightPanel.position.set(1.37, 2.08, -0.05);
  bus.add(rightPanel);

  // Authentic Rear Panel (CSS Crest, MAN, ألفاباص, Engine Vents, www.css.org.tn, QR, 184 تونس 8918)
  const rearPanel = new THREE.Mesh(
    new THREE.PlaneGeometry(2.55, 2.95),
    new THREE.MeshStandardMaterial({ map: createBusRearTexture(), roughness: 0.35, metalness: 0.25 })
  );
  rearPanel.rotation.y = Math.PI;
  rearPanel.position.set(0, 2.08, -5.99);
  bus.add(rearPanel);

  // Sloped Panoramic Front Windshield + Destination LED Board ("CSS • STADE TAÏEB MHIRI")
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.42, 1.5, 0.12), glassMat);
  windshield.position.set(0, 2.38, 5.82);
  windshield.rotation.x = -0.17;
  bus.add(windshield);

  const destBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.26, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  );
  destBoard.position.set(0, 3.22, 5.56);
  bus.add(destBoard);

  // Chrome Front Grille + MAN Trim + License Plate ("CSS 1928")
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.34, 0.08), matteTrim);
  grille.position.set(0, 1.15, 5.98);
  bus.add(grille);

  const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.07, 0.1), chromeMat);
  chromeBar.position.set(0, 1.32, 5.99);
  bus.add(chromeBar);

  // Extended Coach Side Mirrors on Arms
  [-1.48, 1.48].forEach((mx, idx) => {
    const dir = idx === 0 ? -1 : 1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.06, 0.06), matteTrim);
    arm.position.set(mx + dir * 0.1, 2.65, 5.65);
    bus.add(arm);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.42, 0.18), matteTrim);
    mirror.position.set(mx + dir * 0.24, 2.52, 5.72);
    bus.add(mirror);
  });

  // Dual Rooftop AC Pods + Roof Hatches + Antenna
  [-1.6, 1.2].forEach((az) => {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 2.2), matteTrim);
    ac.position.set(0, 3.8, az);
    ac.castShadow = true;
    bus.add(ac);
  });

  // Headlights & 4-Round Vertical Stacked Taillights (Amber, Red, Red, White)
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const tailColors = [0xf59e0b, 0xef4444, 0xef4444, 0xf8fafc];
  [-0.98, 0.98].forEach((lx) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.08), headMat);
    hl.position.set(lx, 1.02, 5.98);
    bus.add(hl);
  });
  [-1.08, 1.08].forEach((tx) => {
    tailColors.forEach((colHex, idx) => {
      const lamp = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12),
        new THREE.MeshBasicMaterial({ color: colHex })
      );
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(tx, 1.85 - idx * 0.22, -6.0);
      bus.add(lamp);
    });
  });

  // 4 Detailed Coach Wheels (Tire + Recessed Chrome Alloy Dish + Center Hub)
  const tireGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.34, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.36, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.12, 0.12, 0.39, 12);
  hubGeo.rotateZ(Math.PI / 2);

  [
    [-1.28, 0.55, 3.25],
    [1.28, 0.55, 3.25],
    [-1.28, 0.55, -3.15],
    [1.28, 0.55, -3.15],
  ].forEach(([wx, wy, wz]) => {
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;
    bus.add(tire);

    const rim = new THREE.Mesh(rimGeo, chromeMat);
    rim.position.set(wx, wy, wz);
    bus.add(rim);

    const hub = new THREE.Mesh(hubGeo, blackPaint);
    hub.position.set(wx, wy, wz);
    bus.add(hub);
  });

  return bus;
}

/**
 * Creates the full architectural Sfax exterior surrounding Stade Taïeb Mhiri (zero toy/GTA cars).
 */
export function createExteriorEnvironment() {
  const group = new THREE.Group();

  // Terrain & Mediterranean Sea Horizon
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(290, 64),
    new THREE.MeshStandardMaterial({ map: createGroundTexture(), roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.2;
  ground.receiveShadow = true;
  group.add(ground);

  const seaHorizon = new THREE.Mesh(
    new THREE.RingGeometry(215, 290, 64, 1, Math.PI * 1.1, Math.PI * 0.8),
    new THREE.MeshBasicMaterial({ color: 0x0284c7, side: THREE.DoubleSide })
  );
  seaHorizon.rotation.x = -Math.PI / 2;
  seaHorizon.position.y = -0.15;
  group.add(seaHorizon);

  // Sfax Road Network + Raised Sidewalk Curbs + Pedestrian Crosswalks
  const roadMat = new THREE.MeshStandardMaterial({ map: createRoadTexture(), roughness: 0.88 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });

  [
    [12, 340, -46, 0, 0],
    [10, 320, 10, -56, Math.PI / 2],
    [10, 320, 10, 56, Math.PI / 2],
    [9, 260, 78, 0, 0],
  ].forEach(([rw, rl, rx, rz, rotZ]) => {
    const road = new THREE.Mesh(new THREE.PlaneGeometry(rw, rl), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.rotation.z = rotZ;
    road.position.set(rx, -0.14, rz);
    road.receiveShadow = true;
    group.add(road);
  });

  // Raised West Sidewalk & Pedestrian Plaza along Route de l'Aéroport
  const westSidewalk = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.16, 130), sidewalkMat);
  westSidewalk.position.set(-37.2, -0.09, 0);
  westSidewalk.receiveShadow = true;
  group.add(westSidewalk);

  // NW Roundabout (Giratoire Route de l'Aéroport)
  const roundaboutRoad = new THREE.Mesh(
    new THREE.RingGeometry(5.5, 11.8, 36),
    new THREE.MeshStandardMaterial({ color: 0x2c3038, roughness: 0.9 })
  );
  roundaboutRoad.rotation.x = -Math.PI / 2;
  roundaboutRoad.position.set(-46, -0.11, -56);
  group.add(roundaboutRoad);

  const roundaboutIsland = new THREE.Mesh(
    new THREE.CircleGeometry(5.5, 24),
    new THREE.MeshStandardMaterial({ color: 0x366820, roughness: 0.9 })
  );
  roundaboutIsland.rotation.x = -Math.PI / 2;
  roundaboutIsland.position.set(-46, -0.09, -56);
  group.add(roundaboutIsland);
  group.add(createPalmTree(-46, -56, 1.05));

  // Full Paved Stadium Complex Ground (eliminates empty sand inside the stadium block)
  const complexBase = new THREE.Mesh(
    new THREE.PlaneGeometry(112, 102),
    new THREE.MeshStandardMaterial({ map: createPlazaTexture(), roughness: 0.88 })
  );
  complexBase.rotation.x = -Math.PI / 2;
  complexBase.position.set(18, -0.155, 0);
  complexBase.receiveShadow = true;
  group.add(complexBase);

  // Architectural Stone-Paved Fan Parvis Plaza on East Entrance
  const parvis = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 86),
    new THREE.MeshStandardMaterial({ map: createPlazaTexture(), roughness: 0.85 })
  );
  parvis.rotation.x = -Math.PI / 2;
  parvis.position.set(49, -0.13, 2);
  parvis.receiveShadow = true;
  group.add(parvis);

  // Architectural Porte Principale (Sandstone Arched Entrance Portico + Pilasters + Cornice)
  const gateGroup = new THREE.Group();
  const gateMat = new THREE.MeshStandardMaterial({ color: 0xc9b08a, roughness: 0.8 });
  const archShape = new THREE.Shape();
  archShape.moveTo(-6.4, 0);
  archShape.lineTo(-6.4, 9.4);
  archShape.lineTo(6.4, 9.4);
  archShape.lineTo(6.4, 0);
  archShape.lineTo(3.5, 0);
  archShape.lineTo(3.5, 4.9);
  archShape.absarc(0, 4.9, 3.5, 0, Math.PI, false);
  archShape.lineTo(-3.5, 0);
  archShape.closePath();

  const archMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(archShape, { depth: 2.8, bevelEnabled: false }), gateMat);
  archMesh.rotation.y = Math.PI / 2;
  archMesh.position.set(-1.4, 0, 0);
  archMesh.castShadow = true;
  archMesh.receiveShadow = true;
  gateGroup.add(archMesh);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.8, 13.8), gateMat);
  cornice.position.set(0, 9.7, 0);
  cornice.castShadow = true;
  gateGroup.add(cornice);

  // Flanking Ticket & Security Pavilions (Billetterie)
  [-9.2, 9.2].forEach((bz) => {
    const booth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 3.5, 4.2), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }));
    booth.position.set(0, 1.75, bz);
    booth.castShadow = true;
    gateGroup.add(booth);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.22, 4.6), new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5 }));
    canopy.position.set(0, 3.55, bz);
    gateGroup.add(canopy);
  });

  gateGroup.position.set(36, -0.1, -18);
  group.add(gateGroup);

  // Architectural West Ticket Pavilions & Illuminated Bollards along Route de l'Aéroport
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.3 });
  for (let bz = -36; bz <= 36; bz += 6) {
    const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.95, 8), bollardMat);
    bollard.position.set(-35.2, 0.38, bz);
    group.add(bollard);
  }

  // Adjacent CSS Training Pitch & Multi-Sport Complex
  const pitchTextures = createPitchTextures();
  const trainingPitch = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 36),
    new THREE.MeshStandardMaterial({ map: pitchTextures.map, normalMap: pitchTextures.normalMap, roughness: 0.88 })
  );
  trainingPitch.rotation.x = -Math.PI / 2;
  trainingPitch.position.set(55, -0.1, -12);
  trainingPitch.receiveShadow = true;
  group.add(trainingPitch);

  // VIP CSS Team Bus Bay (replacing the blue court at x=54, z=26)
  const busBay = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 9),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 })
  );
  busBay.rotation.x = -Math.PI / 2;
  busBay.position.set(54, -0.1, 26);
  busBay.receiveShadow = true;
  group.add(busBay);

  const bayBorder = new THREE.Mesh(
    new THREE.RingGeometry(8.5, 8.8, 4),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
  );
  bayBorder.rotation.x = -Math.PI / 2;
  bayBorder.rotation.z = Math.PI / 4;
  bayBorder.position.set(54, -0.09, 26);
  group.add(bayBorder);

  // Official CSS "Ad Vitam Eternam" MAN Team Coach parked in the VIP Bay
  const teamBus = createCssTeamBus();
  teamBus.position.set(54, -0.1, 26);
  teamBus.rotation.y = -Math.PI / 2;
  group.add(teamBus);

  // Landmark Sfax Skyline Buildings + Detailed City Blocks
  const glassTowerMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, metalness: 0.85, roughness: 0.15 });
  const modernOfficeMat = new THREE.MeshStandardMaterial({ map: createBuildingTexture('#f1f5f9', 5), metalness: 0.35, roughness: 0.35 });
  const orangeAptMat = new THREE.MeshStandardMaterial({ map: createBuildingTexture('#d97742', 4), roughness: 0.8 });
  const bldgMatWhite = new THREE.MeshStandardMaterial({ map: createBuildingTexture('#e7e5e4', 4), roughness: 0.8 });
  const bldgMatCream = new THREE.MeshStandardMaterial({ map: createBuildingTexture('#dfd3c3', 3), roughness: 0.8 });
  const beigeCivicMat = new THREE.MeshStandardMaterial({ map: createBuildingTexture('#d6bfa3', 4), roughness: 0.8 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85 });

  // Landmark Blue Glass & White Office Towers behind Tribune d'Honneur
  const blueTower = createArchitecturalBuilding(12, 20, 14, glassTowerMat, roofMat, true);
  blueTower.position.set(-59, -0.15, -6);
  group.add(blueTower);

  const whiteOffice = createArchitecturalBuilding(14, 18, 20, modernOfficeMat, roofMat, true);
  whiteOffice.position.set(-60, -0.15, -26);
  group.add(whiteOffice);

  const orangeApt = createArchitecturalBuilding(14, 14, 16, orangeAptMat, roofMat, true);
  orangeApt.position.set(-60, -0.15, 13);
  group.add(orangeApt);

  // Large Beige Institutional Building behind Far Virage (visible on horizon)
  const civic = createArchitecturalBuilding(36, 12, 14, beigeCivicMat, roofMat, false);
  civic.position.set(0, -0.15, -72);
  group.add(civic);

  // Secondary Youth / Warm-Up Turf Pitch & Clubhouse Pavilion (fills NE stadium compound)
  const youthPitch = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 13),
    new THREE.MeshStandardMaterial({ map: pitchTextures.map, normalMap: pitchTextures.normalMap, roughness: 0.88 })
  );
  youthPitch.rotation.x = -Math.PI / 2;
  youthPitch.position.set(55, -0.1, -40);
  youthPitch.receiveShadow = true;
  group.add(youthPitch);

  const clubhouse = createArchitecturalBuilding(14, 5.5, 8, new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.75 }), new THREE.MeshStandardMaterial({ color: 0x334155 }), false);
  clubhouse.position.set(55, -0.15, 42);
  group.add(clubhouse);

  // Dense Sfax Urban Fabric filling all 360° quadrants out to the horizon (no empty drone views!)
  const cityBlocks = [
    [-65, -80, 14, 10, 14], [-88, -80, 16, 13, 12], [-110, -76, 15, 9, 16],
    [-64, -46, 13, 12, 14], [-86, -42, 16, 9, 15], [-108, -38, 14, 14, 12],
    [-88, -14, 16, 10, 14], [-110, -12, 15, 11, 15],
    [-86, 14, 14, 14, 16], [-108, 14, 16, 9, 14],
    [-65, 36, 14, 12, 15], [-86, 38, 16, 10, 14], [-108, 38, 15, 13, 16],
    [-64, 72, 16, 11, 14], [-86, 74, 14, 13, 15],
    [-28, -74, 18, 10, 12], [-4, -76, 20, 12, 14], [22, -74, 18, 11, 12],
    [48, -76, 20, 9, 14], [72, -74, 16, 12, 12], [98, -76, 18, 10, 14],
    [-34, 72, 18, 10, 12], [36, 72, 18, 10, 12], [60, 74, 16, 12, 14],
    [98, -42, 16, 10, 14], [98, -14, 15, 13, 14], [98, 14, 16, 11, 16], [98, 40, 15, 12, 14],
  ];

  // Outer-ring procedural city grid (fills 120m..205m in every direction for 360° Drone Orbit)
  for (let gx = -185; gx <= 185; gx += 28) {
    for (let gz = -185; gz <= 185; gz += 28) {
      // Skip inner stadium compound, roads, and existing blocks
      if (gx > -120 && gx < 112 && gz > -90 && gz < 90) continue;
      if (Math.abs(gx + 46) < 15 || Math.abs(gx - 78) < 14) continue;
      if (Math.abs(gz + 56) < 14 || Math.abs(gz - 56) < 14) continue;
      if (Math.hypot(gx, gz) > 205) continue;

      const seed = Math.abs(gx * 13 + gz * 29);
      const bw = 13 + (seed % 7);
      const bd = 12 + ((seed * 3) % 7);
      const bh = 7 + ((seed * 7) % 10);
      cityBlocks.push([gx + ((seed % 5) - 2), gz + (((seed * 2) % 5) - 2), bw, bh, bd]);
    }
  }
  cityBlocks.forEach(([bx, bz, bw, bh, bd], i) => {
    const mat = i % 3 === 0 ? bldgMatCream : i % 5 === 0 ? beigeCivicMat : bldgMatWhite;
    const b = createArchitecturalBuilding(bw, bh, bd, mat, roofMat, i % 2 === 0);
    b.position.set(bx, -0.15, bz);
    group.add(b);
  });

  // Palm Trees & Mediterranean Street Trees
  [
    [-37, -26], [-37, -14], [-37, -2], [-37, 10], [-37, 22], [-37, 34],
    [-54, -30], [-54, -6], [-54, 18], [-54, 40],
    [38, -28], [38, 26], [38, 38], [68, -32], [68, 24],
    [-20, -49], [20, -49], [-20, 49], [20, 49],
  ].forEach(([px, pz], idx) => group.add(createPalmTree(px, pz, 0.88 + (idx % 3) * 0.15)));

  [
    [-37, -20], [-37, 4], [-37, 28],
    [38, -6], [38, 10], [42, -32], [66, 36],
  ].forEach(([tx, tz], idx) => group.add(createMediterraneanTree(tx, tz, 0.9 + (idx % 2) * 0.2)));

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x52525b, metalness: 0.7, roughness: 0.3 });
  for (let sz = -70; sz <= 70; sz += 24) {
    const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.5, 6), poleMat);
    lampPost.position.set(-40.2, 3.6, sz);
    group.add(lampPost);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.15), poleMat);
    arm.position.set(-41.0, 7.3, sz);
    group.add(arm);
  }

  // Subtle VIP Hazard/Marker Glow on Parked Team Coach
  const update = (time) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * 3.0);
    teamBus.children.forEach((child) => {
      if (child.material?.color?.getHex?.() === 0xfacc15) {
        child.material.color.setRGB(0.98 * (0.7 + 0.3 * pulse), 0.8 * (0.7 + 0.3 * pulse), 0.08);
      }
    });
  };

  return { group, pitchTextures, update };
}
