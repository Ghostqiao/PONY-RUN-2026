import React from 'react';
import { GameState } from '../types';
import { Monitor, Layout, AlertTriangle, Type } from 'lucide-react';

interface DevToolsProps {
  gameState: GameState;
  setGameState: (state: GameState) => void;
  score: number;
  setScore: (score: number) => void;
}

export const DevTools: React.FC<DevToolsProps> = ({ 
  gameState, 
  setGameState, 
  score, 
  setScore 
}) => {
  return (
    <div className="fixed bottom-4 left-4 z-50 bg-black text-white p-4 font-sans text-xs shadow-lg rounded w-64 border border-gray-700 opacity-90 hover:opacity-100 transition-opacity">
      <div className="flex items-center gap-2 mb-3 border-b border-gray-700 pb-2">
        <Monitor size={14} className="text-green-400" />
        <span className="font-bold tracking-wider">UI DEV MODE</span>
      </div>

      {/* FORCE STATE CONTROLS */}
      <div className="mb-4">
        <label className="block text-gray-400 mb-2 font-bold text-[10px] uppercase">Force Screen State</label>
        <div className="grid grid-cols-2 gap-1">
          <button 
            onClick={() => setGameState(GameState.START)}
            className={`py-2 px-1 text-center border rounded ${gameState === GameState.START ? 'bg-green-600 border-green-500' : 'bg-gray-800 border-gray-600 hover:bg-gray-700'}`}
          >
            START
          </button>
          <button 
            onClick={() => setGameState(GameState.PLAYING)}
            className={`py-2 px-1 text-center border rounded ${gameState === GameState.PLAYING ? 'bg-green-600 border-green-500' : 'bg-gray-800 border-gray-600 hover:bg-gray-700'}`}
          >
            HUD (PLAY)
          </button>
          <button 
            onClick={() => setGameState(GameState.GAME_OVER)}
            className={`py-2 px-1 text-center border rounded ${gameState === GameState.GAME_OVER ? 'bg-green-600 border-green-500' : 'bg-gray-800 border-gray-600 hover:bg-gray-700'}`}
          >
            LOSE SCREEN
          </button>
           <button 
            onClick={() => setGameState(GameState.WIN)}
            className={`py-2 px-1 text-center border rounded ${gameState === GameState.WIN ? 'bg-green-600 border-green-500' : 'bg-gray-800 border-gray-600 hover:bg-gray-700'}`}
          >
            WIN SCREEN
          </button>
        </div>
      </div>

      {/* SCORE PREVIEW */}
      <div>
        <label className="block text-gray-400 mb-2 font-bold text-[10px] uppercase flex justify-between">
          <span>Preview Score</span>
          <span className="text-white">{score}</span>
        </label>
        <input 
          type="range" 
          min="0" 
          max="9999" 
          value={score}
          onChange={(e) => setScore(parseInt(e.target.value))}
          className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-green-500"
        />
        <div className="flex justify-between mt-1 text-[10px] text-gray-500">
           <button onClick={() => setScore(0)} className="hover:text-white">0</button>
           <button onClick={() => setScore(125)} className="hover:text-white">125</button>
           <button onClick={() => setScore(8888)} className="hover:text-white">8888</button>
        </div>
      </div>
      
      <div className="mt-4 pt-3 border-t border-gray-800 text-[10px] text-gray-500 leading-tight">
        Use these controls to style components in <code>GameUI.tsx</code> without playing the game.
      </div>
    </div>
  );
};