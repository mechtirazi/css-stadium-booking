import * as THREE from 'three';

/**
 * Generates a striped Bianconeri jersey texture for CS Sfaxien players.
 */
function createCssJerseyTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  for (let x = 0; x < 128; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#111827' : '#f8fafc';
    ctx.fillRect(x, 0, 32, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * GPU-Instanced Animated Crowd (~900+ spectators in 2 draw calls) + Waving Virage Flags.
 */
export function createInstancedCrowd(spots, density = 0.72) {
  const group = new THREE.Group();
  const activeSpots = spots.filter((_, idx) => ((idx * 37) % 100) / 100 < density);

  const torsoGeo = new THREE.BoxGeometry(0.42, 0.56, 0.24);
  const headGeo = new THREE.SphereGeometry(0.14, 7, 7);

  const torsoMat = new THREE.MeshStandardMaterial({ roughness: 0.75 });
  const headMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.7 });

  const torsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, activeSpots.length);
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, activeSpots.length);
  torsoMesh.castShadow = true;

  const palette = [
    new THREE.Color(0x111827), // CSS Black
    new THREE.Color(0xf8fafc), // CSS White
    new THREE.Color(0x27272a), // Charcoal
    new THREE.Color(0xd4d4d8), // Light Grey
    new THREE.Color(0xd4af37), // Gold Scarf Accent
  ];

  const dummy = new THREE.Object3D();
  const phases = new Float32Array(activeSpots.length);

  activeSpots.forEach((sp, i) => {
    phases[i] = (i * 0.73) % (Math.PI * 2);
    dummy.position.set(sp.x, sp.y + 0.34, sp.z);
    dummy.lookAt(0, sp.y + 0.34, 0);
    dummy.updateMatrix();
    torsoMesh.setMatrixAt(i, dummy.matrix);
    torsoMesh.setColorAt(i, palette[i % palette.length]);

    dummy.position.set(sp.x, sp.y + 0.74, sp.z);
    dummy.updateMatrix();
    headMesh.setMatrixAt(i, dummy.matrix);
  });

  if (torsoMesh.instanceColor) torsoMesh.instanceColor.needsUpdate = true;
  group.add(torsoMesh);
  group.add(headMesh);

  // Waving Bianconeri Supporter Flags in Virage Nord
  const flags = [];
  const flagAngles = [Math.PI * 1.22, Math.PI * 1.4, Math.PI * 1.55, Math.PI * 1.72];
  flagAngles.forEach((ang, idx) => {
    const r = 25.5;
    const fx = Math.cos(ang) * r;
    const fz = -17 + Math.sin(ang) * r;
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.04, 3.2, 6),
      new THREE.MeshStandardMaterial({ color: 0xe5e7eb })
    );
    pole.position.set(fx, 4.2, fz);
    group.add(pole);

    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(1.8, 1.1, 4, 2),
      new THREE.MeshStandardMaterial({
        color: idx % 2 === 0 ? 0x111827 : 0xf8fafc,
        side: THREE.DoubleSide,
        roughness: 0.7,
      })
    );
    cloth.position.set(fx + 0.9, 5.2, fz);
    group.add(cloth);
    flags.push({ cloth, phase: idx * 1.4 });
  });

  const update = (time) => {
    // Subtle crowd cheering bobbing
    for (let i = 0; i < activeSpots.length; i += 3) {
      const sp = activeSpots[i];
      const bob = Math.max(0, Math.sin(time * 3.2 + phases[i])) * 0.09;
      dummy.position.set(sp.x, sp.y + 0.34 + bob, sp.z);
      dummy.lookAt(0, sp.y + 0.34 + bob, 0);
      dummy.updateMatrix();
      torsoMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(sp.x, sp.y + 0.74 + bob, sp.z);
      dummy.updateMatrix();
      headMesh.setMatrixAt(i, dummy.matrix);
    }
    torsoMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;

    flags.forEach((f) => {
      f.cloth.rotation.y = Math.sin(time * 3.5 + f.phase) * 0.38;
      f.cloth.rotation.z = Math.cos(time * 2.4 + f.phase) * 0.1;
    });
  };

  return { group, update };
}

/**
 * Articulated Human-Proportioned 3D Player Builder.
 */
function createArticulatedPlayer(jerseyMat, shortsColor, socksColor) {
  const player = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a077, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
  const shortsMat = new THREE.MeshStandardMaterial({ color: shortsColor, roughness: 0.7 });
  const socksMat = new THREE.MeshStandardMaterial({ color: socksColor, roughness: 0.7 });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.4 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.24), jerseyMat);
  torso.position.y = 1.12;
  torso.castShadow = true;
  player.add(torso);

  // Pelvis / Shorts
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.22), shortsMat);
  pelvis.position.y = 0.76;
  player.add(pelvis);

  // Head + Hair
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), skinMat);
  head.position.y = 1.56;
  head.castShadow = true;
  player.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
  hair.position.y = 1.57;
  player.add(hair);

  // Pivoted Arms
  const makeArm = (xOffset) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(xOffset, 1.35, 0);
    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.22, 0.14), jerseyMat);
    sleeve.position.y = -0.11;
    armPivot.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.04, 0.3, 6), skinMat);
    forearm.position.y = -0.35;
    armPivot.add(forearm);
    player.add(armPivot);
    return armPivot;
  };
  const leftArm = makeArm(-0.28);
  const rightArm = makeArm(0.28);

  // Pivoted Legs (thigh + sock + boot)
  const makeLeg = (xOffset) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(xOffset, 0.72, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.34, 7), shortsMat);
    thigh.position.y = -0.17;
    legPivot.add(thigh);
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.32, 7), socksMat);
    shin.position.y = -0.48;
    legPivot.add(shin);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.22), bootMat);
    boot.position.set(0, -0.66, 0.05);
    boot.castShadow = true;
    legPivot.add(boot);
    player.add(legPivot);
    return legPivot;
  };
  const leftLeg = makeLeg(-0.11);
  const rightLeg = makeLeg(0.11);

  return { group: player, leftArm, rightArm, leftLeg, rightLeg };
}

/**
 * 22 Articulated Players + Ball Passing Simulation on the Pitch.
 */
export function createMatchSimulation() {
  const group = new THREE.Group();
  const cssJerseyMat = new THREE.MeshStandardMaterial({ map: createCssJerseyTexture(), roughness: 0.65 });
  const awayJerseyMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 });
  const gkHomeMat = new THREE.MeshStandardMaterial({ color: 0x84cc16, roughness: 0.6 });
  const gkAwayMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });

  const specs = [
    // CSS Home Team (North half -> attacking South)
    { x: 0, z: -19.8, team: 'css', role: 'gk' },
    { x: -7, z: -13.5, team: 'css', role: 'def' },
    { x: 7, z: -13.5, team: 'css', role: 'def' },
    { x: -11, z: -8, team: 'css', role: 'def' },
    { x: 11, z: -8, team: 'css', role: 'def' },
    { x: -4, z: -3.5, team: 'css', role: 'mid' },
    { x: 4, z: -3.5, team: 'css', role: 'mid' },
    { x: -9, z: 2.5, team: 'css', role: 'mid' },
    { x: 9, z: 2.5, team: 'css', role: 'mid' },
    { x: -2.5, z: 7.5, team: 'css', role: 'fwd' },
    { x: 2.5, z: 7.5, team: 'css', role: 'fwd' },
    // Away Team
    { x: 0, z: 19.8, team: 'away', role: 'gk' },
    { x: -7, z: 13.5, team: 'away', role: 'def' },
    { x: 7, z: 13.5, team: 'away', role: 'def' },
    { x: -11, z: 8, team: 'away', role: 'def' },
    { x: 11, z: 8, team: 'away', role: 'def' },
    { x: -4, z: 3.5, team: 'away', role: 'mid' },
    { x: 4, z: 3.5, team: 'away', role: 'mid' },
    { x: -8, z: -2.5, team: 'away', role: 'mid' },
    { x: 8, z: -2.5, team: 'away', role: 'mid' },
    { x: -2.5, z: -7.5, team: 'away', role: 'fwd' },
    { x: 2.5, z: -7.5, team: 'away', role: 'fwd' },
  ];

  const players = specs.map((sp, idx) => {
    const jMat =
      sp.role === 'gk'
        ? sp.team === 'css'
          ? gkHomeMat
          : gkAwayMat
        : sp.team === 'css'
        ? cssJerseyMat
        : awayJerseyMat;
    const shorts = sp.team === 'css' ? 0x111827 : 0xf8fafc;
    const socks = sp.team === 'css' ? 0xf8fafc : 0xb91c1c;

    const rig = createArticulatedPlayer(jMat, shorts, socks);
    rig.group.position.set(sp.x, 0.16, sp.z);
    rig.group.rotation.y = sp.team === 'css' ? 0 : Math.PI;
    group.add(rig.group);
    return { ...rig, baseX: sp.x, baseZ: sp.z, role: sp.role, team: sp.team, phase: idx * 0.9 };
  });

  // Match Football
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
  );
  ball.position.set(0, 0.4, 0);
  ball.castShadow = true;
  group.add(ball);

  const passNodes = [
    new THREE.Vector3(-4, 0.4, -3.5),
    new THREE.Vector3(4, 0.4, -3.5),
    new THREE.Vector3(9, 0.4, 2.5),
    new THREE.Vector3(2.5, 0.4, 7.5),
    new THREE.Vector3(-2.5, 0.4, 7.5),
    new THREE.Vector3(-9, 0.4, 2.5),
  ];

  const update = (time) => {
    // Animate players running/shifting & limb swings
    players.forEach((p) => {
      if (p.role === 'gk') {
        const shift = Math.sin(time * 1.4 + p.phase) * 1.4;
        p.group.position.x = p.baseX + shift;
        p.leftArm.rotation.z = -0.35;
        p.rightArm.rotation.z = 0.35;
      } else {
        const moveX = Math.sin(time * 0.9 + p.phase) * 1.3;
        const moveZ = Math.cos(time * 0.75 + p.phase) * 1.6;
        p.group.position.x = p.baseX + moveX;
        p.group.position.z = p.baseZ + moveZ;

        const stride = Math.sin(time * 5.2 + p.phase) * 0.48;
        p.leftLeg.rotation.x = stride;
        p.rightLeg.rotation.x = -stride;
        p.leftArm.rotation.x = -stride * 0.75;
        p.rightArm.rotation.x = stride * 0.75;
      }
    });

    // Smooth ball passing around midfield/attack
    const passDuration = 2.2;
    const total = passNodes.length;
    const tNorm = (time / passDuration) % total;
    const idxA = Math.floor(tNorm);
    const idxB = (idxA + 1) % total;
    const alpha = tNorm - idxA;

    ball.position.lerpVectors(passNodes[idxA], passNodes[idxB], alpha);
    ball.position.y = 0.4 + Math.sin(alpha * Math.PI) * 0.55;
    ball.rotation.x += 0.12;
    ball.rotation.z += 0.08;
  };

  return { group, update };
}
