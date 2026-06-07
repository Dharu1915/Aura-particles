import { useState, useEffect, useRef } from 'react';
import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';

export type HandData = {
  x: number; // centered -1 to 1
  y: number; // centered -1 to 1
  distance: number; // distance between index and thumb (0 to 1)
  isOpen: boolean; // true if all fingers are extended
};

export function useHandTracking() {
  const [isReady, setIsReady] = useState(false);
  const [handData, setHandData] = useState<HandData | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const landmarkerRef = useRef<HandLandmarker | null>(null);

  useEffect(() => {
    let active = true;

    async function initializeHandTracking() {
      const vision = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm'
      );

      if (!active) return;

      const landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath: `https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`,
          delegate: 'GPU',
        },
        runningMode: 'VIDEO',
        numHands: 1,
      });

      if (!active) return;
      landmarkerRef.current = landmarker;
      setIsReady(true);
    }

    initializeHandTracking();

    return () => {
      active = false;
      if (landmarkerRef.current) {
        landmarkerRef.current.close();
      }
    };
  }, []);

  useEffect(() => {
    if (!isReady || !videoRef.current) return;

    let requestAnimationFrameId: number;
    let lastVideoTime = -1;

    async function processVideo() {
      const video = videoRef.current;
      if (!video || !landmarkerRef.current || video.readyState !== 4) {
        requestAnimationFrameId = requestAnimationFrame(processVideo);
        return;
      }

      if (video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime;
        
        try {
          const results = landmarkerRef.current.detectForVideo(video, performance.now());
          if (results.landmarks && results.landmarks.length > 0) {
            const hand = results.landmarks[0];
            
            // Calculate center of hand (average of wrist [0] and middle finger mcp [9])
            const centerX = (hand[0].x + hand[9].x) / 2;
            const centerY = (hand[0].y + hand[9].y) / 2;
            
            // Normalize to -1 to 1 (mirror x since camera is mirrored)
            const nx = (0.5 - centerX) * 2;
            const ny = (0.5 - centerY) * 2;

            // Calculate distance between thumb tip [4] and index tip [8]
            const thumb = hand[4];
            const index = hand[8];
            const dx = thumb.x - index.x;
            const dy = thumb.y - index.y;
            const dz = thumb.z - index.z;
            const distance = Math.sqrt(dx * dx + dy * dy + dz * dz);
            
            // Check if open (all fingertips are above their middle joints)
            const isOpen = 
              hand[8].y < hand[6].y && 
              hand[12].y < hand[10].y && 
              hand[16].y < hand[14].y && 
              hand[20].y < hand[18].y;

            setHandData({ x: nx, y: ny, distance, isOpen });
          } else {
            setHandData(null);
          }
        } catch (e) {
          console.error("Error detecting hand", e);
        }
      }

      requestAnimationFrameId = requestAnimationFrame(processVideo);
    }

    // Request camera
    navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          processVideo();
        }
      })
      .catch((err) => {
        console.error("Error accessing camera:", err);
      });

    return () => {
      cancelAnimationFrame(requestAnimationFrameId);
      if (videoRef.current && videoRef.current.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [isReady]);

  return { videoRef, isReady, handData };
}
