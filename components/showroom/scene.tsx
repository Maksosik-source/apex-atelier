"use client";

/* eslint-disable react-hooks/immutability -- The Fiber render loop and Three.js cameras, materials and scenes are imperative resources. */

import { Component, useEffect, useMemo, useRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer } from "@react-three/drei";
import {
  ACESFilmicToneMapping, AdditiveBlending, Color, DoubleSide, Group, MathUtils, OrthographicCamera,
  ShaderMaterial, Vector3,
} from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { disposePorsche, rigPorsche } from "./porsche-rig";
import type { SceneMotion } from "./hero-porsche";

type SceneProps = {
  motion: RefObject<SceneMotion>;
  onProgress: (progress: number) => void;
  onFailure: () => void;
};

class SceneBoundary extends Component<{ children: ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}

const beamVertex = `
  varying vec2 vUv;
  varying vec3 viewNormal;
  void main() {
    vUv = uv;
    viewNormal = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
function StudioScene({ motion, onProgress, onFailure }: SceneProps) {
  const { gl, camera, invalidate, size } = useThree();
  const turntable = useRef<Group>(null);
  const beams = useRef<Group>(null);
  const rig = useRef<ReturnType<typeof rigPorsche> | null>(null);
  const pose = useRef({ turn: 0, tilt: 0, headlights: 0, exploded: 0 });
  const projected = useMemo(() => new Vector3(), []);
  const beamMaterial = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { strength: { value: 0 }, tint: { value: new Color("#b6d8ff") } },
    vertexShader: beamVertex,
    fragmentShader: `
      varying vec2 vUv;
      varying vec3 viewNormal;
      uniform float strength;
      uniform vec3 tint;
      void main() {
        float fade = pow(vUv.y, 1.45) * smoothstep(0.0, .7, abs(viewNormal.z));
        gl_FragColor = vec4(tint, fade * strength);
      }
    `,
  }), []);
  useEffect(() => () => beamMaterial.dispose(), [beamMaterial]);

  useEffect(() => {
    if (!(camera instanceof OrthographicCamera)) return;
    const compact = window.matchMedia("(max-width: 900px)").matches;
    camera.position.set(-9.2, 3.4, 7.2);
    camera.lookAt(0, compact ? 0.72 : 0.60, 0);
    camera.zoom = Math.min(size.width / (compact ? 5.04 : 7.15), size.height / (compact ? 2.72 : 2.57));
    if (compact) camera.clearViewOffset();
    else camera.setViewOffset(size.width, size.height, -size.width * 0.115, size.height * 0.088, size.width, size.height);
    camera.layers.enable(1);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    invalidate();
  }, [camera, invalidate, size.width, size.height]);

  useEffect(() => {
    const board = turntable.current;
    if (!board) return;
    // The photographic camera sees the beams, while ContactShadows only records layer 0.
    beams.current?.traverse((object) => object.layers.set(1));
    const input = motion.current;
    input.invalidate = invalidate;
    let active = true;
    let imported: Group | undefined;
    const abort = new AbortController();
    const decoder = new DRACOLoader().setDecoderPath("/models/draco/").setWorkerLimit(2);
    const loader = new GLTFLoader().setDRACOLoader(decoder);
    const reportContextLoss = () => onFailure();
    gl.domElement.addEventListener("webglcontextlost", reportContextLoss);

    async function load() {
      try {
        const result = await fetch("/models/porsche-opt.glb", { signal: abort.signal });
        if (!result.ok) throw new Error("GLB unavailable");
        const total = Number(result.headers.get("Content-Length"));
        const buffer = total > 0 && result.body
          ? await readModel(result.body, total, (progress) => { if (active) onProgress(progress); })
          : await result.arrayBuffer();
        if (!active) return;
        onProgress(92);
        const asset = await loader.parseAsync(buffer, "/models/");
        if (!active) { disposePorsche(asset.scene); return; }
        imported = asset.scene;
        rig.current = rigPorsche(imported);
        board!.add(rig.current.assembly);
        onProgress(100);
        invalidate();
      } catch {
        if (active) onFailure();
      } finally { decoder.dispose(); }
    }
    void load();

    return () => {
      active = false;
      abort.abort();
      delete input.invalidate;
      gl.domElement.removeEventListener("webglcontextlost", reportContextLoss);
      const retiredTextures = rig.current?.retiredTextures;
      if (rig.current) {
        board.remove(rig.current.assembly);
        rig.current = null;
      }
      if (imported) disposePorsche(imported, retiredTextures);
    };
  }, [gl, invalidate, motion, onFailure, onProgress]);

  useFrame((_, delta) => {
    const car = rig.current;
    if (!car || !turntable.current) return;
    const current = pose.current;
    const input = motion.current;
    const goals = { turn: input.angle + input.tiltY, tilt: input.tiltX, headlights: +input.lights, exploded: input.explode };
    const dt = Math.min(delta || 0.016, 0.06);
    let moving = false;
    for (const key of ["turn", "tilt", "headlights", "exploded"] as const) {
      const remaining = Math.abs(current[key] - goals[key]);
      current[key] = remaining > 0.001 ? MathUtils.damp(current[key], goals[key], 11, dt) : goals[key];
      moving ||= remaining > 0.001;
    }
    if (moving) invalidate();
    turntable.current.rotation.set(current.tilt, current.turn, 0);
    for (const { pivot, offset, rest, yaw } of car.parts) {
      pivot.position.copy(rest).addScaledVector(offset, current.exploded);
      pivot.rotation.y = yaw * current.exploded;
    }
    car.glow.forEach(({ material, original, intensity, opacity, color }) => {
      material.emissive.copy(original).lerp(color, current.headlights);
      material.emissiveIntensity = MathUtils.lerp(intensity, 3.1, current.headlights);
      material.opacity = MathUtils.lerp(opacity, 1, current.headlights * 0.76);
    });
    beamMaterial.uniforms.strength.value = current.headlights * 0.075;
    if (beams.current) beams.current.visible = current.headlights > 0.005;

    if (input.explode <= 0.35) return;
    turntable.current.updateMatrixWorld(true);
    const tags = input.tags.map((tag) => tag && ({
      left: tag.offsetLeft, top: tag.offsetTop, width: tag.offsetWidth, height: tag.offsetHeight,
    }));
    car.points.forEach(({ owner, local }, index) => {
      owner.localToWorld(projected.copy(local)).project(camera);
      const x = (projected.x + 1) * size.width / 2;
      const y = (1 - projected.y) * size.height / 2;
      const tag = tags[index];
      if (!tag || !tag.width || !tag.height) return;
      const centerX = tag.left + tag.width / 2;
      const centerY = tag.top + tag.height / 2;
      const dx = x - centerX;
      const dy = y - centerY;
      const edge = 1 / Math.max(Math.abs(dx) / (tag.width / 2), Math.abs(dy) / (tag.height / 2), 1);
      const joinX = centerX + dx * edge;
      const joinY = centerY + dy * edge;
      input.leaders[index]?.setAttribute("d", `M ${x} ${y} L ${joinX} ${joinY}`);
      input.dots[index]?.setAttribute("cx", String(x));
      input.dots[index]?.setAttribute("cy", String(y));
    });
  });

  return <>
    <Environment resolution={512} frames={1} near={0.1} far={30}>
      <color attach="background" args={["#434a55"]} />
      <Lightformer position={[-0.45, 5.6, 1]} target={[0, 0.3, 0]} scale={[5.7, 3.9]} intensity={3.5} color="#fffffe" />
      <Lightformer position={[4.05, 2.5, -0.55]} target={[0, 0.4, 0.6]} scale={[6.7, 1.05]} intensity={2.8} color="#eaf2ff" />
      <Lightformer position={[-4.2, 2.4, 1.25]} target={[0, 0.45, -0.5]} scale={[7.1, 0.9]} intensity={2.8} color="#f1f5ff" />
    </Environment>
    <hemisphereLight intensity={0.66} color="#eff2f9" groundColor="#68717e" />
    <directionalLight position={[-5, 6, 7]} intensity={0.75} color="#f7f9ff" />
    <ContactShadows position={[0, -0.01, 0]} scale={12} far={4}
      opacity={0.58} blur={2.2} resolution={256} smooth={false} color="#252b35" />
    <group ref={turntable}>
      <group ref={beams} visible={false} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[2.57, 0.63, 0.7]} rotation={[0, 0, Math.PI * 0.535]} material={beamMaterial}>
          <coneGeometry args={[0.43, 1.72, 32, 1, true]} />
        </mesh>
        <mesh position={[2.57, 0.63, -0.7]} rotation={[0, 0, Math.PI * 0.535]} material={beamMaterial}>
          <coneGeometry args={[0.43, 1.72, 32, 1, true]} />
        </mesh>
      </group>
    </group>
  </>;
}

async function readModel(stream: ReadableStream<Uint8Array>, total: number, report: (progress: number) => void) {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  let percent = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      length += value.byteLength;
      const next = Math.min(89, Math.floor(length / total * 90));
      if (next >= percent + 3) { percent = next; report(next); }
    }
    const buffer = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) { buffer.set(chunk, offset); offset += chunk.byteLength; }
    return buffer.buffer;
  } finally { reader.releaseLock(); }
}

export default function CarScene(props: SceneProps) {
  return <SceneBoundary onFailure={props.onFailure}>
    <Canvas aria-hidden="true" orthographic frameloop="demand" dpr={[1, 1.65]}
      camera={{ near: 0.05, far: 35 }} gl={{
        alpha: true, antialias: true, powerPreference: "high-performance",
        toneMapping: ACESFilmicToneMapping, toneMappingExposure: 1.15,
      }}>
      <StudioScene {...props} />
    </Canvas>
  </SceneBoundary>;
}
