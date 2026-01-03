import React, { useRef, useState, useEffect, useCallback } from 'react';
import { GameState, DesignConfig } from '../types';
import { RotateCcw, Trophy, Camera, RefreshCw, Upload, AlertCircle, Lock } from 'lucide-react';
import { audio } from '../audio';

// --- FIREWORKS COMPONENT ---
const FireworksOverlay = ({ config }: { config: DesignConfig }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
        canvas.width = canvas.offsetWidth;
        canvas.height = canvas.offsetHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    let particles: Array<{
        x: number; y: number; vx: number; vy: number; 
        life: number; color: string; size: number;
    }> = [];
    
    let animId: number;

    const createExplosion = (x: number, y: number) => {
       const colors = [config.colors.fire, '#FFD700', '#FF4500', '#FCA5A5', '#93C5FD', config.colors.ink];
       for(let i=0; i<50; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = Math.random() * 5 + 2;
          particles.push({
             x, y,
             vx: Math.cos(angle) * speed,
             vy: Math.sin(angle) * speed,
             life: 1.0 + Math.random() * 0.5,
             color: colors[Math.floor(Math.random() * colors.length)],
             size: Math.random() * 4 + 2
          });
       }
    };

    const loop = () => {
       // Random explosions
       if(Math.random() < 0.05) {
           createExplosion(
               Math.random() * canvas.width,
               Math.random() * canvas.height * 0.7
           );
       }

       ctx.clearRect(0,0, canvas.width, canvas.height);
       
       for (let i = particles.length - 1; i >= 0; i--) {
           const p = particles[i];
           p.x += p.vx;
           p.y += p.vy;
           p.vy += 0.1; // gravity
           p.vx *= 0.96; // air resistance
           p.life -= 0.015;
           
           if (p.life <= 0) {
               particles.splice(i, 1);
               continue;
           }

           ctx.fillStyle = p.color;
           ctx.globalAlpha = p.life;
           ctx.fillRect(p.x, p.y, p.size, p.size);
       }
       ctx.globalAlpha = 1.0;
       
       animId = requestAnimationFrame(loop);
    };
    
    loop();
    return () => {
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', resize);
    };
  }, [config]);

  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none z-0" />;
};

interface GameUIProps {
  gameState: GameState;
  score: number;
  highScore: number;
  config: DesignConfig;
  playerName: string;
  setPlayerName: (name: string) => void;
  onStart: () => void;
  onRestart: () => void;
  playerImage: string | null;
  setPlayerImage: (img: string | null) => void;
}

export const GameUI: React.FC<GameUIProps> = ({
  gameState,
  score,
  highScore,
  config,
  playerName,
  setPlayerName,
  onStart,
  onRestart,
  playerImage,
  setPlayerImage
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cameraError, setCameraError] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const activeStreamRef = useRef<MediaStream | null>(null);

  const stopCamera = useCallback(() => {
    if (activeStreamRef.current) {
        activeStreamRef.current.getTracks().forEach(track => track.stop());
        activeStreamRef.current = null;
    }
    if (videoRef.current) {
        videoRef.current.srcObject = null;
    }
  }, []);

  const initCamera = useCallback(async () => {
    if (playerImage) return; // Don't start if we already have an image
    
    setCameraError(false);
    setErrorMessage('');
    stopCamera(); // Ensure previous stream is closed

    // Check Secure Context (HTTPS or localhost)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(true);
        setErrorMessage("Camera requires HTTPS or localhost.");
        return;
    }

    try {
        let stream: MediaStream;
        try {
            // Attempt 1: Ideal Square User Camera
            stream = await navigator.mediaDevices.getUserMedia({ 
                video: { 
                    facingMode: "user",
                    width: { ideal: 300 },
                    height: { ideal: 300 }
                } 
            });
        } catch (e) {
            console.warn("Constraint failed, trying default video...", e);
            // Attempt 2: Fallback to any video source
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }

        activeStreamRef.current = stream;
        if (videoRef.current) {
            videoRef.current.srcObject = stream;
            // Explicit play is sometimes needed on mobile
            try { await videoRef.current.play(); } catch(e) { /* ignore play errors */ }
        }

    } catch (err: any) {
        console.error("Camera Init Error:", err);
        setCameraError(true);
        
        // Specific Error Messaging
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
            setErrorMessage("Permission denied. Allow camera access.");
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
            setErrorMessage("No camera device found.");
        } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
            setErrorMessage("Camera is in use by another app.");
        } else {
            setErrorMessage("Camera unavailable.");
        }
    }
  }, [playerImage, stopCamera]);

  // Initial Camera Start
  useEffect(() => {
    let isMounted = true;
    
    if (gameState === GameState.START && !playerImage) {
        initCamera();
    }

    return () => {
        isMounted = false;
        stopCamera();
    };
  }, [gameState, playerImage, initCamera, stopCamera]);

  const takePhoto = () => {
    if (videoRef.current && canvasRef.current) {
      const vid = videoRef.current;
      const can = canvasRef.current;
      const ctx = can.getContext('2d');
      // Ensure video has data
      if (ctx && vid.readyState === vid.HAVE_ENOUGH_DATA) {
          const size = Math.min(vid.videoWidth, vid.videoHeight);
          const startX = (vid.videoWidth - size) / 2;
          const startY = (vid.videoHeight - size) / 2;

          can.width = 200;
          can.height = 200;
          
          // Draw image
          ctx.drawImage(vid, startX, startY, size, size, 0, 0, 200, 200);
          
          // REMOVED INK EFFECT (Saturation filter) so image remains colorful
          
          setPlayerImage(can.toDataURL('image/png'));
          audio.playClick(); // Sound
          stopCamera();
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && canvasRef.current) {
        const reader = new FileReader();
        reader.onloadend = () => {
            if (typeof reader.result === 'string') {
                const img = new Image();
                img.onload = () => {
                    const can = canvasRef.current;
                    const ctx = can?.getContext('2d');
                    if(ctx && can) {
                        const size = Math.min(img.width, img.height);
                        const startX = (img.width - size) / 2;
                        const startY = (img.height - size) / 2;

                        can.width = 200;
                        can.height = 200;
                        ctx.drawImage(img, startX, startY, size, size, 0, 0, 200, 200);
                        
                        // REMOVED INK EFFECT here as well
                        
                        setPlayerImage(can.toDataURL('image/png'));
                        audio.playClick();
                    }
                }
                img.src = reader.result;
            }
        };
        reader.readAsDataURL(file);
    }
  };
  
  // Use accent or ink for buttons
  const buttonBorder = config.colors.ink;
  const buttonText = config.colors.ink;
  const buttonBgHover = '#f3f4f6'; 

  return (
    <>
      <canvas ref={canvasRef} className="hidden" />

      {/* HUD (Score) */}
      <div className="absolute top-4 left-4 flex flex-col gap-1 pointer-events-none z-20 mix-blend-multiply">
        <span className="text-[10px] font-bold tracking-widest opacity-60 font-['Courier_Prime']" style={{ color: config.colors.ink }}>
            OBSTACLES
        </span>
        <div 
            className="text-2xl font-bold font-['Courier_Prime'] leading-none tracking-tighter"
            style={{ color: config.colors.ink }}
        >
            {score.toString().padStart(5, '0')}
        </div>
        {highScore > 0 && (
            <div 
                className="flex items-center gap-1 text-xs font-['Courier_Prime'] opacity-60 leading-none mt-1"
                style={{ color: config.colors.ink }}>
                <Trophy size={10} /> {highScore.toString().padStart(5, '0')}
            </div>
        )}
      </div>

      {/* HUD (Name & Face) */}
      {playerName && (
        <div className="absolute top-4 right-4 flex flex-col items-end gap-1 pointer-events-none z-20 mix-blend-multiply text-right">
            <div 
                className="text-xl font-bold font-['Courier_Prime'] leading-none tracking-tighter uppercase"
                style={{ color: config.colors.ink }}
            >
                {playerName}
            </div>
            {playerImage && (
                <div className="border-2 p-[2px]" style={{ borderColor: config.colors.ink }}>
                    <img 
                        src={playerImage} 
                        alt="Player" 
                        // Added grayscale here specifically for the in-game HUD to match aesthetic
                        className="w-12 h-12 object-cover grayscale contrast-125"
                        style={{ imageRendering: 'pixelated' }}
                    />
                </div>
            )}
        </div>
      )}

      {/* START SCREEN */}
      {gameState === GameState.START && (
        <div className="absolute inset-0 flex items-center justify-center p-4 backdrop-blur-[2px] z-30"
             style={{ backgroundColor: config.colors.background + 'CC' }}>
          
          <div 
            className="w-full max-w-sm p-6 flex flex-col items-center gap-6 border-4 transition-all duration-300 shadow-xl"
            style={{ 
              backgroundColor: config.colors.background,
              borderColor: config.colors.ink,
              boxShadow: `8px 8px 0px 0px ${config.colors.ink}40`
            }}
          >
            {/* REMOVED TITLE AND DECORATIVE LINE HERE */}
            
            {/* CAMERA SECTION */}
            <div className="relative w-32 h-32 bg-gray-200 border-2 overflow-hidden flex items-center justify-center" style={{ borderColor: config.colors.ink }}>
                 {!playerImage ? (
                     <>
                        {!cameraError ? (
                            <video 
                                ref={videoRef} 
                                autoPlay 
                                playsInline 
                                muted
                                // Removed grayscale so user sees color preview
                                className="absolute inset-0 w-full h-full object-cover contrast-125" 
                            />
                        ) : (
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gray-100 text-gray-500 p-2 text-center">
                                <AlertCircle size={20} className="mb-1 text-red-500" />
                                <span className="text-[10px] leading-tight font-bold">{errorMessage}</span>
                            </div>
                        )}
                        {!cameraError && (
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-50">
                                <span className="text-[10px] text-white bg-black px-1">FACE HERE</span>
                            </div>
                        )}
                     </>
                 ) : (
                     // Removed grayscale so captured image is shown in color
                     <img src={playerImage} className="w-full h-full object-cover contrast-125" alt="captured" />
                 )}
            </div>

            <div className="flex gap-2 w-full justify-center">
                 {!playerImage ? (
                    <div className="flex gap-2">
                       {/* CAPTURE or RETRY Button */}
                       {!cameraError ? (
                            <button 
                               onClick={(e) => { e.stopPropagation(); takePhoto(); }}
                               onMouseEnter={() => audio.playHover()}
                               className="px-4 py-2 border-2 text-xs font-bold flex items-center gap-2 hover:bg-gray-100"
                               style={{ borderColor: buttonBorder, color: buttonText }}
                           >
                               <Camera size={14} /> CAPTURE
                           </button>
                       ) : (
                           <button 
                               onClick={(e) => { e.stopPropagation(); initCamera(); audio.playClick(); }}
                               onMouseEnter={() => audio.playHover()}
                               className="px-3 py-2 border-2 text-xs font-bold flex items-center gap-2 hover:bg-gray-100"
                               style={{ borderColor: buttonBorder, color: buttonText }}
                               title="Retry Camera"
                           >
                                <RefreshCw size={14} />
                           </button>
                       )}
                       
                       {/* UPLOAD Button - ALWAYS VISIBLE NOW */}
                       <label 
                            onMouseEnter={() => audio.playHover()}
                            className="cursor-pointer px-4 py-2 border-2 text-xs font-bold flex items-center gap-2 hover:bg-gray-100" 
                            style={{ borderColor: buttonBorder, color: buttonText }}
                            title="Upload Photo"
                       >
                            <Upload size={14} /> {cameraError ? "UPLOAD PHOTO" : "UPLOAD"}
                            <input type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
                       </label>
                    </div>
                 ) : (
                    <button 
                        onClick={(e) => { 
                            e.stopPropagation(); 
                            setPlayerImage(null); 
                            audio.playClick();
                        }}
                        onMouseEnter={() => audio.playHover()}
                        className="px-4 py-2 border-2 text-xs font-bold flex items-center gap-2 hover:bg-gray-100"
                        style={{ borderColor: buttonBorder, color: buttonText }}
                    >
                        <RefreshCw size={14} /> RETAKE
                    </button>
                 )}
            </div>

            <input 
                type="text" 
                maxLength={8}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value.toUpperCase())}
                placeholder="YOUR NAME"
                className="w-full text-center py-2 border-b-2 font-['Courier_Prime'] bg-transparent outline-none text-xl transition-colors focus:border-opacity-100 border-opacity-30 placeholder:opacity-40"
                style={{ 
                    color: config.colors.ink, 
                    borderColor: config.colors.ink 
                }}
                onClick={(e) => e.stopPropagation()}
            />

            <button 
                onClick={(e) => { 
                    e.stopPropagation(); 
                    if(!playerImage && !cameraError) { alert('Please capture or upload your photo first!'); return; }
                    if(!playerName) { alert('Please enter your name!'); return; }
                    onStart(); 
                }}
                onMouseEnter={() => audio.playHover()}
                disabled={(!playerImage && !cameraError) || !playerName}
                className={`group relative px-8 py-4 w-full overflow-hidden font-bold tracking-widest text-xl transition-all ${((!playerImage && !cameraError) || !playerName) ? 'opacity-50 cursor-not-allowed' : 'hover:-translate-y-1 hover:shadow-lg active:translate-y-0'}`}
                style={{ 
                    color: config.colors.background,
                    backgroundColor: config.colors.accent || config.colors.ink // Use accent color for start button
                }}
            >
                <span className="relative flex items-center justify-center">
                    READY FOR 2026?
                </span>
            </button>
          </div>
        </div>
      )}

      {/* WIN SCREEN */}
      {gameState === GameState.WIN && (
         <div className="absolute inset-0 flex flex-col items-center justify-center z-10 backdrop-blur-[2px]" 
              style={{ backgroundColor: config.colors.background + 'E6' }}>
             
             {/* FIREWORKS BACKGROUND */}
             <FireworksOverlay config={config} />

             <div 
               className="p-12 border-4 flex flex-col items-center shadow-xl max-w-sm w-full relative overflow-hidden cursor-pointer hover:scale-[1.02] transition-transform z-10"
               style={{ 
                   backgroundColor: config.colors.background, 
                   borderColor: config.colors.ink,
                   boxShadow: `8px 8px 0px 0px ${config.colors.ink}40`
               }}
               onClick={(e) => { e.stopPropagation(); onRestart(); }}
               onMouseEnter={() => audio.playHover()}
             >
                 {/* Removed Gradient Stripe */}

                 <h2 className="text-3xl font-black mb-6 text-center leading-tight uppercase" style={{ color: config.colors.ink }}>
                     CONGRATS {playerName}!
                 </h2>
                 
                 {/* RESTORED PROFILE PICTURE - COLORED */}
                 {playerImage && (
                    <div className="w-32 h-32 mb-6 border-2 p-1 bg-white" style={{ borderColor: config.colors.ink }}>
                        <img 
                            src={playerImage} 
                            alt="Winner" 
                            className="w-full h-full object-cover contrast-110" 
                            style={{ imageRendering: 'pixelated' }}
                        />
                    </div>
                 )}

                 <h3 className="text-2xl font-bold font-['Courier_Prime'] text-center leading-relaxed tracking-wider" style={{ color: config.colors.ink }}>
                    GOOD LUCK 2026
                 </h3>
             </div>
         </div>
      )}

      {/* GAME OVER SCREEN */}
      {gameState === GameState.GAME_OVER && (
        <div className="absolute inset-0 flex flex-col items-center justify-center z-10 backdrop-blur-[2px]" 
             style={{ backgroundColor: config.colors.background + 'D9' }}>
             
            <div 
              className="p-8 border-4 flex flex-col items-center shadow-xl max-w-xs w-full"
              style={{ 
                  backgroundColor: config.colors.background, 
                  borderColor: config.colors.ink,
                  boxShadow: `8px 8px 0px 0px ${config.colors.ink}40`
              }}
            >
                <h2 className="text-3xl font-black mb-6 text-center leading-tight" style={{ color: config.colors.ink }}>
                    OO...<br/>HAY THERE!
                </h2>
                
                <div className="flex flex-col items-center mb-8 w-full">
                     <span className="text-[10px] uppercase tracking-wider opacity-60" style={{ color: config.colors.ink }}>OBSTACLES CLEARED</span>
                     <span className="text-5xl font-bold font-['Courier_Prime']" style={{ color: config.colors.ink }}>{score}</span>
                </div>

                <button 
                    onClick={(e) => { e.stopPropagation(); onRestart(); }}
                    onMouseEnter={() => audio.playHover()}
                    className="w-full px-6 py-4 flex items-center justify-center gap-2 font-bold hover:opacity-90 transition-opacity"
                    style={{ 
                        backgroundColor: config.colors.accent || config.colors.ink, 
                        color: config.colors.background 
                    }}
                >
                  <RotateCcw size={18} /> RETRY
                </button>
            </div>
        </div>
      )}
    </>
  );
};