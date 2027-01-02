import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { formatINR } from '../../api';
import { WebGLGuard } from './WebGLGuard';

interface BudgetVisualisation3DProps {
  totalBudget: number;
  initialPct: number;
  spentBudget: number;
}

const BudgetRingScene: React.FC<BudgetVisualisation3DProps> = ({
  totalBudget,
  initialPct,
  spentBudget,
}) => {
  const groupRef = useRef<THREE.Group>(null);
  const testingRatio = Math.max(0.1, Math.min(0.85, initialPct / 100));
  const reservedRatio = 1 - testingRatio;
  const spentRatio = Math.min(1, spentBudget / Math.max(1, totalBudget));

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = Math.sin(t * 0.35) * 0.22;
      groupRef.current.rotation.x = 0.42 + Math.cos(t * 0.25) * 0.04;
    }
  });

  const testingArc = testingRatio * Math.PI * 2;
  const reservedArc = reservedRatio * Math.PI * 2;

  return (
    <group ref={groupRef}>
      {/* Initial Testing Arc (Teal) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.2, 20, 48, testingArc - 0.08]} />
        <meshStandardMaterial color="#3E7B64" emissive="#3E7B64" emissiveIntensity={0.45} metalness={0.4} roughness={0.3} />
      </mesh>

      {/* Reserved Tranche Arc (Warm Gold) */}
      <mesh rotation={[Math.PI / 2, 0, testingArc]}>
        <torusGeometry args={[1.45, 0.2, 20, 48, reservedArc - 0.08]} />
        <meshStandardMaterial color="#C98A2B" emissive="#A8701E" emissiveIntensity={0.25} metalness={0.4} roughness={0.35} />
      </mesh>

      {/* Inner Actual Spent Ring (Coral) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.09, 16, 48, Math.max(0.12, spentRatio * Math.PI * 2)]} />
        <meshStandardMaterial color="#C45D3E" emissive="#9F3E22" emissiveIntensity={0.5} />
      </mesh>

      {/* Floating Financial Blocks */}
      <mesh position={[-2.35, testingRatio * 0.8 - 0.3, 0]}>
        <boxGeometry args={[0.32, Math.max(0.35, testingRatio * 1.6), 0.32]} />
        <meshStandardMaterial color="#3E7B64" emissive="#1E4D3B" emissiveIntensity={0.4} />
      </mesh>
      <mesh position={[2.35, reservedRatio * 0.8 - 0.3, 0]}>
        <boxGeometry args={[0.32, Math.max(0.35, reservedRatio * 1.6), 0.32]} />
        <meshStandardMaterial color="#C98A2B" emissive="#A8701E" emissiveIntensity={0.35} />
      </mesh>

      <Html position={[0, 0.1, 0]} center zIndexRange={[10, 0]}>
        <div className="text-center pointer-events-none select-none">
          <div className="text-[10px] uppercase tracking-wider text-[#B4BAB3]">Total Capital</div>
          <div className="text-sm font-display font-bold text-white whitespace-nowrap tabular-nums">
            {formatINR(totalBudget)}
          </div>
          <div className="text-[10px] text-[#C98A2B] mt-0.5 whitespace-nowrap">
            {initialPct.toFixed(0)}% Testing • {(100 - initialPct).toFixed(0)}% Reserved
          </div>
        </div>
      </Html>
    </group>
  );
};

const FallbackBudget2D: React.FC<BudgetVisualisation3DProps> = ({
  totalBudget,
  initialPct,
  spentBudget,
}) => {
  const initialAmt = totalBudget * (initialPct / 100);
  const reservedAmt = totalBudget - initialAmt;
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center space-y-3 bg-[#1C2420]">
      <div className="text-xs text-[#B4BAB3] uppercase tracking-wider">Capital Allocation</div>
      <div className="text-xl font-display font-bold text-white tabular-nums">{formatINR(totalBudget)}</div>
      <div className="w-full max-w-xs h-4 rounded-full bg-[#28332E] overflow-hidden flex">
        <div className="bg-[#3E7B64] h-full" style={{ width: `${initialPct}%` }} />
        <div className="bg-[#C98A2B] h-full" style={{ width: `${100 - initialPct}%` }} />
      </div>
      <div className="flex justify-between w-full max-w-xs text-[11px] text-[#CBD5E1] tabular-nums">
        <span>Testing: {formatINR(initialAmt)}</span>
        <span>Reserved: {formatINR(reservedAmt)}</span>
      </div>
      <div className="text-[11px] text-[#C98A2B] tabular-nums">Actual Spent: {formatINR(spentBudget)}</div>
    </div>
  );
};

export const BudgetVisualisation3D: React.FC<BudgetVisualisation3DProps> = (props) => {
  return (
    <WebGLGuard fallback={<FallbackBudget2D {...props} />}>
      <Canvas camera={{ position: [0, 2.2, 4.7], fov: 42 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#1C2420']} />
        <ambientLight intensity={0.85} />
        <pointLight position={[4, 5, 4]} intensity={1.3} color="#3E7B64" />
        <pointLight position={[-4, -2, 3]} intensity={1.0} color="#C98A2B" />
        <BudgetRingScene {...props} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </WebGLGuard>
  );
};
