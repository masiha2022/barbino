import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Gender } from '../utils/bodyAnalysis';
import { triggerHaptic } from '../utils/haptics';

interface AnatomicalBody3DProps {
  gender: Gender;
  heightCm: number;
  bmi: number;
  excessKg: number;
  whtrRatio: number | null;
  optimalWeightKg?: number;
}

type ScanLayer = 'adipose' | 'structural' | 'compare';

/**
 * Procedural Three.js 3D body silhouette.
 * Morphs proportions from BMI / WHtR / height / gender.
 * Drag to orbit, auto-rotate, layer modes, calm breathing.
 */
export function AnatomicalBody3D({
  gender,
  heightCm,
  bmi,
  excessKg,
  whtrRatio,
}: AnatomicalBody3DProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const bodyGroupRef = useRef<THREE.Group | null>(null);
  const idealGroupRef = useRef<THREE.Group | null>(null);
  const frameRef = useRef<number>(0);
  const rotYRef = useRef(0);
  const targetRotYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const lastXRef = useRef(0);
  const autoRotateRef = useRef(false);
  const breathPhaseRef = useRef(0);
  const morphRef = useRef({
    neck: 1,
    shoulder: 1,
    chest: 1,
    waist: 1,
    hip: 1,
    thigh: 1,
    heightScale: 1,
  });

  const [layer, setLayer] = useState<ScanLayer>('adipose');
  const [autoRotate, setAutoRotate] = useState(false);
  const layerRef = useRef<ScanLayer>('adipose');

  const isFemale = gender === 'female';

  // Derive morph targets from body metrics
  const clampedBmi = Math.min(42, Math.max(16, bmi));
  const bmiExp = (clampedBmi - 21.5) / 14;
  const whtrBonus =
    whtrRatio !== null ? Math.max(-0.08, Math.min(0.45, (whtrRatio - 0.48) * 1.4)) : 0;
  const exp = Math.max(-0.14, Math.min(1.1, bmiExp));
  const heightScale = 0.92 + ((heightCm - 130) / 90) * 0.12;

  const base = isFemale
    ? { neck: 0.11, shoulder: 0.28, chest: 0.24, waist: 0.16, hip: 0.27, thigh: 0.17 }
    : { neck: 0.13, shoulder: 0.34, chest: 0.28, waist: 0.2, hip: 0.24, thigh: 0.16 };

  const targets = {
    neck: base.neck + Math.max(0, exp) * 0.025,
    shoulder: base.shoulder + Math.max(0, exp) * 0.04,
    chest: base.chest + Math.max(0, exp) * 0.07,
    waist: Math.max(0.12, base.waist + exp * 0.14 + whtrBonus * 0.1),
    hip: Math.max(0.18, base.hip + exp * 0.1 + whtrBonus * 0.035),
    thigh: Math.max(0.13, base.thigh + exp * 0.07),
    heightScale,
  };

  // Keep refs in sync
  useEffect(() => {
    morphRef.current = targets;
  });
  useEffect(() => {
    layerRef.current = layer;
  }, [layer]);
  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  const buildLathePoints = useCallback(
    (m: typeof targets, ideal = false) => {
      const s = ideal
        ? {
            neck: base.neck,
            shoulder: base.shoulder,
            chest: base.chest,
            waist: base.waist,
            hip: base.hip,
            thigh: base.thigh,
            heightScale: m.heightScale,
          }
        : m;

      // Profile from head to feet (x = radius, y = height) — lathe spins around Y
      const h = 2.6 * s.heightScale;
      const pts: THREE.Vector2[] = [
        new THREE.Vector2(0.001, h * 0.98), // crown
        new THREE.Vector2(s.neck * 1.35, h * 0.92), // head side
        new THREE.Vector2(s.neck * 1.1, h * 0.86), // jaw
        new THREE.Vector2(s.neck * 0.85, h * 0.82), // neck
        new THREE.Vector2(s.shoulder * 0.95, h * 0.78), // shoulder
        new THREE.Vector2(s.chest * 1.05, h * 0.68), // chest
        new THREE.Vector2(s.waist * 1.02, h * 0.55), // waist
        new THREE.Vector2(s.hip * 1.08, h * 0.45), // hip
        new THREE.Vector2(s.thigh * 1.05, h * 0.32), // upper thigh
        new THREE.Vector2(s.thigh * 0.85, h * 0.18), // knee
        new THREE.Vector2(s.thigh * 0.7, h * 0.08), // calf
        new THREE.Vector2(s.thigh * 0.55, h * 0.02), // ankle
        new THREE.Vector2(s.thigh * 0.65, 0.0), // foot
        new THREE.Vector2(0.001, 0.0),
      ];
      return pts;
    },
    [base.chest, base.hip, base.neck, base.shoulder, base.thigh, base.waist]
  );

  const makeBodyMesh = useCallback(
    (points: THREE.Vector2[], color: string, opacity: number, wire = false) => {
      const geometry = new THREE.LatheGeometry(points, 48);
      geometry.computeVertexNormals();
      const material = new THREE.MeshStandardMaterial({
        color: new THREE.Color(color),
        roughness: 0.42,
        metalness: 0.08,
        transparent: opacity < 1,
        opacity,
        side: THREE.DoubleSide,
        wireframe: wire,
        flatShading: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    },
    []
  );

  // Init Three.js scene once
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || 280;
    const height = mount.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 100);
    camera.position.set(0, 1.35, 4.2);
    camera.lookAt(0, 1.2, 0);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    mount.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Lights
    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);
    const key = new THREE.DirectionalLight(0xffffff, 1.05);
    key.position.set(2.5, 4.5, 3.5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xb8d4ff, 0.35);
    fill.position.set(-2.2, 1.5, -1.5);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffe8d0, 0.25);
    rim.position.set(0, 2, -3);
    scene.add(rim);

    // Ground disc (subtle studio)
    const groundGeo = new THREE.CircleGeometry(1.6, 48);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xf3f6f5,
      roughness: 0.9,
      metalness: 0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    scene.add(ground);

    // Body groups
    const bodyGroup = new THREE.Group();
    bodyGroup.position.y = 0.05;
    scene.add(bodyGroup);
    bodyGroupRef.current = bodyGroup;

    const idealGroup = new THREE.Group();
    idealGroup.position.y = 0.05;
    idealGroup.visible = false;
    scene.add(idealGroup);
    idealGroupRef.current = idealGroup;

    // Initial meshes
    const pts = buildLathePoints(morphRef.current);
    const bodyMesh = makeBodyMesh(pts, '#2d8a6e', 0.92);
    bodyGroup.add(bodyMesh);

    const idealPts = buildLathePoints(morphRef.current, true);
    const idealMesh = makeBodyMesh(idealPts, '#0A6650', 0.22);
    idealGroup.add(idealMesh);

    // Simple arm stubs (left/right) as capsules for volume
    const addArms = (group: THREE.Group, shoulderR: number, color: string, opacity: number) => {
      const armMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        transparent: opacity < 1,
        opacity,
      });
      const armGeo = new THREE.CapsuleGeometry(0.055, 0.55, 6, 12);
      const left = new THREE.Mesh(armGeo, armMat);
      left.position.set(-shoulderR * 2.1, 1.85, 0);
      left.rotation.z = 0.25;
      const right = new THREE.Mesh(armGeo, armMat.clone());
      right.position.set(shoulderR * 2.1, 1.85, 0);
      right.rotation.z = -0.25;
      group.add(left, right);
    };
    addArms(bodyGroup, morphRef.current.shoulder, '#2d8a6e', 0.9);

    // Pointer controls
    const onPointerDown = (e: PointerEvent) => {
      isDraggingRef.current = true;
      lastXRef.current = e.clientX;
      autoRotateRef.current = false;
      setAutoRotate(false);
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingRef.current) return;
      const dx = e.clientX - lastXRef.current;
      lastXRef.current = e.clientX;
      targetRotYRef.current += dx * 0.008;
    };
    const onPointerUp = () => {
      isDraggingRef.current = false;
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.style.cursor = 'grab';

    // Resize
    const ro = new ResizeObserver(() => {
      if (!mount || !cameraRef.current || !rendererRef.current) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w < 2 || h < 2) return;
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h, false);
    });
    ro.observe(mount);

    // Animation loop
    let last = performance.now();
    const animate = (now: number) => {
      frameRef.current = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (autoRotateRef.current && !isDraggingRef.current) {
        targetRotYRef.current += dt * 0.35;
      }

      // Smooth rotation
      rotYRef.current += (targetRotYRef.current - rotYRef.current) * Math.min(1, dt * 8);

      // Breathing
      breathPhaseRef.current += dt * 1.15;
      const breath = 1 + Math.sin(breathPhaseRef.current) * 0.012;

      const bg = bodyGroupRef.current;
      const ig = idealGroupRef.current;
      if (bg) {
        bg.rotation.y = rotYRef.current;
        bg.scale.set(breath, breath * 1.01, breath);
      }
      if (ig) {
        ig.rotation.y = rotYRef.current;
        ig.scale.set(breath * 0.995, breath, breath * 0.995);
        ig.visible = layerRef.current === 'compare';
      }

      // Layer material tweaks
      if (bg && bg.children[0] && (bg.children[0] as THREE.Mesh).material) {
        const mat = (bg.children[0] as THREE.Mesh).material as THREE.MeshStandardMaterial;
        if (layerRef.current === 'structural') {
          mat.wireframe = true;
          mat.opacity = 0.85;
          mat.transparent = true;
        } else {
          mat.wireframe = false;
          mat.opacity = layerRef.current === 'compare' ? 0.55 : 0.92;
          mat.transparent = mat.opacity < 1;
        }
        mat.needsUpdate = true;
      }

      if (rendererRef.current && sceneRef.current && cameraRef.current) {
        rendererRef.current.render(sceneRef.current, cameraRef.current);
      }
    };
    frameRef.current = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(frameRef.current);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      geometryDispose(scene);
      renderer.dispose();
      if (mount.contains(renderer.domElement)) {
        mount.removeChild(renderer.domElement);
      }
      rendererRef.current = null;
      sceneRef.current = null;
      bodyGroupRef.current = null;
      idealGroupRef.current = null;
    };
  }, [buildLathePoints, makeBodyMesh]);

  // Rebuild body geometry when morph targets change significantly
  useEffect(() => {
    const bg = bodyGroupRef.current;
    const ig = idealGroupRef.current;
    if (!bg || !ig) return;

    const rebuild = (group: THREE.Group, ideal: boolean, color: string, opacity: number) => {
      // Remove old meshes (keep structure simple: replace all children)
      while (group.children.length) {
        const child = group.children[0];
        group.remove(child);
        if ((child as THREE.Mesh).geometry) (child as THREE.Mesh).geometry.dispose();
        const mat = (child as THREE.Mesh).material;
        if (mat) {
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else (mat as THREE.Material).dispose();
        }
      }
      const pts = buildLathePoints(morphRef.current, ideal);
      const mesh = makeBodyMesh(pts, color, opacity);
      group.add(mesh);

      // Arms
      const armMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.45,
        transparent: opacity < 1,
        opacity: Math.min(1, opacity + 0.05),
      });
      const armGeo = new THREE.CapsuleGeometry(0.055, 0.55, 6, 12);
      const sh = ideal ? base.shoulder : morphRef.current.shoulder;
      const left = new THREE.Mesh(armGeo, armMat);
      left.position.set(-sh * 2.1, 1.85 * morphRef.current.heightScale, 0);
      left.rotation.z = 0.25;
      const right = new THREE.Mesh(armGeo, armMat.clone());
      right.position.set(sh * 2.1, 1.85 * morphRef.current.heightScale, 0);
      right.rotation.z = -0.25;
      group.add(left, right);
    };

    const accent =
      excessKg > 1.5 ? '#D97706' : Math.abs(exp) < 0.2 ? '#0A6650' : '#2d8a6e';
    rebuild(bg, false, accent, 0.92);
    rebuild(ig, true, '#0A6650', 0.28);
  }, [
    bmi,
    excessKg,
    gender,
    heightCm,
    whtrRatio,
    buildLathePoints,
    makeBodyMesh,
    base.shoulder,
    exp,
  ]);

  const cycleLayer = () => {
    triggerHaptic(6);
    setLayer((prev) =>
      prev === 'adipose' ? 'structural' : prev === 'structural' ? 'compare' : 'adipose'
    );
  };

  const nudge = (delta: number) => {
    triggerHaptic(4);
    setAutoRotate(false);
    autoRotateRef.current = false;
    targetRotYRef.current += delta;
  };

  return (
    <div
      data-anatomy-white="true"
      className="h-full rounded-2xl bg-white border border-[#0F1B18]/[0.07] shadow-[0_2px_12px_-4px_rgba(15,27,24,0.05)] flex flex-col overflow-hidden select-none relative"
    >
      {/* Controls */}
      <div className="absolute top-2 left-2 right-2 z-10 flex items-center justify-between gap-1 pointer-events-none">
        <div className="flex gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={() => nudge(0.4)}
            className="w-8 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm flex items-center justify-center text-[#0F1B18] text-sm font-bold active:scale-95 transition-transform"
            aria-label="چرخش به چپ"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => nudge(-0.4)}
            className="w-8 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm flex items-center justify-center text-[#0F1B18] text-sm font-bold active:scale-95 transition-transform"
            aria-label="چرخش به راست"
          >
            ›
          </button>
        </div>
        <div className="flex gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={() => {
              triggerHaptic(5);
              setAutoRotate((v) => !v);
            }}
            className={`px-2.5 h-8 rounded-full text-[11px] font-semibold border shadow-sm active:scale-95 transition-all ${
              autoRotate
                ? 'bg-[var(--accent)] text-white border-transparent'
                : 'bg-white/90 text-[#0F1B18] border-[#0F1B18]/10'
            }`}
            aria-label="چرخش خودکار"
          >
            ۳۶۰°
          </button>
          <button
            type="button"
            onClick={cycleLayer}
            className="px-2.5 h-8 rounded-full bg-white/90 border border-[#0F1B18]/10 shadow-sm text-[11px] font-semibold text-[#0F1B18] active:scale-95 transition-transform"
            aria-label="تغییر لایه"
          >
            {layer === 'adipose' ? 'چربی' : layer === 'structural' ? 'اسکلت' : 'مقایسه'}
          </button>
        </div>
      </div>

      <div ref={mountRef} className="flex-1 w-full min-h-0 cursor-grab active:cursor-grabbing" />

      <p className="absolute bottom-1.5 left-0 right-0 text-center text-[10px] text-[#647570] opacity-70 pointer-events-none">
        بکشید برای چرخش ۳۶۰° · Three.js
      </p>
    </div>
  );
}

function geometryDispose(scene: THREE.Scene) {
  scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry?.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else if (mat) (mat as THREE.Material).dispose();
    }
  });
}
