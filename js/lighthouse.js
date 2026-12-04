import * as THREE from 'three';

export function createLighthouse(scene, position = { x: 38, z: -45 }) {
  // Grup induk (Scene Graph) untuk seluruh pulau dan mercusuar
  const islandGroup = new THREE.Group();
  islandGroup.position.set(position.x, 0, position.z);
  scene.add(islandGroup);

  const islandRadius = 24; // Radius tabrakan agar kapal tidak menembus pulau

  // 1. PULAU (Pasir, Rumput, Bebatuan, & Pohon Cemara)
  // Dasar pulau berpasir (sebagian tenggelam di bawah y = 0 agar menyatu dengan air)
  const sandGeo = new THREE.CylinderGeometry(17, 25, 6, 16);
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xd9c28c,
    roughness: 0.9
  });
  const sandMesh = new THREE.Mesh(sandGeo, sandMat);
  sandMesh.position.y = 1.0;
  islandGroup.add(sandMesh);

  // Dataran rumput di atas pulau
  const grassGeo = new THREE.CylinderGeometry(13, 17, 2.2, 16);
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x3f7d3a,
    roughness: 0.85
  });
  const grassMesh = new THREE.Mesh(grassGeo, grassMat);
  grassMesh.position.y = 4.8;
  islandGroup.add(grassMesh);

  // Bebatuan karang di pinggir pulau (menggunakan DodecahedronGeometry)
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.95,
    flatShading: true
  });
  const rockCoords = [
    { x: -15, y: 2.0, z: 8, s: 2.8 },
    { x: 14, y: 1.8, z: 10, s: 2.3 },
    { x: 16, y: 2.2, z: -7, s: 3.1 },
    { x: -13, y: 2.1, z: -11, s: 2.5 },
    { x: 2, y: 1.5, z: 17, s: 2.0 }
  ];
  rockCoords.forEach((r) => {
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r.s, 0), rockMat);
    rock.position.set(r.x, r.y, r.z);
    rock.rotation.set(r.x, r.z, 0);
    islandGroup.add(rock);
  });

  // Fungsi pembantu membuat pohon cemara dari Cylinder + 2 Cone
  function addTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, 2.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
    );
    trunk.position.y = 1.25;
    tree.add(trunk);

    const leafMat = new THREE.MeshStandardMaterial({
      color: 0x265c2b,
      roughness: 0.85
    });
    const leaves1 = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 8), leafMat);
    leaves1.position.y = 3.8;
    tree.add(leaves1);

    const leaves2 = new THREE.Mesh(new THREE.ConeGeometry(1.6, 3.4, 8), leafMat);
    leaves2.position.y = 5.6;
    tree.add(leaves2);

    tree.position.set(x, 5.8, z);
    tree.scale.setScalar(scale);
    islandGroup.add(tree);
  }

  addTree(-8, 4, 1.0);
  addTree(-6, -6, 0.85);
  addTree(8, -5, 1.1);
  addTree(7, 6, 0.9);

  // 2. MENARA MERCUSUAR (Stripes Merah-Putih dari Loop)
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.6 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.6 });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x2b303a,
    roughness: 0.4,
    metalness: 0.6
  });

  // Merakit 5 segmen silinder bertingkat yang makin meruncing ke atas
  const segments = 5;
  const segmentHeight = 4.0;
  let currentY = 5.8;

  for (let i = 0; i < segments; i++) {
    const radiusBottom = 4.2 - i * 0.32;
    const radiusTop = 4.2 - (i + 1) * 0.32;
    const mat = i % 2 === 0 ? whiteMat : redMat;

    const towerPart = new THREE.Mesh(
      new THREE.CylinderGeometry(radiusTop, radiusBottom, segmentHeight, 20),
      mat
    );
    towerPart.position.y = currentY + segmentHeight / 2;
    islandGroup.add(towerPart);

    currentY += segmentHeight;
  }

  // Balkon / dek pengawas di puncak menara
  const balcony = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 2.9, 0.8, 20),
    darkMetalMat
  );
  balcony.position.y = currentY + 0.4;
  islandGroup.add(balcony);

  const lanternY = currentY + 2.4;

  // Ruang kaca lentera (transparan)
  const glassMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 2.2, 3.2, 16),
    new THREE.MeshStandardMaterial({
      color: 0xd0ebff,
      transparent: true,
      opacity: 0.35,
      roughness: 0.1,
      metalness: 0.1
    })
  );
  glassMesh.position.y = lanternY;
  islandGroup.add(glassMesh);

  // Bohlam inti bercahaya di dalam ruang kaca (emissive)
  const bulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff3bf,
    emissive: 0xffd43b,
    emissiveIntensity: 0.2
  });
  const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(1.1, 16, 16), bulbMaterial);
  bulbMesh.position.y = lanternY;
  islandGroup.add(bulbMesh);

  // Atap kerucut mercusuar + bola puncak
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.9, 3.0, 20), redMat);
  roof.position.y = lanternY + 3.1;
  islandGroup.add(roof);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), darkMetalMat);
  finial.position.y = lanternY + 4.7;
  islandGroup.add(finial);

  // 3. LAMPU SOROT BERPUTAR (SpotLight + Volumetric Beam Cone)
  // Pivot khusus untuk memutar lampu sorot dan kerucut cahayanya bersama-sama
  const beaconPivot = new THREE.Group();
  beaconPivot.position.set(0, lanternY, 0);
  islandGroup.add(beaconPivot);

  // SpotLight: menyinari objek (kapal/laut) ke satu arah berbentuk kerucut
  // decay = 0 agar cahaya tetap menjangkau kapal yang jauh dengan stabil
  const spotLight = new THREE.SpotLight(0xffe8a3, 0, 260, Math.PI / 6.5, 0.5, 0);
  spotLight.position.set(0, 0, 0);
  // Target WAJIB dimasukkan ke beaconPivot agar ikut berputar!
  spotLight.target.position.set(0, -24, 115);
  beaconPivot.add(spotLight);
  beaconPivot.add(spotLight.target);

  // Efek visual berkas sinar (Volumetric Light Beam) memakai ConeGeometry transparan
  const beamLength = 115;
  const beamGeometry = new THREE.ConeGeometry(18, beamLength, 32, 1, true);
  // Geser ujung runcing kerucut ke titik asal (0,0,0), lalu putar ke sumbu +Z
  beamGeometry.translate(0, -beamLength / 2, 0);
  beamGeometry.rotateX(-Math.PI / 2);

  const beamMaterial = new THREE.MeshBasicMaterial({
    color: 0xffe8a3,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, // Efek cahaya berpendar menumpuk terang
    depthWrite: false
  });

  const beamMesh = new THREE.Mesh(beamGeometry, beamMaterial);
  // Miringkan berkas sinar sedikit ke bawah agar sejajar dengan arah target SpotLight
  beamMesh.rotation.x = Math.atan2(24, beamLength);
  beaconPivot.add(beamMesh);

  // 4. FUNGSI UPDATE ANIMASI MERCUSUAR
  const config = {
    rotationSpeed: 0.9 // Radian per detik
  };

  function updateLighthouse(delta, nightFactor) {
    // Putar pivot lampu mercusuar di sumbu Y
    beaconPivot.rotation.y += config.rotationSpeed * delta;

    // Lampu mulai menyala terang secara halus saat mendekati senja/malam
    const lampStrength = THREE.MathUtils.clamp((nightFactor - 0.35) / 0.65, 0, 1);

    spotLight.intensity = lampStrength * 5.5;
    bulbMaterial.emissiveIntensity = 0.2 + lampStrength * 4.5;
    beamMaterial.opacity = lampStrength * 0.22;
  }

  return {
    islandGroup,
    position,
    islandRadius,
    config,
    updateLighthouse
  };
}