import * as THREE from 'three';

/**
 * Generates a tileable procedural normal map from a height noise function
 * so flat surfaces (grass, concrete, track, roofs) catch directional light realistically.
 */
function createNoiseNormalMap(size = 256, strength = 1.8, patternFn = null, repeatX = 4, repeatY = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = Math.random() * 0.5;
      if (patternFn) h += patternFn(x, y, size);
      heights[y * size + x] = h;
    }
  }

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const ym = (y - 1 + size) % size;
      const yp = (y + 1) % size;

      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;

      const nx = -dx;
      const ny = -dy;
      const nz = 1.0;
      const len = Math.sqrt(nx * nx + ny * ny + nz * nz);

      const idx = (y * size + x) * 4;
      data[idx] = ((nx / len) * 0.5 + 0.5) * 255;
      data[idx + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      data[idx + 2] = ((nz / len) * 0.5 + 0.5) * 255;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createPitchTextures() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d');

  // 18 alternating mowed grass stripes + subtle vertical cross-hatch ("split of terrain" matching aerial photo!)
  const stripeCount = 18;
  const stripeH = canvas.height / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4e8b22' : '#386d17';
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH);
  }

  // Subtle vertical mowing bands for realistic checkered turf split
  const vBandW = canvas.width / 10;
  for (let vx = 0; vx < 10; vx++) {
    if (vx % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
      ctx.fillRect(vx * vBandW, 0, vBandW, canvas.height);
    }
  }

  // Organic grass blade & soil micro-variation
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(15,30,10,0.045)';
    ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 3, 3);
  }

  // Subtle realistic wear in 6-yard goalkeeper boxes and center circle
  const addWear = (cx, cy, r) => {
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, 'rgba(110, 92, 56, 0.22)');
    g.addColorStop(1, 'rgba(110, 92, 56, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };
  addWear(512, 125, 58);
  addWear(512, 1411, 58);
  addWear(512, 768, 45);

  // Crisp white pitch markings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = 6;

  const padX = 70;
  const padY = 85;
  const fieldW = canvas.width - padX * 2;
  const fieldH = canvas.height - padY * 2;

  ctx.strokeRect(padX, padY, fieldW, fieldH);

  ctx.beginPath();
  ctx.moveTo(padX, canvas.height / 2);
  ctx.lineTo(padX + fieldW, canvas.height / 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 110, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 8, 0, Math.PI * 2);
  ctx.fill();

  const penW = 460;
  const penH = 200;
  const sixW = 220;
  const sixH = 75;

  ctx.strokeRect((canvas.width - penW) / 2, padY, penW, penH);
  ctx.strokeRect((canvas.width - sixW) / 2, padY, sixW, sixH);
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + 140, 80, 0.22 * Math.PI, 0.78 * Math.PI);
  ctx.stroke();

  ctx.strokeRect((canvas.width - penW) / 2, padY + fieldH - penH, penW, penH);
  ctx.strokeRect((canvas.width - sixW) / 2, padY + fieldH - sixH, sixW, sixH);
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + fieldH - 140, 80, 1.22 * Math.PI, 1.78 * Math.PI);
  ctx.stroke();

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const normalMap = createNoiseNormalMap(256, 1.4, null, 12, 18);
  return { map, normalMap };
}

export function createTrackTextures() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#9e5640';
  ctx.fillRect(0, 0, 1024, 1024);

  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.055)';
    ctx.fillRect(Math.random() * 1024, Math.random() * 1024, 3, 3);
  }

  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 4;
  for (let inset = 22; inset <= 70; inset += 16) {
    ctx.strokeRect(inset, inset, 1024 - inset * 2, 1024 - inset * 2);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = createNoiseNormalMap(256, 1.2, null, 8, 8);
  return { map, normalMap };
}

export function createConcreteTextures(baseHex = '#d1d5db') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 10000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.045)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }

  ctx.strokeStyle = 'rgba(0,0,0,0.1)';
  ctx.lineWidth = 2;
  for (let y = 64; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 2);

  const normalMap = createNoiseNormalMap(256, 1.5, (x, y) => (y % 32 === 0 ? -0.35 : 0), 4, 2);
  return { map, normalMap };
}

export function createCorrugatedRoofTextures() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 512, 256);

  for (let x = 0; x < 512; x += 16) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, 0, 6, 256);
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 6, 0, 4, 256);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(8, 2);

  const normalMap = createNoiseNormalMap(128, 2.5, (x) => Math.sin((x / 128) * Math.PI * 16) * 0.6, 8, 2);
  return { map, normalMap };
}

export function createBuildingTexture(wallColor = '#e7e5e4', floors = 4) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 6000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.035)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }

  const rowH = 512 / floors;
  for (let f = 0; f < floors; f++) {
    const y = f * rowH + 16;
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, f * rowH, 512, 5);

    for (let x = 20; x < 475; x += 68) {
      ctx.fillStyle = '#d6d3d1';
      ctx.fillRect(x - 3, y - 3, 42, rowH * 0.54 + 6);
      const wGrad = ctx.createLinearGradient(x, y, x, y + rowH * 0.54);
      wGrad.addColorStop(0, '#334155');
      wGrad.addColorStop(0.5, '#1e293b');
      wGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = wGrad;
      ctx.fillRect(x, y, 36, rowH * 0.54);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(x + 17, y, 2, rowH * 0.54);
      ctx.fillStyle = '#a8a29e';
      ctx.fillRect(x - 5, y + rowH * 0.54, 46, 5);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2c3038';
  ctx.fillRect(0, 0, 256, 1024);

  for (let i = 0; i < 6500; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(Math.random() * 256, Math.random() * 1024, 2, 2);
  }
  ctx.fillStyle = '#9ca3af';
  ctx.fillRect(0, 0, 10, 1024);
  ctx.fillRect(246, 0, 10, 1024);

  ctx.fillStyle = '#f8fafc';
  for (let y = 20; y < 1024; y += 90) {
    ctx.fillRect(124, y, 8, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 6);
  return tex;
}

export function createGroundTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#b4a38a';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(85,68,46,0.075)' : 'rgba(255,245,230,0.06)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 4, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

export function createSkyDomeTexture(mode = 'daylight') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);

  if (mode === 'night') {
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.55, '#0b1224');
    grad.addColorStop(1, '#1e293b');
  } else if (mode === 'sunset') {
    grad.addColorStop(0, '#1e3a5f');
    grad.addColorStop(0.38, '#7c3f58');
    grad.addColorStop(0.65, '#ea580c');
    grad.addColorStop(0.85, '#fdba74');
    grad.addColorStop(1, '#fed7aa');
  } else {
    grad.addColorStop(0, '#1d6fa5');
    grad.addColorStop(0.45, '#5ba8de');
    grad.addColorStop(0.75, '#bae6fd');
    grad.addColorStop(1, '#e0f2fe');
  }

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  if (mode === 'night') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 180; i++) {
      ctx.fillRect(Math.random() * 1024, Math.random() * 260, 1.5, 1.5);
    }
  } else {
    ctx.fillStyle = mode === 'sunset' ? 'rgba(255, 220, 185, 0.25)' : 'rgba(255,255,255,0.22)';
    for (let i = 0; i < 36; i++) {
      const cx = Math.random() * 1024;
      const cy = 140 + Math.random() * 165;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 45 + Math.random() * 85, 10 + Math.random() * 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBackWallStripesTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  // White concrete wall base
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(0, 0, 1024, 256);

  // Alternating Black & White vertical stripe bays (matching real Taïeb Mhiri back wall!)
  const bayWidth = 170;
  for (let bay = 0; bay < 6; bay++) {
    const startX = bay * bayWidth + 24;
    for (let s = 0; s < 5; s++) {
      ctx.fillStyle = s % 2 === 0 ? '#18181b' : '#f4f4f5';
      ctx.fillRect(startX + s * 20, 0, 18, 256);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

export function createChessBorderTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const size = 32;

  // Mortar / grout base
  ctx.fillStyle = '#52525b';
  ctx.fillRect(0, 0, 512, 128);

  for (let y = 0; y < 128; y += size) {
    for (let x = 0; x < 512; x += size) {
      const isBlack = (x / size + y / size) % 2 === 0;
      ctx.fillStyle = isBlack ? '#111827' : '#f4f4f5';
      // Leave 2px grout seam between real ceramic/concrete tiles
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      // Subtle tile highlight
      ctx.fillStyle = isBlack ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)';
      ctx.fillRect(x + 2, y + 2, size - 4, 4);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.repeat.set(16, 1);

  const normalMap = createNoiseNormalMap(
    128,
    2.2,
    (x, y) => (x % 16 === 0 || y % 16 === 0 ? -0.45 : 0.1),
    16,
    1
  );
  return { map, normalMap };
}

export function createUltrasBannerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 1024, 128);

  ctx.fillStyle = '#f8fafc';
  for (let x = -64; x < 1024; x += 128) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 32, 128);
    ctx.lineTo(x + 72, 0);
    ctx.lineTo(x + 40, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(9,9,11,0.75)';
  ctx.fillRect(0, 26, 1024, 76);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('BLACK & WHITE   •   ULTRAS SFAXIENS   •   CSS 1928   •   EL KA7LA WEL BIDHA', 512, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

export function createArabicFacadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#d6cbb5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = '#78716c';
  ctx.lineWidth = 8;
  ctx.strokeRect(12, 12, canvas.width - 24, canvas.height - 24);

  ctx.fillStyle = '#292524';
  ctx.font = 'bold 84px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('بلدية صفاقس', 512, 135);
  ctx.font = 'bold 76px serif';
  ctx.fillText('ملعب الطيب المهيري', 512, 245);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createLedBoardTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Authentic Tunisian stadium sponsor panels (Délice, Coca-Cola, Chahia, Sopal, Comar, Café d'Or, CSS)
  const panels = [
    { bg: '#ffffff', fg: '#0284c7', text: 'délice' },
    { bg: '#dc2626', fg: '#ffffff', text: 'Coca-Cola' },
    { bg: '#1e3a8a', fg: '#ffffff', text: 'SOPAL' },
    { bg: '#b91c1c', fg: '#ffffff', text: 'CHAHIA' },
    { bg: '#0f172a', fg: '#facc15', text: "CAFÉ d'OR" },
    { bg: '#ffffff', fg: '#1e40af', text: 'COMAR' },
    { bg: '#111827', fg: '#ffffff', text: 'CSS 1928' },
    { bg: '#15803d', fg: '#ffffff', text: 'OLISS' },
  ];

  const pw = canvas.width / panels.length;
  panels.forEach((p, idx) => {
    ctx.fillStyle = p.bg;
    ctx.fillRect(idx * pw, 0, pw, 128);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 4;
    ctx.strokeRect(idx * pw, 0, pw, 128);

    ctx.fillStyle = p.fg;
    ctx.font = 'bold 42px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, idx * pw + pw / 2, 64);
  });

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.repeat.set(2, 1);
  return texture;
}

export function createScoreboardTexture(minutes = '00', seconds = '00') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.55, '#1e293b');
  grad.addColorStop(1, '#14532d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(80, 480);
  ctx.lineTo(944, 480);
  ctx.stroke();

  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(0, 0, 1024, 96);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('النادي الصفاقسي   •   ملعب الطيب المهيري', 512, 48);

  ctx.fillStyle = '#d4af37';
  ctx.font = 'bold 34px Oswald, sans-serif';
  ctx.fillText('CSS', 170, 355);

  ctx.fillStyle = '#7f1d1d';
  ctx.fillRect(789, 165, 130, 155);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.strokeRect(789, 165, 130, 155);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Oswald, sans-serif';
  ctx.fillText('GUEST', 854, 355);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 138px Oswald, sans-serif';
  ctx.fillText('0', 370, 245);
  ctx.fillText('0', 654, 245);

  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 54px Oswald, sans-serif';
  ctx.fillText(`${minutes}:${seconds}`, 512, 345);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const logoImg = new Image();
  logoImg.onload = () => {
    const off = document.createElement('canvas');
    off.width = 140;
    off.height = 170;
    const octx = off.getContext('2d');
    octx.drawImage(logoImg, 0, 0, 140, 170);
    const imgData = octx.getImageData(0, 0, 140, 170);
    const d = imgData.data;
    const visited = new Uint8Array(140 * 170);
    const queue = [0, 139, (170 - 1) * 140, 140 * 170 - 1];
    while (queue.length) {
      const idx = queue.pop();
      if (visited[idx]) continue;
      visited[idx] = 1;
      const p = idx * 4;
      if (d[p] > 230 && d[p + 1] > 230 && d[p + 2] > 230) {
        d[p + 3] = 0;
        const x = idx % 140;
        const y = (idx - x) / 140;
        if (x > 0) queue.push(idx - 1);
        if (x < 139) queue.push(idx + 1);
        if (y > 0) queue.push(idx - 140);
        if (y < 169) queue.push(idx + 140);
      }
    }
    octx.putImageData(imgData, 0, 0);
    ctx.drawImage(off, 100, 155, 140, 170);
    tex.needsUpdate = true;
  };
  logoImg.src = '/images/css-logo.png';

  return tex;
}
