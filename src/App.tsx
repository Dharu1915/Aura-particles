import { useState, useRef, useEffect, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { useHandTracking } from './useHandTracking';
import { ParticleSystem } from './ParticleSystem';
import { TemplateName } from './particleTemplates';
import { Sparkles, Heart, Sun, Aperture } from 'lucide-react';

const TEMPLATES: TemplateName[] = ['heart', 'flower', 'saturn', 'fireworks'];
const TEMPLATE_COLORS: Record<TemplateName, string> = {
  heart: '#ff2a5f',
  flower: '#ffb300',
  saturn: '#00d4ff',
  fireworks: '#b100ff'
};

const TEMPLATE_ICONS: Record<TemplateName, React.ElementType> = {
  heart: Heart,
  flower: Sun, // closest to flower
  saturn: Aperture,
  fireworks: Sparkles
};

export default function App() {
  const { videoRef, isReady, handData } = useHandTracking();
  const [templateIdx, setTemplateIdx] = useState<number>(0);
  const currentTemplate = TEMPLATES[templateIdx];
  
  // Cooldown for cycling templates with gesture
  const lastClosedRef = useRef(0);

  useEffect(() => {
    if (handData && !handData.isOpen) {
      const now = performance.now();
      // Debounce the gesture (1.5 seconds cooldown)
      if (now - lastClosedRef.current > 1500) {
        setTemplateIdx((prev) => (prev + 1) % TEMPLATES.length);
        lastClosedRef.current = now;
      }
    }
  }, [handData]);

  // Map hand data to visual parameters
  const expansion = useMemo(() => {
    if (!handData) return 0;
    // Map thumb-index distance (approx 0.05 closed to 0.25 open) to 0-1
    return Math.max(0, Math.min(1, (handData.distance - 0.04) / 0.16));
  }, [handData]);

  const rotX = handData ? handData.y : 0;
  const rotY = handData ? handData.x : 0;

  // Let position subtly shift hue
  const color = useMemo(() => {
    const base = new THREE.Color(TEMPLATE_COLORS[currentTemplate]);
    if (handData) {
      // Shift hue slightly based on x position
      const hsl = { h: 0, s: 0, l: 0 };
      base.getHSL(hsl);
      hsl.h += handData.x * 0.1;
      base.setHSL(hsl.h, hsl.s, hsl.l);
    }
    return base;
  }, [currentTemplate, handData]);

  return (
    <div className="w-full h-screen bg-slate-950 overflow-hidden relative font-sans text-slate-100">
      
      {/* 3D Canvas */}
      <div className="absolute inset-0 z-0">
        <Canvas camera={{ position: [0, 0, 30], fov: 45 }}>
          <ambientLight intensity={1} />
          <ParticleSystem
            template={currentTemplate}
            expansion={expansion}
            rotX={rotX}
            rotY={rotY}
            baseColor={color}
          />
          <OrbitControls 
            enablePan={false} 
            enableZoom={false} 
            makeDefault 
          />
        </Canvas>
      </div>

      {/* UI Overlay */}
      <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-6">
        
        {/* Header */}
        <div className="flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white mb-2">Aura Particles</h1>
            <p className="text-slate-400 text-sm max-w-sm">
              Show your hand to the camera. <br/>
              <span className="text-slate-200 font-medium">Pinch & pull</span> to expand. <br/>
              <span className="text-slate-200 font-medium">Make a fist</span> to change shape.
            </p>
          </div>

          {/* Camera Feed */}
          <div className="relative w-32 h-24 bg-black/40 rounded-xl overflow-hidden border border-white/10 backdrop-blur-sm">
            <video 
              ref={videoRef} 
              className="absolute inset-0 w-full h-full object-cover -scale-x-100" // mirror video
              playsInline 
              muted 
            />
            {!isReady && (
              <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-400">
                Loading Camera...
              </div>
            )}
            {isReady && !handData && (
              <div className="absolute bottom-1 left-0 w-full text-center text-[10px] text-yellow-400/80 bg-black/40 py-0.5">
                No Hand Detected
              </div>
            )}
            {handData && (
              <div className="absolute bottom-1 right-1 flex space-x-1">
                <div className={`w-2 h-2 rounded-full ${handData.isOpen ? 'bg-green-500' : 'bg-red-500'}`} />
              </div>
            )}
          </div>
        </div>

        {/* Footer / Templates Navigation */}
        <div className="flex justify-center w-full">
          <div className="bg-white/5 backdrop-blur-md rounded-full p-2 flex space-x-2 border border-white/10 pointer-events-auto shadow-2xl">
            {TEMPLATES.map((t, idx) => {
              const Icon = TEMPLATE_ICONS[t];
              const isActive = idx === templateIdx;
              return (
                <button
                  key={t}
                  onClick={() => setTemplateIdx(idx)}
                  className={`relative px-4 py-2 rounded-full flex items-center space-x-2 transition-all duration-300 ${
                    isActive ? 'bg-white/20 text-white' : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-medium capitalize">{t}</span>
                  {isActive && (
                    <span 
                      className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/30"
                      aria-hidden="true" 
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
}
