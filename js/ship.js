import * as THREE from 'three';

export function createShip(scene) {
  // 1. HIERARKI SCENE GRAPH 2 LAPIS
  // Lapis 1 (shipGroup): mengatur posisi X/Z dan arah belok (rotation.y)
  const shipGroup = new THREE.Group();
  shipGroup.position.set(0, 0, 12);
  scene.add(shipGroup);

  // Lapis 2 (shipVisual): anak dari shipGroup, khusus untuk animasi
  // mengapung (position.y), mengangguk (rotation.x), dan oleng (rotation.z)
  const shipVisual = new THREE.Group();
  shipGroup.add(shipVisual);

  // 2. MERAKIT MODEL KAPAL DARI GEOMETRI PRIMITIF
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x5c3317, roughness: 0.75 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0xb07d4f, roughness: 0.8 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.5 });

  // Badan lambung kapal (menghadap ke sumbu +Z)
  const hullBody = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.2, 11), woodDarkMat);
  hullBody.position.set(0, 0.6, 0);
  shipVisual.add(hullBody);

  // Garis aksen merah di samping lambung
  const hullStripe = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.4, 11.1), redStripeMat);
  hullStripe.position.set(0, 1.35, 0);
  shipVisual.add(hullStripe);

  // Haluan runcing depan kapal (Cone 4 sisi yang dirotasi & diskalakan pas ke lambung)
  const bowGeo = new THREE.ConeGeometry(1, 4.5, 4);
  bowGeo.rotateY(Math.PI / 4);
  bowGeo.rotateX(Math.PI / 2);
  bowGeo.scale(5.5 / Math.SQRT2, 2.2 / Math.SQRT2, 1);
  const bowMesh = new THREE.Mesh(bowGeo, woodDarkMat);
  bowMesh.position.set(0, 0.6, 7.75);
  shipVisual.add(bowMesh);

  // Lantai dek kayu
  const deck = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.2, 10.4), woodLightMat);
  deck.position.set(0, 1.75, 0);
  shipVisual.add(deck);

  // Kabin ruang kemudi
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.3, 4.6), cabinMat);
  cabin.position.set(0, 2.95, -1.3);
  shipVisual.add(cabin);

  // Atap kabin
  const cabinRoof = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.25, 5.1), metalMat);
  cabinRoof.position.set(0, 4.2, -1.3);
  shipVisual.add(cabinRoof);

  // Jendela kabin (menyala kuning hangat saat malam hari)
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xffc048,
    emissiveIntensity: 0.05,
    roughness: 0.2
  });
  const cabinWindows = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.85, 3.2), windowMat);
  cabinWindows.position.set(0, 3.25, -0.75);
  shipVisual.add(cabinWindows);

  // Cerobong asap
  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 2.3, 16), redStripeMat);
  chimney.position.set(0, 5.3, -2.3);
  shipVisual.add(chimney);

  const chimneyTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.45, 16), metalMat);
  chimneyTop.position.set(0, 6.4, -2.3);
  shipVisual.add(chimneyTop);

  // Tiang depan kapal
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 4.2, 10), woodLightMat);
  mast.position.set(0, 3.8, 3.6);
  shipVisual.add(mast);

  // Lampu navigasi di ujung haluan kapal (menyala saat malam)
  const bowLampMat = new THREE.MeshStandardMaterial({
    color: 0xfff3bf,
    emissive: 0xffd43b,
    emissiveIntensity: 0.2
  });
  const bowLamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), bowLampMat);
  bowLamp.position.set(0, 2.1, 8.2);
  shipVisual.add(bowLamp);

  const bowLight = new THREE.PointLight(0xffdd88, 0, 35, 1.5);
  bowLight.position.set(0, 2.5, 8.8);
  shipVisual.add(bowLight);

  // 3. KONTROL INPUT KEYBOARD (WASD & Tombol Panah)
  const keys = {
    forward: false,
    backward: false,
    left: false,
    right: false
  };

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.forward = true;
    if (k === 's' || k === 'arrowdown') keys.backward = true;
    if (k === 'a' || k === 'arrowleft') keys.left = true;
    if (k === 'd' || k === 'arrowright') keys.right = true;
  });

  window.addEventListener('keyup', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'w' || k === 'arrowup') keys.forward = false;
    if (k === 's' || k === 'arrowdown') keys.backward = false;
    if (k === 'a' || k === 'arrowleft') keys.left = false;
    if (k === 'd' || k === 'arrowright') keys.right = false;
  });

  // Variabel fisika gerak kapal
  let currentSpeed = 0;
  const maxSpeed = 24;
  const acceleration = 18;
  const friction = 10;
  const turnSpeed = 1.4;

  // 4. UPDATE ANIMASI OMBAK (SIN/COS), GERAK, & COLLISION
  function updateShip(elapsedTime, delta, nightFactor, islandObstacle) {
    // A. Hitung kecepatan maju/mundur dengan akselerasi & gesekan air
    if (keys.forward) {
      currentSpeed = Math.min(currentSpeed + acceleration * delta, maxSpeed);
    } else if (keys.backward) {
      currentSpeed = Math.max(currentSpeed - acceleration * delta, -maxSpeed * 0.5);
    } else {
      // Perlambatan alami oleh hambatan air saat tombol dilepas
      if (currentSpeed > 0) currentSpeed = Math.max(0, currentSpeed - friction * delta);
      if (currentSpeed < 0) currentSpeed = Math.min(0, currentSpeed + friction * delta);
    }

    // B. Belok kiri/kanan (rotasi di sumbu Y)
    let turnTilt = 0;
    if (keys.left) {
      shipGroup.rotation.y += turnSpeed * delta;
      turnTilt = -0.08; // Kapal sedikit miring saat berbelok
    }
    if (keys.right) {
      shipGroup.rotation.y -= turnSpeed * delta;
      turnTilt = 0.08;
    }

    // C. Pindahkan posisi X & Z berdasarkan sudut hadap kapal (trigonometri)
    const prevX = shipGroup.position.x;
    const prevZ = shipGroup.position.z;

    shipGroup.position.x += Math.sin(shipGroup.rotation.y) * currentSpeed * delta;
    shipGroup.position.z += Math.cos(shipGroup.rotation.y) * currentSpeed * delta;

    // D. Deteksi tabrakan lingkaran (Circle Collision) dengan Pulau Mercusuar
    if (islandObstacle) {
      const dx = shipGroup.position.x - islandObstacle.position.x;
      const dz = shipGroup.position.z - islandObstacle.position.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      const minSafeDist = islandObstacle.islandRadius + 7.5; // Radius pulau + setengah panjang kapal

      if (distance < minSafeDist && distance > 0.001) {
        // Dorong kapal keluar tepat ke tepi batas aman
        const nx = dx / distance;
        const nz = dz / distance;
        shipGroup.position.x = islandObstacle.position.x + nx * minSafeDist;
        shipGroup.position.z = islandObstacle.position.z + nz * minSafeDist;
        currentSpeed *= 0.5;
      }
    }

    // E. Animasi terombang-ambing ombak menggunakan fungsi Sinus & Cosinus
    // 1. Bobbing (naik-turun di sumbu Y)
    shipVisual.position.y = Math.sin(elapsedTime * 1.9) * 0.45;
    // 2. Pitching (mengangguk depan-belakang di sumbu X)
    shipVisual.rotation.x = Math.cos(elapsedTime * 1.4) * 0.055;
    // 3. Rolling (oleng kiri-kanan di sumbu Z + efek miring saat belok)
    const waveRoll = Math.sin(elapsedTime * 1.15) * 0.075;
    shipVisual.rotation.z = THREE.MathUtils.lerp(
      shipVisual.rotation.z,
      waveRoll + turnTilt,
      delta * 5
    );

    // F. Lampu jendela kabin & lampu depan otomatis menyala saat malam
    const lampStrength = THREE.MathUtils.clamp((nightFactor - 0.35) / 0.65, 0, 1);
    windowMat.emissiveIntensity = 0.05 + lampStrength * 1.8;
    bowLampMat.emissiveIntensity = 0.2 + lampStrength * 3.0;
    bowLight.intensity = lampStrength * 18;

    // Kembalikan selisih perpindahan (untuk fitur Follow Camera di main.js)
    return {
      dx: shipGroup.position.x - prevX,
      dz: shipGroup.position.z - prevZ
    };
  }

  return {
    shipGroup,
    updateShip
  };
}