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
      {/* Initial Testing Arc (Cyan) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.45, 0.2, 20, 48, testingArc - 0.08]} />
        <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.7} metalness={0.5} roughness={0.25} />
      </mesh>

      {/* Reserved Tranche Arc (Electric Purple) */}
      <mesh rotation={[Math.PI / 2, 0, testingArc]}>
        <torusGeometry args={[1.45, 0.2, 20, 48, reservedArc - 0.08]} />
        <meshStandardMaterial color="#8b5cf6" emissive="#6d28d9" emissiveIntensity={0.6} metalness={0.5} roughness={0.25} />
      </mesh>

      {/* Inner Actual Spent Ring (Emerald) */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[1.0, 0.09, 16, 48, Math.max(0.12, spentRatio * Math.PI * 2)]} />
        <meshStandardMaterial color="#10b981" emissive="#059669" emissiveIntensity={0.85} />
      </mesh>

      {/* Floating Financial Blocks */}
      <mesh position={[-2.35, testingRatio * 0.8 - 0.3, 0]}>
        <boxGeometry args={[0.32, Math.max(0.35, testingRatio * 1.6), 0.32]} />
        <meshStandardMaterial color="#06b6d4" emissive="#0891b2" emissiveIntensity={0.55} />
      </mesh>
      <mesh position={[2.35, reservedRatio * 0.8 - 0.3, 0]}>
        <boxGeometry args={[0.32, Math.max(0.35, reservedRatio * 1.6), 0.32]} />
        <meshStandardMaterial color="#8b5cf6" emissive="#6d28d9" emissiveIntensity={0.55} />
      </mesh>

      <Html position={[0, 0.1, 0]} center>
        <div className="text-center pointer-events-none select-none">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Total Capital</div>
          <div className="text-sm font-display font-bold text-white whitespace-nowrap tabular-nums">
            {formatINR(totalBudget)}
          </div>
          <div className="text-[10px] text-cyan-300 mt-0.5 whitespace-nowrap">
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
    <div className="w-full h-full flex flex-col items-center justify-center p-5 text-center space-y-3">
      <div className="text-xs text-slate-400 uppercase tracking-wider">Capital Allocation</div>
      <div className="text-xl font-display font-bold text-white tabular-nums">{formatINR(totalBudget)}</div>
      <div className="w-full max-w-xs h-4 rounded-full bg-slate-800 overflow-hidden flex">
        <div className="bg-cyan-500 h-full" style={{ width: `${initialPct}%` }} />
        <div className="bg-purple-600 h-full" style={{ width: `${100 - initialPct}%` }} />
      </div>
      <div className="flex justify-between w-full max-w-xs text-[11px] text-slate-300 tabular-nums">
        <span>Testing: {formatINR(initialAmt)}</span>
        <span>Reserved: {formatINR(reservedAmt)}</span>
      </div>
      <div className="text-[11px] text-emerald-400 tabular-nums">Actual Spent: {formatINR(spentBudget)}</div>
    </div>
  );
};

export const BudgetVisualisation3D: React.FC<BudgetVisualisation3DProps> = (props) => {
  return (
    <WebGLGuard fallback={<FallbackBudget2D {...props} />}>
      <Canvas camera={{ position: [0, 2.2, 4.7], fov: 42 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#04060f']} />
        <ambientLight intensity={0.7} />
        <pointLight position={[4, 5, 4]} intensity={1.3} color="#06b6d4" />
        <pointLight position={[-4, -2, 3]} intensity={1.1} color="#8b5cf6" />
        <BudgetRingScene {...props} />
        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </WebGLGuard>
  );
};
