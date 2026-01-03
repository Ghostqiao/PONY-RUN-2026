import React, { useState, useEffect } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { DesignEditor } from './components/DesignEditor';
import { DevTools } from './components/DevTools';
import { GameState, DesignConfig } from './types';
import { GAME_DESIGN } from './designConfig';
import { audio } from './audio';

// --- PIXEL STAR COMPONENT ---
const PixelStar = ({ color, size = 20 }: { color: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 10 10" fill="none" xmlns="http://www.w3.org/2000/svg" shapeRendering="crispEdges">
    <rect x="4" y="0" width="2" height="2" fill={color} />
    <rect x="4" y="8" width="2" height="2" fill={color} />
    <rect x="0" y="4" width="2" height="2" fill={color} />
    <rect x="8" y="4" width="2" height="2" fill={color} />
    <rect x="2" y="2" width="6" height="6" fill={color} />
  </svg>
);

// --- STAR FRAME COMPONENT ---
const StarFrame = ({ children, config }: { children: React.ReactNode; config: DesignConfig }) => {
  // Use the main theme color (ink) for all stars
  const starColor = config.colors.ink; 
  
  // Calculate repeating pattern for top/bottom
  const horizontalStars = Array.from({ length: 16 }).map((_, i) => (
    <PixelStar key={i} color={starColor} size={16} />
  ));

  // Calculate repeating pattern for sides
  const verticalStars = Array.from({ length: 3 }).map((_, i) => (
    <PixelStar key={i} color={starColor} size={16} />
  ));

  return (
    <div className="relative inline-flex flex-col items-center gap-2 p-2">
      {/* Top Border */}
      <div className="flex gap-2">
        {horizontalStars}
      </div>

      <div className="flex items-center gap-3 w-full justify-between">
         {/* Left Border */}
         <div className="flex flex-col gap-3">
            {verticalStars}
         </div>

         {/* Content */}
         <div className="px-6 py-2">
            {children}
         </div>

         {/* Right Border */}
         <div className="flex flex-col gap-3">
            {verticalStars}
         </div>
      </div>

      {/* Bottom Border */}
      <div className="flex gap-2">
        {horizontalStars}
      </div>
    </div>
  );
};

export default function App() {
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [playerName, setPlayerName] = useState('');
  const [playerImage, setPlayerImage] = useState<string | null>(null);
  
  // Design Config State (persisted in localStorage)
  const [config, setConfig] = useState<DesignConfig>(() => {
    // Use the v11 key to ensure we load the default settings (Fanfare)
    const saved = localStorage.getItem('ponyRunDesign_v11'); 
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        return { 
          ...GAME_DESIGN, 
          ...parsed,
          // Ensure nested objects are merged properly
          colors: { ...GAME_DESIGN.colors, ...(parsed.colors || {}) },
          settings: { ...GAME_DESIGN.settings, ...(parsed.settings || {}) },
          wordEmojis: { ...GAME_DESIGN.wordEmojis, ...(parsed.wordEmojis || {}) },
          fireConfig: { ...GAME_DESIGN.fireConfig, ...(parsed.fireConfig || {}) }
        };
      } catch (e) {
        return GAME_DESIGN;
      }
    }
    return GAME_DESIGN;
  });

  const [isEditorOpen, setIsEditorOpen] = useState(false);

  useEffect(() => {
    const savedScore = localStorage.getItem('ponyRunHighscore');
    if (savedScore) {
      setHighScore(parseInt(savedScore, 10));
    }
    const savedName = localStorage.getItem('ponyRunPlayerName');
    if (savedName) {
      setPlayerName(savedName);
    }
  }, []);

  // Save config changes from the UI editor
  useEffect(() => {
    localStorage.setItem('ponyRunDesign_v11', JSON.stringify(config));
  }, [config]);

  // Save player name
  useEffect(() => {
    localStorage.setItem('ponyRunPlayerName', playerName);
  }, [playerName]);

  // Try to init audio on any click in the app (required for browser policy)
  const handleInteraction = () => {
    audio.init();
  };

  return (
    <div 
        className="w-full h-screen flex flex-col items-center justify-center transition-colors duration-300 relative overflow-hidden"
        style={{ backgroundColor: config.colors.background, color: config.colors.ink }}
        onClick={handleInteraction}
    >
      {/* SCANLINE OVERLAY */}
      <div className="absolute inset-0 pointer-events-none z-50 mix-blend-overlay opacity-30" 
           style={{ 
             background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255,0,0,0.06), rgba(0,255,0,0.02), rgba(0,0,255,0.06))',
             backgroundSize: '100% 4px, 6px 100%'
           }} 
      />

      {/* TITLE WITH STAR FRAME */}
      <div className="mb-6 md:mb-10 text-center z-10 select-none relative group transform hover:scale-[1.02] transition-transform duration-300">
        <StarFrame config={config}>
             <h1 
                className="text-5xl md:text-7xl font-black tracking-widest font-['Courier_Prime'] leading-none"
                style={{ 
                    color: config.colors.ink,
                    textShadow: `3px 3px 0px ${config.colors.ink}40`
                }}
            >
            PONY RUN
            </h1>
        </StarFrame>
      </div>

      <div 
        className="relative w-full max-w-4xl aspect-[16/9] max-h-[60vh] md:max-h-[600px] md:rounded-sm overflow-hidden border-4 shadow-[8px_8px_0px_0px_rgba(0,0,0,0.2)] shrink-0 mx-4 z-10"
        style={{ 
            borderColor: config.colors.ink,
            backgroundColor: config.colors.background
        }}
      >
        <GameCanvas 
          gameState={gameState} 
          setGameState={setGameState}
          score={score}
          setScore={setScore}
          highScore={highScore}
          setHighScore={setHighScore}
          config={config}
          playerName={playerName}
          setPlayerName={setPlayerName}
          playerImage={playerImage}
          setPlayerImage={setPlayerImage}
        />
        
        {/* Editor Overlay */}
        <DesignEditor 
          config={config} 
          onUpdate={setConfig} 
          isOpen={isEditorOpen}
          setIsOpen={setIsEditorOpen}
        />
      </div>
      
      <div 
        className="mt-6 text-sm text-center hidden md:block font-bold tracking-widest opacity-80 font-['Courier_Prime'] z-10"
        style={{ color: config.colors.ink }}
      >
        [ SPACE TO JUMP ]
      </div>

      {/* Developer Tools for UI Design */}
      <DevTools 
        gameState={gameState}
        setGameState={setGameState}
        score={score}
        setScore={setScore}
      />
    </div>
  );
}