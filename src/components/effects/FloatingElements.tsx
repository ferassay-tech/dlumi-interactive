import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';

interface FloatingElementsProps {
  reducedMotion: boolean;
  isMobile: boolean;
  moodAccent?: string;
}

/**
 * Dreamy atmospheric frosted-glass spheres & luminous back halo ring
 * carefully placed BEHIND and around Lumi so nothing ever cuts across her face!
 */
export const FloatingElements: React.FC<FloatingElementsProps> = ({
  reducedMotion,
  isMobile,
  moodAccent = '#5BA9E8',
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  const glassMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 0.14,
        metalness: 0.0,
        transmission: 0.65,
        thickness: 0.35,
        ior: 1.36,
        transparent: true,
        opacity: 0.56,
        envMapIntensity: 1.0,
      }),
    []
  );

  const pearlMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#BFE2FA',
        roughness: 0.24,
        metalness: 0.04,
        clearcoat: 0.8,
        clearcoatRoughness: 0.18,
      }),
    []
  );

  const ringMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#FFFFFF',
        roughness: 0.28,
        metalness: 0.05,
        transparent: true,
        opacity: 0.44,
        clearcoat: 0.65,
      }),
    []
  );

  useFrame((state, rawDelta) => {
    if (reducedMotion) return;
    const dt = Math.min(rawDelta, 0.05);
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.12) * 0.05;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += dt * 0.06;
    }
  });

  const floatSpeed = reducedMotion ? 0 : 1.0;

  return (
    <group ref={groupRef} position={[0, 0.15, 0]}>
      {/* Soft luminous pedestal halo ring placed cleanly behind Lumi's silhouette */}
      <mesh ref={ringRef} position={[0, 0.92, -1.85]} rotation={[0.18, 0.08, 0]}>
        <torusGeometry args={[1.65, 0.028, 16, 80]} />
        <primitive object={ringMat} attach="material" />
      </mesh>

      {/* Glass sphere upper-right (framing outside ears) */}
      <Float speed={floatSpeed * 1.1} rotationIntensity={0.15} floatIntensity={0.45}>
        <mesh position={[1.85, 1.72, -1.45]} material={glassMat}>
          <sphereGeometry args={[0.28, 28, 22]} />
        </mesh>
      </Float>

      {/* Soft sky pearl orb lower-left */}
      <Float speed={floatSpeed * 0.9} rotationIntensity={0.12} floatIntensity={0.38}>
        <mesh position={[-1.58, 0.42, -1.1]} material={pearlMat}>
          <sphereGeometry args={[0.20, 26, 20]} />
        </mesh>
      </Float>

      {/* Tiny bubble upper-left */}
      <Float speed={floatSpeed * 1.3} rotationIntensity={0.1} floatIntensity={0.55}>
        <mesh position={[-1.45, 1.98, -1.7]} material={glassMat}>
          <sphereGeometry args={[0.14, 22, 18]} />
        </mesh>
      </Float>

      {/* Small pastel blue orb lower-right */}
      <Float speed={floatSpeed * 1.2} rotationIntensity={0.12} floatIntensity={0.36}>
        <mesh position={[1.48, 0.22, -0.75]} material={pearlMat}>
          <sphereGeometry args={[0.12, 22, 18]} />
        </mesh>
      </Float>

      {!reducedMotion && (
        <Sparkles
          count={isMobile ? 20 : 38}
          scale={[5.0, 3.6, 2.8]}
          position={[0, 1.15, -0.85]}
          size={2.4}
          speed={0.26}
          opacity={0.48}
          color={moodAccent}
        />
      )}
    </group>
  );
};
