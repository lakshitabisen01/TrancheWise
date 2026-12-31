import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { Html, Line, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { AgentStatus } from '../../types';
import { WebGLGuard } from './WebGLGuard';

interface AICommandCentre3DProps {
  statuses: Record<string, AgentStatus>;
}

const AGENTS: { key: string; label: string; pos: [number, number, number]; phase: number }[] = [
  { key: 'trend_scout', label: 'Trend Scout', pos: [-2.65, 0.95, 0.4], phase: 0 },
  { key: 'influencer_intel', label: 'Influencer Intel (ML)', pos: [2.65, 0.95, 0.4], phase: 2.1 },
  { key: 'campaign_auditor', label: 'Campaign Auditor', pos: [0, -1.85, 1.0], phase: 4.2 },
];

function statusColor(status: AgentStatus): string {
  if (status === 'analyzing') return '#06b6d4';
  if (status === 'completed') return '#10b981';
  if (status === 'error') return '#f43f5e';
  return '#64748b';
}

const CentralSphere: React.FC<{ anyAnalyzing: boolean }> = ({ anyAnalyzing }) => {
  const meshRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (meshRef.current) {
      meshRef.current.rotation.y = t * 0.25;
      meshRef.current.rotation.x = Math.sin(t * 0.3) * 0.12;
      const scale = anyAnalyzing ? 1 + Math.sin(t * 4) * 0.06 : 1 + Math.sin(t * 1.5) * 0.02;
      meshRef.current.scale.setScalar(scale);
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z = -t * 0.35;
      ring1Ref.current.rotation.x = Math.PI / 2.4;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z = t * 0.28;
      ring2Ref.current.rotation.y = Math.PI / 3.2;
    }
  });

  return (
    <group>
      <mesh ref={meshRef}>
        <icosahedronGeometry args={[0.92, 2]} />
        <meshStandardMaterial
          color="#7c3aed"
          emissive={anyAnalyzing ? '#06b6d4' : '#6d28d9'}
          emissiveIntensity={anyAnalyzing ? 1.15 : 0.65}
          wireframe
        />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.66, 32, 32]} />
        <meshStandardMaterial
          color="#1e1b4b"
          emissive="#4c1d95"
          emissiveIntensity={0.55}
          roughness={0.22}
          metalness={0.85}
        />
      </mesh>
      <mesh ref={ring1Ref}>
        <torusGeometry args={[1.32, 0.022, 16, 64]} />
        <meshStandardMaterial color="#06b6d4" emissive="#06b6d4" emissiveIntensity={0.85} />
      </mesh>
      <mesh ref={ring2Ref}>
        <torusGeometry args={[1.52, 0.014, 16, 64]} />
        <meshStandardMaterial color="#a855f7" emissive="#a855f7" emissiveIntensity={0.65} />
      </mesh>
      <Html position={[0, 1.32, 0]} center>
        <div className="px-2.5 py-1 rounded-full bg-slate-950/90 border border-purple-500/40 text-[10px] font-semibold text-purple-200 whitespace-nowrap shadow-lg">
          Central Decision Engine
        </div>
      </Html>
    </group>
  );
};

const AgentNode: React.FC<{
  label: string;
  pos: [number, number, number];
  phase: number;
  status: AgentStatus;
}> = ({ label, pos, phase, status }) => {
  const ref = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const color = statusColor(status);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ref.current) {
      ref.current.rotation.y = t * 0.6;
      const pulse = status === 'analyzing' ? 1.15 + Math.sin(t * 6) * 0.12 : 1.0;
      ref.current.scale.setScalar(pulse);
    }
    if (pulseRef.current) {
      const speed = status === 'analyzing' ? 1.6 : 0.45;
      const progress = (t * speed + phase) % 1;
      pulseRef.current.position.set(
        pos[0] * (1 - progress),
        pos[1] * (1 - progress),
        pos[2] * (1 - progress)
      );
      pulseRef.current.visible = status === 'analyzing' || status === 'completed';
    }
  });

  return (
    <group>
      <Line
        points={[[0, 0, 0], pos]}
        color={color}
        lineWidth={status === 'analyzing' ? 3 : 1.5}
        transparent
        opacity={status === 'idle' ? 0.35 : 0.85}
      />
      <mesh ref={pulseRef}>
        <sphereGeometry args={[0.075, 12, 12]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.6} />
      </mesh>
      <mesh ref={ref} position={pos}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={status === 'analyzing' ? 1.4 : 0.6}
          roughness={0.2}
          metalness={0.7}
        />
      </mesh>
      <Html position={[pos[0], pos[1] - 0.62, pos[2]]} center>
        <div className="px-2.5 py-1 rounded-lg bg-slate-950/90 border border-white/15 text-[10px] text-center whitespace-nowrap shadow">
          <div className="font-semibold text-white">{label}</div>
          <div className="uppercase tracking-wider text-[9px]" style={{ color }}>
            {status}
          </div>
        </div>
      </Html>
    </group>
  );
};

const FallbackCommand2D: React.FC<{ statuses: Record<string, AgentStatus> }> = ({ statuses }) => (
  <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-gradient-to-b from-[#070b1c] to-[#04060f]">
    <div className="w-20 h-20 rounded-full bg-purple-600/30 border-2 border-cyan-400/60 flex items-center justify-center text-xs font-semibold text-white text-center mb-6 shadow-lg shadow-purple-500/20">
      Decision Engine
    </div>
    <div className="grid grid-cols-3 gap-4 w-full max-w-lg">
      {AGENTS.map((a) => {
        const s = statuses[a.key] || 'idle';
        return (
          <div key={a.key} className="p-3 rounded-xl bg-slate-900/80 border border-white/10 text-center">
            <div className="text-xs font-semibold text-white">{a.label}</div>
            <div className="text-[11px] uppercase mt-1" style={{ color: statusColor(s) }}>
              {s}
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

export const AICommandCentre3D: React.FC<AICommandCentre3DProps> = ({ statuses }) => {
  const anyAnalyzing = Object.values(statuses).some((s) => s === 'analyzing');

  return (
    <WebGLGuard fallback={<FallbackCommand2D statuses={statuses} />}>
      <Canvas camera={{ position: [0, 0.4, 6.2], fov: 45 }} dpr={[1, 1.5]}>
        <color attach="background" args={['#04060f']} />
        <ambientLight intensity={0.65} />
        <pointLight position={[5, 5, 5]} intensity={1.4} color="#a855f7" />
        <pointLight position={[-5, -3, 4]} intensity={1.1} color="#06b6d4" />
        <CentralSphere anyAnalyzing={anyAnalyzing} />
        {AGENTS.map((a) => (
          <AgentNode
            key={a.key}
            label={a.label}
            pos={a.pos}
            phase={a.phase}
            status={statuses[a.key] || 'idle'}
          />
        ))}
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={0.35} />
      </Canvas>
    </WebGLGuard>
  );
};
