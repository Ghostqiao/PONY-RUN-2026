export enum GameState {
  START = 'START',
  PLAYING = 'PLAYING',
  GAME_OVER = 'GAME_OVER',
  WIN = 'WIN'
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  isFire?: boolean;
}

export interface FloatingEmoji {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  char: string;
  scale: number;
}

export interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
  char: string;
  passed: boolean;
  id: number;
  isFire: boolean;
  isLast: boolean;
}

export interface Player {
  x: number;
  y: number;
  dy: number;
  width: number;
  height: number;
  isJumping: boolean;
  jumpCount: number;
  frame: number;
}

export type ParticleShape = 'square' | 'circle' | 'diamond' | 'cross';

export type WinMusicStyle = 'FANFARE' | '8BIT' | 'ETHEREAL' | 'GROOVY' | 'HEROIC' | 'TECHNO' | 'CLASSICAL';

export interface FireConfig {
  minSize: number;
  maxSize: number;
  riseSpeed: number;
  life: number;
  intensity: number;
  particleShape: ParticleShape; 
}

export interface DesignConfig {
  colors: {
    background: string;
    ink: string;           // Main Theme Color (Blue)
    accent: string;        // UI Highlights
    fire: string;          // Fire Color
  };
  words: string[];
  wordEmojis: Record<string, string>;
  sprites: {
    run1: string[];
    run2: string[];
    jump: string[];
  };
  charMap: Record<string, string[]>;
  settings: {
    wordScale: number;
    digitScale: number;
    showName: boolean;
    winMusicStyle: WinMusicStyle;
  };
  fireConfig: FireConfig;
}