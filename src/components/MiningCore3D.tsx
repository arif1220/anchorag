import {useEffect, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {detectSoftwareWebGL, scheduleAfterDraw} from '../utils/webglGuard';

interface MiningCore3DProps {
  interactive?: boolean;
}

export default function MiningCore3D({interactive = true}: MiningCore3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const impulseRef = useRef(0);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || 160;
    const height = container.clientHeight || 160;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.25, 4.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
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

    const hemi = new THREE.HemisphereLight(0x7dd3fc, 0x0f172a, 1.0);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0x22d3ee, 2.2);
    key.position.set(3, 4, 5);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.4);
    rim.position.set(-4, -2, 3);
    scene.add(rim);

    // Composite 3D AnchoragCoin Mining Core (7 distinct parts)
    const coreGroup = new THREE.Group();

    // 1. Outer beveled hexagonal frame
    const outerShape = new THREE.Shape();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = Math.cos(a) * 1.15;
      const y = Math.sin(a) * 1.15;
      if (i === 0) outerShape.moveTo(x, y);
      else outerShape.lineTo(x, y);
    }
    outerShape.closePath();

    const innerHole = new THREE.Path();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = Math.cos(a) * 0.78;
      const y = Math.sin(a) * 0.78;
      if (i === 0) innerHole.moveTo(x, y);
      else innerHole.lineTo(x, y);
    }
    innerHole.closePath();
    outerShape.holes.push(innerHole);

    const frameGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.24,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    frameGeo.center();

    const cyanMetalMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      metalness: 0.9,
      roughness: 0.18,
    });
    const frameMesh = new THREE.Mesh(frameGeo, cyanMetalMat);
    coreGroup.add(frameMesh);

    // 2. Inner brushed cobalt collar ring
    const collarGeo = new THREE.TorusGeometry(0.62, 0.075, 16, 48);
    const cobaltMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      metalness: 0.75,
      roughness: 0.45,
    });
    const collarMesh = new THREE.Mesh(collarGeo, cobaltMat);
    coreGroup.add(collarMesh);

    // 3. Central AnchoragCoin diamond prism ("A" core emblem)
    const diamondGeo = new THREE.OctahedronGeometry(0.42, 0);
    const crystalCoreMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0891b2,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.12,
    });
    const diamondMesh = new THREE.Mesh(diamondGeo, crystalCoreMat);
    diamondMesh.scale.set(0.85, 1.15, 0.75);
    coreGroup.add(diamondMesh);

    // 4. Vertical anchor bar inside the hexagon
    const barGeo = new THREE.BoxGeometry(0.14, 1.05, 0.28);
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      metalness: 0.92,
      roughness: 0.16,
    });
    const barMesh = new THREE.Mesh(barGeo, barMat);
    coreGroup.add(barMesh);

    // 5 & 6. Two tilted orbital energy rings around the core
    const orbitGeo1 = new THREE.TorusGeometry(1.48, 0.018, 12, 64);
    const orbitMat1 = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      metalness: 0.5,
      roughness: 0.3,
    });
    const orbit1 = new THREE.Mesh(orbitGeo1, orbitMat1);
    orbit1.rotation.set(1.15, 0.35, 0.2);
    coreGroup.add(orbit1);

    const orbitGeo2 = new THREE.TorusGeometry(1.66, 0.014, 12, 64);
    const orbitMat2 = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.5,
      metalness: 0.5,
      roughness: 0.35,
    });
    const orbit2 = new THREE.Mesh(orbitGeo2, orbitMat2);
    orbit2.rotation.set(-0.95, 0.6, -0.4);
    coreGroup.add(orbit2);

    // 7. Radial node pins (instanced)
    const pinGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8);
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      metalness: 0.9,
      roughness: 0.2,
    });
    const pinGroup = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(Math.cos(angle) * 1.18, Math.sin(angle) * 1.18, 0);
      pin.rotation.z = angle + Math.PI / 2;
      pinGroup.add(pin);
    }
    coreGroup.add(pinGroup);

    scene.add(coreGroup);

    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;

      if (!prefersReduced) {
        elapsed += dt;
        const boost = impulseRef.current;
        impulseRef.current = Math.max(0, impulseRef.current - dt * 2.4);

        coreGroup.rotation.y += dt * (0.85 + boost * 4.5);
        coreGroup.rotation.x = Math.sin(elapsed * 0.9) * 0.16;
        diamondMesh.rotation.y -= dt * 1.4;
        orbit1.rotation.z += dt * (0.65 + boost * 2.0);
        orbit2.rotation.z -= dt * (0.5 + boost * 1.8);
      }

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

    tick();

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(60, entry.contentRect.width);
      const h = Math.max(60, entry.contentRect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
      frameGeo.dispose();
      cyanMetalMat.dispose();
      collarGeo.dispose();
      cobaltMat.dispose();
      diamondGeo.dispose();
      crystalCoreMat.dispose();
      barGeo.dispose();
      barMat.dispose();
      orbitGeo1.dispose();
      orbitMat1.dispose();
      orbitGeo2.dispose();
      orbitMat2.dispose();
      pinGeo.dispose();
      pinMat.dispose();
      envTex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const triggerSpin = () => {
    if (!interactive) return;
    impulseRef.current = Math.min(impulseRef.current + 1.4, 3.0);
  };

  return (
    <div
      ref={mountRef}
      role="img"
      aria-label="Interactive 3D AnchoragCoin Mining Core"
      onClick={triggerSpin}
      onMouseEnter={triggerSpin}
      className={`w-full h-full select-none ${interactive ? 'cursor-pointer' : ''}`}
    />
  );
}
