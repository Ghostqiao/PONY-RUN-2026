import React, { useState, useRef, useEffect } from 'react';
import { DesignConfig, Particle, ParticleShape, WinMusicStyle } from '../types';
import { X, Save, RotateCcw, Palette, Grid, Type, Sliders, Edit3, Database, Copy, Trash2, ArrowRight, Flame, Shapes, Music, Play } from 'lucide-react';
import { GAME_DESIGN } from '../designConfig';
import { audio } from '../audio';

interface DesignEditorProps {
  config: DesignConfig;
  onUpdate: (newConfig: DesignConfig) => void;
  isOpen: boolean;
  setIsOpen: (isOpen: boolean) => void;
}

// --- PREVIEW WINDOW COMPONENT ---
const PreviewWindow = ({ config }: { config: DesignConfig }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    let animId = 0;

    const render = () => {
        // Clear
        ctx.fillStyle = config.colors.background;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        // Ground Position (Lowered to allow more space for particles)
        const GROUND_Y = 200;

        // Ground
        ctx.fillStyle = config.colors.ink; // Simple
        ctx.fillRect(0, GROUND_Y, canvas.width, 1);

        // Sky Decoration (Mock)
        ctx.fillStyle = config.colors.ink; // Simple
        ctx.globalAlpha = 0.5;
        ctx.font = '20px monospace';
        ctx.fillText("*", 50, 50);
        ctx.fillText(".", 150, 80);
        ctx.fillText("^", 350, GROUND_Y - 20);
        ctx.globalAlpha = 1.0;

        // Helper to draw sprites
        const drawSprite = (sprite: string[], x: number, y: number, scale: number = 2, color: string = config.colors.ink) => {
            ctx.fillStyle = color;
            sprite.forEach((row, r) => {
                for(let c=0; c<row.length; c++) {
                    if(row[c] === '1') ctx.fillRect(x + c*scale, y + r*scale, scale, scale);
                }
            });
        };
        
        // Helper to draw text
         const drawText = (text: string, x: number, y: number, scale: number, color: string = config.colors.ink) => {
              let cx = x;
              for (let i = 0; i < text.length; i++) {
                  const char = text[i];
                  const shape = config.charMap[char] || config.charMap['?'] || config.charMap['A'];
                  if (shape) {
                      drawSprite(shape, cx, y, scale, color);
                      cx += (shape[0].length * scale) + scale;
                  }
              }
          }

        // 1. Running Pony (Animated)
        // Game runs at ~60fps, toggle every 6 frames
        const runSprite = Math.floor(frame / 15) % 2 === 0 ? config.sprites.run1 : config.sprites.run2;
        drawSprite(runSprite, 30, GROUND_Y - (runSprite.length * 2), 2, config.colors.ink);

        // 2. Jumping Pony
        drawSprite(config.sprites.jump, 90, (GROUND_Y - 20) - (config.sprites.jump.length * 2), 2, config.colors.ink);

        // 3. Fire Obstacle "2026" (Sample) with PARTICLES
        const digitScale = config.settings.digitScale || 5;
        const fireX = 160;
        const fireY = (GROUND_Y - 4) - (5 * digitScale);
        const fireW = (config.charMap['2'][0].length * digitScale + digitScale) * 2; // Rough width of "26"
        const fireH = 5 * digitScale;

        drawText("26", fireX, fireY, digitScale, config.colors.ink);

        // --- SIMULATE FIRE PARTICLES ---
        const fc = config.fireConfig || { minSize: 1, maxSize: 3, riseSpeed: 2.5, life: 0.5, intensity: 2, particleShape: 'square' as ParticleShape };
        const intensity = fc.intensity || 2;
        const particleShape = fc.particleShape || 'square';
        
        // Spawn
        for(let i=0; i<intensity; i++) {
           const size = Math.random() * (fc.maxSize - fc.minSize) + fc.minSize;
           const px = fireX + Math.random() * fireW;
           const py = fireY + fireH - (Math.random() * fireH * 0.8);
           const vy = -(Math.random() * (fc.riseSpeed * 0.8) + (fc.riseSpeed * 0.2));
           
           const r = Math.random();
           let color = config.colors.fire;
           if (r > 0.6) color = '#FFA500'; 
           else if (r > 0.3) color = '#FFA500';

           particlesRef.current.push({
               x: px, y: py, vx: (Math.random()-0.5), vy, 
               life: Math.random() * (fc.life*0.5) + (fc.life*0.5), 
               maxLife: 1, size, color: color!, isFire: true
           });
        }

        // Update & Draw Particles
        particlesRef.current.forEach(pt => {
             pt.x += pt.vx;
             pt.y += pt.vy;
             pt.life -= 0.05;
             pt.size *= 0.95;
             
             if(pt.life > 0) {
                 ctx.fillStyle = pt.color;
                 ctx.globalAlpha = pt.life;
                 
                 const px = Math.floor(pt.x);
                 const py = Math.floor(pt.y);
                 const s = pt.size;

                if (!pt.isFire || particleShape === 'square') {
                    ctx.fillRect(px, py, s, s);
                } else if (particleShape === 'circle') {
                    ctx.beginPath();
                    ctx.arc(px + s/2, py + s/2, s/2, 0, Math.PI * 2);
                    ctx.fill();
                } else if (particleShape === 'diamond') {
                    ctx.beginPath();
                    ctx.moveTo(px + s/2, py);
                    ctx.lineTo(px + s, py + s/2);
                    ctx.lineTo(px + s/2, py + s);
                    ctx.lineTo(px, py + s/2);
                    ctx.fill();
                } else if (particleShape === 'cross') {
                    const thickness = Math.max(1, s/3);
                    ctx.fillRect(px + (s-thickness)/2, py, thickness, s);
                    ctx.fillRect(px, py + (s-thickness)/2, s, thickness);
                }

                 ctx.globalAlpha = 1.0;
             }
        });
        particlesRef.current = particlesRef.current.filter(pt => pt.life > 0);
        
        // 4. Word Obstacle "TEXT"
        const wordScale = config.settings.wordScale || 2;
        drawText("TEXT", 300, (GROUND_Y - 4) - (5 * wordScale), wordScale);

        frame++;
        animId = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(animId);
  }, [config]);

  return (
    <div className="w-full h-64 border-b border-black relative shrink-0">
       <canvas 
        ref={canvasRef} 
        width={450} 
        height={256} 
        className="w-full h-full object-cover"
        style={{ imageRendering: 'pixelated' }} 
       />
       <div className="absolute top-1 left-2 text-[10px] font-bold opacity-50 pointer-events-none font-['Courier_Prime']" style={{ color: config.colors.ink }}>
          [ PREVIEW MODE ]
       </div>
    </div>
  );
};

export const DesignEditor: React.FC<DesignEditorProps> = ({ config, onUpdate, isOpen, setIsOpen }) => {
  const [activeTab, setActiveTab] = useState<'sprites' | 'colors' | 'words' | 'font' | 'data' | 'effects'>('sprites');
  const [activeSprite, setActiveSprite] = useState<'run1' | 'run2' | 'jump'>('run1');
  const [selectedChar, setSelectedChar] = useState<string>('A');
  const [importText, setImportText] = useState('');

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed top-4 right-4 z-50 bg-black text-white px-4 py-2 font-['Courier_Prime'] text-sm shadow-md hover:bg-gray-800 transition-colors"
      >
        [ EDIT DESIGN ]
      </button>
    );
  }

  const handleColorChange = (key: keyof DesignConfig['colors'], value: string) => {
    onUpdate({
      ...config,
      colors: { ...config.colors, [key]: value }
    });
  };

  const handleWordChange = (text: string) => {
    const words = text.split('\n').filter(w => w.trim().length > 0).map(w => w.toUpperCase());
    onUpdate({
      ...config,
      words
    });
  };

  const handleScaleChange = (type: 'word' | 'digit', value: number) => {
      onUpdate({
          ...config,
          settings: {
              ...config.settings,
              wordScale: type === 'word' ? value : (config.settings.wordScale || 2),
              digitScale: type === 'digit' ? value : (config.settings.digitScale || 5)
          }
      })
  }
  
  const handleMusicChange = (style: WinMusicStyle) => {
      onUpdate({
          ...config,
          settings: {
              ...config.settings,
              winMusicStyle: style
          }
      });
  }

  const handleFireConfigChange = (key: keyof DesignConfig['fireConfig'], value: any) => {
      onUpdate({
          ...config,
          fireConfig: {
              ...config.fireConfig,
              [key]: value
          }
      })
  }

  const togglePixel = (spriteKey: 'run1' | 'run2' | 'jump', row: number, col: number) => {
    const newSprite = [...config.sprites[spriteKey]];
    const currentRow = newSprite[row];
    const char = currentRow[col];
    const newChar = char === '1' ? '.' : '1';
    newSprite[row] = currentRow.substring(0, col) + newChar + currentRow.substring(col + 1);
    
    onUpdate({
      ...config,
      sprites: {
        ...config.sprites,
        [spriteKey]: newSprite
      }
    });
  };

  const clearSprite = (spriteKey: 'run1' | 'run2' | 'jump') => {
      if(!confirm('Clear this sprite?')) return;
      const rows = config.sprites[spriteKey].length;
      const cols = config.sprites[spriteKey][0].length;
      const emptySprite = Array(rows).fill('.'.repeat(cols));
      onUpdate({
          ...config,
          sprites: {
              ...config.sprites,
              [spriteKey]: emptySprite
          }
      });
  };

  const copySpriteTo = (targetKey: 'run1' | 'run2' | 'jump') => {
      if (targetKey === activeSprite) return;
      // Instant copy without confirmation for smoother workflow
      onUpdate({
          ...config,
          sprites: {
              ...config.sprites,
              [targetKey]: [...config.sprites[activeSprite]]
          }
      });
      // Switch to the target sprite so the user sees the result immediately
      setActiveSprite(targetKey);
  };

  const toggleCharPixel = (char: string, row: number, col: number) => {
    const map = { ...config.charMap };
    // Ensure char exists
    if (!map[char]) map[char] = ["00000", "00000", "00000", "00000", "00000"];

    const currentShape = [...map[char]];
    const currentRow = currentShape[row];
    const existingPixel = currentRow[col];
    const isFilled = existingPixel === '1';
    const newPixel = isFilled ? '0' : '1'; 
    
    currentShape[row] = currentRow.substring(0, col) + newPixel + currentRow.substring(col + 1);
    
    map[char] = currentShape;
    onUpdate({ ...config, charMap: map });
  };

  const resetDefaults = () => {
    if (confirm('Reset all design changes to default?')) {
      onUpdate({
        ...GAME_DESIGN
      });
    }
  };

  const handleImport = () => {
      try {
          const parsed = JSON.parse(importText);
          // Check if it's a partial color import or full config
          if (parsed.background && !parsed.colors) {
               // Likely just a color object
               onUpdate({
                   ...config,
                   colors: { ...config.colors, ...parsed }
               });
               alert('Color theme imported!');
          } else if(parsed.colors || parsed.sprites) {
              // Full or partial config
              onUpdate({
                   ...config, // Keep existing settings if missing in import
                   ...parsed,
                   settings: { ...config.settings, ...(parsed.settings || {}) },
                   fireConfig: { ...config.fireConfig, ...(parsed.fireConfig || {}) },
                   colors: { ...config.colors, ...(parsed.colors || {}) }
              });
              alert('Design imported successfully!');
          } else {
              alert('Invalid configuration format.');
          }
          setImportText('');
      } catch (e) {
          alert('Invalid JSON.');
      }
  }

  // Generate list of editable chars (A-Z, 0-9)
  const editableChars = [
      ...Array.from({length: 26}, (_, i) => String.fromCharCode(65 + i)),
      ...Array.from({length: 10}, (_, i) => String(i))
  ];

  const shapes: ParticleShape[] = ['square', 'circle', 'diamond', 'cross'];
  const musicStyles: WinMusicStyle[] = ['FANFARE', '8BIT', 'ETHEREAL', 'GROOVY', 'HEROIC', 'TECHNO', 'CLASSICAL'];

  const renderColorInput = (label: string, key: keyof DesignConfig['colors']) => (
     <div className="flex flex-col">
        <label className="text-[10px] font-bold mb-1 uppercase text-gray-600">{label}</label>
        <div className="flex gap-2 items-center">
            <input 
            type="color" 
            value={config.colors[key] || '#000000'}
            onChange={(e) => handleColorChange(key, e.target.value)}
            className="w-8 h-8 border border-black cursor-pointer"
            />
            <input 
            type="text" 
            value={config.colors[key] || ''}
            onChange={(e) => handleColorChange(key, e.target.value)}
            className="flex-1 p-1 border border-black font-mono text-xs uppercase"
            />
        </div>
     </div>
  );

  return (
    <div className="fixed inset-y-0 right-0 w-full md:w-[450px] bg-white border-l-2 border-black shadow-[-4px_0_10px_rgba(0,0,0,0.1)] z-50 flex flex-col font-['Courier_Prime'] overflow-hidden">
      {/* Header */}
      <div className="p-4 border-b border-black flex justify-between items-center bg-gray-50 shrink-0">
        <h2 className="font-bold text-lg">DESIGN_EDITOR.exe</h2>
        <button onClick={() => setIsOpen(false)} className="hover:bg-gray-200 p-1 rounded">
          <X size={20} />
        </button>
      </div>

      {/* --- PREVIEW WINDOW --- */}
      <PreviewWindow config={config} />

      {/* Tabs */}
      <div className="flex border-b border-black overflow-x-auto shrink-0">
        <button 
          onClick={() => setActiveTab('sprites')}
          className={`flex-1 min-w-[70px] p-2 flex flex-col md:flex-row items-center justify-center gap-2 text-xs md:text-sm ${activeTab === 'sprites' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
        >
          <Grid size={16} /> <span className="hidden md:inline">SPRITES</span>
        </button>
        <button 
          onClick={() => setActiveTab('effects')}
          className={`flex-1 min-w-[70px] p-2 flex flex-col md:flex-row items-center justify-center gap-2 text-xs md:text-sm ${activeTab === 'effects' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
        >
          <Flame size={16} /> <span className="hidden md:inline">EFFECTS</span>
        </button>
        <button 
          onClick={() => setActiveTab('font')}
          className={`flex-1 min-w-[70px] p-2 flex flex-col md:flex-row items-center justify-center gap-2 text-xs md:text-sm ${activeTab === 'font' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
        >
          <Edit3 size={16} /> <span className="hidden md:inline">FONT</span>
        </button>
        <button 
          onClick={() => setActiveTab('colors')}
          className={`flex-1 min-w-[70px] p-2 flex flex-col md:flex-row items-center justify-center gap-2 text-xs md:text-sm ${activeTab === 'colors' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
        >
          <Palette size={16} /> <span className="hidden md:inline">THEME</span>
        </button>
         <button 
          onClick={() => setActiveTab('data')}
          className={`flex-1 min-w-[70px] p-2 flex flex-col md:flex-row items-center justify-center gap-2 text-xs md:text-sm ${activeTab === 'data' ? 'bg-black text-white' : 'hover:bg-gray-100'}`}
        >
          <Database size={16} /> <span className="hidden md:inline">DATA</span>
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-gray-50">
        
        {/* SPRITE EDITOR */}
        {activeTab === 'sprites' && (
          <div className="flex flex-col gap-4">
            <div className="flex gap-2 mb-2">
              {(['run1', 'run2', 'jump'] as const).map(s => (
                <button
                  key={s}
                  onClick={() => setActiveSprite(s)}
                  className={`flex-1 py-1 text-xs border border-black ${activeSprite === s ? 'bg-black text-white' : 'bg-white'}`}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="bg-white p-4 border border-black shadow-[4px_4px_0_0_rgba(0,0,0,0.1)] self-center overflow-auto max-w-full">
              {config.sprites[activeSprite].map((row, r) => (
                <div key={r} className="flex">
                  {row.split('').map((char, c) => (
                    <div
                      key={`${r}-${c}`}
                      onMouseDown={(e) => togglePixel(activeSprite, r, c)}
                      onMouseEnter={(e) => {
                        if (e.buttons === 1) togglePixel(activeSprite, r, c);
                      }}
                      className="w-5 h-5 border-[0.5px] border-gray-200 cursor-pointer hover:border-gray-400"
                      style={{ 
                        backgroundColor: char === '1' ? (config.colors.ink) : 'transparent',
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>

            {/* QUICK COPY BUTTONS */}
            <div className="flex flex-col gap-2 bg-gray-100 p-3 border border-gray-200 rounded">
                <span className="font-bold text-xs text-gray-500 uppercase tracking-wide">Instant Copy To...</span>
                <div className="flex gap-2">
                    {(['run1', 'run2', 'jump'] as const).map(target => (
                        <button
                        key={`to-${target}`}
                        disabled={target === activeSprite}
                        onClick={() => copySpriteTo(target)}
                        className={`flex-1 py-3 px-2 border border-black text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-transform active:translate-y-0.5 ${
                            target === activeSprite 
                            ? 'hidden' 
                            : 'bg-white hover:bg-black hover:text-white'
                        }`}
                        >
                            <Copy size={12} /> {target.toUpperCase()}
                        </button>
                    ))}
                </div>
            </div>
            
            <div className="flex justify-between items-center mt-2">
                 <p className="text-xs text-gray-500">Draw your pony here!</p>
                 <button onClick={() => clearSprite(activeSprite)} className="text-xs flex items-center gap-1 text-red-600 hover:text-red-800">
                     <Trash2 size={12}/> CLEAR
                 </button>
            </div>
          </div>
        )}

        {/* EFFECTS EDITOR */}
        {activeTab === 'effects' && (
            <div className="flex flex-col gap-6">
                
                {/* VICTORY MUSIC SELECTOR */}
                <div className="bg-white p-4 border border-black">
                     <label className="block text-sm font-bold mb-3 flex items-center gap-2">
                        <Music size={16} /> WINNING MUSIC THEME
                     </label>
                     <div className="grid grid-cols-2 gap-2">
                        {musicStyles.map(style => (
                            <div key={style} className="flex items-center gap-1">
                                <button
                                    onClick={() => handleMusicChange(style)}
                                    className={`flex-1 py-2 px-2 text-xs border border-black font-bold uppercase ${config.settings.winMusicStyle === style ? 'bg-black text-white' : 'bg-white hover:bg-gray-100'}`}
                                >
                                    {style}
                                </button>
                                <button 
                                    onClick={() => { audio.init(); audio.playWin(style); }}
                                    className="p-2 border border-black bg-white hover:bg-gray-100"
                                    title="Preview"
                                >
                                    <Play size={12} fill="black" />
                                </button>
                            </div>
                        ))}
                     </div>
                </div>

                <div className="border-t border-gray-300"></div>

                {/* Particle Shape */}
                <div>
                  <label className="block text-sm font-bold mb-2 flex items-center gap-2">
                      <Shapes size={16} /> PARTICLE SHAPE
                  </label>
                  <div className="grid grid-cols-4 gap-2">
                      {shapes.map(shape => (
                          <button
                            key={shape}
                            onClick={() => handleFireConfigChange('particleShape', shape)}
                            className={`py-2 px-1 text-xs border border-black uppercase flex flex-col items-center gap-1 ${config.fireConfig?.particleShape === shape ? 'bg-black text-white' : 'bg-white hover:bg-gray-100'}`}
                          >
                             {/* Mini Icon for Shape */}
                             <div className={`w-3 h-3 ${config.fireConfig?.particleShape === shape ? 'bg-white' : 'bg-black'}`} style={{
                                 borderRadius: shape === 'circle' ? '50%' : shape === 'square' ? '0%' : '0%',
                                 transform: shape === 'diamond' ? 'rotate(45deg)' : 'none',
                                 clipPath: shape === 'cross' ? 'polygon(20% 0%, 0% 20%, 30% 50%, 0% 80%, 20% 100%, 50% 70%, 80% 100%, 100% 80%, 70% 50%, 100% 20%, 80% 0%, 50% 30%)' : 'none'
                             }} />
                             {shape}
                          </button>
                      ))}
                  </div>
                </div>

                {/* Min Size */}
                <div>
                    <label className="block text-sm font-bold mb-2 flex justify-between">
                        <span>MIN PARTICLE SIZE</span>
                        <span>{config.fireConfig?.minSize}px</span>
                    </label>
                    <input 
                        type="range" min="1" max="10" step="0.5"
                        value={config.fireConfig?.minSize || 2}
                        onChange={(e) => handleFireConfigChange('minSize', parseFloat(e.target.value))}
                        className="w-full accent-black"
                    />
                </div>

                {/* Max Size */}
                <div>
                    <label className="block text-sm font-bold mb-2 flex justify-between">
                        <span>MAX PARTICLE SIZE</span>
                        <span>{config.fireConfig?.maxSize}px</span>
                    </label>
                    <input 
                        type="range" min="2" max="20" step="0.5"
                        value={config.fireConfig?.maxSize || 4}
                        onChange={(e) => handleFireConfigChange('maxSize', parseFloat(e.target.value))}
                        className="w-full accent-black"
                    />
                </div>

                {/* Speed */}
                <div>
                    <label className="block text-sm font-bold mb-2 flex justify-between">
                        <span>RISE SPEED</span>
                        <span>{config.fireConfig?.riseSpeed}</span>
                    </label>
                    <input 
                        type="range" min="0.5" max="8" step="0.5"
                        value={config.fireConfig?.riseSpeed || 3}
                        onChange={(e) => handleFireConfigChange('riseSpeed', parseFloat(e.target.value))}
                        className="w-full accent-black"
                    />
                </div>

                 {/* Intensity */}
                 <div>
                    <label className="block text-sm font-bold mb-2 flex justify-between">
                        <span>INTENSITY</span>
                        <span>{config.fireConfig?.intensity} / frame</span>
                    </label>
                    <input 
                        type="range" min="1" max="10" step="1"
                        value={config.fireConfig?.intensity || 3}
                        onChange={(e) => handleFireConfigChange('intensity', parseFloat(e.target.value))}
                        className="w-full accent-black"
                    />
                </div>

                 {/* Life */}
                 <div>
                    <label className="block text-sm font-bold mb-2 flex justify-between">
                        <span>PARTICLE LIFE</span>
                        <span>{config.fireConfig?.life}</span>
                    </label>
                    <input 
                        type="range" min="0.1" max="2.0" step="0.1"
                        value={config.fireConfig?.life || 0.6}
                        onChange={(e) => handleFireConfigChange('life', parseFloat(e.target.value))}
                        className="w-full accent-black"
                    />
                </div>
            </div>
        )}

        {/* FONT EDITOR */}
        {activeTab === 'font' && (
          <div className="flex flex-col gap-6">
            
            {/* Scale Controls */}
            <div className="bg-white p-4 border border-black space-y-4">
                <div>
                  <label className="block text-sm font-bold mb-2 flex items-center gap-2">
                      <Sliders size={16} /> WORD SIZE: {config.settings.wordScale || 2}x
                  </label>
                  <input 
                      type="range" 
                      min="1" 
                      max="6" 
                      step="0.5"
                      value={config.settings.wordScale || 2}
                      onChange={(e) => handleScaleChange('word', parseFloat(e.target.value))}
                      className="w-full accent-black cursor-pointer"
                  />
                  <p className="text-xs text-gray-500 mt-1">For Health, Love, Career...</p>
                </div>
                
                <div className="pt-4 border-t border-gray-200">
                  <label className="block text-sm font-bold mb-2 flex items-center gap-2">
                      <Sliders size={16} /> FIRE DIGIT SIZE: {config.settings.digitScale || 5}x
                  </label>
                   <input 
                      type="range" 
                      min="3" 
                      max="10" 
                      step="0.5"
                      value={config.settings.digitScale || 5}
                      onChange={(e) => handleScaleChange('digit', parseFloat(e.target.value))}
                      className="w-full accent-black cursor-pointer"
                  />
                  <p className="text-xs text-gray-500 mt-1">For "2026" fire obstacles</p>
                </div>
            </div>

            {/* Character Selector */}
            <div>
                <label className="block text-sm font-bold mb-2">EDIT CHARACTER</label>
                <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto border border-gray-300 p-2 bg-white">
                    {editableChars.map(char => (
                        <button
                            key={char}
                            onClick={() => setSelectedChar(char)}
                            className={`w-8 h-8 flex items-center justify-center text-sm border ${selectedChar === char ? 'bg-black text-white border-black' : 'bg-white hover:bg-gray-100 border-gray-200'}`}
                        >
                            {char}
                        </button>
                    ))}
                </div>
            </div>

            {/* Grid Editor */}
            <div className="flex flex-col items-center">
                <div className="bg-white p-4 border border-black shadow-[4px_4px_0_0_rgba(0,0,0,0.1)]">
                  {(config.charMap[selectedChar] || ["00000","00000","00000","00000","00000"]).map((row, r) => (
                    <div key={r} className="flex">
                      {row.split('').map((char, c) => (
                        <div
                          key={`${r}-${c}`}
                          onMouseDown={() => toggleCharPixel(selectedChar, r, c)}
                          onMouseEnter={(e) => {
                            if (e.buttons === 1) toggleCharPixel(selectedChar, r, c);
                          }}
                          className="w-8 h-8 border-[0.5px] border-gray-200 cursor-pointer hover:border-gray-400"
                          style={{ 
                            backgroundColor: (char === '1') ? config.colors.ink : 'transparent',
                          }}
                        />
                      ))}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-center text-gray-500 mt-2">Editing Letter: "{selectedChar}"</p>
            </div>
          </div>
        )}

        {/* WORDS EDITOR */}
        {activeTab === 'words' && (
          <div className="flex flex-col gap-4 h-full">
            <label className="block text-sm font-bold">CHALLENGE WORDS</label>
            <p className="text-xs text-gray-500">One word per line. These will appear as standard obstacles.</p>
            <textarea
              className="w-full h-64 p-3 border border-black font-mono text-sm resize-none focus:outline-none focus:ring-1 focus:ring-black"
              value={config.words.join('\n')}
              onChange={(e) => handleWordChange(e.target.value)}
            />
          </div>
        )}

        {/* COLOR EDITOR */}
        {activeTab === 'colors' && (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-4">
                 {renderColorInput('Background', 'background')}
                 {renderColorInput('Main Ink / Text', 'ink')}
                 {renderColorInput('UI Accent', 'accent')}
            </div>
            
            <div className="border-t border-gray-300 my-2 pt-2">
                <h4 className="font-bold text-xs mb-2">FIRE EFFECT</h4>
                <div className="grid grid-cols-2 gap-4">
                    {renderColorInput('Main Fire', 'fire')}
                </div>
            </div>
          </div>
        )}

        {/* DATA TAB */}
        {activeTab === 'data' && (
            <div className="flex flex-col gap-4">
                
                {/* THEME EXPORT (COLORS ONLY) */}
                <div className="bg-white p-3 border border-black shadow-sm">
                    <label className="block text-sm font-bold mb-1">EXPORT THEME (COLORS ONLY)</label>
                    <p className="text-[10px] text-gray-500 mb-2">Copy this to share just your color palette.</p>
                    <div className="relative">
                        <textarea 
                            readOnly 
                            className="w-full h-24 p-2 border border-gray-300 text-xs font-mono bg-gray-50 resize-none"
                            value={JSON.stringify(config.colors, null, 2)}
                        />
                        <button 
                            onClick={() => {
                                navigator.clipboard.writeText(JSON.stringify(config.colors, null, 2));
                                alert('Color theme copied!');
                            }}
                            className="absolute bottom-2 right-2 bg-black text-white px-2 py-1 text-[10px] flex items-center gap-1 hover:bg-gray-800"
                        >
                            <Copy size={10} /> COPY COLORS
                        </button>
                    </div>
                </div>

                <div className="border-t border-gray-300"></div>

                {/* FULL CONFIG EXPORT */}
                <div>
                    <label className="block text-sm font-bold mb-1">FULL CONFIGURATION</label>
                    <div className="relative">
                        <textarea 
                            readOnly 
                            className="w-full h-32 p-2 border border-black text-xs font-mono bg-gray-50"
                            value={JSON.stringify(config, null, 2)}
                        />
                        <button 
                            onClick={() => {
                                navigator.clipboard.writeText(JSON.stringify(config, null, 2));
                                alert('Full config copied to clipboard!');
                            }}
                            className="absolute bottom-2 right-2 bg-black text-white px-3 py-1 text-xs flex items-center gap-1 hover:bg-gray-800"
                        >
                            <Copy size={12} /> COPY ALL
                        </button>
                    </div>
                </div>
                
                <div className="border-t border-black my-2"></div>
                
                <label className="block text-sm font-bold">IMPORT DATA</label>
                <p className="text-xs text-gray-500 mb-1">Paste a Theme (JSON) or Full Config here.</p>
                <textarea 
                    className="w-full h-24 p-2 border border-black text-xs font-mono"
                    placeholder="{ ... }"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                />
                <button 
                    onClick={handleImport}
                    className="self-end bg-black text-white px-4 py-2 text-xs font-bold hover:bg-gray-800"
                >
                    LOAD DATA
                </button>
            </div>
        )}

      </div>

      {/* Footer */}
      <div className="p-4 border-t border-black bg-gray-50 flex gap-2 shrink-0">
        <button 
          onClick={resetDefaults}
          className="flex-1 py-2 px-4 border border-black text-xs font-bold hover:bg-red-50 text-red-600 flex items-center justify-center gap-2"
        >
          <RotateCcw size={14} /> RESET DEFAULTS
        </button>
      </div>
    </div>
  );
};