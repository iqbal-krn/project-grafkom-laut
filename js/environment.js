import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { Sky } from 'three/addons/objects/Sky.js';

export function createEnvironment(scene, renderer) {
  // Parameter yang bisa diubah secara real-time (terhubung ke panel GUI)
  const params = {
    elevation: 8,        // Sudut ketinggian matahari (derajat): >0 siang, ~0 sunset, <0 malam
    azimuth: 180,        // Arah kompas matahari (derajat)
    autoCycle: true,     // Aktifkan siklus siang-malam otomatis
    cycleSpeed: 0.18,    // Kecepatan siklus (radian per detik)
    distortionScale: 3.7 // Tinggi riak / distorsi pantulan ombak
  };

  // 1. LAUTAN (Water Shader + Normal Map)
  const waterGeometry = new THREE.PlaneGeometry(10000, 10000);

  const waterNormals = new THREE.TextureLoader().load(
    './assets/waternormals.jpg',
    (texture) => {
      // RepeatWrapping membuat tekstur ombak berulang tanpa garis putus (seamless)
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    }
  );

  const water = new Water(waterGeometry, {
    textureWidth: 512,
    textureHeight: 512,
    waterNormals: waterNormals,
    sunDirection: new THREE.Vector3(),
    sunColor: 0xffffff,
    waterColor: 0x001e0f,
    distortionScale: params.distortionScale,
    fog: scene.fog !== undefined
  });

  // PlaneGeometry default-nya berdiri vertikal (bidang XY),
  // putar -90 derajat di sumbu X agar rebah menjadi permukaan laut (bidang XZ)
  water.rotation.x = -Math.PI / 2;
  scene.add(water);

  // 2. LANGIT PROSEDURAL (Atmospheric Scattering Sky Shader)
  const sky = new Sky();
  sky.scale.setScalar(10000);
  scene.add(sky);

  const skyUniforms = sky.material.uniforms;
  skyUniforms['turbidity'].value = 10;       // Kekeruhan / kabut atmosfer
  skyUniforms['rayleigh'].value = 2;         // Hamburan cahaya (warna biru/oranye langit)
  skyUniforms['mieCoefficient'].value = 0.005;
  skyUniforms['mieDirectionalG'].value = 0.8;

  // 3. BINTANG MALAM (Sistem Partikel Sederhana - THREE.Points)
  const starCount = 700;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    // Sebar bintang secara acak di kubah langit bagian atas (y > 200)
    const radius = 3500;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.random() * (Math.PI / 2.2); // Hanya belahan langit atas

    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = radius * Math.cos(phi);
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }

  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));

  const starMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 14,
    transparent: true,
    opacity: 0, // Awalnya transparan, baru muncul saat malam
    depthWrite: false
  });

  const stars = new THREE.Points(starGeometry, starMaterial);
  scene.add(stars);

  // 4. PENCAHAYAAN GLOBAL (Matahari & Cahaya Langit/Laut)
  // DirectionalLight mensimulasikan cahaya matahari paralel dari jauh
  const sunLight = new THREE.DirectionalLight(0xffffff, 2.0);
  scene.add(sunLight);

  // HemisphereLight memberi cahaya pantulan lembut (atas: langit, bawah: laut)
  // agar sisi bayangan objek tidak gelap total saat malam
  const hemiLight = new THREE.HemisphereLight(0x87ceeb, 0x0b1d2e, 0.6);
  scene.add(hemiLight);

  // 5. REFLEKSI LINGKUNGAN (PMREM Generator)
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const sceneEnv = new THREE.Scene();
  let renderTarget = null;
  let lastEnvElevation = -999; // Untuk optimasi agar PMREM tidak dirender 60x per detik

  const sunVector = new THREE.Vector3();
  const dayColor = new THREE.Color(0xfffaf0);
  const sunsetColor = new THREE.Color(0xff7b3a);
  const nightSkyColor = new THREE.Color(0x162447);
  const daySkyColor = new THREE.Color(0x87ceeb);

  let cycleAngle = 0.25; // Sudut awal siklus (sore cerah)

  // Fungsi utama pembaruan posisi matahari & pencahayaan
  function updateSun(forcePMREM = false) {
    // Konversi sudut derajat (elevation & azimuth) ke koordinat 3D bola (Spherical)
    const phi = THREE.MathUtils.degToRad(90 - params.elevation);
    const theta = THREE.MathUtils.degToRad(params.azimuth);
    sunVector.setFromSphericalCoords(1, phi, theta);

    // Kirim vektor posisi matahari ke shader langit dan shader air
    skyUniforms['sunPosition'].value.copy(sunVector);
    water.material.uniforms['sunDirection'].value.copy(sunVector).normalize();

    // Pindahkan sumber DirectionalLight mengikuti matahari
    sunLight.position.copy(sunVector).multiplyScalar(150);

    // Hitung rasio siang (dayFactor: 0 = malam penuh, 1 = siang terang)
    const dayFactor = THREE.MathUtils.clamp((params.elevation + 2) / 14, 0, 1);
    const nightFactor = 1 - dayFactor;

    // Ubah warna matahari: oranye saat rendah (sunset), putih saat tinggi (siang)
    const sunMix = THREE.MathUtils.clamp(params.elevation / 18, 0, 1);
    sunLight.color.copy(sunsetColor).lerp(dayColor, sunMix);
    sunLight.intensity = dayFactor * 2.6;

    // Sesuaikan kilau matahari di permukaan air
    water.material.uniforms['sunColor'].value
      .copy(sunLight.color)
      .multiplyScalar(Math.max(0.03, dayFactor));

    // Sesuaikan cahaya ambient langit (biru terang siang -> biru dongker malam)
    hemiLight.color.copy(nightSkyColor).lerp(daySkyColor, dayFactor);
    hemiLight.intensity = 0.25 + dayFactor * 0.55;

    // Munculkan bintang secara halus saat malam
    starMaterial.opacity = THREE.MathUtils.clamp((nightFactor - 0.55) / 0.45, 0, 0.9);

    // Perbarui tekstur refleksi lingkungan (PMREM) hanya jika sudut berubah >= 1.5 derajat
    // agar GPU tidak berat dan FPS tetap mulus
    if (forcePMREM || Math.abs(params.elevation - lastEnvElevation) >= 1.5) {
      if (renderTarget !== null) renderTarget.dispose();
      sceneEnv.add(sky);
      renderTarget = pmremGenerator.fromScene(sceneEnv);
      scene.add(sky);
      scene.environment = renderTarget.texture;
      lastEnvElevation = params.elevation;
    }

    return nightFactor;
  }

  // Jalankan sekali saat inisialisasi awal
  updateSun(true);

  // Fungsi yang dipanggil setiap frame di loop animasi
  function updateEnvironment(delta) {
    // Gerakkan animasi ombak pada shader air
    water.material.uniforms['time'].value += delta * 0.8;
    water.material.uniforms['distortionScale'].value = params.distortionScale;

    // Jika mode siklus otomatis aktif, gerakkan elevasi matahari naik-turun
    // menggunakan fungsi sinus antara -7 derajat (malam) hingga +28 derajat (siang)
    if (params.autoCycle) {
      cycleAngle += delta * params.cycleSpeed;
      params.elevation = 10.5 + Math.sin(cycleAngle) * 17.5;
    }

    // Perbarui matahari dan kembalikan nilai nightFactor (0..1) untuk mercusuar & kapal
    const nightFactor = updateSun(false);
    return nightFactor;
  }

  return {
    water,
    sky,
    params,
    updateSun,
    updateEnvironment
  };
}