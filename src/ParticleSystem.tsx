import { useRef, useMemo, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { generateParticles, TemplateName } from './particleTemplates';

interface ParticleSystemProps {
  template: TemplateName;
  expansion: number; // 0 to 1
  rotX: number; // mapped from hand Y
  rotY: number; // mapped from hand X
  baseColor: THREE.Color;
}

const PARTICLE_COUNT = 30000;

export function ParticleSystem({ template, expansion, rotX, rotY, baseColor }: ParticleSystemProps) {
  const meshRef = useRef<THREE.Points>(null);
  const materialRef = useRef<THREE.ShaderMaterial>(null);

  const [positions, setPositions] = useState(() => {
    const initial = generateParticles(template, PARTICLE_COUNT);
    return {
      start: initial,
      end: initial,
      transition: 1.0,
    };
  });

  const prevTemplateRef = useRef(template);
  const prevRotRef = useRef({ x: rotX, y: rotY });
  const speedRef = useRef(0);
  const customTimeRef = useRef(0);

  useEffect(() => {
    if (template !== prevTemplateRef.current) {
      prevTemplateRef.current = template;
      setPositions(prev => ({
        start: prev.end, // use previous target as new start
        end: generateParticles(template, PARTICLE_COUNT),
        transition: 0.0,
      }));
    }
  }, [template]);

  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions.start, 3));
    geo.setAttribute('aPositionEnd', new THREE.BufferAttribute(positions.end, 3));
    
    // Random sizes and phases
    const Randoms = new Float32Array(PARTICLE_COUNT * 2);
    for (let i = 0; i < PARTICLE_COUNT; i++) {
        Randoms[i * 2 + 0] = Math.random();
        Randoms[i * 2 + 1] = Math.random();
    }
    geo.setAttribute('aRandom', new THREE.BufferAttribute(Randoms, 2));

    return geo;
  }, [positions]);

  useFrame((state, delta) => {
    // Calculate hand movement speed
    let dx = rotX - prevRotRef.current.x;
    let dy = rotY - prevRotRef.current.y;
    
    // Ignore large jumps (e.g., initial detection boundary crossings)
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      dx = 0;
      dy = 0;
    }
    
    // Smooth gesture velocity
    const instSpeed = Math.min(Math.sqrt(dx * dx + dy * dy) * 15.0, 5.0);
    speedRef.current = THREE.MathUtils.damp(speedRef.current, instSpeed, 3, delta);
    prevRotRef.current = { x: rotX, y: rotY };
    
    // Time progresses faster when dancing/gesturing
    customTimeRef.current += delta * (0.6 + speedRef.current + expansion * 1.5);

    if (materialRef.current) {
      // Advance transition
      if (positions.transition < 1.0) {
        positions.transition = Math.min(1.0, positions.transition + delta * 1.2);
      }
      
      materialRef.current.uniforms.uTime.value = customTimeRef.current;
      // Smooth step the transition for more elegant morphogenesis
      materialRef.current.uniforms.uTransition.value = THREE.MathUtils.smoothstep(positions.transition, 0.0, 1.0);
      
      // Smoothly approach target expansion using damped springs
      materialRef.current.uniforms.uExpansion.value = THREE.MathUtils.damp(
        materialRef.current.uniforms.uExpansion.value,
        expansion,
        6,
        delta
      );

      // Dance intensity scales significantly with hand actions
      materialRef.current.uniforms.uDanceIntensity.value = THREE.MathUtils.damp(
        materialRef.current.uniforms.uDanceIntensity.value,
        expansion * 2.5 + speedRef.current,
        4,
        delta
      );

      materialRef.current.uniforms.uBaseColor.value.lerp(baseColor, delta * 5);
    }
    
    if (meshRef.current) {
      // Smoothly float and rotate the entire cluster based on hand position
      meshRef.current.rotation.x = THREE.MathUtils.damp(meshRef.current.rotation.x, rotX * Math.PI * 0.4, 4, delta);
      meshRef.current.rotation.y = THREE.MathUtils.damp(meshRef.current.rotation.y, rotY * Math.PI * 0.4, 4, delta);
    }
  });

  const vertexShader = `
    uniform float uTime;
    uniform float uTransition;
    uniform float uExpansion;
    uniform float uDanceIntensity;
    
    attribute vec3 aPositionEnd;
    attribute vec2 aRandom;

    varying vec3 vPosition;
    varying float vAlpha;

    // Organic 3D Noise for graceful dancing
    vec3 dance(vec3 p, float t) {
      float s  = sin(p.x * 0.8 + t * 1.1) * cos(p.y * 0.9 - t * 0.8);
      float s2 = sin(p.y * 1.2 - t * 1.3) * cos(p.z * 1.1 + t * 0.9);
      float s3 = sin(p.z * 0.9 + t * 1.2) * cos(p.x * 1.3 - t * 1.1);
      return vec3(s, s2, s3);
    }

    void main() {
      // Morph between templates
      vec3 basePos = mix(position, aPositionEnd, uTransition);
      vec3 pos = basePos;
      
      // Swirl rotation around Y axis as expansion increases
      float swirlAngle = uExpansion * 4.0 * aRandom.x;
      float sa = sin(swirlAngle);
      float ca = cos(swirlAngle);
      mat2 swirlMat = mat2(ca, -sa, sa, ca);
      pos.xz = swirlMat * pos.xz;
      
      // Outward push and expansion
      vec3 dir = normalize(pos + vec3(0.0001));
      pos += dir * (uExpansion * 14.0) * aRandom.y;
      
      // Smooth organic dancing based on gesture intensity
      // Active dance gets stronger with hand movement and pinch expansion
      vec3 danceVec = dance(basePos, uTime * 0.5) * (0.4 + uDanceIntensity * 0.8) * aRandom.y;
      pos += danceVec;

      // Outer particles break away and dissolve more elegantly
      pos += danceVec * length(basePos) * 0.08 * uDanceIntensity;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;
      
      // Point sizes change gracefully
      gl_PointSize = (1.5 + aRandom.x * 4.0) * (30.0 / -mvPosition.z) * (1.0 + uExpansion * 1.2);
      
      vPosition = pos;
      
      // Smooth alpha fade on extremes
      vAlpha = 1.0 - smoothstep(12.0, 25.0, length(pos));
    }
  `;

  const fragmentShader = `
    uniform vec3 uBaseColor;
    uniform float uExpansion;
    varying vec3 vPosition;
    varying float vAlpha;

    void main() {
      // Circular soft point
      vec2 xy = gl_PointCoord.xy - vec2(0.5);
      float ll = length(xy);
      if (ll > 0.5) discard;
      
      float strength = smoothstep(0.5, 0.1, ll);
      
      // Core glowing effect shifting to white near the edges
      float dist = length(vPosition);
      vec3 coreColor = mix(uBaseColor, vec3(1.0, 0.9, 0.95), smoothstep(5.0, 15.0, dist + uExpansion * 4.0));
      
      gl_FragColor = vec4(coreColor * strength, max(0.0, vAlpha) * strength);
    }
  `;

  return (
    <points ref={meshRef} geometry={geometry}>
      <shaderMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          uTime: { value: 0 },
          uTransition: { value: 1.0 },
          uExpansion: { value: 0 },
          uDanceIntensity: { value: 0 },
          uBaseColor: { value: new THREE.Color(baseColor) }
        }}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
      />
    </points>
  );
}
