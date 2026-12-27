import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {detectSoftwareWebGL, scheduleAfterDraw} from '../utils/webglGuard';

const _dummy = new THREE.Object3D();

export default function SpaceBackdrop3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = window.innerWidth;
    const height = window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b14);
    scene.fog = new THREE.FogExp2(0x060b14, 0.022);

    const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 120);
    camera.position.set(0, 0, 22);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x060b14, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0x22d3ee, 1.8);
    keyLight.position.set(14, 16, 12);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x818cf8, 1.1);
    rimLight.position.set(-14, -10, 8);
    scene.add(rimLight);

    // Orbital wireframe ellipses matching the reference layout aesthetic in Arctic Cyan & Cobalt
    const orbitGroup = new THREE.Group();
    const orbitConfigs = [
      {rx: 13.5, ry: 7.2, rotX: 0.45, rotY: 0.3, rotZ: -0.35, color: 0x22d3ee, opacity: 0.22},
      {rx: 16.2, ry: 9.0, rotX: -0.5, rotY: -0.25, rotZ: 0.42, color: 0x38bdf8, opacity: 0.16},
      {rx: 10.5, ry: 10.5, rotX: 0.95, rotY: 0.2, rotZ: 0.15, color: 0x0ea5e9, opacity: 0.14},
    ];
    const orbitGeos: THREE.BufferGeometry[] = [];
    const orbitMats: THREE.Material[] = [];

    for (const cfg of orbitConfigs) {
      const curve = new THREE.EllipseCurve(0, 0, cfg.rx, cfg.ry, 0, Math.PI * 2, false, 0);
      const pts = curve.getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0));
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: cfg.opacity,
      });
      const line = new THREE.LineLoop(geo, mat);
      line.rotation.set(cfg.rotX, cfg.rotY, cfg.rotZ);
      orbitGroup.add(line);
      orbitGeos.push(geo);
      orbitMats.push(mat);
    }
    scene.add(orbitGroup);

    // Extruded hexagonal ring geometry for floating tokens
    const hexShape = new THREE.Shape();
    const outerR = 0.72;
    const innerR = 0.46;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * outerR;
      const y = Math.sin(a) * outerR;
      if (i === 0) hexShape.moveTo(x, y);
      else hexShape.lineTo(x, y);
    }
    hexShape.closePath();
    const hole = new THREE.Path();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const x = Math.cos(a) * innerR;
      const y = Math.sin(a) * innerR;
      if (i === 0) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    hole.closePath();
    hexShape.holes.push(hole);

    const hexGeo = new THREE.ExtrudeGeometry(hexShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    hexGeo.center();

    const hexMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      metalness: 0.85,
      roughness: 0.25,
    });

    const hexCount = 28;
    const hexInstanced = new THREE.InstancedMesh(hexGeo, hexMat, hexCount);
    hexInstanced.frustumCulled = false;

    const hexData = Array.from({length: hexCount}, (_, i) => {
      const angle = (i / hexCount) * Math.PI * 2;
      const radius = 8 + (i % 5) * 2.4;
      return {
        x: Math.cos(angle) * radius * 1.25 + ((i % 3) - 1) * 1.8,
        y: Math.sin(angle * 1.3) * 8.5,
        z: -6 + (i % 4) * 2.2,
        rx: (i * 0.7) % Math.PI,
        ry: (i * 1.1) % Math.PI,
        speed: 0.25 + (i % 5) * 0.08,
        scale: 0.55 + (i % 4) * 0.22,
      };
    });

    const hexColors = [0x22d3ee, 0x38bdf8, 0x0284c7, 0x7dd3fc];
    for (let i = 0; i < hexCount; i++) {
      hexInstanced.setColorAt(i, new THREE.Color(hexColors[i % hexColors.length]));
    }
    if (hexInstanced.instanceColor) hexInstanced.instanceColor.needsUpdate = true;
    scene.add(hexInstanced);

    // Floating crystal octahedrons
    const crystalGeo = new THREE.OctahedronGeometry(0.24, 0);
    const crystalMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      metalness: 0.65,
      roughness: 0.22,
    });
    const crystalCount = 34;
    const crystalInstanced = new THREE.InstancedMesh(crystalGeo, crystalMat, crystalCount);
    crystalInstanced.frustumCulled = false;

    const crystalData = Array.from({length: crystalCount}, (_, i) => ({
      x: ((i * 7.3) % 30) - 15,
      y: ((i * 5.1) % 18) - 9,
      z: -8 + (i % 5) * 2.5,
      rx: i * 0.4,
      ry: i * 0.9,
      speed: 0.4 + (i % 4) * 0.14,
      scale: 0.5 + (i % 3) * 0.35,
    }));
    for (let i = 0; i < crystalCount; i++) {
      crystalInstanced.setColorAt(i, new THREE.Color(i % 2 === 0 ? 0x10b981 : 0x38bdf8));
    }
    if (crystalInstanced.instanceColor) crystalInstanced.instanceColor.needsUpdate = true;
    scene.add(crystalInstanced);

    // Starfield dust points
    const starCount = 260;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = ((Math.sin(i * 12.9898) * 43758.5453) % 1) * 36 - 18;
      starPositions[i * 3 + 1] = ((Math.sin(i * 78.233) * 19341.123) % 1) * 24 - 12;
      starPositions[i * 3 + 2] = -12 + (i % 10);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x7dd3fc,
      size: 0.08,
      transparent: true,
      opacity: 0.55,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function updateScene(dt: number) {
      elapsed += prefersReduced ? 0 : dt;
      orbitGroup.rotation.y = elapsed * 0.05;
      orbitGroup.rotation.x = Math.sin(elapsed * 0.15) * 0.08;

      for (let i = 0; i < hexCount; i++) {
        const d = hexData[i];
        _dummy.position.set(
          d.x + Math.sin(elapsed * 0.3 + i) * 0.25,
          d.y + Math.cos(elapsed * 0.25 + i) * 0.3,
          d.z,
        );
        _dummy.rotation.set(d.rx + elapsed * d.speed, d.ry + elapsed * d.speed * 0.8, 0);
        _dummy.scale.setScalar(d.scale);
        _dummy.updateMatrix();
        hexInstanced.setMatrixAt(i, _dummy.matrix);
      }
      hexInstanced.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < crystalCount; i++) {
        const c = crystalData[i];
        _dummy.position.set(c.x, c.y + Math.sin(elapsed * 0.5 + i) * 0.22, c.z);
        _dummy.rotation.set(c.rx + elapsed * c.speed, c.ry + elapsed * c.speed * 1.1, 0);
        _dummy.scale.setScalar(c.scale);
        _dummy.updateMatrix();
        crystalInstanced.setMatrixAt(i, _dummy.matrix);
      }
      crystalInstanced.instanceMatrix.needsUpdate = true;
      stars.rotation.z = elapsed * 0.01;
    }

    let isHidden = typeof document !== 'undefined' && document.hidden;

    function tick() {
      if (disposed || isHidden) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      updateScene(dt);
      renderer.render(scene, camera);

      if (prefersReduced) return;
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          timerId = id;
        });
      } else {
        rafId = requestAnimationFrame(tick);
      }
    }

    function handleVisibility() {
      isHidden = document.hidden;
      if (isHidden) {
        cancelAnimationFrame(rafId);
        clearTimeout(timerId);
      } else if (!disposed) {
        lastTime = performance.now();
        tick();
      }
    }

    document.addEventListener('visibilitychange', handleVisibility);
    tick();

    function handleResize() {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    }

    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      orbitGeos.forEach((g) => g.dispose());
      orbitMats.forEach((m) => m.dispose());
      hexGeo.dispose();
      hexMat.dispose();
      crystalGeo.dispose();
      crystalMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="fixed inset-0 z-0 pointer-events-none"
    />
  );
}
