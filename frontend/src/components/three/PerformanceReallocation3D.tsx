import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { CreatorRecommendation, PerformanceLog, ReallocationProposal } from '../../types';
import { formatCompact, formatINR } from '../../api';
import { WebGLGuard } from './WebGLGuard';

interface PerformanceReallocation3DProps {
  recommendations: CreatorRecommendation[];
  performanceLogs: PerformanceLog[];
  latestProposal: ReallocationProposal | null;
}

const CreatorBar3D: React.FC<{
  x: number;
  label: string;
  height: number;
  color: string;
  sublabel: string;
}> = ({ x, label, height, color, sublabel }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const clampedH = Math.max(0.35, Math.min(2.6, height));

  useFrame(() => {
    if (meshRef.current) {
      meshRef.current.scale.y = THREE.MathUtils.lerp(meshRef.current.scale.y, clampedH, 0.08);
      meshRef.current.position.y = meshRef.current.scale.y / 2 - 1.0;
    }
  });

  return (
    <group position={[x, 0, 0]}>
      <mesh ref={meshRef} position={[0, clampedH / 2 - 1.0, 0]}>
        <boxGeometry args={[0.55, 1, 0.55]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.45} metalness={0.4} roughness={0.3} />
      </mesh>
      <Html position={[0, -1.35, 0]} center zIndexRange={[10, 0]}>
        <div className="text-center whitespace-nowrap pointer-events-none">
          <div className="text-[10px] font-semibold text-white">{label}</div>
          <div className="text-[9px] text-[#C98A2B]">{sublabel}</div>
        </div>
      </Html>
    </group>
  );
};

const FallbackPerf2D: React.FC<PerformanceReallocation3DProps> = ({
  recommendations,
  performanceLogs,
  latestProposal,
}) => {
  const items = recommendations.filter((r) => r.allocation_tier !== 'rejected').slice(0, 5);
  return (
    <div className="w-full h-full flex items-end justify-around p-6 gap-3">
      {items.map((r) => {
        const log = performanceLogs.find((l) => l.creator_id === r.creator_id);
        const prop = latestProposal?.proposed_allocations.find((p) => p.creator_id === r.creator_id);
        return (
          <div key={r.creator_id} className="flex-1 flex flex-col items-center gap-2">
            <div className="text-[10px] text-cyan-300">
              {prop ? formatINR(prop.recommended_reserved_inr) : log ? `${formatCompact(log.actual_views)} views` : 'Testing'}
            </div>
            <div
              className={`w-10 rounded-t-lg ${log ? 'bg-[#3E7B64]' : 'bg-[#5C645E]'}`}
              style={{ height: `${Math.min(150, Math.max(30, r.decision_score * 1.4))}px` }}
            />
            <div className="text-[11px] font-semibold text-white">
              {r.display_name.length > 14 ? `${r.display_name.slice(0, 13)}…` : r.display_name}
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const PerformanceReallocation3D: React.FC<PerformanceReallocation3DProps> = ({
  recommendations,
  performanceLogs,
  latestProposal,
}) => {
  const items = recommendations.filter((r) => r.allocation_tier !== 'rejected').slice(0, 5);
  const spacing = 1.45;
  const startX = -((items.length - 1) * spacing) / 2;

  return (
    <WebGLGuard
      fallback={
        <FallbackPerf2D
          recommendations={recommendations}
          performanceLogs={performanceLogs}
          latestProposal={latestProposal}
        />
      }
    >
      <Canvas camera={{ position: [0, 1.2, 6.2], fov: 42 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#1C2420']} />
        <ambientLight intensity={0.8} />
        <pointLight position={[4, 5, 5]} intensity={1.2} color="#3E7B64" />
        <pointLight position={[-4, 3, 4]} intensity={1.0} color="#C98A2B" />

        <gridHelper args={[9, 12, '#3A4741', '#28332E']} position={[0, -1.0, 0]} />

        {items.map((r, idx) => {
          const log = performanceLogs.find((l) => l.creator_id === r.creator_id);
          const prop = latestProposal?.proposed_allocations.find((p) => p.creator_id === r.creator_id);
          const score = prop ? prop.adjusted_score : r.decision_score;
          const height = (score / 100) * 2.4;

          let color = '#8C948D';
          let sublabel = `Score ${r.decision_score}`;
          if (prop) {
            color = prop.adjusted_score >= prop.previous_score ? '#3E7B64' : '#C45D3E';
            sublabel = formatINR(prop.recommended_reserved_inr);
          } else if (log) {
            color = log.prediction_error_pct >= 0 ? '#3E7B64' : '#C98A2B';
            sublabel = `${formatCompact(log.actual_views)} (${log.prediction_error_pct >= 0 ? '+' : ''}${log.prediction_error_pct}%)`;
          }

          return (
            <CreatorBar3D
              key={r.creator_id}
              x={startX + idx * spacing}
              label={r.display_name.length > 14 ? `${r.display_name.slice(0, 13)}…` : r.display_name}
              height={height}
              color={color}
              sublabel={sublabel}
            />
          );
        })}

        <OrbitControls enableZoom={false} enablePan={false} />
      </Canvas>
    </WebGLGuard>
  );
};
