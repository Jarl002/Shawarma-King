/*
 * DURUM LAB – SAUCESTRIBER (Mikkels kode)
 * Hvad: chili, hvidløg og dressing som striber, der lægger sig oven på fyldet.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";
import { sauces } from "./food";

const lengthSegments = 64;
const sides = 10;
const stride = sides + 1;

function createStripe(id) {
  const { palette, radius, roughness } = sauces[id];
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, (_, index) => {
    const t = index / 16;
    const bend = .076 * Math.sin(t * 15) + .035 * Math.sin(t * 8 + .7);
    return new THREE.Vector3((t - .5) * 2.35, 0, bend);
  }));
  const geometry = new THREE.TubeGeometry(curve, lengthSegments, radius * 1.55, sides, false);
  const position = geometry.attributes.position;
  const centers = Array.from({ length: lengthSegments + 1 }, (_, index) => curve.getPointAt(index / lengthSegments));
  const color = new THREE.Color();
  const low = new THREE.Color(palette[0]);
  const high = new THREE.Color(palette[1]);
  const colors = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index++) {
    const highlight = .65 + Math.sin(index * 2.4) * .15;
    color.copy(low).lerp(high, highlight).toArray(colors, index * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  position.setUsage(THREE.DynamicDrawUsage);
  geometry.setDrawRange(0, 0);
  return {
    geometry, centers, flat: position.array.slice(),
    material: new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness, clearcoat: .32, clearcoatRoughness: .26,
    }),
  };
}

function surfaceHeight(x, z, pieces) {
  let height = .095;
  for (const piece of pieces) {
    if (!piece.owner || piece.scale < .05 || piece.lift > .125) continue;
    const dx = x - piece.x;
    const dz = z - piece.z;
    const proximity = (dx * dx + dz * dz) / .145;
    if (proximity >= 1) continue;
    const top = piece.y + piece.scale * (piece.owner === "meat" ? .090 : .067);
    height = Math.max(height, top + .011 - .19 * proximity);
  }
  return height;
}

export function SauceStripe({ id, active, lane, pieces, revision, reduced }) {
  const stripe = useMemo(() => createStripe(id), [id]);
  const mesh = useRef(null);
  const motion = useRef({ reveal: 0, lane });
  const last = useRef({});
  useEffect(() => {
    const tween = gsap.to(motion.current, {
      reveal: active ? 1 : 0,
      lane,
      duration: reduced ? 0 : .46,
      ease: "power2.out",
    });
    return () => tween.kill();
  }, [active, lane, reduced]);

  useEffect(() => () => {
    stripe.geometry.dispose();
    stripe.material.dispose();
  }, [stripe]);

  useFrame(() => {
    const geometry = mesh.current.geometry;
    const { centers, flat } = stripe;
    const { reveal, lane: zOffset } = motion.current;
    geometry.setDrawRange(0, Math.floor(reveal * lengthSegments) * sides * 6);
    if (!reveal) return;
    if (last.current.geometry === geometry && last.current.revision === revision.current
      && last.current.zOffset === zOffset) return;
    last.current = { geometry, revision: revision.current, zOffset };
    const position = geometry.attributes.position;
    // Sample the settled food around the ribbon so the sauce follows its surface.
    const heights = centers.map(({ x, z }) => surfaceHeight(x, z + zOffset, pieces));
    centers.forEach(({ x, z }, ring) => {
      const height = (heights[Math.max(0, ring - 1)] + heights[ring] * 2
        + heights[Math.min(lengthSegments, ring + 1)]) / 4;
      const t = ring / lengthSegments;
      const taper = .06 + .94 * Math.sin(Math.PI * t) ** .35;
      const thickness = taper * (1 + .11 * Math.sin(t * 34));
      for (let side = 0; side < stride; side++) {
        const index = ring * stride + side;
        const source = index * 3;
        position.setXYZ(index, x + (flat[source] - x) * thickness,
          height + flat[source + 1] * thickness * .43, z + zOffset + (flat[source + 2] - z) * thickness);
      }
    });
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return <mesh ref={mesh} geometry={stripe.geometry} material={stripe.material}
    frustumCulled={false} castShadow receiveShadow />;
}
