import React from 'react';
import { motion } from 'framer-motion';
import { Atom, BookOpen, Code2, Cpu, GraduationCap, Sigma } from 'lucide-react';

interface IntroNeuralSphereProps {
  visible: boolean;
  receded: boolean;
}

const ORBIT_SYMBOLS = [
  { Icon: BookOpen, label: 'Books', angleDeg: -145, color: 'text-cyan-300', border: 'border-cyan-400/35' },
  { Icon: GraduationCap, label: 'Graduation', angleDeg: -35, color: 'text-indigo-300', border: 'border-indigo-400/35' },
  { Icon: Sigma, label: 'Math', angleDeg: 18, color: 'text-violet-300', border: 'border-violet-400/35' },
  { Icon: Code2, label: 'Code', angleDeg: 158, color: 'text-blue-300', border: 'border-blue-400/35' },
  { Icon: Atom, label: 'Science', angleDeg: -90, color: 'text-sky-300', border: 'border-sky-400/30' },
  { Icon: Cpu, label: 'AI', angleDeg: 90, color: 'text-purple-300', border: 'border-purple-400/30' },
] as const;

const SPHERE_NODES = [
  { cx: 160, cy: 62, r: 3.4, fill: '#38BDF8' },
  { cx: 222, cy: 96, r: 3.2, fill: '#818CF8' },
  { cx: 256, cy: 160, r: 3.6, fill: '#22D3EE' },
  { cx: 224, cy: 224, r: 3.1, fill: '#A78BFA' },
  { cx: 160, cy: 256, r: 3.4, fill: '#60A5FA' },
  { cx: 96, cy: 224, r: 3.2, fill: '#22D3EE' },
  { cx: 64, cy: 160, r: 3.5, fill: '#818CF8' },
  { cx: 98, cy: 96, r: 3.1, fill: '#C084FC' },
  { cx: 160, cy: 112, r: 2.8, fill: '#E0F2FE' },
  { cx: 204, cy: 160, r: 2.9, fill: '#BAE6FD' },
  { cx: 160, cy: 206, r: 2.8, fill: '#DDD6FE' },
  { cx: 116, cy: 160, r: 2.9, fill: '#93C5FD' },
  { cx: 160, cy: 160, r: 5.5, fill: '#E0F2FE' },
];

const SPHERE_EDGES: Array<[number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0],
  [8, 9], [9, 10], [10, 11], [11, 8],
  [0, 8], [1, 8], [1, 9], [2, 9], [3, 9], [3, 10],
  [4, 10], [5, 10], [5, 11], [6, 11], [7, 11], [7, 8],
  [8, 12], [9, 12], [10, 12], [11, 12],
];

export function IntroNeuralSphere({ visible, receded }: IntroNeuralSphereProps) {
  return (
    <motion.div
      aria-hidden="true"
      initial={{ opacity: 0, scale: 0.72 }}
      animate={{
        opacity: visible ? (receded ? 0.34 : 1) : 0,
        scale: visible ? (receded ? 1.24 : 1) : 0.72,
      }}
      transition={{ duration: receded ? 1.05 : 1.1, ease: [0.16, 1, 0.3, 1] }}
      className="relative flex items-center justify-center w-[280px] h-[280px] sm:w-[360px] sm:h-[360px] md:w-[420px] md:h-[420px] pointer-events-none select-none"
    >
      {/* Concentric glowing energy pulse waves */}
      {[0, 1].map((idx) => (
        <motion.div
          key={idx}
          animate={{ scale: [0.76, 1.38], opacity: [0.42, 0] }}
          transition={{
            duration: 2.8,
            repeat: Infinity,
            delay: idx * 1.4,
            ease: 'easeOut',
          }}
          className="absolute inset-4 rounded-full border border-cyan-400/35"
        />
      ))}

      {/* Soft atmospheric core glow (lightweight radial gradient, no expensive blur filter) */}
      <div
        className="absolute inset-2 rounded-full opacity-80"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(99,102,241,0.18) 38%, rgba(139,92,246,0) 72%)',
        }}
      />

      {/* Slowly rotating outer holographic ring */}
      <motion.svg
        viewBox="0 0 320 320"
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id="intro-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.95" />
            <stop offset="50%" stopColor="#6366F1" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.32" />
          </linearGradient>
        </defs>
        <circle
          cx="160"
          cy="160"
          r="142"
          fill="none"
          stroke="url(#intro-ring-grad)"
          strokeWidth="1.4"
          strokeDasharray="6 9"
        />
        <circle
          cx="160"
          cy="160"
          r="128"
          fill="none"
          stroke="rgba(129, 140, 248, 0.32)"
          strokeWidth="1"
        />
      </motion.svg>

      {/* Counter-rotating inner holographic neural sphere */}
      <motion.svg
        viewBox="0 0 320 320"
        animate={{ rotate: -360 }}
        transition={{ duration: 38, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-3 sm:inset-5 w-[calc(100%-1.5rem)] sm:w-[calc(100%-2.5rem)] h-[calc(100%-1.5rem)] sm:h-[calc(100%-2.5rem)]"
      >
        <defs>
          <radialGradient id="intro-sphere-fill" cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.3" />
            <stop offset="55%" stopColor="#4F46E5" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#030712" stopOpacity="0" />
          </radialGradient>
        </defs>

        <circle cx="160" cy="160" r="102" fill="url(#intro-sphere-fill)" />

        {/* Orbital meridians conveying 3D depth */}
        <ellipse
          cx="160"
          cy="160"
          rx="102"
          ry="44"
          fill="none"
          stroke="rgba(56, 189, 248, 0.52)"
          strokeWidth="1.2"
        />
        <ellipse
          cx="160"
          cy="160"
          rx="44"
          ry="102"
          fill="none"
          stroke="rgba(129, 140, 248, 0.48)"
          strokeWidth="1.2"
        />
        <ellipse
          cx="160"
          cy="160"
          rx="102"
          ry="74"
          transform="rotate(34 160 160)"
          fill="none"
          stroke="rgba(167, 139, 250, 0.36)"
          strokeWidth="1.05"
        />

        {/* Synaptic connections */}
        {SPHERE_EDGES.map(([from, to], idx) => {
          const a = SPHERE_NODES[from];
          const b = SPHERE_NODES[to];
          return (
            <motion.line
              key={`${from}-${to}`}
              x1={a.cx}
              y1={a.cy}
              x2={b.cx}
              y2={b.cy}
              stroke="rgba(125, 211, 252, 0.58)"
              strokeWidth="1.15"
              animate={{ opacity: [0.32, 0.92, 0.32] }}
              transition={{
                duration: 2.0,
                repeat: Infinity,
                delay: (idx % 6) * 0.22,
                ease: 'easeInOut',
              }}
            />
          );
        })}

        {/* Neural nodes */}
        {SPHERE_NODES.map((node, idx) => (
          <motion.circle
            key={idx}
            cx={node.cx}
            cy={node.cy}
            r={node.r}
            fill={node.fill}
            animate={
              idx === SPHERE_NODES.length - 1
                ? { r: [5.2, 7.6, 5.2], opacity: [0.85, 1, 0.85] }
                : { opacity: [0.65, 1, 0.65] }
            }
            transition={{
              duration: idx === SPHERE_NODES.length - 1 ? 1.6 : 1.9,
              repeat: Infinity,
              delay: (idx % 5) * 0.2,
              ease: 'easeInOut',
            }}
          />
        ))}
      </motion.svg>

      {/* Orbiting floating educational symbols */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
        className="absolute inset-0"
      >
        {ORBIT_SYMBOLS.map(({ Icon, label, angleDeg, color, border }, idx) => {
          const rad = (angleDeg * Math.PI) / 180;
          const xPct = 50 + Math.cos(rad) * 46;
          const yPct = 50 + Math.sin(rad) * 46;
          return (
            <motion.div
              key={label}
              initial={{ opacity: 0, scale: 0.6 }}
              animate={{
                opacity: visible && !receded ? 1 : visible ? 0.42 : 0,
                scale: visible && !receded ? 1 : 0.84,
              }}
              transition={{ duration: 0.45, delay: 0.06 * idx, ease: [0.16, 1, 0.3, 1] }}
              style={{
                left: `${xPct}%`,
                top: `${yPct}%`,
                transform: 'translate(-50%, -50%)',
              }}
              className="absolute"
            >
              {/* Counter-rotate icons so glyphs stay upright */}
              <motion.div
                animate={{ rotate: -360 }}
                transition={{ duration: 34, repeat: Infinity, ease: 'linear' }}
                className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-[#0A1838]/92 border ${border} flex items-center justify-center shadow-[0_0_26px_rgba(56,189,248,0.32)]`}
              >
                <Icon className={`w-4 h-4 sm:w-5 sm:h-5 ${color}`} strokeWidth={1.9} />
              </motion.div>
            </motion.div>
          );
        })}
      </motion.div>
    </motion.div>
  );
}
