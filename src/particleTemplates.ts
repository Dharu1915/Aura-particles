import * as THREE from 'three';

export type TemplateName = 'heart' | 'flower' | 'saturn' | 'fireworks';

interface Position {
  x: number;
  y: number;
  z: number;
}

export function generateParticles(template: TemplateName, count: number): Float32Array {
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i++) {
    let p: Position = { x: 0, y: 0, z: 0 };
    
    switch (template) {
      case 'heart':
        p = generateHeart(i, count);
        break;
      case 'flower':
        p = generateFlower(i, count);
        break;
      case 'saturn':
        p = generateSaturn(i, count);
        break;
      case 'fireworks':
        p = generateFireworks(i, count);
        break;
    }

    positions[i * 3 + 0] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
  }

  return positions;
}

function generateHeart(i: number, count: number): Position {
  const t = Math.random() * Math.PI * 2;
  const scale = 0.4;
  
  // Base heart shape
  let x = 16 * Math.pow(Math.sin(t), 3);
  let y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
  let z = (Math.random() - 0.5) * 5;

  // Scatter
  const spread = Math.random() * 2;
  x += (Math.random() - 0.5) * spread;
  y += (Math.random() - 0.5) * spread;

  // Add some volume filling
  if (Math.random() > 0.5) {
     const innerScale = Math.random();
     x *= innerScale;
     y *= innerScale;
     z *= innerScale;
  }

  return { x: x * scale, y: y * scale, z };
}

function generateFlower(i: number, count: number): Position {
  // Rose curve mapping
  const t = Math.random() * Math.PI * 2;
  const k = 5; // 5 petals
  const radius = 5 * Math.cos(k * t);
  
  let x = radius * Math.cos(t);
  let y = radius * Math.sin(t);
  let z = (Math.random() - 0.5) * 1.5;

  const scale = 1.5;
  
  // Inner core
  if (Math.random() < 0.2) {
    const r = Math.random() * 2;
    const a = Math.random() * Math.PI * 2;
    let cx = r * Math.cos(a);
    let cy = r * Math.sin(a);
    let cz = (Math.random() - 0.5) * 2;
    return { x: cx, y: cy, z: cz };
  }

  // Scatter petals
  const spread = Math.random() * 0.5;
  return { 
    x: (x + (Math.random()-0.5)*spread) * scale, 
    y: (y + (Math.random()-0.5)*spread) * scale, 
    z 
  };
}

function generateSaturn(i: number, count: number): Position {
  const isRing = Math.random() > 0.3;
  if (isRing) {
    // Ring
    const angle = Math.random() * Math.PI * 2;
    const innerRadius = 5;
    const outerRadius = 10;
    const radius = innerRadius + Math.random() * (outerRadius - innerRadius);
    
    // Tilt the ring
    const rx = radius * Math.cos(angle);
    const rz = radius * Math.sin(angle);
    const ry = (Math.random() - 0.5) * 0.2; // very thin ring
    
    // rotate ring around X
    const tilt = 0.5;
    const y = rx * Math.sin(tilt) + ry * Math.cos(tilt);
    const x = rx * Math.cos(tilt) - ry * Math.sin(tilt);

    return { x, y, z: rz };
  } else {
    // Sphere
    const u = Math.random();
    const v = Math.random();
    const theta = 2 * Math.PI * u;
    const phi = Math.acos(2 * v - 1);
    const radius = 3 * Math.cbrt(Math.random()); // volume filled sphere

    return {
      x: radius * Math.sin(phi) * Math.cos(theta),
      y: radius * Math.sin(phi) * Math.sin(theta),
      z: radius * Math.cos(phi)
    };
  }
}

function generateFireworks(i: number, count: number): Position {
  // Starburst
  const numBursts = 8;
  const burst = Math.floor(Math.random() * numBursts);
  
  const u = Math.random();
  const v = Math.random();
  const theta = 2 * Math.PI * u;
  const phi = Math.acos(2 * v - 1);
  const maxRadius = 10;
  
  // Concentric shells or rays
  let radius = maxRadius * Math.random();
  if (Math.random() > 0.8) {
    radius = maxRadius; // outer shell
  }

  const offset = (burst * 2);
  let x = radius * Math.sin(phi) * Math.cos(theta);
  let y = radius * Math.sin(phi) * Math.sin(theta);
  let z = radius * Math.cos(phi);

  return { x, y, z };
}
