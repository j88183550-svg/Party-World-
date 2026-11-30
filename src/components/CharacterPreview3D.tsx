import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { updateCharacterAnimation } from '../game/characterAnimator.ts';
import { buildStylizedCharacter, type CharacterRig } from '../game/characterBuilder.ts';
import type { AnimationState, AvatarConfig } from '../shared/types.ts';

interface Props {
  avatar: AvatarConfig;
  previewAnim?: AnimationState;
}

export function CharacterPreview3D({ avatar, previewAnim = 'idle' }: Props) {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigRef = useRef<CharacterRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const animRef = useRef<AnimationState>(previewAnim);

  useEffect(() => {
    animRef.current = previewAnim;
  }, [previewAnim]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 300, container.clientHeight || 340);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      38,
      (container.clientWidth || 300) / (container.clientHeight || 340),
      0.1,
      50
    );
    camera.position.set(0.08, 1.00, 2.86);
    camera.lookAt(0, 0.82, 0);

    scene.add(new THREE.HemisphereLight('#FFFFFF', '#FFF3E0', 1.05));
    const key = new THREE.DirectionalLight('#FFFFFF', 1.10);
    key.position.set(1.4, 2.6, 4.2);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#E0F2FE', 0.25);
    rim.position.set(-2.4, 2.2, -2.5);
    scene.add(rim);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.88, 0.96, 0.14, 28),
      new THREE.MeshToonMaterial({ color: '#BAE6FD' })
    );
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const rig = buildStylizedCharacter(avatar);
    rigRef.current = rig;
    scene.add(rig.root);

    let dragYaw = 0;
    let isDragging = false;
    let lastX = 0;

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      lastX = e.clientX;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging) return;
      dragYaw += (e.clientX - lastX) * 0.012;
      lastX = e.clientX;
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    const dom = renderer.domElement;
    dom.style.cursor = 'grab';
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let frameId = 0;
    const clock = new THREE.Clock();
    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;
      if (rigRef.current) {
        rigRef.current.root.rotation.y = dragYaw + Math.sin(elapsed * 0.65) * 0.35;
        updateCharacterAnimation(rigRef.current, animRef.current, elapsed, dt);
      }
      renderer.render(scene, camera);
      frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(frameId);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      rigRef.current?.dispose();
      pedestal.geometry.dispose();
      (pedestal.material as THREE.Material).dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
    }
    const nextRig = buildStylizedCharacter(avatar);
    rigRef.current = nextRig;
    scene.add(nextRig.root);
  }, [avatar]);

  return (
    <div
      ref={mountRef}
      className="w-full h-72 sm:h-80 rounded-2xl bg-gradient-to-b from-sky-200/80 via-sky-100/70 to-amber-50/70 border border-sky-200 overflow-hidden"
    />
  );
}
