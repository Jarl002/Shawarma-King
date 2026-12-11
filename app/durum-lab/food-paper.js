/*
 * DURUM LAB – PAPIRET OM DURUMMEN (Mikkels kode)
 * Hvad: madpapiret, der foldes om durummen, når den er lagt i kurven.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";
import { randomSeed } from "./food";
import { rollSection } from "./tortilla-roll";

const lengthSegments = 24;
const wrapSegments = 96;
const paperEnd = -1.66;
const paperColor = "#e4dfd1";

function foldedEdge(angle) {
  const { y, z } = rollSection(paperEnd + .06, angle, .110);
  return {
    x: paperEnd + .016 * Math.cos(angle * 2) + .008 * Math.sin(angle),
    y: y + .174 * Math.cos(angle) - .01,
    z,
  };
}

function createFold() {
  const geometry = new THREE.RingGeometry(0, 1, wrapSegments, 9);
  const points = geometry.attributes.position;
  const colors = new Float32Array(points.count * 3);
  const base = new THREE.Color(paperColor);
  const crease = new THREE.Color("#b1a696");
  const color = new THREE.Color();
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i);
    const v = points.getY(i);
    const distance = Math.hypot(u, v);
    const edge = foldedEdge(Math.atan2(v, u));
    const seam = Math.exp(-Math.abs(u + .31 * v + .12) * 24);
    const raised = seam * (1 - distance) * .026;
    points.setXYZ(i, edge.x + .010 * (1 - distance) - raised,
      .48 + (edge.y - .48) * distance, edge.z * distance);
    color.copy(base).lerp(crease, .05 + seam * .17 * (1 - distance)).toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createPaper() {
  const geometry = new THREE.PlaneGeometry(1, 1, lengthSegments, wrapSegments);
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(position.count * 3);
  const random = randomSeed(480);
  const shade = new THREE.Color();
  const base = new THREE.Color(paperColor);
  const crease = new THREE.Color("#9e9381");
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const angle = (v - .1) * Math.PI * 2.13;
    const lip = .09 * Math.cos(angle + .6) + .042 * Math.sin(angle * 3);
    const x = paperEnd + u * (1.98 + lip);
    const wrinkle = Math.sin(angle * 12 + u * 22) * .010 * (1 - u)
      + Math.cos(angle * 5 - u * 21) * .006;
    const wrap = rollSection(Math.max(x + .06, -1.10), angle, .087 + wrinkle + v ** 9 * .023);
    const edge = foldedEdge(angle);
    const foldBlend = THREE.MathUtils.smoothstep(u, 0, .13);
    position.setXYZ(i, THREE.MathUtils.lerp(edge.x, x, foldBlend),
      THREE.MathUtils.lerp(edge.y, wrap.y, foldBlend),
      THREE.MathUtils.lerp(edge.z, wrap.z, foldBlend));
    shade.copy(base).lerp(crease, .04 + random() * .035 + Math.max(0, -wrinkle) * 7)
      .toArray(colors, i * 3);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function FoodPaper({ confirmed, reduced }) {
  const geometry = useMemo(() => createPaper(), []);
  const foldGeometry = useMemo(() => createFold(), []);
  const paper = useRef(null);
  const fold = useRef(null);
  const restingPaper = useMemo(() => geometry.attributes.position.array.slice(), [geometry]);
  const lastReveal = useRef(-1);
  const motion = useRef({ reveal: 0 });
  useEffect(() => {
    const tween = gsap.to(motion.current, {
      reveal: confirmed ? 1 : 0,
      duration: !confirmed ? 0 : reduced ? .82 : 1.06,
      delay: confirmed && !reduced ? .36 : .06,
      ease: "power1.inOut",
    });
    return () => tween.kill();
  }, [confirmed, reduced]);
  useEffect(() => () => {
    geometry.dispose();
    foldGeometry.dispose();
  }, [geometry, foldGeometry]);
  useFrame(() => {
    const { reveal } = motion.current;
    if (reveal === lastReveal.current) return;
    lastReveal.current = reveal;
    const paperGeometry = paper.current.geometry;
    const position = paperGeometry.attributes.position;
    const uv = paperGeometry.attributes.uv;
    for (let i = 0; i < position.count; i++) {
      const along = uv.getX(i);
      const around = uv.getY(i);
      const leadingEdge = THREE.MathUtils.smoothstep(around, reveal - .42, reveal + .015);
      const open = leadingEdge * (1 - THREE.MathUtils.smoothstep(reveal, .73, 1));
      const swing = -open * (reduced ? .24 : .54) * (.45 + along * .55);
      const y = restingPaper[i * 3 + 1] - .49;
      const z = restingPaper[i * 3 + 2];
      const radius = 1 + open * (reduced ? .14 : .45);
      position.setXYZ(i, restingPaper[i * 3] - open * (.12 + along * .19),
        .49 + (y * Math.cos(swing) - z * Math.sin(swing)) * radius,
        (z * Math.cos(swing) + y * Math.sin(swing)) * radius);
    }
    position.needsUpdate = true;
    paperGeometry.computeVertexNormals();
    paperGeometry.setDrawRange(0, Math.ceil(reveal * wrapSegments) * lengthSegments * 6);
    paper.current.visible = reveal > 0;
    paper.current.castShadow = reveal > .98;
    const tuck = THREE.MathUtils.smoothstep(reveal, .70, 1);
    fold.current.visible = tuck > 0;
    fold.current.position.z = (1 - tuck) * -.05;
    fold.current.scale.z = Math.max(.001, tuck);
  });
  return (
    <>
      <mesh ref={paper} geometry={geometry} visible={false} receiveShadow frustumCulled={false}>
        <meshStandardMaterial side={THREE.DoubleSide} vertexColors roughness={.96} />
      </mesh>
      <mesh ref={fold} geometry={foldGeometry} visible={false} castShadow receiveShadow>
        <meshStandardMaterial side={THREE.DoubleSide} vertexColors roughness={.96} />
      </mesh>
    </>
  );
}
