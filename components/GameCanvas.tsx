import React, { useRef, useEffect, useCallback } from 'react';
import { GameState, Particle, Obstacle, Player, DesignConfig } from '../types';
import { GameUI } from './GameUI';
import { audio } from '../audio';

/**
 * =============================================================================
 *  GAME CANVAS & LOGIC
 * =============================================================================
 */

// --- CONSTANTS & CONFIG ---
const CANVAS_WIDTH = 320;
const CANVAS_HEIGHT = 180;
const GROUND_Y = 168; // Horizon level

const GRAVITY = 0.15;
const JUMP_FORCE = -4; 
const DOUBLE_JUMP_FORCE = -3;
const TRIPLE_JUMP_FORCE = -4; // Higher force for the 3rd jump
const SPEED = 2;
const SPAWN_RATE = 140; 
const PLAYER_SCALE = 2; 

// --- NARRATIVE SEQUENCES ---
const FIRE_SEQUENCE = ['2', '0', '2', '6'];

enum Phase {
    PART1,
    PART2,
    PART3,
    FIRE,
    FINISHED
}

// --- DECORATION TYPES FOR BACKGROUND ---
interface Decoration {
    x: number;
    y: number;
    char: string;
    speedFactor: number; // 0.1 for far bg, 0.5 for mid
    opacity: number;     // Current opacity 0.0 - 1.0
    fadeSpeed: number;   // Amount to change opacity per frame (0 for static objects)
}

interface GameCanvasProps {
  gameState: GameState;
  setGameState: (state: GameState) => void;
  score: number;
  setScore: (score: number) => void;
  highScore: number;
  setHighScore: (score: number) => void;
  config: DesignConfig;
  playerName: string;
  setPlayerName: (name: string) => void;
  playerImage: string | null;
  setPlayerImage: (img: string | null) => void;
}

export const GameCanvas: React.FC<GameCanvasProps> = ({
  gameState,
  setGameState,
  score,
  setScore,
  highScore,
  setHighScore,
  config,
  playerName,
  setPlayerName,
  playerImage,
  setPlayerImage
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const requestRef = useRef<number>(0);
  
  const playerRef = useRef<Player>({
    x: 40,
    y: GROUND_Y - 28,
    dy: 0,
    width: 28,
    height: 28,
    isJumping: false,
    jumpCount: 0,
    frame: 0,
  });
  
  const obstaclesRef = useRef<Obstacle[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const decorationsRef = useRef<Decoration[]>([]);

  const frameCountRef = useRef<number>(0);
  const scoreRef = useRef<number>(0);
  
  // Sequence Logic
  const currentPhaseRef = useRef<Phase>(Phase.PART1);
  const wordQueueRef = useRef<string[]>([]);
  const fireIndexRef = useRef<number>(0);
  
  // Store the split phases based on config
  const phasesRef = useRef<{p1: string[], p2: string[], p3: string[]}>({ p1: [], p2: [], p3: [] });

  // Helper to shuffle arrays
  const shuffle = (array: string[]) => {
      const newArray = [...array];
      for (let i = newArray.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
      }
      return newArray;
  };

  // Helper to generate background
  const initBackground = () => {
      const decorations: Decoration[] = [];
      
      // Mountains (Far back) - made of ^ and /\
      for (let i = 0; i < 20; i++) {
          decorations.push({
              x: Math.random() * CANVAS_WIDTH,
              y: GROUND_Y - 10 - Math.random() * 40,
              char: Math.random() > 0.5 ? '^' : '/\\',
              speedFactor: 0.1,
              opacity: 0.4, // Static opacity
              fadeSpeed: 0
          });
      }

      // Stars (Sky) - made of * and .
      for (let i = 0; i < 30; i++) {
          decorations.push({
              x: Math.random() * CANVAS_WIDTH,
              y: Math.random() * (GROUND_Y - 60),
              char: Math.random() > 0.7 ? '*' : '.',
              speedFactor: 0.05,
              opacity: Math.random() * 0.8 + 0.2, // Random initial opacity
              // Random fade speed and direction
              fadeSpeed: (Math.random() * 0.03 + 0.01) * (Math.random() > 0.5 ? 1 : -1)
          });
      }
      
      // Clouds
      for (let i = 0; i < 5; i++) {
           decorations.push({
              x: Math.random() * CANVAS_WIDTH,
              y: Math.random() * 60,
              char: '~~~~',
              speedFactor: 0.2,
              opacity: 0.4, // Static opacity
              fadeSpeed: 0
          });
      }

      decorationsRef.current = decorations.sort((a,b) => a.speedFactor - b.speedFactor);
  };

  // Initialize / Reset Game
  const initGame = useCallback(() => {
    // Calculate sprite dimensions dynamically from the config
    const spriteRows = config.sprites.run1.length;
    const spriteCols = config.sprites.run1[0].length;
    
    playerRef.current = {
      x: 40,
      y: GROUND_Y - (spriteRows * PLAYER_SCALE),
      dy: 0,
      width: spriteCols * PLAYER_SCALE,
      height: spriteRows * PLAYER_SCALE,
      isJumping: false,
      jumpCount: 0,
      frame: 0,
    };
    obstaclesRef.current = [];
    particlesRef.current = [];
    initBackground();

    scoreRef.current = 0;
    setScore(0);
    frameCountRef.current = 0;
    
    // Split config words into 3 narrative phases
    const allWords = [...config.words];
    const chunkSize = Math.ceil(allWords.length / 3);
    
    phasesRef.current = {
        p1: allWords.slice(0, chunkSize),
        p2: allWords.slice(chunkSize, chunkSize * 2),
        p3: allWords.slice(chunkSize * 2)
    };
    
    // Reset Sequence
    currentPhaseRef.current = Phase.PART1;
    // Default to at least one word if empty to prevent immediate finish
    wordQueueRef.current = shuffle(phasesRef.current.p1.length > 0 ? phasesRef.current.p1 : ["READY?"]);
    fireIndexRef.current = 0;

  }, [setScore, config.sprites, config.words]);

  // Jump Logic
  const handleJump = useCallback(() => {
    if (gameState === GameState.PLAYING) {
      const p = playerRef.current;
      
      // Ground Jump
      if (!p.isJumping) {
        p.dy = JUMP_FORCE;
        p.isJumping = true;
        p.jumpCount = 1;
        audio.playJump(); // SOUND
      } 
      // Multi-Jump (Mid-air) - Allow up to 3 jumps (Ground=1, Air1=2, Air2=3)
      else if (p.jumpCount < 3) {
        p.jumpCount++;
        
        if (p.jumpCount === 2) {
            p.dy = DOUBLE_JUMP_FORCE;
        } else {
            // Third Jump is Higher
            p.dy = TRIPLE_JUMP_FORCE;
        }
        
        createParticles(p.x, p.y + p.height, p.width, 5, 3, false);
        audio.playJump(); // SOUND
      }
      
    } else if (gameState === GameState.GAME_OVER || gameState === GameState.WIN) {
       initGame();
       setGameState(GameState.PLAYING);
       audio.playClick(); // SOUND
    }
  }, [gameState, initGame, setGameState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        if (document.activeElement?.tagName === 'INPUT') return;
        e.preventDefault();
        handleJump();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleJump]);

  const handleTouch = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).tagName === 'INPUT') return;
    if ((e.target as HTMLElement).tagName === 'BUTTON') return;
    e.preventDefault();
    handleJump();
  };

  // --- OBSTACLE SPAWNING LOGIC (NARRATIVE) ---
  const spawnObstacle = () => {
    if (currentPhaseRef.current === Phase.FINISHED) return;

    let content = "";
    let isFire = false;
    let isLast = false;
    let scale = config.settings.wordScale || 2;
    let hoverOffset = 0;

    // Check phase transitions
    if (currentPhaseRef.current !== Phase.FIRE && wordQueueRef.current.length === 0) {
        // Current word phase done, move to next
        if (currentPhaseRef.current === Phase.PART1) {
            currentPhaseRef.current = Phase.PART2;
            wordQueueRef.current = shuffle(phasesRef.current.p2);
        } else if (currentPhaseRef.current === Phase.PART2) {
            currentPhaseRef.current = Phase.PART3;
            wordQueueRef.current = shuffle(phasesRef.current.p3);
        } else if (currentPhaseRef.current === Phase.PART3) {
            currentPhaseRef.current = Phase.FIRE;
            fireIndexRef.current = 0;
        }
    }

    // Determine content based on phase
    if (currentPhaseRef.current === Phase.FIRE) {
        // --- FIRE SEQUENCE ---
        content = FIRE_SEQUENCE[fireIndexRef.current];
        isFire = true;
        scale = config.settings.digitScale || 5;
        // Fire always floats a specific amount
        hoverOffset = 16;
        
        // Mark the last one (The '6' at index 3)
        if (fireIndexRef.current === FIRE_SEQUENCE.length - 1) {
            isLast = true;
        }
        
        fireIndexRef.current++;
        if (fireIndexRef.current >= FIRE_SEQUENCE.length) {
            currentPhaseRef.current = Phase.FINISHED; // Stop spawning
        }
    } else {
        // --- WORD PHASES (1, 2, 3) ---
        if (wordQueueRef.current.length > 0) {
             content = wordQueueRef.current.shift() || "BUG";
        } else {
             if (currentPhaseRef.current === Phase.PART1) {
                currentPhaseRef.current = Phase.PART2;
                wordQueueRef.current = shuffle(phasesRef.current.p2);
            } else if (currentPhaseRef.current === Phase.PART2) {
                currentPhaseRef.current = Phase.PART3;
                wordQueueRef.current = shuffle(phasesRef.current.p3);
            } else if (currentPhaseRef.current === Phase.PART3) {
                currentPhaseRef.current = Phase.FIRE;
                fireIndexRef.current = 0;
            }
            // If we switched to Fire, call recursively to spawn fire immediately
            if ((currentPhaseRef.current as Phase) === Phase.FIRE) {
                spawnObstacle();
                return;
            }
            // If still no words (empty phases), recurse
            if (wordQueueRef.current.length === 0 && currentPhaseRef.current !== Phase.FIRE) {
                 spawnObstacle();
                 return;
            }
            if (wordQueueRef.current.length > 0) {
                content = wordQueueRef.current.shift()!;
            } else {
                return; 
            }
        }
        
        isFire = false;
        scale = config.settings.wordScale || 2;
        
        // --- RANDOM HEIGHT DISTRIBUTION ---
        const r = Math.random(); 
        if (r > 0.7) {
            hoverOffset = 32 + Math.random() * 8; 
        } else if (r > 0.4) {
            hoverOffset = 18 + Math.random() * 8;
        } else {
            hoverOffset = 8 + Math.random() * 5;
        }
    }
    
    // Calculate width & height (Handling multiline)
    const lines = content.split('\n');
    let maxWidth = 0;
    
    lines.forEach(line => {
        let w = 0;
        for (let i = 0; i < line.length; i++) {
            const charCode = line[i];
            const shape = config.charMap[charCode] || config.charMap['?'] || config.charMap['A']; 
            if (shape) {
                w += (shape[0].length * scale) + scale; 
            }
        }
        if (w > maxWidth) maxWidth = w;
    });

    const obstacleHeight = lines.length * 6 * scale; 

    obstaclesRef.current.push({
      x: CANVAS_WIDTH,
      y: GROUND_Y - obstacleHeight - hoverOffset,
      width: maxWidth,
      height: obstacleHeight,
      char: content, 
      passed: false,
      id: Date.now(),
      isFire: isFire,
      isLast: isLast
    });
  };

  const createParticles = (x: number, y: number, width: number, height: number, count: number, isFire: boolean) => {
    const fireColorPrimary = config.colors.fire || '#FF4500';
    const fc = config.fireConfig || { minSize: 1, maxSize: 3, riseSpeed: 2.5, life: 0.5 }; 

    for (let i = 0; i < count; i++) {
      let px, py, vx, vy, size, color, life;
      
      if (isFire) {
          // DYNAMIC FIRE EFFECT
          px = x + Math.random() * width;
          py = y + height - (Math.random() * height * 0.8); 
          
          vx = (Math.random() - 0.5) * 1; 
          vy = -(Math.random() * (fc.riseSpeed * 0.8) + (fc.riseSpeed * 0.2)); 
          size = Math.random() * (fc.maxSize - fc.minSize) + fc.minSize; 
          life = Math.random() * (fc.life * 0.5) + (fc.life * 0.5); 
          
          const r = Math.random();
          // Mix between Primary and variants of orange
          if (r > 0.6) color = '#FFA500'; 
          else if (r > 0.3) color = '#FFD700'; 
          else color = fireColorPrimary;
      } else {
          px = x + Math.random() * width;
          py = y + Math.random() * height;
          vx = (Math.random() - 0.5) * 2;
          vy = -(Math.random() * 1 + 0.2);
          size = Math.random() * 2 + 1;
          life = 1.0;
          color = config.colors.ink;
      }
      
      particlesRef.current.push({
        x: px,
        y: py,
        vx,
        vy,
        life,
        maxLife: life,
        size,
        color,
        isFire 
      });
    }
  };

  // --- MAIN GAME LOOP ---
  const update = () => {
    if (gameState !== GameState.PLAYING) return;

    frameCountRef.current++;
    const p = playerRef.current;

    // Physics
    p.dy += GRAVITY;
    p.y += p.dy;

    if (p.y < 0) { p.y = 0; p.dy = 0; }

    if (p.y + p.height >= GROUND_Y) {
        p.y = GROUND_Y - p.height;
        p.dy = 0;
        p.isJumping = false;
        p.jumpCount = 0;
    }

    if (frameCountRef.current % 6 === 0) { 
        p.frame = (p.frame + 1) % 2;
    }

    if (frameCountRef.current % SPAWN_RATE === 0) {
        spawnObstacle();
    }
    
    // Update Decor (Parallax & Twinkle)
    decorationsRef.current.forEach(d => {
        d.x -= SPEED * d.speedFactor;
        if(d.x < -20) d.x = CANVAS_WIDTH + 20;

        // Twinkle Logic: If object has fade speed, pulse opacity
        if (d.fadeSpeed !== 0) {
            d.opacity += d.fadeSpeed;
            if (d.opacity >= 1) {
                d.opacity = 1;
                d.fadeSpeed = -Math.abs(d.fadeSpeed); // Start fading out
            } else if (d.opacity <= 0.2) {
                d.opacity = 0.2;
                d.fadeSpeed = Math.abs(d.fadeSpeed); // Start fading in
            }
        }
    });

    // Update Obstacles
    obstaclesRef.current.forEach(obs => {
        obs.x -= SPEED;
        
        if (obs.isFire) {
             const intensity = config.fireConfig?.intensity || 3;
             createParticles(obs.x, obs.y, obs.width, obs.height, intensity, true);
        } else {
             if (Math.random() > 0.95) {
                createParticles(obs.x, obs.y, obs.width, obs.height, 1, false);
            }
        }

        if (!obs.passed && obs.x + obs.width < p.x) {
            obs.passed = true;
            scoreRef.current += 1;
            setScore(scoreRef.current);

            // --- WIN CONDITION CHECK ---
            if (obs.isLast) {
               handleWin();
            }
        }
    });
    obstaclesRef.current = obstaclesRef.current.filter(o => o.x > -300);

    // Collision
    const paddingX = 8; 
    const paddingY = 6;
    const pBox = {
        l: p.x + paddingX,
        r: p.x + p.width - paddingX,
        t: p.y + paddingY,
        b: p.y + p.height - paddingY
    };

    for (const obs of obstaclesRef.current) {
        if (obs.passed) continue; 

        const oBox = {
            l: obs.x,
            r: obs.x + obs.width,
            t: obs.y,
            b: obs.y + obs.height
        };

        if (pBox.r > oBox.l && pBox.l < oBox.r && pBox.b > oBox.t && pBox.t < oBox.b) {
            handleGameOver();
        }
    }

    // Update Particles
    particlesRef.current.forEach(pt => {
        pt.x += pt.vx;
        pt.y += pt.vy;
        
        if (pt.isFire) {
            pt.life -= 0.05; 
            pt.size *= 0.95; 
            pt.x += (Math.random() - 0.5) * 2; 
        } else {
            pt.life -= 0.05;
        }
    });
    particlesRef.current = particlesRef.current.filter(pt => pt.life > 0 && pt.size > 0.5);
  };

  const handleGameOver = () => {
    setGameState(GameState.GAME_OVER);
    audio.playGameOver(); // SOUND
    if (scoreRef.current > highScore) {
      setHighScore(scoreRef.current);
      localStorage.setItem('ponyRunHighscore', scoreRef.current.toString());
    }
  };

  const handleWin = () => {
      setGameState(GameState.WIN);
      audio.playWin(config.settings.winMusicStyle); // PASS SELECTED STYLE
      if (scoreRef.current > highScore) {
        setHighScore(scoreRef.current);
        localStorage.setItem('ponyRunHighscore', scoreRef.current.toString());
      }
  };

  // --- DRAWING ---
  const drawPixelSprite = (ctx: CanvasRenderingContext2D, sprite: string[], x: number, y: number, scale: number, color: string = config.colors.ink) => {
    ctx.fillStyle = color;
    const drawX = Math.floor(x);
    const drawY = Math.floor(y);

    sprite.forEach((row, r) => {
        for (let c = 0; c < row.length; c++) {
            if (row[c] === '1') {
                ctx.fillRect(drawX + c * scale, drawY + r * scale, scale, scale);
            }
        }
    });
  };

  const drawWord = (ctx: CanvasRenderingContext2D, word: string, x: number, y: number, scale: number, color: string = config.colors.ink) => {
      const lines = word.split('\n');
      
      const lineWidths = lines.map(line => {
          let w = 0;
          for (let i = 0; i < line.length; i++) {
              const char = line[i];
              const shape = config.charMap[char] || config.charMap['?'] || config.charMap['A'];
              if (shape) {
                  w += (shape[0].length * scale) + scale;
              }
          }
          return w;
      });
      const maxLineWidth = Math.max(...lineWidths);
      const lineHeight = 6 * scale; 

      lines.forEach((line, index) => {
          const currentLineWidth = lineWidths[index];
          const xOffset = Math.floor((maxLineWidth - currentLineWidth) / 2);
          
          let currentX = x + xOffset;
          let currentY = y + (index * lineHeight);
          
          for (let i = 0; i < line.length; i++) {
              const char = line[i];
              const shape = config.charMap[char] || config.charMap['?'] || config.charMap['A'];
              if (shape) {
                  drawPixelSprite(ctx, shape, currentX, currentY, scale, color);
                  currentX += (shape[0].length * scale) + scale;
              }
          }
      });
      
      return maxLineWidth;
  }

  const drawBackground = (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = config.colors.background; 
      ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
      
      // Draw ASCII Decor
      ctx.fillStyle = config.colors.ink; // Simple blue ink
      ctx.font = '10px monospace';
      
      decorationsRef.current.forEach(d => {
          ctx.globalAlpha = d.opacity; // Use dynamic opacity for twinkling
          ctx.fillText(d.char, d.x, d.y);
      });
      ctx.globalAlpha = 1.0;
  };

  const drawGround = (ctx: CanvasRenderingContext2D) => {
      ctx.fillStyle = config.colors.ink; // Simple blue ink
      
      const patternWidth = 20;
      const scrollX = Math.floor((frameCountRef.current * SPEED) % patternWidth);
      
      // Draw ground line
      ctx.fillRect(0, GROUND_Y, CANVAS_WIDTH, 1);
      
      // Optional: Road markers under ground
      for(let x = 0; x < CANVAS_WIDTH + patternWidth; x += patternWidth) {
          drawPixelSprite(ctx, ["11111"], x - scrollX, GROUND_Y + 6, 1, config.colors.ink);
      }
  };

  const draw = (ctx: CanvasRenderingContext2D) => {
    drawBackground(ctx);
    drawGround(ctx);
    
    const p = playerRef.current;

    // Obstacles
    obstaclesRef.current.forEach(obs => {
        const scale = obs.isFire ? (config.settings.digitScale || 5) : (config.settings.wordScale || 2);
        drawWord(ctx, obs.char, obs.x, obs.y, scale, config.colors.ink);
    });

    // Particles
    const particleShape = config.fireConfig.particleShape || 'cross';
    particlesRef.current.forEach(pt => {
        if (pt.life > 0.01) {
            ctx.globalAlpha = pt.life;
            ctx.fillStyle = pt.color; 
            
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
        }
    });
    ctx.globalAlpha = 1.0;
    
    // Pony
    let sprite = p.isJumping ? config.sprites.jump : (p.frame === 0 ? config.sprites.run1 : config.sprites.run2);
    // Use the simple main color
    drawPixelSprite(ctx, sprite, p.x, p.y, PLAYER_SCALE, config.colors.ink);
  };

  const tick = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(1, 0, 0, 1, 0, 0);

    update();
    draw(ctx);
    
    requestRef.current = requestAnimationFrame(tick);
  }, [gameState, config, playerName]); 

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas) {
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
        initGame();
        const ctx = canvas.getContext('2d');
        if (ctx) draw(ctx);
    }
    requestRef.current = requestAnimationFrame(tick);
    return () => {
        if (requestRef.current) cancelAnimationFrame(requestRef.current);
    };
  }, [tick, initGame]);

  const handleStart = () => {
    audio.init(); // Initialize audio context on first start
    audio.playClick();
    setGameState(GameState.PLAYING);
  };
  const handleRestart = () => { 
    audio.playClick();
    initGame(); 
    setGameState(GameState.PLAYING); 
  };

  return (
    <div 
        className="relative w-full h-full touch-none select-none overflow-hidden" 
        style={{ backgroundColor: config.colors.background }}
        onTouchStart={handleTouch} 
        onClick={handleJump}
    >
      <canvas 
        ref={canvasRef} 
        className="block w-full h-full"
        style={{ imageRendering: 'pixelated', objectFit: 'contain' }}
      />
      
      <GameUI 
          gameState={gameState}
          score={score}
          highScore={highScore}
          config={config}
          playerName={playerName}
          setPlayerName={setPlayerName}
          onStart={handleStart}
          onRestart={handleRestart}
          playerImage={playerImage}
          setPlayerImage={setPlayerImage}
      />
    </div>
  );
};