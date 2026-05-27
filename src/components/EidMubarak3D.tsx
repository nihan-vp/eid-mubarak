import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { Volume2, VolumeX, Sparkles, Compass, Moon, Orbit, RefreshCw, Edit3, Share2, Check, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// ============================================================================
// TYPINGS & CONSTANTS
// ============================================================================
const EID_QUOTES = [
  "May this blessed day bring peace, harmony, and joy to your heart and home.",
  "Wishing you and your loved ones an abundance of happiness, wellness, and holy prosperity.",
  "May the light of the crescent moon guide you towards infinite blessings and bright success."
];
interface SparkParticle {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  maxAge: number;
}

type ThemePreset = 'royal' | 'mystic' | 'emerald';

interface ThemeConfig {
  bgColor: string;
  glowColor: number;
  lightColor: number;
  emberColor: number;
  gradientClass: string;
}

const THEME_PRESETS: Record<ThemePreset, ThemeConfig> = {
  royal: {
    bgColor: '#05010a',
    glowColor: 0xffcc44,
    lightColor: 0xffeebb,
    emberColor: 0xffaa44,
    gradientClass: 'from-[#06010d] via-[#100325] to-[#04010a]'
  },
  mystic: {
    bgColor: '#050414',
    glowColor: 0x6688ff,
    lightColor: 0xccddee,
    emberColor: 0x44bbff,
    gradientClass: 'from-[#02020a] via-[#08122d] to-[#04010d]'
  },
  emerald: {
    bgColor: '#010805',
    glowColor: 0x11ff88,
    lightColor: 0xccffea,
    emberColor: 0x00ffaa,
    gradientClass: 'from-[#010403] via-[#032314] to-[#010604]'
  }
};

// ============================================================================
// HELPER FUNCTIONS FOR PROCEDURAL GENERATION
// ============================================================================

// Procedurally generate a realistic moon bump & map texture using Canvas
function createProceduralMoonTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const size = 512;
  
  // Albedo Map
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = size;
  mapCanvas.height = size;
  const ctx = mapCanvas.getContext('2d')!;

  // Smooth warm ivory background
  ctx.fillStyle = '#fdf5e2';
  ctx.fillRect(0, 0, size, size);

  // Soft lunar maria (darker volcanic seas)
  const maria = [
    { x: 160, y: 170, r: 90, o: 0.2 },
    { x: 340, y: 220, r: 85, o: 0.18 },
    { x: 230, y: 340, r: 120, o: 0.22 },
    { x: 380, y: 130, r: 50, o: 0.15 },
    { x: 130, y: 350, r: 60, o: 0.12 }
  ];

  maria.forEach((m) => {
    const gradient = ctx.createRadialGradient(m.x, m.y, m.r * 0.1, m.x, m.y, m.r);
    gradient.addColorStop(0, `rgba(180, 150, 115, ${m.o})`);
    gradient.addColorStop(0.5, `rgba(180, 150, 115, ${m.o * 0.6})`);
    gradient.addColorStop(1, 'rgba(180, 150, 115, 0)');
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Random noise and tiny craters
  for (let i = 0; i < 400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 8 + 1.5;
    const depth = Math.random() * 0.12 + 0.03;

    // Shadow crater
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(130, 110, 85, ${depth})`;
    ctx.fill();

    // Side highlights for crater edges
    ctx.beginPath();
    ctx.arc(x - 1, y - 1, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 255, 255, ${depth * 0.8})`;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  const mapTexture = new THREE.CanvasTexture(mapCanvas);
  mapTexture.wrapS = THREE.RepeatWrapping;
  mapTexture.wrapT = THREE.ClampToEdgeWrapping;

  // Bump Map
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  
  // Base grey
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Structural craters on bump map (dark = depression, white = elevation)
  for (let i = 0; i < 300; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = Math.random() * 10 + 2;
    const intensity = Math.random() * 70 + 20;

    const radial = bCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    // Crater floor
    radial.addColorStop(0, `rgb(${128 - intensity}, ${128 - intensity}, ${128 - intensity})`);
    radial.addColorStop(0.75, 'rgb(128, 128, 128)');
    // Crater rim
    radial.addColorStop(0.85, `rgb(${128 + intensity * 0.5}, ${128 + intensity * 0.5}, ${128 + intensity * 0.5})`);
    radial.addColorStop(1, 'rgb(128, 128, 128)');

    bCtx.fillStyle = radial;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
  bumpTexture.wrapS = THREE.RepeatWrapping;
  bumpTexture.wrapT = THREE.ClampToEdgeWrapping;

  return { map: mapTexture, bump: bumpTexture };
}

// Procedurally generate a soft star particle texture to avoid square artifacts
function createStarTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.25, 'rgba(255, 255, 255, 0.85)');
  gradient.addColorStop(0.55, 'rgba(255, 240, 200, 0.25)');
  gradient.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

// Procedurally generate the fake bloom/glow overlay texture
function createGlowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, 'rgba(255, 235, 180, 0.35)');
  gradient.addColorStop(0.3, 'rgba(251, 191, 36, 0.12)');
  gradient.addColorStop(0.6, 'rgba(124, 58, 237, 0.03)');
  gradient.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}


// Procedurally design a highly stylized, high-performance Islamic sky lantern (Fanous)
function createLanternMesh(theme: ThemePreset): THREE.Group {
  const lanternGroup = new THREE.Group();

  const accentColor = theme === 'royal' ? 0xffaa44 : theme === 'mystic' ? 0x44bbff : 0x11ff88;
  const glowColor = theme === 'royal' ? 0xff7700 : theme === 'mystic' ? 0x0044ff : 0x009944;

  // Gold metal parts (base, top dome, loop, tassel)
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd4af37, // Polished gold
    roughness: 0.28,
    metalness: 0.95,
    emissive: 0xff8800,
    emissiveIntensity: 0.08
  });

  // Glowing inner glass core (the emissive light source)
  const glowMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: glowColor,
    emissiveIntensity: 2.2,
    transparent: true,
    opacity: 0.88,
    roughness: 0.1,
    metalness: 0.1
  });

  // 1. Glowing glass center (Hexagonal cylinder)
  const glassGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.45, 6);
  const glassMesh = new THREE.Mesh(glassGeo, glowMat);
  lanternGroup.add(glassMesh);

  // 2. Outer decorative cage frames (Hexagonal outlines)
  const frameGeo = new THREE.CylinderGeometry(0.19, 0.23, 0.46, 6);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0xaa822d,
    roughness: 0.35,
    metalness: 0.9,
    wireframe: true
  });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  lanternGroup.add(frameMesh);

  // 3. Top dome / cap (Points upwards)
  const topGeo = new THREE.ConeGeometry(0.19, 0.18, 6);
  const topMesh = new THREE.Mesh(topGeo, metalMat);
  topMesh.position.y = 0.315;
  lanternGroup.add(topMesh);

  // 4. Bottom base cylinder
  const baseGeo = new THREE.CylinderGeometry(0.23, 0.17, 0.07, 6);
  const baseMesh = new THREE.Mesh(baseGeo, metalMat);
  baseMesh.position.y = -0.26;
  lanternGroup.add(baseMesh);

  // 5. Delicate hanging ring loop at the top
  const ringGeo = new THREE.TorusGeometry(0.06, 0.015, 6, 12);
  const ringMesh = new THREE.Mesh(ringGeo, metalMat);
  ringMesh.position.y = 0.42;
  ringMesh.rotation.y = Math.PI / 2;
  lanternGroup.add(ringMesh);

  // 6. Ornamental tassel ending at the base
  const tasselGeo = new THREE.ConeGeometry(0.03, 0.12, 4);
  const tasselMesh = new THREE.Mesh(tasselGeo, metalMat);
  tasselMesh.position.y = -0.34;
  tasselMesh.rotation.x = Math.PI;
  lanternGroup.add(tasselMesh);

  return lanternGroup;
}


// ============================================================================
// AUDIO SYNTHESIZER ENGINE (Web Audio API)
// ============================================================================
class AmbientSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private synthGainNodes: GainNode[] = [];
  private activeNotes: number[] = [];
  private bellInterval: any = null;
  private chordInterval: any = null;
  public playing: boolean = false;

  // G Major Pentatonic scale for beautiful oriental chime matching
  private scaleChimes = [196.00, 220.00, 246.94, 293.66, 329.63, 392.00, 440.00, 493.88, 587.33, 659.25, 783.99, 880.00]; // G3 to A5
  private chords = [
    [97.99, 146.83, 196.00, 246.94], // G Major Pentatonic Pad (G2, D3, G3, B3)
    [130.81, 196.00, 261.63, 329.63], // C Major Pad (C3, G3, C4, E4)
    [110.00, 164.81, 220.00, 261.63], // A minor 7th Pad (A2, E3, A3, C4)
    [146.83, 220.00, 293.66, 369.99]  // D Major Sus4/9 base (D3, A3, D4, F#4)
  ];
  private currentChordIndex = 0;

  constructor() {}

  init() {
    if (this.ctx) return;
    
    // Create AudioContext safely
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return;

    this.ctx = new AudioContextClass();
    
    // Setup Nodes
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(0.0, this.ctx.currentTime); // fade-in starting
    this.masterGain.connect(this.ctx.destination);

    // Biquad filter: Lowpass filter to ensure soft pad warmth
    this.filterNode = this.ctx.createBiquadFilter();
    this.filterNode.type = 'lowpass';
    this.filterNode.frequency.setValueAtTime(320, this.ctx.currentTime);
    this.filterNode.Q.setValueAtTime(1.2, this.ctx.currentTime);
    this.filterNode.connect(this.masterGain);

    // Feedback Delay Line
    this.delayNode = this.ctx.createDelay(2.0);
    this.delayNode.delayTime.setValueAtTime(0.65, this.ctx.currentTime);
    
    const delayFeedback = this.ctx.createGain();
    delayFeedback.gain.setValueAtTime(0.42, this.ctx.currentTime);

    this.delayNode.connect(delayFeedback);
    delayFeedback.connect(this.delayNode); // loopback
    this.delayNode.connect(this.filterNode); // route to filter
  }

  start() {
    this.init();
    if (!this.ctx || this.playing) return;

    // Resume context if suspended (Browser autoplay safety)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.playing = true;
    
    // Smooth master fade in
    const time = this.ctx.currentTime;
    this.masterGain!.gain.linearRampToValueAtTime(0.16, time + 2.0);

    // Trigger base ambient chord loops
    this.playChordSequence();
    this.chordInterval = setInterval(() => {
      this.playChordSequence();
    }, 12000); // Shift harmony every 12 seconds

    // Trigger crystal bell chimes periodically
    this.bellInterval = setInterval(() => {
      if (Math.random() > 0.3) {
        this.triggerSparkleBell();
      }
    }, 3800);
  }

  stop() {
    if (!this.ctx || !this.playing) return;

    const time = this.ctx.currentTime;
    this.masterGain!.gain.linearRampToValueAtTime(0.0, time + 1.2);

    setTimeout(() => {
      this.stopAllOscillators();
      clearInterval(this.bellInterval);
      clearInterval(this.chordInterval);
      this.playing = false;
    }, 1300);
  }

  private stopAllOscillators() {
    this.oscillators.forEach(osc => {
      try { osc.stop(); } catch(e) {}
    });
    this.oscillators = [];
    this.synthGainNodes = [];
  }

  // Generate a premium ambient pad harmony transition
  private playChordSequence() {
    if (!this.ctx || !this.filterNode) return;

    const time = this.ctx.currentTime;
    const fadeOutDuration = 3.5;
    const fadeInDuration = 4.0;

    // Smoothly fade out active standard oscillators
    this.synthGainNodes.forEach((gain) => {
      gain.gain.setValueAtTime(gain.gain.value, time);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + fadeOutDuration);
    });

    const oldOscillators = [...this.oscillators];
    setTimeout(() => {
      oldOscillators.forEach(osc => {
        try { osc.stop(); } catch(e) {}
      });
    }, fadeOutDuration * 1000);

    // Select next chord
    const chordFreqs = this.chords[this.currentChordIndex];
    this.currentChordIndex = (this.currentChordIndex + 1) % this.chords.length;

    this.oscillators = [];
    this.synthGainNodes = [];

    // Create new chord pad layers
    chordFreqs.forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      
      // Use warm soft wave types
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, time);

      // Add extremely subtle detuning for thick chorus-like space feel
      osc.detune.setValueAtTime((Math.random() - 0.5) * 12, time);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.exponentialRampToValueAtTime(0.045, time + fadeInDuration);

      osc.connect(gain);
      // Route through delay and lowpass filter
      gain.connect(this.filterNode!);
      if (idx === 1 || idx === 3) {
        gain.connect(this.delayNode!); // Route some layers directly to echo
      }

      osc.start(time);
      this.oscillators.push(osc);
      this.synthGainNodes.push(gain);
    });
  }

  // Synthesize a gorgeous high-frequency crystal bell/wind chime decay
  public triggerSparkleBell(index?: number) {
    if (!this.ctx || !this.filterNode) return;

    const time = this.ctx.currentTime;
    let freq = this.scaleChimes[Math.floor(Math.random() * this.scaleChimes.length)];
    if (index !== undefined && index >= 0 && index < this.scaleChimes.length) {
      freq = this.scaleChimes[index];
    }

    const oscBell = this.ctx.createOscillator();
    oscBell.type = 'sine';
    oscBell.frequency.setValueAtTime(freq, time);

    // Soft chime overlay sweep
    const oscChimeMetal = this.ctx.createOscillator();
    oscChimeMetal.type = 'triangle';
    oscChimeMetal.frequency.setValueAtTime(freq * 2.01, time); // Harmony harmonic

    const bellGain = this.ctx.createGain();
    bellGain.gain.setValueAtTime(0.0001, time);
    bellGain.gain.exponentialRampToValueAtTime(0.08, time + 0.05); // Rapid pluck attack
    bellGain.gain.exponentialRampToValueAtTime(0.0001, time + 3.8); // Long bell ring decay

    oscBell.connect(bellGain);
    oscChimeMetal.connect(bellGain);

    // Route chime bells extensively through Delay line for cosmic width!
    bellGain.connect(this.filterNode);
    if (this.delayNode) {
      bellGain.connect(this.delayNode);
    }

    oscBell.start(time);
    oscChimeMetal.start(time);

    oscBell.stop(time + 4.0);
    oscChimeMetal.stop(time + 4.0);
  }

  public get scaleChimesCount(): number {
    return this.scaleChimes.length;
  }
}


// Shared sound engine
const ambientSynth = new AmbientSynthEngine();


// ============================================================================
// MAIN REACTOR COMPONENT
// ============================================================================
export default function EidMubarak3D() {
  const mountRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mouseRef = useRef({ x: 0, y: 0 });
  const [theme, setTheme] = useState<ThemePreset>('royal');
  const [isPlayingSound, setIsPlayingSound] = useState(false);
  const [hasClickedOnce, setHasClickedOnce] = useState(false);
  const [uiVisible, setUiVisible] = useState(false);
  const [ambientGlowFactor, setAmbientGlowFactor] = useState(1.0);

  // Greeting personalization states
  const [senderName, setSenderName] = useState('');
  const [activeQuoteIndex, setActiveQuoteIndex] = useState(0);
  const [isCustomizerOpen, setIsCustomizerOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  // Parse URL parameters for customized sharing on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const fromParam = params.get('from');
    const quoteParam = params.get('quote');

    if (fromParam) {
      setSenderName(decodeURIComponent(fromParam));
    }
    if (quoteParam) {
      const idx = parseInt(quoteParam);
      if (idx >= 0 && idx < EID_QUOTES.length) {
        setActiveQuoteIndex(idx);
      }
    }
  }, []);
  
  // References to animate inside Three.JS loop without triggering re-renders
  const moonMeshRef = useRef<THREE.Mesh | null>(null);
  const crescentMeshRef = useRef<THREE.Mesh | null>(null);
  const glowMeshRef = useRef<THREE.Mesh | null>(null);
  const starsRef = useRef<THREE.Points | null>(null);
  const floatParticlesRef = useRef<THREE.Points | null>(null);
  const sparksRef = useRef<THREE.Points | null>(null);
  const sparkParticlesRef = useRef<SparkParticle[]>([]);
  const nextSparkIndex = useRef<number>(0);
  const pointLightRef = useRef<THREE.PointLight | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const lanternsRef = useRef<{
    mesh: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    speedX: number;
    speedY: number;
    speedZ: number;
    orbitRadius: number;
    orbitSpeed: number;
    pulseSpeed: number;
    phase: number;
    scale: number;
  }[]>([]);
  
  // Trigger UI transitions cleanly
  useEffect(() => {
    const timer = setTimeout(() => {
      setUiVisible(true);
    }, 450);
    return () => clearTimeout(timer);
  }, []);

  // Update theme colors on running Three.js objects
  useEffect(() => {
    const activePreset = THEME_PRESETS[theme];
    if (pointLightRef.current) {
      pointLightRef.current.color.setHex(activePreset.lightColor);
    }
    if (glowMeshRef.current) {
      const material = glowMeshRef.current.material as THREE.MeshBasicMaterial;
      material.color.setHex(activePreset.glowColor);
    }
    if (lanternsRef.current.length > 0) {
      const accentColor = theme === 'royal' ? 0xffaa44 : theme === 'mystic' ? 0x44bbff : 0x11ff88;
      const glowColor = theme === 'royal' ? 0xff7700 : theme === 'mystic' ? 0x0044ff : 0x009944;
      lanternsRef.current.forEach((lan) => {
        const coreMesh = lan.mesh.children[0] as THREE.Mesh;
        if (coreMesh && coreMesh.material) {
          const mat = coreMesh.material as THREE.MeshStandardMaterial;
          mat.color.setHex(accentColor);
          mat.emissive.setHex(glowColor);
        }
      });
    }
  }, [theme]);

  // Handle Audio State Toggle
  const handleToggleSound = () => {
    if (isPlayingSound) {
      ambientSynth.stop();
      setIsPlayingSound(false);
    } else {
      ambientSynth.start();
      setIsPlayingSound(true);
      setHasClickedOnce(true);
    }
  };

  // Spark Igniter Trigger: Projections clicked coord on Canvas to spatial coordinates
  const triggerSparkAtCoord = (clientX: number, clientY: number) => {
    if (!mountRef.current || !canvasRef.current) return;
    const rect = mountRef.current.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;

    // Convert screen pointer back into 3D world space coordinates
    // We construct a temporary ray projection matching the active scene elements
    if (sceneRef.current) {
      const sparksSys = sparksRef.current;
      if (!sparksSys) return;

      const positions = sparksSys.geometry.getAttribute('position') as THREE.BufferAttribute;
      const colors = sparksSys.geometry.getAttribute('color') as THREE.BufferAttribute;
      
      const clickVector = new THREE.Vector3(x, y, 0.4);
      // Project back relative to a simple approximation camera mapping z = 0
      // In Three dimensions: linear interpolation based on ratio
      const sceneX = x * 8;
      const sceneY = y * 4.5;
      const spawnOrigin = new THREE.Vector3(sceneX, sceneY, 0.5);

      // Create a gorgeous circular combustion of golden sparkling stars!
      const particleBurstSize = 40;
      const presetColors = [
        theme === 'royal' ? 0xffcc44 : theme === 'mystic' ? 0x44aaff : 0x00ffcc,
        0xffffff, // White spark overlay
        0xffdd88
      ];

      for (let k = 0; k < particleBurstSize; k++) {
        const burstColor = new THREE.Color(presetColors[Math.floor(Math.random() * presetColors.length)]);
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 0.12 + 0.04;
        const pitchAngle = (Math.random() - 0.5) * Math.PI;

        const velocity = new THREE.Vector3(
          Math.cos(angle) * Math.sin(pitchAngle) * speed,
          Math.sin(angle) * Math.sin(pitchAngle) * speed,
          Math.cos(pitchAngle) * speed
        );

        const currentIdx = (nextSparkIndex.current + k) % 1000;
        
        // Populate local state
        sparkParticlesRef.current[currentIdx] = {
          pos: spawnOrigin.clone(),
          vel: velocity,
          color: burstColor,
          age: 0,
          maxAge: Math.random() * 60 + 35
        };

        // Write directly to Buffer Attributes immediate
        positions.setXYZ(currentIdx, spawnOrigin.x, spawnOrigin.y, spawnOrigin.z);
        colors.setXYZ(currentIdx, burstColor.r, burstColor.g, burstColor.b);
      }

      nextSparkIndex.current = (nextSparkIndex.current + particleBurstSize) % 1000;
      positions.needsUpdate = true;
      colors.needsUpdate = true;
    }
  };

  const handleCanvasClick = (e: React.MouseEvent) => {
    // Start ambient audio on first interaction if blocked by browsers
    if (!hasClickedOnce && !isPlayingSound) {
      ambientSynth.start();
      setIsPlayingSound(true);
      setHasClickedOnce(true);
    }
    triggerSparkAtCoord(e.clientX, e.clientY);

    // Play a delightful reactive melody chime pitch scaled by click height!
    if (isPlayingSound) {
      const yPercent = 1.0 - (e.clientY / window.innerHeight); // 0 at bottom, 1 at top
      const scaleIndex = Math.min(
        Math.floor(yPercent * ambientSynth.scaleChimesCount),
        ambientSynth.scaleChimesCount - 1
      );
      ambientSynth.triggerSparkleBell(scaleIndex);
    }
  };

  // MAIN Scene Hook
  useEffect(() => {
    if (!mountRef.current) return;

    const container = mountRef.current;
    const width = container.clientWidth;
    const height = container.clientHeight;

    // SCENE & RENDERER SETUP
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Subtly lit atmospheric depth fog matching deep twilight sky
    scene.fog = new THREE.FogExp2(THEME_PRESETS[theme].bgColor, 0.015);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
    camera.position.set(0, 0, 14);

    const renderer = new THREE.WebGLRenderer({
      canvas: canvasRef.current!,
      antialias: true,
      alpha: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    // LIGHTS Setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    scene.add(ambientLight);

    // Glow Point Light near moon
    const pointLight = new THREE.PointLight(THEME_PRESETS[theme].lightColor, 3.5, 45, 0.8);
    pointLight.position.set(3, 1, 4);
    scene.add(pointLight);
    pointLightRef.current = pointLight;

    // Directional celestial backlight
    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(-6, 4, 2);
    scene.add(dirLight);

    // ========================================================================
    // GEOMETRIES AND CELESTIAL ELEMENTS (Three.js)
    // ========================================================================
    
    // Group everything to scale dynamically on resize
    const centralGroup = new THREE.Group();
    scene.add(centralGroup);

    // 1. Procedural 3D Moon Sphere
    const { map: moonMap, bump: moonBump } = createProceduralMoonTexture();
    const moonGeo = new THREE.SphereGeometry(2.2, 48, 48);
    const moonMat = new THREE.MeshStandardMaterial({
      map: moonMap,
      bumpMap: moonBump,
      bumpScale: 0.11,
      roughness: 0.8,
      metalness: 0.1,
      color: 0xffffff,
      emissive: 0xfffcf0,
      emissiveIntensity: 0.11
    });

    const moonMesh = new THREE.Mesh(moonGeo, moonMat);
    moonMesh.position.set(0, 0, 0);
    centralGroup.add(moonMesh);
    moonMeshRef.current = moonMesh;

    // 2. Extruded Realistic Golden Crescent Moon
    const scaledDimension = 2.45;
    const crescentShape = new THREE.Shape();
    crescentShape.moveTo(0, scaledDimension);
    // Outer arc mapping (radius, start, end, clockwise)
    crescentShape.absarc(0, 0, scaledDimension, Math.PI / 2, -Math.PI / 2, true);
    // Inner quadratic swoop curve returning to top tip
    crescentShape.quadraticCurveTo(scaledDimension * 0.42, scaledDimension * 0.2, 0, scaledDimension);

    const extrudeSettings = {
      depth: 0.5,
      bevelEnabled: true,
      bevelThickness: 0.12,
      bevelSize: 0.1,
      bevelSegments: 5,
      steps: 1
    };

    const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, extrudeSettings);
    crescentGeo.center(); // Center local pivot perfectly for balanced rotation sweeps

    const crescentMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      roughness: 0.22,
      metalness: 1.0,
      emissive: 0xff8800,
      emissiveIntensity: 0.18
    });

    const crescentMesh = new THREE.Mesh(crescentGeo, crescentMat);
    // Position crescent offset to wrap around the realistic full moon
    crescentMesh.position.set(-0.25, 0.1, 0.45);
    crescentMesh.rotation.set(0, Math.PI / 6, -Math.PI / 18);
    centralGroup.add(crescentMesh);
    crescentMeshRef.current = crescentMesh;

    // 3. Fake Bloom Ring - Soft halo background plane
    const haloGeo = new THREE.PlaneGeometry(8, 8);
    const haloTex = createGlowTexture();
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      color: THEME_PRESETS[theme].glowColor
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    haloMesh.position.set(0, 0, -0.6);
    centralGroup.add(haloMesh);
    glowMeshRef.current = haloMesh;

    // 4. Parallax Star field (Distant Buffer Stars)
    const starCount = 850;
    const starPos = new Float32Array(starCount * 3);
    const starColor = new Float32Array(starCount * 3);
    
    for (let s = 0; s < starCount; s++) {
      // Celestial depth distribution
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos((Math.random() * 2) - 1);
      const dist = Math.random() * 120 + 35;

      starPos[s * 3] = dist * Math.sin(phi) * Math.cos(theta);
      starPos[s * 3 + 1] = dist * Math.sin(phi) * Math.sin(theta);
      starPos[s * 3 + 2] = dist * Math.cos(phi);

      const rVal = Math.random();
      if (rVal < 0.2) {
        // Soft Gold stars
        starColor[s * 3] = 1.0;
        starColor[s * 3 + 1] = 0.92;
        starColor[s * 3 + 2] = 0.72;
      } else if (rVal < 0.4) {
        // Pale Aurora stars
        starColor[s * 3] = 0.75;
        starColor[s * 3 + 1] = 0.9;
        starColor[s * 3 + 2] = 1.0;
      } else {
        // Crisp White stars
        starColor[s * 3] = 1.0;
        starColor[s * 3 + 1] = 1.0;
        starColor[s * 3 + 2] = 1.0;
      }
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new THREE.BufferAttribute(starColor, 3));

    const starTex = createStarTexture();
    const starMat = new THREE.PointsMaterial({
      size: 1.45,
      map: starTex,
      transparent: true,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });

    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
    starsRef.current = stars;

    // 5. Floating Lantern Dust / Magical Embries
    const emberCount = 130;
    const emberPos = new Float32Array(emberCount * 3);
    const emberSpeeds = [] as { x: number; y: number; z: number }[];

    for (let e = 0; e < emberCount; e++) {
      // Box boundary setup around screen space bounds
      emberPos[e * 3] = (Math.random() - 0.5) * 24;
      emberPos[e * 3 + 1] = (Math.random() - 0.5) * 16;
      emberPos[e * 3 + 2] = (Math.random() - 0.5) * 12 + 1;

      emberSpeeds.push({
        x: (Math.random() - 0.5) * 0.008,
        y: Math.random() * 0.02 + 0.012, // Slowly drifting skyward
        z: (Math.random() - 0.5) * 0.008
      });
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    
    const emberMat = new THREE.PointsMaterial({
      size: 0.42,
      map: starTex,
      transparent: true,
      color: THEME_PRESETS[theme].emberColor,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });

    const emberPoints = new THREE.Points(emberGeo, emberMat);
    scene.add(emberPoints);
    floatParticlesRef.current = emberPoints;

    // 6. Pre-allocated Spark System for Interactive Clicks
    const sparksAllocSize = 1000;
    const sparkPos = new Float32Array(sparksAllocSize * 3);
    const sparkColor = new Float32Array(sparksAllocSize * 3);
    
    // Hide initially behind far clip plane
    for (let sp = 0; sp < sparksAllocSize; sp++) {
      sparkPos[sp * 3] = 9999;
      sparkPos[sp * 3 + 1] = 9999;
      sparkPos[sp * 3 + 2] = 9999;
      
      sparkColor[sp * 3] = 1.0;
      sparkColor[sp * 3 + 1] = 1.0;
      sparkColor[sp * 3 + 2] = 1.0;
    }

    const sparksGeometry = new THREE.BufferGeometry();
    sparksGeometry.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    sparksGeometry.setAttribute('color', new THREE.BufferAttribute(sparkColor, 3));

    const sparksMaterial = new THREE.PointsMaterial({
      size: 0.65,
      map: starTex,
      transparent: true,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });

    const sparksSystem = new THREE.Points(sparksGeometry, sparksMaterial);
    scene.add(sparksSystem);
    sparksRef.current = sparksSystem;

    // Initialize state array for Sparks physics loop
    sparkParticlesRef.current = Array(sparksAllocSize).fill(null).map(() => ({
      pos: new THREE.Vector3(9999, 9999, 9999),
      vel: new THREE.Vector3(0, 0, 0),
      color: new THREE.Color(1, 1, 1),
      age: 0,
      maxAge: 0
    }));

    // 7. Golden drifting Islamic lanterns with warm emissive light sources
    const lanternsGroup = new THREE.Group();
    centralGroup.add(lanternsGroup);

    const lanternsList: {
      mesh: THREE.Group;
      baseX: number;
      baseY: number;
      baseZ: number;
      speedX: number;
      speedY: number;
      speedZ: number;
      orbitRadius: number;
      orbitSpeed: number;
      pulseSpeed: number;
      phase: number;
      scale: number;
    }[] = [];

    const lanternsCount = 8;
    for (let i = 0; i < lanternsCount; i++) {
      const lanternMesh = createLanternMesh(theme);
      
      // Distribute lanterns in orbital spaces surrounding the moon
      const angle = (i / lanternsCount) * Math.PI * 2 + Math.random() * 0.35;
      const orbitRadius = 2.7 + Math.random() * 2.3; // Close to moon (radius 2.2) but clear of overlap
      const heightOffset = (Math.random() - 0.5) * 5.0; // Dynamic height distributions
      
      const baseX = Math.cos(angle) * orbitRadius;
      const baseY = heightOffset;
      const baseZ = Math.sin(angle) * orbitRadius + (Math.random() - 0.5) * 1.5;
      
      const scale = 0.42 + Math.random() * 0.38; // Varied sizing for visual depth/parallax
      lanternMesh.scale.set(scale, scale, scale);
      
      // Random organic rotation and gentle tilt
      lanternMesh.rotation.y = Math.random() * Math.PI * 2;
      lanternMesh.rotation.z = (Math.random() - 0.5) * 0.22;
      lanternMesh.rotation.x = (Math.random() - 0.5) * 0.12;
      
      lanternsGroup.add(lanternMesh);
      
      lanternsList.push({
        mesh: lanternMesh,
        baseX,
        baseY,
        baseZ,
        speedX: 0.05 + Math.random() * 0.05,
        speedY: 0.08 + Math.random() * 0.08,
        speedZ: 0.05 + Math.random() * 0.05,
        orbitRadius,
        orbitSpeed: 0.05 + Math.random() * 0.07,
        pulseSpeed: 1.2 + Math.random() * 1.6,
        phase: Math.random() * Math.PI * 2,
        scale
      });
    }
    lanternsRef.current = lanternsList;

    // ========================================================================
    // MOUSE PARALLAX & MOVEMENT HANDLERS
    // ========================================================================
    const handleMouseMove = (event: MouseEvent) => {
      mouseRef.current.x = (event.clientX / window.innerWidth - 0.5) * 2;
      mouseRef.current.y = -(event.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', handleMouseMove);

    // ========================================================================
    // RENDER ANIMATION TICK ENGINE (Continuous Fluid loop)
    // ========================================================================
    let animationFrameId: number;
    let clock = new THREE.Clock();
    let lastFireworkTime = 0;

    // Dynamic fog update to sync with theme
    if (scene.fog) {
      scene.fog.color.setHex(parseInt(THEME_PRESETS[theme].bgColor.replace('#', '0x')));
    }

    const renderLoop = () => {
      const elapsedTime = clock.getElapsedTime();
      
      // A. Slowly rotating celestial bodies
      if (moonMesh) {
        moonMesh.rotation.y = elapsedTime * 0.022; // Orbit axis motion
        moonMesh.rotation.x = Math.sin(elapsedTime * 0.1) * 0.05;
      }

      if (crescentMesh) {
        // Soft floating sinusoidal wave motion
        crescentMesh.position.y = 0.1 + Math.sin(elapsedTime * 0.95) * 0.11;
        crescentMesh.position.x = -0.25 + Math.cos(elapsedTime * 0.45) * 0.06;
        
        // Gentle Z and Y rocking
        crescentMesh.rotation.z = -Math.PI / 18 + Math.sin(elapsedTime * 0.6) * 0.03;
        crescentMesh.rotation.y = Math.PI / 6 + Math.cos(elapsedTime * 0.3) * 0.04;
      }

      // Dynamic glowing glow aura pulsation
      if (haloMesh) {
        const pulse = 1.0 + Math.sin(elapsedTime * 1.5) * 0.12;
        haloMesh.scale.set(pulse, pulse, pulse);
        // Soft fade loop matching
        const pulseGlowMat = haloMesh.material as THREE.MeshBasicMaterial;
        pulseGlowMat.opacity = 0.7 + Math.sin(elapsedTime * 1.1) * 0.25;
      }

      // Rotate star field background gently to reveal cosmic rotation
      if (stars) {
        stars.rotation.y = elapsedTime * 0.0016;
        stars.rotation.x = elapsedTime * 0.0008;
      }

      // B. Drifting sky lantern embers/ash loop
      if (emberPoints) {
        const posAttr = emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        for (let e = 0; e < emberCount; e++) {
          let x = posAttr.getX(e);
          let y = posAttr.getY(e);
          let z = posAttr.getZ(e);

          x += emberSpeeds[e].x + Math.sin(elapsedTime * 0.95 + e) * 0.003;
          y += emberSpeeds[e].y;
          z += emberSpeeds[e].z + Math.cos(elapsedTime * 0.95 + e) * 0.003;

          // Recycle particle once height crosses bounds
          if (y > 9) {
            y = -9;
            x = (Math.random() - 0.5) * 22;
            z = (Math.random() - 0.5) * 12 + 1;
          }

          posAttr.setXYZ(e, x, y, z);
        }
        posAttr.needsUpdate = true;
        // Dynamic theme color mapping on material
        const activeEmberPreset = THEME_PRESETS[theme];
        const emberMatC = emberPoints.material as THREE.PointsMaterial;
        emberMatC.color.setHex(activeEmberPreset.emberColor);
      }

      // C. Sparks physics updating (interactive & autonomous background fireworks)
      if (sparksSystem) {
        const spPosAttr = sparksSystem.geometry.getAttribute('position') as THREE.BufferAttribute;
        const spColorsAttr = sparksSystem.geometry.getAttribute('color') as THREE.BufferAttribute;
        const listSparks = sparkParticlesRef.current;

        // Autonomous starry background firework detonations!
        if (elapsedTime - lastFireworkTime > 4.5) {
          lastFireworkTime = elapsedTime;
          const randomX = (Math.random() - 0.5) * 12;
          const randomY = (Math.random() - 0.5) * 6 + 2.0; // Higher sky coordinates
          const randomZ = -1.5 - Math.random() * 2.0;     // Rendered slightly behind moon to preserve depth

          const presetThemeColors = [
            theme === 'royal' ? 0xffbb22 : theme === 'mystic' ? 0x2288ff : 0x00ff88,
            0xff99bb, // Festive pink highlight
            0xffffff, // Pure diamond flash
            0xffdd55  // Celestial gold glow
          ];

          const baseBurstColor = new THREE.Color(presetThemeColors[Math.floor(Math.random() * presetThemeColors.length)]);
          const numEmberParticles = 45;

          for (let k = 0; k < numEmberParticles; k++) {
            const currentIdx = (nextSparkIndex.current + k) % sparksAllocSize;
            const angle = Math.random() * Math.PI * 2;
            const speed = Math.random() * 0.15 + 0.06;
            const pitchAngle = (Math.random() - 0.5) * Math.PI;

            const velocity = new THREE.Vector3(
              Math.cos(angle) * Math.sin(pitchAngle) * speed,
              Math.sin(angle) * Math.sin(pitchAngle) * speed,
              Math.cos(pitchAngle) * speed
            );

            const chosenColor = baseBurstColor.clone();
            if (Math.random() > 0.6) {
              chosenColor.setHex(0xffffff); // Highlight sparkles
            }

            sparkParticlesRef.current[currentIdx] = {
              pos: new THREE.Vector3(randomX, randomY, randomZ),
              vel: velocity,
              color: chosenColor,
              age: 0,
              maxAge: Math.random() * 65 + 35
            };

            spPosAttr.setXYZ(currentIdx, randomX, randomY, randomZ);
            spColorsAttr.setXYZ(currentIdx, chosenColor.r, chosenColor.g, chosenColor.b);
          }

          nextSparkIndex.current = (nextSparkIndex.current + numEmberParticles) % sparksAllocSize;
          spPosAttr.needsUpdate = true;
          spColorsAttr.needsUpdate = true;
        }

        // Apply physical laws frame-by-frame on active sparks
        for (let sp = 0; sp < sparksAllocSize; sp++) {
          const spark = listSparks[sp];
          
          if (spark && spark.age < spark.maxAge) {
            spark.vel.y -= 0.0016; // Gravitational acceleration
            spark.vel.multiplyScalar(0.962); // Air resistance friction damp
            
            spark.pos.add(spark.vel);
            spark.age += 1;

            const lifeRatio = 1.0 - (spark.age / spark.maxAge);
            
            spPosAttr.setXYZ(sp, spark.pos.x, spark.pos.y, spark.pos.z);
            
            // Golden decay gradient transitioning
            const r = spark.color.r * lifeRatio;
            const g = spark.color.g * lifeRatio * 0.82;
            const b = spark.color.b * lifeRatio * 0.45;
            spColorsAttr.setXYZ(sp, r, g, b);
          } else if (spark && spark.age >= spark.maxAge && spark.pos.x !== 9999) {
            spark.pos.set(9999, 9999, 9999);
            spPosAttr.setXYZ(sp, 9999, 9999, 9999);
          }
        }
        spPosAttr.needsUpdate = true;
        spColorsAttr.needsUpdate = true;
      }

      // D. Floating Islamic-style lanterns gentle drifting & warm glow pulsing
      const currentLanterns = lanternsRef.current;
      if (currentLanterns && currentLanterns.length > 0) {
        currentLanterns.forEach((lantern) => {
          const t = elapsedTime + lantern.phase;
          
          // Smooth orbital path angle around the moon (rotation on Y-axis)
          const angle = t * lantern.orbitSpeed;
          
          // Gentle lateral and vertical sinusoidal drifts (sway/bobbing)
          const bob = Math.sin(t * 0.72) * 0.35;
          const swayX = Math.sin(t * 0.44) * 0.22;
          const swayZ = Math.cos(t * 0.48) * 0.22;
          
          // Calculate orbiting trajectory position
          const x = Math.cos(angle) * lantern.orbitRadius + swayX;
          const z = Math.sin(angle) * lantern.orbitRadius + swayZ;
          const y = lantern.baseY + bob;
          
          lantern.mesh.position.set(x, y, z);
          
          // Gentle rocking tilts (pendulum/wind style)
          lantern.mesh.rotation.z = Math.sin(t * 0.6) * 0.08 + Math.cos(t * 1.2) * 0.03;
          lantern.mesh.rotation.x = Math.sin(t * 0.5) * 0.06;
          
          // Continuous slow self-rotation
          lantern.mesh.rotation.y += 0.005;
          
          // Gentle warm luminance pulsing in child 0 (inner glowing core cylindrical mesh)
          const coreMesh = lantern.mesh.children[0] as THREE.Mesh;
          if (coreMesh && coreMesh.material) {
            const mat = coreMesh.material as THREE.MeshStandardMaterial;
            mat.emissiveIntensity = 1.6 + Math.sin(t * lantern.pulseSpeed) * 0.65;
          }
        });
      }

      // E. Smooth Lerped camera Breathing + Parallax
      const targetCamX = mouseRef.current.x * 2.3;
      const targetCamY = mouseRef.current.y * 1.5;
      const targetZoom = 14 + Math.sin(elapsedTime * 0.38) * 0.35; // Breathing zoom effect

      camera.position.x += (targetCamX - camera.position.x) * 0.038;
      camera.position.y += (targetCamY - camera.position.y) * 0.038;
      camera.position.z += (targetZoom - camera.position.z) * 0.038;
      camera.lookAt(0, 0, 0);

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(renderLoop);
    };

    renderLoop();

    // ========================================================================
    // CLEAN RESIZE EVENT HANDLER
    // ========================================================================
    const handleResize = () => {
      if (!mountRef.current) return;
      const w = mountRef.current.clientWidth;
      const h = mountRef.current.clientHeight;

      camera.aspect = w / h;
      camera.updateProjectionMatrix();

      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

      // Dynamic Shifting: Move Moon upwards on mobile to avoid UI overlap!
      if (w < 768) {
        centralGroup.position.set(0, 1.9, 0);
        const mobileScale = Math.max(0.44, Math.min(w / 768, 0.72));
        centralGroup.scale.set(mobileScale, mobileScale, mobileScale);
      } else {
        centralGroup.position.set(0, 0, 0);
        const aspectScale = Math.min(w / 1200, 1.0);
        const groupScale = aspectScale < 0.6 ? 0.6 : aspectScale;
        centralGroup.scale.set(groupScale, groupScale, groupScale);
      }
    };

    window.addEventListener('resize', handleResize);
    handleResize(); // Initial setup size calculate

    // Cleanup resources
    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('resize', handleResize);
      
      // Release Three WebGL context resources cleanly
      renderer.dispose();
      moonGeo.dispose();
      moonMat.dispose();
      moonMap.dispose();
      moonBump.dispose();
      crescentGeo.dispose();
      crescentMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      haloTex.dispose();
      starGeo.dispose();
      starMat.dispose();
      starTex.dispose();
      emberGeo.dispose();
      emberMat.dispose();
      sparksGeometry.dispose();
      sparksMaterial.dispose();

      // Dispose of procedural lanterns
      if (lanternsRef.current.length > 0) {
        lanternsRef.current.forEach((lan) => {
          lan.mesh.traverse((child) => {
            if (child instanceof THREE.Mesh) {
              if (child.geometry) child.geometry.dispose();
              if (child.material) {
                if (Array.isArray(child.material)) {
                  child.material.forEach((mat: THREE.Material) => mat.dispose());
                } else {
                  child.material.dispose();
                }
              }
            }
          });
        });
        lanternsRef.current = [];
      }
    };
  }, [theme]);

  // Handle ambient background loop triggering on first click overlay
  useEffect(() => {
    return () => {
      // Release synth context of garbage collection unmounting
      ambientSynth.stop();
    };
  }, []);

  return (
    <div 
      className={`relative w-full h-full overflow-hidden select-none bg-radial bg-gradient-to-br ${THEME_PRESETS[theme].gradientClass} transition-all duration-[1500ms] ease-in-out`}
      ref={mountRef}
    >
      {/* ThreeJS WebGL Canvas Frame overlay */}
      <canvas 
        ref={canvasRef} 
        className="absolute inset-0 block w-full h-full cursor-pointer z-0 touch-none active:scale-[0.99] transition-transform duration-300"
        onClick={handleCanvasClick}
        style={{ WebkitTapHighlightColor: 'transparent' }}
      />

      {/* LUXURY AMBIENT GRADIENT VIGNETTE & LIGHT GLO EFFECT */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_40%,rgba(4,2,8,0.72)_100%)] z-10" />
      <div className="absolute inset-x-0 bottom-0 pointer-events-none h-44 bg-gradient-to-t from-[#04010a] via-[#04010a]/50 to-transparent z-10" />

      {/* HEADER HUD BAR */}
      <header className="absolute top-0 inset-x-0 flex items-center justify-between px-6 py-6 md:px-10 z-30 select-none pointer-events-none">
        
        {/* APP BRAND / CREST */}
        <div className="flex items-center gap-3 select-none pointer-events-auto">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/20 shadow-md">
            <Moon className="w-4 h-4 text-amber-300 animate-pulse" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif-cinzel text-xs tracking-[0.2em] text-amber-200/90 font-medium">LUNAR</span>
            <span className="text-[9px] font-sans-montserrat tracking-[0.1em] text-white/40 uppercase">Interactive Greeting</span>
          </div>
        </div>

        {/* HUD INTERCHANGE CONTROLS */}
        <div className="flex items-center gap-4 pointer-events-auto">
          
          {/* Preset Customizers */}
          <div className="flex items-center gap-1.5 p-1 bg-black/40 backdrop-blur-md rounded-full border border-white/5 shadow-inner">
            {(['royal', 'mystic', 'emerald'] as ThemePreset[]).map((preset) => (
              <button
                key={preset}
                onClick={() => setTheme(preset)}
                className={`group relative flex items-center justify-center w-7 h-7 rounded-full cursor-pointer transition-all duration-300 ${
                  theme === preset 
                    ? 'bg-gradient-to-br from-amber-400 to-amber-600 scale-100 shadow-lg text-black font-semibold' 
                    : 'bg-transparent text-white/50 hover:bg-white/5 hover:text-white'
                }`}
                title={`Atmosphere Preset: ${preset}`}
              >
                {preset === 'royal' && <Moon className="w-3.5 h-3.5" />}
                {preset === 'mystic' && <Orbit className="w-3.5 h-3.5 animate-spin-slow" />}
                {preset === 'emerald' && <Sparkles className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>

          {/* Sound Synthesizer toggler */}
          <button
            onClick={handleToggleSound}
            className={`flex items-center justify-center h-9 gap-2 px-3.5 rounded-full cursor-pointer transition-all border duration-300 ${
              isPlayingSound 
                ? 'bg-amber-400/15 border-amber-400/40 text-amber-300' 
                : 'bg-black/30 border-white/5 text-white/60 hover:border-white/20 hover:text-white'
            }`}
          >
            {isPlayingSound ? (
              <>
                <Volume2 className="w-4 h-4 animate-bounce" />
                <span className="text-xs font-sans-montserrat tracking-wider font-semibold uppercase text-[10px] hidden sm:inline">Pad Active</span>
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4" />
                <span className="text-xs font-sans-montserrat tracking-wider uppercase text-[10px] hidden sm:inline">Sound Off</span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* LUSH GRAPHICS: rotating geometrical Islamic Mandala pattern behind the text */}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none select-none z-10 overflow-hidden mix-blend-color-dodge opacity-25">
        <svg 
          viewBox="0 0 400 400" 
          className="w-[300px] h-[300px] sm:w-[480px] sm:h-[480px] text-amber-500/20 select-none animate-[spin_100s_linear_infinite]"
        >
          {/* Sacred geometry arabesque lines */}
          <circle cx="200" cy="200" r="195" fill="none" stroke="currentColor" strokeWidth="0.5" strokeDasharray="3,3" />
          <circle cx="200" cy="200" r="140" fill="none" stroke="currentColor" strokeWidth="0.5" />
          <circle cx="200" cy="200" r="100" fill="none" stroke="currentColor" strokeWidth="1" />
          
          {/* Geometrical segments */}
          {[...Array(12)].map((_, i) => {
            const angle = (i * 30 * Math.PI) / 180;
            const x1 = 200 + 195 * Math.cos(angle);
            const y1 = 200 + 195 * Math.sin(angle);
            const x2 = 200 - 195 * Math.cos(angle);
            const y2 = 200 - 195 * Math.sin(angle);
            return (
              <line 
                key={i} 
                x1={x1} 
                y1={y1} 
                x2={x2} 
                y2={y2} 
                stroke="currentColor" 
                strokeWidth="0.3" 
                opacity="1.0"
              />
            );
          })}
          
          {/* Overlapping polygons */}
          <polygon points="200,5 395,200 200,395 5,200" fill="none" stroke="currentColor" strokeWidth="0.5" />
          <polygon points="200,5 337.8,337.8 5,200 62.2,337.8" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.5" />
          <polygon points="200,5 62.2,62.2 395,200 62.2,337.8" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
          <polygon points="200,5 337.8,62.2 5,200 337.8,337.8" fill="none" stroke="currentColor" strokeWidth="0.5" opacity="0.3" />
          
          {/* Concentric repeating star shape paths */}
          <path d="M200,40 L240,160 L360,200 L240,240 L200,360 L160,240 L40,200 L160,160 Z" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <path 
            d="M200,90 L225,175 L310,200 L225,225 L200,310 L175,225 L90,200 L175,175 Z" 
            fill="none" 
            stroke="currentColor" 
            strokeWidth="0.5" 
            transform="rotate(45 200 200)"
          />
        </svg>
      </div>

      {/* CORE CINEMATIC TEXT CONTENT SCREEN OVERLAY */}
      <main className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center select-none pointer-events-none z-20">
        
        <AnimatePresence>
          {uiVisible && (
            <div className="flex flex-col items-center max-w-xl">
              
              {/* TOP CHORUS PRE-HEADER */}
              <motion.div
                initial={{ opacity: 0, y: 25 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
                className="mb-3.5 flex items-center gap-2 px-3 py-1 bg-white/[0.03] backdrop-blur-sm border border-white/5 rounded-full shadow-sm"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span className="text-[9px] sm:text-[10px] uppercase font-sans-montserrat tracking-[0.3em] font-semibold text-amber-200/90">
                  Eid Al-Fitr Celebration
                </span>
              </motion.div>

              {/* TRADITIONAL ELEGANTE KUFIC ARABIC CALLIGRAPHY */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.8, ease: "easeOut", delay: 0.4 }}
                className="my-3.5 text-5xl sm:text-6xl md:text-7xl font-arabic-kufi font-semibold tracking-wide select-none text-transparent bg-clip-text bg-gradient-to-b from-amber-100 via-amber-300 to-amber-600 drop-shadow-[0_0_15px_rgba(251,191,36,0.45)]"
                style={{ filter: "drop-shadow(0px 5px 25px rgba(0,0,0,0.6))" }}
              >
                عيد مبارك
              </motion.div>

              {/* MAIN TITANIC DISPLAY GREETING BRAND TEXT */}
              <motion.h1
                initial={{ opacity: 0, filter: 'blur(10px)', y: 30 }}
                animate={{ opacity: 1, filter: 'blur(0px)', y: 0 }}
                transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1], delay: 0.6 }}
                className="font-serif-cinzel text-5xl sm:text-7xl md:text-8xl tracking-[0.06em] font-bold text-transparent bg-clip-text bg-gradient-to-b from-white via-white to-amber-200 select-none drop-shadow-2xl"
              >
                Eid Mubarak
              </motion.h1>

              {/* LUXURY GOLDEN DIVIDERS FLANKING STATELY SUBTITLE CAPTION */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 1.4, ease: "easeOut", delay: 1.0 }}
                className="mt-6 flex items-center gap-3 w-full justify-center select-none whitespace-nowrap"
              >
                <div className="h-[1px] w-6 sm:w-16 bg-gradient-to-r from-transparent to-amber-400/50" />
                <p className="text-[10px] sm:text-xs font-sans-montserrat tracking-[0.45em] text-amber-100/90 font-light uppercase">
                  PEACE • JOY • BLESSINGS
                </p>
                <div className="h-[1px] w-6 sm:w-16 bg-gradient-to-l from-transparent to-amber-400/50" />
              </motion.div>

              {/* CURATED PARTICULATE BLESSING WISH STATEMENT */}
              <motion.p
                key={activeQuoteIndex}
                initial={{ opacity: 0, scale: 0.98, y: 12 }}
                animate={{ opacity: 0.85, scale: 1, y: 0 }}
                transition={{ duration: 0.9, ease: "easeOut" }}
                className="mt-5 max-w-xs sm:max-w-md text-xs sm:text-sm font-sans-montserrat italic text-amber-100/80 tracking-wide font-light select-none text-center leading-relaxed"
                style={{ textShadow: '0 2px 10px rgba(0,0,0,0.8)' }}
              >
                "{EID_QUOTES[activeQuoteIndex]}"
              </motion.p>

              {/* PERSONALIZED NAME GREETING COMPONENT */}
              {senderName.trim() && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 0.95, scale: 1 }}
                  transition={{ duration: 1.0, delay: 0.2 }}
                  className="mt-7 flex flex-col items-center select-none"
                >
                  <span className="text-[8px] sm:text-[9px] uppercase font-sans-montserrat tracking-[0.25em] text-amber-200/50">With prayers & love from</span>
                  <span className="mt-1.5 text-sm sm:text-base font-serif-cinzel font-semibold tracking-[0.22em] text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-amber-100 to-amber-200 uppercase drop-shadow-md">
                    {senderName.trim()}
                  </span>
                </motion.div>
              )}

              {/* AESTHETIC TEXT-SHADOW GLOW REINFORCER */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: [0.3, 0.45, 0.3] }}
                transition={{ repeat: Infinity, duration: 6, ease: "easeInOut" }}
                className="absolute inset-0 -z-10 blur-3xl w-72 h-72 mx-auto rounded-full pointer-events-none mix-blend-color-dodge"
                style={{
                  background: theme === 'royal' 
                    ? 'radial-gradient(circle, rgba(251,191,36,0.18) 0%, transparent 70%)'
                    : theme === 'mystic'
                    ? 'radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)'
                    : 'radial-gradient(circle, rgba(16,185,129,0.18) 0%, transparent 70%)'
                }}
              />

              {/* HINT ELEMENT: SCREEN CLICK SPARK EXPLOSION */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.5 }}
                transition={{ delay: 2.2, duration: 1.2 }}
                className="mt-12 flex items-center gap-2 pointer-events-auto select-none opacity-40 hover:opacity-85 transition-opacity duration-300"
              >
                <span className="text-[10px] font-sans-montserrat tracking-[0.25em] text-white/50 uppercase select-none">
                  tap screen to play chimes
                </span>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </main>

      {/* NOISE/FILM GRAIN METROPOLITAN BACKGROUND COATING FOR SILK SHINE */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.015] z-10 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0IiBoZWlnaHQ9IjQiPgo8cmVjdCB3aWR0aD0iNCIgaGVpZHRoPSI0IiBmaWxsPSIjZmZmIiBmaWxsLW9wYWNpdHk9IjAuNSIvPgo8L3N2Zz4=')]" />

      {/* MOSQUE SKYLINE SILHOUETTE AT THE VERY BOTTOM HORIZON */}
      <div className="absolute bottom-0 inset-x-0 h-28 pointer-events-none z-10 select-none overflow-hidden opacity-30 sm:opacity-40">
        <svg 
          viewBox="0 0 1200 120" 
          className="absolute bottom-0 w-full h-full text-[#030107] fill-current preserve-3d"
          preserveAspectRatio="none"
        >
          {/* Detailed mosque structural paths */}
          <path d="M0,120 L1200,120 L1200,105 L1160,105 L1155,95 L1145,95 L1140,105 L1080,105 L1075,90 L1070,90 L1065,105 L1010,105 L1000,50 L995,45 L990,50 L980,105 L950,105 L943,75 C943,75 929,71 925,58 C921,71 907,75 907,75 L900,105 L830,105 L825,95 L815,95 L810,105 L770,105 L765,85 L755,85 L750,105 L710,105 L700,45 L695,40 L690,45 L680,105 L600,105 L590,40 L585,35 L580,40 L570,105 L530,105 L523,72 C523,72 509,68 505,53 C501,68 487,72 487,72 L480,105 L420,105 L415,90 L405,90 L400,105 L350,105 L340,35 L335,30 L330,35 L320,105 L260,105 L255,85 L245,85 L240,105 L180,105 L173,75 C173,75 159,71 155,58 C151,71 137,75 137,75 L130,105 L80,105 L75,95 L65,95 L60,105 L0,105 Z" />
          
          {/* Backdrop layers of soft domes to improve landscape depth */}
          <path opacity="0.4" fill="currentColor" d="M0,120 L1200,120 L1200,112 L1120,112 C1120,112 1105,95 1095,95 C1085,95 1070,112 1070,112 L960,112 C960,112 945,85 935,85 C925,85 910,112 910,112 L720,112 L710,85 L705,80 L700,85 L690,112 L450,112 C450,112 435,90 425,90 C415,90 400,112 400,112 L290,112 L280,65 L275,60 L270,65 L260,112 L110,112 C110,112 95,85 85,85 C75,85 60,112 60,112 L0,112 Z" />
        </svg>
      </div>

      {/* PERSISTENT FLOATING CARD CUSTOMIZATION CONTROLLER BUTTON */}
      <div className="absolute bottom-6 left-6 z-40 flex items-center gap-3 select-auto pointer-events-auto">
        <button
          onClick={() => {
            setIsCustomizerOpen(true);
            if (isPlayingSound) {
              ambientSynth.triggerSparkleBell(6);
            }
          }}
          className="flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-xl border border-amber-500/35 text-amber-300 hover:text-amber-200 transition-all shadow-[0_4px_24px_rgba(0,0,0,0.65)] hover:shadow-amber-500/10 text-[10px] font-sans-montserrat uppercase tracking-wider font-semibold cursor-pointer group active:scale-[0.96]"
        >
          <Edit3 className="w-3.5 h-3.5 group-hover:rotate-12 transition-transform text-amber-400" />
          <span>Personalize Greeting ✨</span>
        </button>
      </div>

      {/* CUSTOMIZER DRAWER DIALOG POPUP */}
      <AnimatePresence>
        {isCustomizerOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/85 backdrop-blur-xl z-50 flex items-center justify-center p-4"
            style={{ pointerEvents: 'auto' }}
          >
            <motion.div
              initial={{ scale: 0.95, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.95, y: 30, opacity: 0 }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative w-full max-w-lg rounded-3xl bg-[#090514]/95 border border-amber-500/25 p-6 sm:p-8 shadow-[0_24px_64px_rgba(4,2,8,0.9)] overflow-hidden"
            >
              {/* Backglow decorative lights */}
              <div className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
              <div className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

              {/* Header */}
              <div className="flex items-center justify-between mb-6 pb-4 border-b border-white/5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <h3 className="text-sm font-serif-cinzel tracking-widest text-amber-200 uppercase font-semibold">
                    Personalize Greeting
                  </h3>
                </div>
                <button
                  onClick={() => setIsCustomizerOpen(false)}
                  className="p-1 rounded-full text-white/50 hover:bg-white/5 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Body */}
              <div className="space-y-6">
                
                {/* Name field */}
                <div className="space-y-2">
                  <label className="block text-[9px] uppercase font-sans-montserrat tracking-[0.2em] text-white/60 font-semibold text-left">
                    Your Name (Sender)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={senderName}
                      onChange={(e) => {
                        setSenderName(e.target.value);
                        setCopiedLink(false);
                      }}
                      placeholder="e.g. Ameer & Family"
                      maxLength={40}
                      className="w-full bg-white/[0.03] hover:bg-white/[0.05] focus:bg-white/[0.08] text-white placeholder-white/30 text-xs sm:text-sm px-4 py-3 rounded-xl border border-white/10 focus:border-amber-500/40 outline-none transition-all tracking-wide"
                    />
                    {senderName && (
                      <button
                        onClick={() => {
                          setSenderName('');
                          setCopiedLink(false);
                        }}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors text-xs"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>

                {/* Quotes Selector */}
                <div className="space-y-3">
                  <label className="block text-[9px] uppercase font-sans-montserrat tracking-[0.2em] text-white/60 font-semibold text-left">
                    Select Curated Blessing Wish
                  </label>
                  <div className="space-y-2.5 max-h-52 overflow-y-auto pr-1">
                    {EID_QUOTES.map((quoteStr, idx) => {
                      const isSelected = activeQuoteIndex === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => {
                            setActiveQuoteIndex(idx);
                            setCopiedLink(false);
                            if (isPlayingSound) {
                              const notes = [2, 5, 9];
                              ambientSynth.triggerSparkleBell(notes[idx % notes.length]);
                            }
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all text-xs sm:text-sm leading-relaxed cursor-pointer ${
                            isSelected
                              ? 'bg-amber-500/10 border-amber-500/35 text-amber-200 font-medium'
                              : 'bg-white/[0.02] border-white/5 text-white/60 hover:border-white/10 hover:text-white/80'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <div className={`mt-1 flex-shrink-0 w-3 h-3 rounded-full flex items-center justify-center border ${
                              isSelected ? 'border-amber-400 bg-amber-400' : 'border-white/25'
                            }`}>
                              {isSelected && <Check className="w-2 h-2 text-black" />}
                            </div>
                            <span className="text-xs sm:text-sm">"{quoteStr}"</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Generate Link */}
                <div className="pt-4 border-t border-white/5 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const url = new URL(window.location.href);
                      if (senderName.trim()) {
                        url.searchParams.set('from', encodeURIComponent(senderName.trim()));
                      } else {
                        url.searchParams.delete('from');
                      }
                      url.searchParams.set('quote', activeQuoteIndex.toString());
                      
                      navigator.clipboard.writeText(url.toString())
                        .then(() => {
                          setCopiedLink(true);
                          if (isPlayingSound) {
                            ambientSynth.triggerSparkleBell(11); // Majestic high chime
                          }
                          setTimeout(() => setCopiedLink(false), 3000);
                        })
                        .catch(err => console.error("Clipboard write failed", err));
                    }}
                    className="flex-1 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 text-black font-semibold text-[10px] sm:text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer shadow-md select-none"
                  >
                    {copiedLink ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Copied Share Link! ✨</span>
                      </>
                    ) : (
                      <>
                        <Share2 className="w-4 h-4" />
                        <span>Copy Shareable Card Link 🔗</span>
                      </>
                    )}
                  </button>
                  
                  <button
                    type="button"
                    onClick={() => setIsCustomizerOpen(false)}
                    className="px-5 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium text-[10px] sm:text-xs uppercase tracking-wider transition-all duration-200 cursor-pointer border border-white/5 hover:border-white/10"
                  >
                    Apply & View
                  </button>
                </div>

              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* AUTOPLAY AUDIO PERMISSION DIALOG OVERLAY (FADES OUT INSTANTLY UPON WORKSPACE CLICKS) */}
      <AnimatePresence>
        {!hasClickedOnce && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.6 }}
            className="absolute bottom-6 right-6 z-40 max-w-sm select-auto pointer-events-auto"
          >
            <div className="flex items-center gap-4 p-4 rounded-2xl bg-black/75 backdrop-blur-xl border border-amber-500/30 shadow-[0_12px_36px_rgba(4,2,8,0.6)]">
              <div className="flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full bg-amber-500/10 text-amber-400">
                <Volume2 className="w-5 h-5 animate-pulse" />
              </div>
              <div className="flex flex-col flex-1 leading-tight text-left">
                <h4 className="text-xs font-semibold tracking-wider font-sans-montserrat text-amber-200">ENABLE AMBIENT</h4>
                <p className="text-[10px] text-white/50 mt-1 font-sans-montserrat tracking-wide">Fusing soft chimes & majestic synth pad landscape</p>
              </div>
              <button 
                onClick={handleToggleSound}
                className="px-3.5 py-1.5 rounded-xl text-[10px] font-sans-montserrat text-black bg-gradient-to-br from-amber-400 to-amber-600 hover:from-amber-300 hover:to-amber-500 transition-colors uppercase font-bold cursor-pointer"
              >
                Listen
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
