/*
 * DURUM LAB – 3D-SCENEN (Mikkels kode)
 * Hvad: alt det, der tegnes i 3D med three.js via React Three Fiber (<Canvas>).
 * Dele:
 * - Durum: brødet, der rulles sammen (gsap-animation) og fyldet ovenpå.
 * - Fill / Ingredient: placerer hvert stykke fyld i durummen ud fra fill-layout.js.
 * - Projection + ServingBeam: det gyldne lys, når durummen er lagt i kurven.
 * - Camera: frit kamera (OrbitControls), "Ovenfra" og auto-rotation.
 * - SceneBoundary: fejlgrænse – understøtter browseren ikke WebGL, vises en tekst i stedet.
 * useFrame kører hvert billede (ca. 60 gange i sekundet); gsap styrer de tidsbestemte animationer.
 * Ved "reduceret bevægelse" springes animationerne over (reduced-prop).
 */
"use client";

import { Component, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import gsap from "gsap";
import * as THREE from "three";
import { ConvexHull } from "three/addons/math/ConvexHull.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CAPACITY, solidIngredients } from "./recipe";
import { layout, settleHeights, slots } from "./fill-layout";
import { ingredientParts, randomSeed, sauces, tortillaAssets } from "./food";

import { createWrapShell, deformWrapShell } from "./wrap-shell";
import { ServingBeam } from "./serving-beam";
import { FoodPaper } from "./food-paper";
import { insideRolledBread, mouthPieces, packFilling, packMouth, rollRadius } from "./tortilla-roll";
import { SauceStripe } from "./sauce-stripe";

const VARIANTS = 3;
const perspective = [3.5, 4.45, 5.7];
const wrappedPerspective = [5.25, 2.23, 3.44];
const overhead = [0, 8.6, .015];

function Durum({ rolled, confirmed, onRollComplete, selected, portions, reduced }) {
  const assets = useMemo(() => tortillaAssets(), []);
  const shell = useMemo(() => createWrapShell(), []);
  const bread = useRef(null);
  const flatBread = useRef(null);
  const served = useRef(null);
  const handoff = useRef({ lift: 0, tilt: 0, spin: 0 });

  const motion = useRef({ progress: 0 });
  const lastProgress = useRef(0);

  useEffect(() => {
    const tween = gsap.to(motion.current, {
      progress: rolled ? 1 : 0,
      duration: reduced ? 0 : rolled ? 1.65 : 1.15,
      ease: "power2.inOut",
      onComplete: () => { if (rolled) onRollComplete(true); },
    });
    return () => tween.kill();
  }, [rolled, reduced, onRollComplete]);

  useEffect(() => {
    const pose = handoff.current;
    const timeline = gsap.timeline();
    if (confirmed && !reduced) {
      timeline.to(pose, { lift: .80, tilt: Math.PI / 2,
        duration: 1.38, ease: "power2.inOut" }, .14)
        .to(pose, { spin: -.64, duration: .59, ease: "sine.inOut" }, .22)
        .to(pose, { spin: 0, duration: .74, ease: "power2.out" }, .81);
    } else {
      gsap.set(pose, confirmed ? { lift: .80, tilt: Math.PI / 2 } : { lift: 0, tilt: 0, spin: 0 });
    }
    return () => timeline.kill();
  }, [confirmed, reduced]);

  useEffect(() => () => {
    Object.values(assets).forEach((asset) => asset.dispose());
    shell.geometry.dispose();
  }, [assets, shell]);

  useFrame(() => {
    const { lift, tilt, spin } = handoff.current;
    const axisHeight = rollRadius * Math.cos(spin);
    served.current.position.set(
      axisHeight * Math.sin(tilt),
      lift + rollRadius - axisHeight * Math.cos(tilt),
      -rollRadius * Math.sin(spin),
    );
    served.current.rotation.set(spin, 0, tilt, "ZYX");
    const { progress } = motion.current;
    bread.current.visible = progress > .01;
    flatBread.current.visible = progress <= .01;
    if (progress === lastProgress.current) return;
    lastProgress.current = progress;
    const geometry = bread.current.geometry;
    const position = geometry.attributes.position;
    deformWrapShell(position.array, shell.flat, shell.rolled, progress);
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return (
    <group ref={served}>
      <mesh ref={flatBread} geometry={assets.geometry} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={assets.map} bumpMap={assets.bumpMap} bumpScale={.036} roughness={.89} />
      </mesh>
      <mesh ref={bread} geometry={shell.geometry} visible={false} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} map={assets.map} bumpMap={assets.bumpMap}
          bumpScale={.035} roughness={.89} />
      </mesh>
      <FoodPaper confirmed={confirmed} reduced={reduced} />
      <Fill rolled={rolled} selected={selected} portions={portions} reduced={reduced} motion={motion} />
    </group>
  );
}

const pieceScale = { meat: 1.16, lettuce: 1, tomato: 1.04, onion: 1.14, cabbage: 1.18 };

const sauceIds = Object.keys(sauces);
const dropResponse = {
  meat: { hang: 1, bounce: .028 },
  lettuce: { hang: 1.24, bounce: .019 },
  tomato: { hang: 1.02, bounce: .031 },
  onion: { hang: 1.14, bounce: .039 },
  cabbage: { hang: 1.20, bounce: .025 },
};

function Fill({ rolled, selected, portions, reduced, motion }) {
  const activeSauces = sauceIds.filter((id) => selected.includes(id));
  const previous = useRef([]);
  const pieces = useMemo(() => {
    const random = randomSeed(218);
    return slots.map(({ x, y, z }) => ({
      x, y, z, lift: 0, tip: 0, scale: 0, owner: null, target: null, tween: null,
      yaw: random() * Math.PI * 2,
      pitch: (random() - .5) * .24,
      roll: (random() - .5) * .30,
      size: .83 + random() * .23,
      scatter: randomSeed(218 + Math.round((x + 2) * 317 + (z + 2) * 121))(),
    }));
  }, []);
  const revision = useRef(0);
  const stripes = useRef(null);
  const sauceAtMouth = useRef(null);
  useFrame(() => {
    const { progress } = motion.current;
    stripes.current.visible = progress < .93;
    sauceAtMouth.current.scale.setScalar(THREE.MathUtils.smoothstep(progress, .81, 1));
    stripes.current.position.y = progress * .44;
    stripes.current.scale.set(1 - progress * .12, 1 - progress * .48, 1 - progress * .59);
  });

  useEffect(() => {
    const owners = layout(portions, previous.current);
    previous.current = owners;
    const scales = owners.map((owner, index) => {
      if (!owner) return 0;
      const { size, scatter } = pieces[index];
      const variation = owner === "meat" ? 1 : .79 + .42 * scatter;
      return size * pieceScale[owner] * variation;
    });
    const heights = settleHeights(owners, scales);
    const packed = packFilling(owners);
    pieces.forEach((piece) => { piece.details = []; });
    for (const detail of packMouth(owners)) pieces[detail.source].details.push(detail);
    const markChanged = () => { revision.current++; };

    pieces.forEach((piece, index) => {
      const owner = owners[index];
      if (packed[index]) piece.packed = packed[index];
      const size = scales[index];
      const y = heights[index];
      if (piece.target === owner && piece.targetHeight === y && !reduced && !rolled) return;
      piece.tween?.kill();
      piece.target = owner;
      piece.targetHeight = y;

      if (reduced || rolled) {
        Object.assign(piece, { owner, y: y ?? piece.y, scale: size, lift: 0, tip: 0 });
        markChanged();
        return;
      }

      const timeline = gsap.timeline({ delay: piece.scatter * .15, onUpdate: markChanged });
      piece.tween = timeline;
      const arriving = piece.owner !== owner || piece.scale < .001;
      if (piece.owner && piece.owner !== owner && piece.scale > .001) {
        timeline.to(piece, { scale: 0, lift: piece.lift + .10, duration: .16, ease: "power1.in" });
      }
      if (!owner) {
        timeline.call(() => {
          Object.assign(piece, { owner: null, scale: 0, lift: 0, tip: 0 });
          markChanged();
        });
        return;
      }

      if (arriving) {
        const { hang, bounce } = dropResponse[owner];
        const height = .29 + piece.scatter * .29 + slots[index].layer * .06;
        // Accelerate through the drop, then damp the small rebound after contact.
        const fallTime = Math.sqrt(2 * height / 7.8) * hang;
        timeline.call(() => {
          Object.assign(piece, { owner, y, scale: size, lift: height, tip: (piece.scatter - .5) * 1.25 });
          markChanged();
        });
        timeline.to(piece, { lift: 0, tip: 0, duration: fallTime, ease: "power1.in" })
          .to(piece, { lift: bounce, tip: (piece.scatter - .5) * .23, duration: .065, ease: "power2.out" })
          .to(piece, { lift: 0, tip: 0, duration: .11, ease: "power1.in" });
        return;
      }

      const lowering = y < piece.y + piece.lift;
      timeline.to(piece, { y, scale: size, lift: 0, tip: 0, duration: .25,
        ease: lowering ? "power1.in" : "power2.out" });
    });
  }, [pieces, portions, reduced, rolled]);

  useEffect(() => () => {
    pieces.forEach((piece) => {
      piece.tween?.kill();
      piece.target = undefined;
    });
  }, [pieces]);

  return (
    <>
      {solidIngredients.map(({ id }) => <Ingredient key={id} id={id} pieces={pieces} revision={revision} motion={motion} />)}
      <group ref={stripes}>
        {sauceIds.map((id) => <SauceStripe key={id} id={id} active={activeSauces.includes(id)}
          lane={(activeSauces.indexOf(id) - (activeSauces.length - 1) / 2) * .31}
          pieces={pieces} revision={revision} reduced={reduced} />)}
      </group>
      <group ref={sauceAtMouth} position={[1.445, .58, 0]} scale={0}>
        {activeSauces.map((id, index) => (
          <mesh key={id} position={[.012, (index - (activeSauces.length - 1) / 2) * .09, .01 * Math.sin(index * 2)]}
            rotation={[.35 + index * .24, 0, -.12]} scale={[.035, .022, .124]}>
            <sphereGeometry args={[1, 20, 12]} />
            <meshPhysicalMaterial color={sauces[id].palette[1]} roughness={sauces[id].roughness} clearcoat={.24} />
          </mesh>
        ))}
      </group>
    </>
  );
}

function ingredientBounds(parts) {
  return parts.map((group) => {
    const points = group.flatMap(([geometry, , offset]) => {
      const positions = geometry.attributes.position;
      return Array.from({ length: positions.count }, (_, index) => new THREE.Vector3(
        positions.getX(index) + offset[0], positions.getY(index) + offset[1], positions.getZ(index) + offset[2],
      ));
    });
    const hull = new ConvexHull().setFromPoints(points);
    return [...new Set(hull.faces.flatMap(({ edge }) => [
      edge.head().point, edge.next.head().point, edge.prev.head().point,
    ]))];
  });
}

function fittedScale(bounds, packed, rotation, size, point) {
  let low = 0;
  let high = size;
  for (let step = 0; step < 7; step++) {
    const scale = (high + low) * .5;
    const fits = bounds.every((corner) => {
      point.copy(corner).applyQuaternion(rotation).multiplyScalar(scale);
      return insideRolledBread(packed.x + point.x, packed.y + point.y, packed.z + point.z);
    });
    if (fits) low = scale;
    else high = scale;
  }
  return low;
}

function Ingredient({ id, pieces, revision, motion }) {
  const meshes = useRef([]);
  const parts = useMemo(() => Array.from({ length: VARIANTS }, (_, i) => ingredientParts(id, i)), [id]);
  const bounds = useMemo(() => ingredientBounds(parts), [parts]);
  const fitCache = useMemo(() => new WeakMap(), []);
  const transform = useMemo(() => new THREE.Object3D(), []);
  const offset = useMemo(() => new THREE.Vector3(), []);
  const lastRevision = useRef(-1);
  const lastProgress = useRef(-1);

  useEffect(() => () => {
    for (const [geometry, material] of parts.flat()) {
      geometry.dispose();
      material.dispose();
    }
  }, [parts]);

  useFrame(() => {
    const { progress } = motion.current;
    if (lastRevision.current === revision.current && lastProgress.current === progress) return;
    lastRevision.current = revision.current;
    lastProgress.current = progress;
    const packing = progress * progress * (3 - 2 * progress);
    const detailGrowth = THREE.MathUtils.smoothstep(progress, .64, .98);
    parts.forEach((group, variant) => {
      let instance = 0;
      const place = (x, y, z, scale) => {
        transform.scale.setScalar(scale);
        group.forEach(([, , position], part) => {
          const mesh = meshes.current[variant]?.[part];
          if (!mesh) return;
          offset.fromArray(position).multiplyScalar(scale).applyQuaternion(transform.quaternion);
          transform.position.set(x + offset.x, y + offset.y, z + offset.z);
          transform.updateMatrix();
          mesh.setMatrixAt(instance, transform.matrix);
        });
        instance++;
      };
      for (let i = variant; i < CAPACITY; i += VARIANTS) {
        const { x, y, z, lift, tip, scale, size, yaw, pitch, roll, owner, packed, details } = pieces[i];
        if (owner !== id || scale < .001) continue;
        const weight = packed ? packing : 0;
        const centerX = THREE.MathUtils.lerp(x, packed?.x ?? x, weight);
        const centerY = THREE.MathUtils.lerp(y + lift, packed?.y ?? y, weight);
        const centerZ = THREE.MathUtils.lerp(z, packed?.z ?? z, weight);
        const mouthRoll = 1.22 + .24 * Math.sin(yaw);
        let packedScale = scale;
        if (weight > 0) {
          if (!fitCache.has(packed)) {
            transform.rotation.set(packed.angle, yaw * .06, roll + mouthRoll, "ZYX");
            fitCache.set(packed, fittedScale(bounds[variant], packed, transform.quaternion,
              size * pieceScale[id] * packed.scale, offset));
          }
          packedScale = fitCache.get(packed);
        }
        transform.rotation.set(
          THREE.MathUtils.lerp(pitch + tip, packed?.angle ?? pitch, weight),
          yaw * (1 - weight * .94), roll + weight * mouthRoll, "ZYX"
        );
        place(centerX, centerY, centerZ, THREE.MathUtils.lerp(scale, packedScale, weight));
        if (detailGrowth === 0) continue;
        for (const detail of details) {
          transform.rotation.set(detail.angle, .38 * Math.sin(yaw + detail.angle),
            1.18 + .37 * Math.cos(detail.angle), "ZYX");
          if (!fitCache.has(detail)) {
            fitCache.set(detail, fittedScale(bounds[variant], detail, transform.quaternion,
              size * pieceScale[id] * detail.scale, offset));
          }
          place(detail.x, detail.y, detail.z, fitCache.get(detail) * detailGrowth);
        }
      }
      meshes.current[variant]?.forEach((mesh) => {
        if (!mesh) return;
        mesh.count = instance;
        mesh.instanceMatrix.needsUpdate = true;
      });
    });
  });

  return parts.map((group, variant) => group.map(([geometry, material], part) => (
    <instancedMesh key={variant + "-" + part} args={[geometry, material, Math.ceil(CAPACITY / VARIANTS) + mouthPieces]}
      count={0} castShadow receiveShadow frustumCulled={false} ref={(mesh) => {
        meshes.current[variant] ??= [];
        meshes.current[variant][part] = mesh;
      }} />
  )));
}

const goldGlowVertex = `
  varying vec2 floorPosition;
  void main() {
    floorPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const goldGlowFragment = `
  varying vec2 floorPosition;
  void main() {
    float radius = length(floorPosition);
    float angle = atan(floorPosition.y, floorPosition.x);
    float halo = exp(-abs(radius - 2.69) * 13.0) * .32
      + exp(-abs(radius - 2.91) * 18.0) * .11;
    float glint = pow(.5 + .5 * cos(angle * 3.0 - .65), 17.0);
    float specular = exp(-abs(radius - 2.69) * 78.0) * glint;
    vec3 gold = mix(vec3(1.0, .50, .045), vec3(1.0, .94, .68), glint);
    gl_FragColor = vec4(gold, halo + specular * .58);
  }
`;

function Projection({ reduced, confirmed }) {
  const rings = useRef(null);
  const pulses = useRef(null);
  const burst = useRef({ progress: 1 });
  const primary = confirmed ? "#ffcc49" : "#d8945d";
  const bright = confirmed ? "#fff0bd" : "#efd4ab";
  const dim = confirmed ? "#dfa33c" : "#87493a";

  useEffect(() => {
    if (!confirmed || reduced) return;
    const tween = gsap.fromTo(burst.current, { progress: 0 }, {
      progress: 1, duration: .73, ease: "power2.out",
    });
    return () => tween.kill();
  }, [confirmed, reduced]);
  const ticks = useMemo(() => Array.from({ length: 96 }, (_, i) => {
    const angle = i * Math.PI / 48;
    return [Math.sin(angle) * 2.77, Math.cos(angle) * 2.77, angle, i % 8 === 0];
  }), []);
  useFrame((_, delta) => {
    if (!reduced) rings.current.rotation.y += delta * (confirmed ? .10 : .045);
    const progress = confirmed && !reduced ? burst.current.progress : 1;
    pulses.current.children.forEach((pulse, index) => {
      const travel = Math.max(0, Math.min(1, progress * 1.28 - index * .24));
      pulse.visible = progress < 1 && travel > 0 && travel < 1;
      pulse.scale.setScalar(.52 + travel * 3);
      pulse.material.opacity = Math.sin(travel * Math.PI) * (index ? .42 : .8);
    });
  });
  return (
    <group position={[0, -.49, 0]} ref={rings}>
      {confirmed && (
        <mesh position-y={.003} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[7.4, 7.4]} />
          <shaderMaterial vertexShader={goldGlowVertex} fragmentShader={goldGlowFragment}
            transparent depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
      {[[2.46, 2.47, .28], [2.67, 2.68, .47], [2.89, 2.904, .22], [3.25, 3.257, .12]].map(
        ([inner, outer, opacity]) => (
          <mesh key={inner} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[inner, confirmed ? outer + .024 : outer, 128]} />
            <meshBasicMaterial color={primary} transparent opacity={confirmed ? Math.min(1, opacity * 2.05) : opacity} depthWrite={false} toneMapped={false} />
          </mesh>
        ),
      )}
      {ticks.map(([x, z, angle, major], i) => (
        <mesh key={i} position={[x, .001, z]} rotation={[0, angle, 0]}>
          <boxGeometry args={[major ? .021 : .009, .004, major ? .108 : .044]} />
          <meshBasicMaterial color={major ? bright : dim} toneMapped={false} />
        </mesh>
      ))}
      <group ref={pulses} position-y={.014}>
        {[0, 1].map((index) => (
          <mesh key={index} visible={false} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.02, 1.045, 128]} />
            <meshBasicMaterial color={bright} transparent depthWrite={false} toneMapped={false}
              blending={THREE.AdditiveBlending} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function Camera({ view, orbit, reduced, rolled, confirmed }) {
  const camera = useThree((state) => state.camera);
  const controls = useRef(null);
  const motion = useRef(null);

  useEffect(() => {
    const [x, y, z] = view.mode === "top" ? overhead
      : confirmed ? [5.4, 3.8, 6.55] : rolled ? wrappedPerspective : perspective;
    const orbitControl = controls.current;
    const duration = reduced ? 0 : confirmed ? 1.02 : 1.15;
    const timeline = gsap.timeline({ defaults: { duration, ease: "power3.inOut" },
      onUpdate: () => orbitControl?.update() });
    motion.current = timeline;
    timeline.to(camera.position, { x, y, z }, 0);
    if (orbitControl) timeline.to(orbitControl.target, { y: confirmed ? 1.04 : -.02 }, 0);
    return () => timeline.kill();
  }, [camera, view, reduced, rolled, confirmed]);

  return <OrbitControls ref={controls} makeDefault enableDamping={!reduced} dampingFactor={.13}
    rotateSpeed={.64} zoomSpeed={.78} enablePan={false}
    autoRotate={orbit && !reduced} autoRotateSpeed={.48} minDistance={4.6} maxDistance={12}
    maxPolarAngle={Math.PI * .83} target={[0, -.02, 0]} onStart={() => motion.current?.kill()} />;
}

function StudioLighting({ rolled }) {
  const getSceneState = useThree((state) => state.get);

  useEffect(() => {
    const { gl: renderer, scene } = getSceneState();
    const studio = new RoomEnvironment();
    const generator = new THREE.PMREMGenerator(renderer);
    const reflection = generator.fromScene(studio, .07);
    generator.dispose();
    studio.dispose();

    const previous = scene.environment;
    const previousIntensity = scene.environmentIntensity;
    scene.environment = reflection.texture;
    scene.environmentIntensity = .48;
    return () => {
      scene.environment = previous;
      scene.environmentIntensity = previousIntensity;
      reflection.dispose();
    };
  }, [getSceneState]);

  return (
    <>
      <hemisphereLight args={["#fff4e6", "#695344", rolled ? .78 : .58]} />
      <directionalLight position={[3, 7, 4]} intensity={rolled ? 2.55 : 2.35} color="#fff4e4" castShadow
        shadow-mapSize={[1024, 1024]} shadow-normalBias={.019}
        shadow-camera-left={-3.5} shadow-camera-right={3.5} shadow-camera-top={3.5} shadow-camera-bottom={-3.5} />
      <directionalLight position={[-5, 2, -4]} intensity={rolled ? .68 : .43} color="#b4d7f0" />
      <directionalLight position={[.5, 1, -3]} intensity={.48} color="#ffd3ad" />
    </>
  );
}

class SceneBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed ? <div className="scene-fallback">3D-visningen kræver WebGL.</div> : this.props.children;
  }
}

export function Scene({ selected, portions, orbit, view, reduced, rolled, confirmed, onRollComplete }) {
  return (
    <SceneBoundary>
      <Canvas shadows="percentage" dpr={[1, 1.65]} camera={{ position: perspective, fov: 40 }}
        fallback={<div className="scene-fallback">3D-visningen kræver WebGL.</div>}>
        <StudioLighting rolled={rolled} />
        <Durum rolled={rolled} confirmed={confirmed} onRollComplete={onRollComplete} selected={selected} portions={portions} reduced={reduced} />
        <ContactShadows position={[0, -.44, 0]} scale={6.8} opacity={.75} blur={3} resolution={256} />
        <Projection reduced={reduced} confirmed={confirmed} />
        <ServingBeam reduced={reduced} confirmed={confirmed} />
        <Camera view={view} orbit={orbit} reduced={reduced} rolled={rolled} confirmed={confirmed} />
      </Canvas>
    </SceneBoundary>
  );
}
