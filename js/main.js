import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GUI } from 'three/addons/libs/lil-gui.module.min.js';

import { createEnvironment } from './environment.js';
import { createLighthouse } from './lighthouse.js';
import { createShip } from './ship.js';

// 1. SETUP SCENE, CAMERA, RENDERER
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(
  55,                                     // Field of View (FOV)
  window.innerWidth / window.innerHeight, // Aspect Ratio
  1,                                      // Near clipping plane
  20000                                   // Far clipping plane
);
camera.position.set(-22, 18, 48);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
// Tone mapping sinematik agar langit, pantulan air, dan lampu sorot tidak pecah
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.55;
document.body.appendChild(renderer.domElement);

// 2. KONTROL KAMERA (OrbitControls)
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;          // Pergerakan kamera halus (ada inersia)
controls.maxPolarAngle = Math.PI * 0.495; // Batasi kamera agar tidak menembus ke bawah laut
controls.minDistance = 15;
controls.maxDistance = 220;
controls.target.set(8, 6, -5);
controls.update();

// 3. INISIALISASI MODUL-MODUL PROYEK
const env = createEnvironment(scene, renderer);
const lighthouse = createLighthouse(scene, { x: 38, z: -45 });
const ship = createShip(scene);

// 4. PANEL KONTROL INTERAKTIF (lil-gui) UNTUK DEMO PRESENTASI
const cameraSettings = {
  followShip: false // Jika true, kamera ikut bergeser mengikuti perjalanan kapal
};

const gui = new GUI({ title: 'Kontrol Simulasi' });

const folderSky = gui.addFolder('Siklus Waktu & Langit');
folderSky.add(env.params, 'autoCycle').name('Siklus Otomatis');
folderSky.add(env.params, 'cycleSpeed', 0.05, 0.8, 0.05).name('Kecepatan Waktu');
const elevController = folderSky
  .add(env.params, 'elevation', -8, 35, 0.5)
  .name('Sudut Matahari')
  .onChange(() => {
    // Jika slider digeser manual, matikan siklus otomatis agar mudah didemokan ke dosen
    env.params.autoCycle = false;
    env.updateSun(true);
  });
folderSky.add(env.params, 'azimuth', -180, 180, 1).name('Arah Matahari').onChange(() => env.updateSun(true));
folderSky.open();

const folderOcean = gui.addFolder('Ombak & Mercusuar');
folderOcean.add(env.params, 'distortionScale', 0, 8, 0.1).name('Distorsi Ombak');
folderOcean.add(lighthouse.config, 'rotationSpeed', 0, 3, 0.1).name('Putaran Mercusuar');
folderOcean.add(cameraSettings, 'followShip').name('Kamera Ikuti Kapal');
folderOcean.open();

// 5. RESPONSIF SAAT UKURAN WINDOW BERUBAH
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 6. GAME LOOP / ANIMATION LOOP
const clock = new THREE.Clock();
const timeStatusEl = document.getElementById('time-status');

function animate() {
  requestAnimationFrame(animate);

  // Clamp delta maksimal 0.1 detik agar objek tidak "teleport" saat pindah tab browser
  const delta = Math.min(clock.getDelta(), 0.1);
  const elapsedTime = clock.getElapsedTime();

  // 1. Update lingkungan (ombak, matahari, langit) -> dapat nilai nightFactor (0..1)
  const nightFactor = env.updateEnvironment(delta);

  // Sinkronkan tampilan slider GUI dengan sudut matahari yang terus bergerak
  elevController.updateDisplay();

  // 2. Update putaran & intensitas lampu mercusuar
  lighthouse.updateLighthouse(delta, nightFactor);

  // 3. Update animasi gelombang & kontrol gerak kapal
  const shipDelta = ship.updateShip(elapsedTime, delta, nightFactor, lighthouse);

  // 4. Opsional: geser kamera & titik fokus mengikuti perpindahan kapal
  if (cameraSettings.followShip) {
    camera.position.x += shipDelta.dx;
    camera.position.z += shipDelta.dz;
    controls.target.x += shipDelta.dx;
    controls.target.z += shipDelta.dz;
  }

  // 5. Update teks status waktu di HUD
  if (env.params.elevation > 10) {
    timeStatusEl.textContent = 'Waktu: Siang Cerah';
  } else if (env.params.elevation > -1.5) {
    timeStatusEl.textContent = 'Waktu: Senja / Sunset';
  } else {
    timeStatusEl.textContent = 'Waktu: Malam (Mercusuar Aktif)';
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();