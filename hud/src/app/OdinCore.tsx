"use client";

import { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Sphere, Icosahedron, MeshDistortMaterial, Sparkles } from '@react-three/drei';
import * as THREE from 'three';

// 1. Added isPet to the interface
interface OdinCoreProps {
  isListening: boolean;
  isProcessing: boolean;
  onClick: () => void;
  isPet?: boolean; 
}

// 2. The Core AI Mesh (Your exact flowing distort mesh)
function FlowingCore({ isListening, isProcessing }: { isListening: boolean; isProcessing: boolean }) {
  const groupRef = useRef<THREE.Group>(null);
  
  const innerWeb = useRef<THREE.Mesh>(null);
  const outerWeb = useRef<THREE.Mesh>(null);
  const chaoticWeb = useRef<THREE.Mesh>(null);

  const innerMat = useRef<any>(null);
  const outerMat = useRef<any>(null);
  const chaoticMat = useRef<any>(null);
  const coreGlowMat = useRef<any>(null);

  const currentRotSpeed = useRef(0.5);
  const currentPulseTime = useRef(0);
  const currentPulseSpeed = useRef(3);
  const currentPulseAmp = useRef(0.05);

  useFrame((state, delta) => {
    const targetRotSpeed = isProcessing ? 5.0 : isListening ? 2.0 : 0.5;
    const targetPulseSpeed = isProcessing ? 12 : isListening ? 6 : 3;
    const targetPulseAmp = isProcessing ? 0.15 : isListening ? 0.08 : 0.05;

    currentRotSpeed.current = THREE.MathUtils.lerp(currentRotSpeed.current, targetRotSpeed, delta * 4);
    currentPulseSpeed.current = THREE.MathUtils.lerp(currentPulseSpeed.current, targetPulseSpeed, delta * 4);
    currentPulseAmp.current = THREE.MathUtils.lerp(currentPulseAmp.current, targetPulseAmp, delta * 4);

    currentPulseTime.current += delta * currentPulseSpeed.current;

    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.15 * currentRotSpeed.current;
      const smoothPulse = Math.sin(currentPulseTime.current) * currentPulseAmp.current;
      groupRef.current.scale.setScalar(1.4 + smoothPulse);
    }

    if (innerWeb.current) {
      innerWeb.current.rotation.z -= delta * 0.4 * currentRotSpeed.current;
      innerWeb.current.rotation.x += delta * 0.2 * currentRotSpeed.current;
    }

    if (outerWeb.current) {
      outerWeb.current.rotation.y += delta * 0.3 * currentRotSpeed.current;
      outerWeb.current.rotation.z += delta * 0.15 * currentRotSpeed.current;
    }
    
    if (chaoticWeb.current) {
      chaoticWeb.current.rotation.x -= delta * 0.5 * currentRotSpeed.current;
      chaoticWeb.current.rotation.y -= delta * 0.3 * currentRotSpeed.current;
    }

    if (innerMat.current) {
      innerMat.current.distort = THREE.MathUtils.lerp(innerMat.current.distort, isProcessing ? 0.6 : isListening ? 0.4 : 0.2, delta * 5);
      innerMat.current.speed = THREE.MathUtils.lerp(innerMat.current.speed, isProcessing ? 6 : 2, delta * 5);
      innerMat.current.emissiveIntensity = THREE.MathUtils.lerp(innerMat.current.emissiveIntensity, isProcessing ? 4 : 2, delta * 5);
    }

    if (outerMat.current) {
      outerMat.current.distort = THREE.MathUtils.lerp(outerMat.current.distort, isProcessing ? 0.8 : isListening ? 0.6 : 0.35, delta * 5);
      outerMat.current.speed = THREE.MathUtils.lerp(outerMat.current.speed, isProcessing ? 5 : 1.5, delta * 5);
      outerMat.current.emissiveIntensity = THREE.MathUtils.lerp(outerMat.current.emissiveIntensity, isProcessing ? 3 : 1.5, delta * 5);
    }

    if (chaoticMat.current) {
      chaoticMat.current.distort = THREE.MathUtils.lerp(chaoticMat.current.distort, isProcessing ? 0.7 : 0.25, delta * 5);
      chaoticMat.current.speed = THREE.MathUtils.lerp(chaoticMat.current.speed, isProcessing ? 4 : 1, delta * 5);
      chaoticMat.current.emissiveIntensity = THREE.MathUtils.lerp(chaoticMat.current.emissiveIntensity, isProcessing ? 2 : 1, delta * 5);
    }

    if (coreGlowMat.current) {
        coreGlowMat.current.opacity = THREE.MathUtils.lerp(coreGlowMat.current.opacity, isProcessing ? 0.7 : 0.4, delta * 5);
    }
  });

  const holoProps = {
    wireframe: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  };

  return (
    <group ref={groupRef}>
      <Sphere args={[0.15, 32, 32]}>
        <meshBasicMaterial color="#ffffff" transparent opacity={0.8} blending={THREE.AdditiveBlending} />
      </Sphere>
      <Sphere args={[0.3, 32, 32]}>
        <meshBasicMaterial ref={coreGlowMat} color="#ff0000" transparent opacity={0.4} blending={THREE.AdditiveBlending} />
      </Sphere>

      <Icosahedron args={[0.7, 5]} ref={innerWeb}>
        <MeshDistortMaterial ref={innerMat} color="#ff1111" emissive="#ff0000" emissiveIntensity={2} distort={0.2} speed={2} {...holoProps} opacity={0.35} />
      </Icosahedron>

      <Sphere args={[1.1, 24, 24]} ref={outerWeb}>
        <MeshDistortMaterial ref={outerMat} color="#cc0000" emissive="#ff0000" emissiveIntensity={1.5} distort={0.35} speed={1.5} {...holoProps} opacity={0.25} />
      </Sphere>

      <Sphere args={[1.2, 16, 16]} ref={chaoticWeb} rotation={[Math.PI / 2, 0, 0]}>
        <MeshDistortMaterial ref={chaoticMat} color="#ff0000" emissive="#ff0000" emissiveIntensity={1} distort={0.25} speed={1} {...holoProps} opacity={0.15} />
      </Sphere>
    </group>
  );
}

// 3. The Particles (Your Sparkles)
function AmbientDust({ isListening, isProcessing }: { isListening: boolean; isProcessing: boolean }) {
  const dustRef = useRef<THREE.Group>(null);
  
  useFrame((state, delta) => {
      if (dustRef.current) {
          const speedMultiplier = isProcessing ? 2.5 : isListening ? 1.5 : 0.2;
          dustRef.current.rotation.y += delta * 0.1 * speedMultiplier;
      }
  });

  return (
    <group ref={dustRef}>
        <Sparkles 
            count={600} 
            scale={12} 
            size={2.5} 
            speed={0.5} 
            color="#ff2222" 
            opacity={0.5}
        />
    </group>
  );
}

// 4. The Canvas Wrapper (With the isPet check)
export default function OdinCore({ isListening, isProcessing, onClick, isPet = false }: OdinCoreProps) {
  return (
    <div 
      className="w-full h-full cursor-pointer"
      onClick={onClick}
    >
      <Canvas camera={{ position: [0, 0, 4] }}>
        <ambientLight intensity={2} />
        
        {/* THE FIX: Only render the Sparkles if we are NOT in pet mode */}
        {!isPet && <AmbientDust isListening={isListening} isProcessing={isProcessing} />}
        
        <FlowingCore isListening={isListening} isProcessing={isProcessing} />
      </Canvas>
    </div>
  );
}