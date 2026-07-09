"use client";

import { useState, useEffect, useRef } from 'react';
import { Cpu, HardDrive, Activity, Shield, Terminal as TerminalIcon, Radio, CloudLightning, Send, Image as ImageIcon } from 'lucide-react';
import OdinCore from './OdinCore';

// ANTI-GARBAGE COLLECTION FIX: Hold the utterance in global memory so the browser doesn't delete it mid-sentence
let globalUtterance: SpeechSynthesisUtterance | null = null;

export default function Home() {
  const [stats, setStats] = useState({ cpu: 0, gpu: 0, ram: 0, net: 0 });
  const [weather, setWeather] = useState({ temp: "--", humidity: "--" });
  const [logs, setLogs] = useState<string[]>([
    "[SYSTEM] INITIATING O.D.I.N. CORE...",
    "[SECURITY] FIREWALL STATUS: SECURE",
    "[NETWORK] LOCAL QWEN CORE ONLINE",
    "[SYSTEM] LIVE TELEMETRY SYNCED"
  ]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [textInput, setTextInput] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const addLog = (message: string) => {
    setLogs(prev => [message, ...prev.slice(0, 7)]);
  };

  useEffect(() => {
    const primeAudioEngine = () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        const unlock = new SpeechSynthesisUtterance("\u200B"); 
        unlock.volume = 0.01;
        window.speechSynthesis.speak(unlock);
        window.removeEventListener('click', primeAudioEngine);
      }
    };
    window.addEventListener('click', primeAudioEngine);
    return () => window.removeEventListener('click', primeAudioEngine);
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }, []);

  const triggerSystemCommand = async (actionName: 'shutdown_workspace' | 'sleep_system' | 'clear_docker' | 'lock_screen') => {
    try {
      addLog(`[SYSTEM] EXECUTING NATIVE OS OVERRIDE: ${actionName.toUpperCase()}`);
      setIsProcessing(true);
      
      const response = await fetch('http://localhost:5000/api/system/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: actionName }),
      });

      const data = await response.json();
      
      if (data.success) {
        addLog(`[O.D.I.N.]: ${data.message.toUpperCase()}`);
        speak(data.message);
      } else {
        addLog(`[ERROR] OS COMMAND FAILED: ${data.error.toUpperCase()}`);
        speak("System override failed. Check terminal logs.");
      }
    } catch (err) {
      addLog("[ERROR] FAILED TO REACH SYSTEM BACKEND.");
      console.error(err);
    } finally {
      setIsProcessing(false);
    }
  };

  const processSystemCommands = (text: string): boolean => {
    const cleanText = text.toLowerCase();
    
    if (cleanText.includes("done working") || cleanText.includes("close workspace")) {
      triggerSystemCommand('shutdown_workspace');
      return true;
    } 
    if (cleanText.includes("go to sleep") || cleanText.includes("suspend terminal")) {
      triggerSystemCommand('sleep_system');
      return true;
    } 
    if (cleanText.includes("lock screen") || cleanText.includes("lock the screen") || cleanText.includes("lock system")) {
      triggerSystemCommand('lock_screen');
      return true;
    }
    if (cleanText.includes("purge container") || cleanText.includes("clean docker")) {
      triggerSystemCommand('clear_docker');
      return true;
    }
    
    return false;
  };

  const askOdin = async (messageText: string) => {
    if (!messageText.trim() && !imagePreview) return;
    
    if (processSystemCommands(messageText)) {
      return; 
    }

    setIsProcessing(true);
    addLog(imagePreview ? "[SYSTEM] ROUTING TO LLava CORE..." : "[SYSTEM] PROCESSING QUERY THROUGH LOCAL QWEN CORE...");
    
    try {
      const payload: any = { message: messageText || "Analyze this." };
      if (imagePreview) {
        payload.image = imagePreview;
      }

      setImagePreview(null);

      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      
      if (data.reply) {
        addLog(`[O.D.I.N.]: ${data.reply.toUpperCase()}`);
        speak(data.reply);
      } else {
        addLog("[ERROR] NO RESPONSE RECEIVED FROM CORE.");
      }
    } catch (error) {
      addLog("[ERROR] CONNECTION TO LOCAL BACKEND FAILED.");
      console.error(error);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() && !imagePreview) return;
    
    if (imagePreview) {
        addLog(`[USER TEXT+OPTICS]: "${textInput.toUpperCase()}"`);
    } else {
        addLog(`[USER TEXT]: "${textInput.toUpperCase()}"`);
    }
    
    askOdin(textInput);
    setTextInput(""); 
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
        addLog(`[SYSTEM] OPTICAL DATA LOADED: ${file.name.toUpperCase()}`);
      };
      reader.readAsDataURL(file);
    }
  };

  const speak = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.resume();
      
      if (window.speechSynthesis.speaking) {
          window.speechSynthesis.cancel();
      }
      
      // Store the utterance globally so the browser cannot delete it
      globalUtterance = new SpeechSynthesisUtterance(text);
      
      globalUtterance.onstart = () => setIsSpeaking(true);
      globalUtterance.onend = () => setIsSpeaking(false);
      globalUtterance.onerror = () => setIsSpeaking(false);

      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(voice => 
        voice.name.includes("Male") || voice.name.includes("David") || voice.name.includes("English (UK)")
      );
      
      if (preferredVoice) globalUtterance.voice = preferredVoice;
      globalUtterance.pitch = 0.8; 
      globalUtterance.rate = 1.1; 
      
      window.speechSynthesis.speak(globalUtterance);
    }
  };

  const handleToggleListen = async () => {
    if (typeof window !== "undefined" && window.speechSynthesis && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setIsSpeaking(false);
    }

    if (isListening) {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        mediaRecorderRef.current.stop();
      }
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
        const analyser = audioContext.createAnalyser();
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        analyser.fftSize = 256;
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        
        let silenceTimer: NodeJS.Timeout | null = null;
        let hasSpoken = false;

        const checkAudio = () => {
          if (mediaRecorder.state !== "recording") return;

          analyser.getByteFrequencyData(dataArray);
          const volume = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;

          if (volume > 5) { 
            hasSpoken = true;
            if (silenceTimer) clearTimeout(silenceTimer);
            
            silenceTimer = setTimeout(() => {
                if (mediaRecorder.state === "recording") {
                    mediaRecorder.stop();
                }
            }, 2000);
          }

          requestAnimationFrame(checkAudio);
        };

        silenceTimer = setTimeout(() => {
            if (!hasSpoken && mediaRecorder.state === "recording") {
                mediaRecorder.stop();
            }
        }, 5000);

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          setIsListening(false); 
          if (audioContext.state !== 'closed') audioContext.close(); 
          
          if (hasSpoken) {
              setIsProcessing(true);
              addLog("[SYSTEM] AUDIO CAPTURED. SENDING TO LOCAL TRANSCRIPTION ENGINE...");
              
              const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
              const formData = new FormData();
              formData.append('audio', audioBlob, 'recording.webm');

              try {
                const transcribeRes = await fetch('http://localhost:5000/api/transcribe', {
                  method: 'POST',
                  body: formData,
                });
                
                const transcribeData = await transcribeRes.json();
                
                if (transcribeData.text && transcribeData.text.trim().length > 0 && !transcribeData.text.includes("CRITICAL PYTHON ERROR")) {
                    addLog(`[USER VOICE]: "${transcribeData.text.toUpperCase()}"`);
                    askOdin(transcribeData.text);
                } else {
                    addLog(`[SYSTEM] AUDIO UNRECOGNIZABLE: ${transcribeData.text}`);
                    setIsProcessing(false);
                }
              } catch (error) {
                addLog("[ERROR] LOCAL TRANSCRIPTION FAILED.");
                setIsProcessing(false);
              }
          } else {
              addLog("[SYSTEM] NO VOICE ACTIVITY DETECTED. MICROPHONE DISENGAGED.");
          }
          
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsListening(true);
        addLog("[SYSTEM] RAW MICROPHONE ACTIVE. LISTENING...");
        
        checkAudio();

      } catch (err) {
        console.error("Microphone access denied:", err);
        addLog("[ERROR] MICROPHONE ACCESS DENIED.");
      }
    }
  };

  useEffect(() => {
    (window as any).toggleOdinMic = handleToggleListen;
  }, [isListening]);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/stats');
        const data = await res.json();
        setStats(data);
      } catch (err) {
        console.error("Failed to fetch stats");
      }
    };
    
    fetchStats();
    const interval = setInterval(fetchStats, 3000); 
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const fetchWeather = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/weather');
        const data = await res.json();
        setWeather({ temp: `${data.temp}°C`, humidity: `${data.humidity}%` });
      } catch (err) {
        console.error("Failed to fetch weather");
      }
    };
    
    fetchWeather();
    const interval = setInterval(fetchWeather, 1800000); 
    return () => clearInterval(interval);
  }, []);

  return (
    <main className="h-screen max-h-screen w-screen overflow-hidden bg-black text-red-500 font-mono p-6 grid grid-cols-3 grid-rows-3 gap-6 relative z-0">
      
      {/* TOP LEFT: SYSTEM STATUS */}
      <div className="row-span-1 col-span-1 border border-red-600/40 bg-black/60 p-4 rounded backdrop-blur-md shadow-[0_0_15px_rgba(220,38,38,0.15)] flex flex-col justify-between z-10">
        <div className="flex items-center gap-2 border-b border-red-600/30 pb-2">
          <Cpu className="w-5 h-5 animate-pulse text-red-500" />
          <h2 className="text-sm font-bold tracking-widest text-red-400">SYS_METRICS // O.D.I.N.</h2>
        </div>
        <div className="space-y-3 my-2">
          <div>
            <div className="flex justify-between text-xs mb-1"><span>CPU_LOAD</span><span>{stats.cpu}%</span></div>
            <div className="w-full bg-red-950/40 h-2 rounded-full overflow-hidden border border-red-900/40">
              <div className="bg-red-600 h-full transition-all duration-500" style={{ width: `${stats.cpu}%` }}></div>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1"><span>GPU_LOAD</span><span>{stats.gpu}%</span></div>
            <div className="w-full bg-red-950/40 h-2 rounded-full overflow-hidden border border-red-900/40">
              <div className="bg-red-600 h-full transition-all duration-500" style={{ width: `${stats.gpu}%` }}></div>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1"><span>RAM_USAGE</span><span>{stats.ram}%</span></div>
            <div className="w-full bg-red-950/40 h-2 rounded-full overflow-hidden border border-red-900/40">
              <div className="bg-red-600 h-full transition-all duration-500" style={{ width: `${stats.ram}%` }}></div>
            </div>
          </div>
        </div>
        <div className="text-[10px] text-red-600 tracking-tight">STATUS: NOMINAL // LOCAL OMEN HARDWARE</div>
      </div>

      {/* TOP CENTER / RIGHT OVERLAYS */}
      <div className="col-span-2 row-span-1 border border-red-600/20 bg-black/40 p-4 rounded backdrop-blur-sm flex items-center justify-between z-10">
        <div>
          <h1 className="text-2xl font-black tracking-tighter text-red-600">O.D.I.N. NETWORK</h1>
          <p className="text-xs text-red-500/70">LOCAL CORE ENVIRONMENT // NO LIMIT OPERATIONS</p>
        </div>
        <div className="flex gap-6 text-right">
          <div>
            <div className="text-[10px] text-red-600">SYS_NODE</div>
            <div className="text-sm font-bold">LOCAL_OMEN_GPU</div>
          </div>
          <div>
            <div className="text-[10px] text-red-600">NET_SPEED</div>
            <div className="text-sm font-bold text-green-500">{stats.net} MB/S</div>
          </div>
        </div>
      </div>

      {/* CENTER COMPONENT: FREE FLOATING CORE */}
      <div className="col-span-2 row-span-2 flex flex-col items-center justify-end p-4 relative z-0">
        
        <div className="absolute inset-0 w-full h-full pointer-events-auto">
           <OdinCore isListening={isListening} isProcessing={isProcessing} isSpeaking={isSpeaking} onClick={handleToggleListen} />
        </div>

        <div className="w-full max-w-xl relative z-20 flex flex-col gap-2 mb-4">
          
          {/* OPTICAL PREVIEW ZONE */}
          {imagePreview && (
            <div className="relative w-24 h-24 border border-red-600/40 rounded bg-black/80 p-1 backdrop-blur-md shadow-[0_0_15px_rgba(220,38,38,0.3)] self-end">
              <img src={imagePreview} alt="Optical Upload" className="w-full h-full object-cover rounded opacity-80" />
              <button
                type="button"
                onClick={() => setImagePreview(null)}
                className="absolute -top-2 -right-2 bg-red-900 text-white text-xs w-5 h-5 rounded-full flex items-center justify-center hover:bg-red-600 shadow-[0_0_10px_rgba(220,38,38,0.8)]"
              >
                X
              </button>
            </div>
          )}

          {/* CHAT INPUT ROW */}
          <form onSubmit={handleTextSubmit} className="w-full flex gap-2 items-center bg-black/80 border border-red-600/40 rounded px-3 py-2 backdrop-blur-md shadow-[0_0_20px_rgba(0,0,0,0.8)] hover:border-red-600/80 transition-all">
            
            {/* OPTICS UPLOAD BUTTON */}
            <label className="cursor-pointer text-red-600 hover:text-red-400 p-1 transition-colors group relative">
              <ImageIcon className="w-5 h-5" />
              <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              {/* Tooltip */}
              <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-black border border-red-900/50 text-red-500 text-[10px] px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                FEED SENSOR
              </span>
            </label>

            <input 
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder={isProcessing ? "O.D.I.N. IS COMPUTING ANSWER..." : "TRANSMIT COMMAND TO NETWORK..."}
              disabled={isProcessing}
              className="flex-1 bg-transparent border-none outline-none text-red-400 placeholder-red-900/60 text-xs tracking-wider disabled:opacity-50"
            />
            
            <button type="submit" disabled={isProcessing} className="text-red-600 hover:text-red-400 p-1 transition-colors disabled:opacity-30 cursor-pointer">
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* BOTTOM LEFT: LIVE ENVIRONMENT DATA */}
      <div className="row-span-1 col-span-1 border border-red-600/40 bg-black/60 p-4 rounded backdrop-blur-md shadow-[0_0_15px_rgba(220,38,38,0.15)] flex flex-col justify-between z-10">
        <div className="flex items-center gap-2 border-b border-red-600/30 pb-2">
          <CloudLightning className="w-5 h-5 text-red-500" />
          <h2 className="text-sm font-bold tracking-widest text-red-400">ENV_FEED // ATMOSPHERE</h2>
        </div>
        <div className="my-2 space-y-1 text-xs">
          <div className="flex justify-between"><span>THERMAL_INDEX</span><span className="text-red-400">{weather.temp}</span></div>
          <div className="flex justify-between"><span>HUMIDITY</span><span>{weather.humidity}</span></div>
          <div className="flex justify-between"><span>LOCATION_LOCK</span><span className="text-green-400">BENGALURU</span></div>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-green-500">
          <Shield className="w-3 h-3" />
          <span>SENSORS NOMINAL</span>
        </div>
      </div>

      {/* BOTTOM RIGHT: TERMINAL OUTPUT LOG */}
      <div className="row-span-1 col-span-1 border border-red-600/40 bg-black/80 p-4 rounded backdrop-blur-md shadow-[inset_0_0_10px_rgba(220,38,38,0.2),0_0_15px_rgba(220,38,38,0.15)] flex flex-col h-full overflow-hidden z-10">
        <div className="flex items-center gap-2 border-b border-red-600/30 pb-2 mb-2">
          <TerminalIcon className="w-4 h-4 text-red-500" />
          <h2 className="text-xs font-bold tracking-widest text-red-400">LIVE_CONSOLE_LOG</h2>
        </div>
        <div className="flex-1 overflow-y-auto text-[11px] space-y-2 text-red-500/80 scrollbar-none">
          {logs.map((log, index) => (
            <div key={index} className="break-words" style={{ opacity: 1 - index * 0.12 }}>
              {log}
            </div>
          ))}
        </div>
      </div>

    </main>
  );
}