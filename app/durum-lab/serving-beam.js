/*
 * DURUM LAB – SERVERINGS-LYSET (Mikkels kode)
 * Hvad: lyskeglen, der "serverer" durummen i det øjeblik, den lægges i kurven. Lavet med en shader.
 */
"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";

const vertexShader = `
  varying vec3 viewNormal;
  varying vec3 toCamera;
  varying float height;
  void main() {
    vec4 point = modelViewMatrix * vec4(position, 1.0);
    viewNormal = normalize(normalMatrix * normal);
    toCamera = -point.xyz;
    height = (position.y + 2.65) / 5.3;
    gl_Position = projectionMatrix * point;
  }
`;

const fragmentShader = `
  uniform float power;
  uniform float reach;
  varying vec3 viewNormal;
  varying vec3 toCamera;
  varying float height;
  void main() {
    float center = pow(abs(dot(normalize(viewNormal), normalize(toCamera))), 1.65);
    float beam = smoothstep(0.0, .12, height) * (1.0 - smoothstep(.91, 1.0, height));
    float sweep = smoothstep(1.0 - reach - .10, 1.0 - reach + .08, height);
    vec3 color = mix(vec3(1.0, .79, .46), vec3(1.0, .98, .87), height);
    gl_FragColor = vec4(color, power * beam * center * sweep);
  }
`;

export function ServingBeam({ confirmed, reduced }) {
  const mesh = useRef(null);
  const light = useRef(null);
  const beam = useRef({ power: 0, reach: 0 });
  const uniforms = useMemo(() => ({ power: { value: 0 }, reach: { value: 0 } }), []);

  useEffect(() => {
    const timeline = gsap.timeline();
    if (confirmed && !reduced) {
      timeline.to(beam.current, { power: .40, reach: 1.1, duration: .48, ease: "power2.inOut" })
        .to(beam.current, { power: .255, duration: .55, ease: "power2.out" });
    } else {
      gsap.set(beam.current, confirmed ? { power: .255, reach: 1.1 } : { power: 0, reach: 0 });
    }
    return () => timeline.kill();
  }, [confirmed, reduced]);

  useFrame(() => {
    const { power, reach } = beam.current;
    mesh.current.visible = power > .001;
    mesh.current.material.uniforms.power.value = power;
    mesh.current.material.uniforms.reach.value = reach;
    light.current.intensity = power * 30;
  });

  return (
    <>
      <mesh ref={mesh} position={[0, 2.16, 0]} visible={false} renderOrder={2}>
        <cylinderGeometry args={[.21, 2.55, 5.3, 80, 1, true]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
          transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <pointLight ref={light} position={[0, 3.75, 0]} color="#ffe9c9" intensity={0} distance={5.5} />
    </>
  );
}
