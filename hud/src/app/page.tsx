"use client";

import { useState, useEffect, useRef } from 'react';
import { Cpu, HardDrive, Activity, Shield, Terminal as TerminalIcon, Radio, CloudLightning, Send } from 'lucide-react';
import OdinCore from './OdinCore';

export default function Home() {
  const [stats, setStats] = useState({ cpu: 42, ram: 68, net: 124 });
  const [logs, setLogs] = useState<string[]>([
    "[SYSTEM] INITIATING O.D.I.N. CORE...",
    "[SECURITY] FIREWALL STATUS: SECURE",
    "[NETWORK] LOCAL QWEN CORE ONLINE",
    "[SYSTEM] LOCAL VOSK AUDIO ENGINE SYNCED"
  ]);
  const [isListening, setIsListening] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [textInput, setTextInput] = useState("");
  
  // New raw audio recorders to replace the blocked Speech API
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  const addLog = (message: string) => {
    setLogs(prev => [message, ...prev.slice(0, 7)]);
  };

  const askOdin = async (messageText: string) => {
    if (!messageText.trim()) return;
    
    setIsProcessing(true);
    addLog("[SYSTEM] PROCESSING QUERY THROUGH LOCAL QWEN CORE...");
    
    try {
      const response = await fetch('http://localhost:5000/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: messageText })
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
    if (!textInput.trim()) return;
    addLog(`[USER TEXT]: "${textInput.toUpperCase()}"`);
    askOdin(textInput);
    setTextInput(""); 
  };

  const speak = (text: string) => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(voice => 
        voice.name.includes("Male") || voice.name.includes("David") || voice.name.includes("English (UK)")
      );
      
      if (preferredVoice) utterance.voice = preferredVoice;
      utterance.pitch = 0.8; 
      utterance.rate = 1.1; 
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleToggleListen = async () => {
    if (isListening) {
      // Stop recording
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
        setIsListening(false);
      }
    } else {
      // Start recording raw audio
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const mediaRecorder = new MediaRecorder(stream);
        mediaRecorderRef.current = mediaRecorder;
        audioChunksRef.current = [];

        mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) {
            audioChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = async () => {
          setIsProcessing(true);
          addLog("[SYSTEM] AUDIO CAPTURED. SENDING TO LOCAL TRANSCRIPTION ENGINE...");
          
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const formData = new FormData();
          formData.append('audio', audioBlob, 'recording.webm');

          try {
            // Send raw audio to your Node.js server, which passes it to Python Vosk
            const transcribeRes = await fetch('http://localhost:5000/api/transcribe', {
              method: 'POST',
              body: formData,
            });
            
            const transcribeData = await transcribeRes.json();
            
            if (transcribeData.text && transcribeData.text.trim().length > 0) {
                addLog(`[USER VOICE]: "${transcribeData.text.toUpperCase()}"`);
                askOdin(transcribeData.text);
            } else {
                addLog("[SYSTEM] AUDIO UNRECOGNIZABLE OR EMPTY.");
                setIsProcessing(false);
            }
          } catch (error) {
            addLog("[ERROR] LOCAL TRANSCRIPTION FAILED.");
            setIsProcessing(false);
          }
          
          // Shut off the mic to keep the browser tab clean
          stream.getTracks().forEach(track => track.stop());
        };

        mediaRecorder.start();
        setIsListening(true);
        addLog("[SYSTEM] RAW MICROPHONE ACTIVE. RECORDING...");

      } catch (err) {
        console.error("Microphone access denied:", err);
        addLog("[ERROR] MICROPHONE ACCESS DENIED.");
      }
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setStats({
        cpu: Math.floor(Math.random() * (65 - 35) + 35),
        ram: Math.floor(Math.random() * (72 - 65) + 65),
        net: Math.floor(Math.random() * (150 - 110) + 110)
      });
    }, 3000);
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
              <div className="bg-red-600 h-full transition-all duration-1000" style={{ width: `${stats.cpu}%` }}></div>
            </div>
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1"><span>RAM_USAGE</span><span>{stats.ram}%</span></div>
            <div className="w-full bg-red-950/40 h-2 rounded-full overflow-hidden border border-red-900/40">
              <div className="bg-red-600 h-full transition-all duration-1000" style={{ width: `${stats.ram}%` }}></div>
            </div>
          </div>
        </div>
        <div className="text-[10px] text-red-600 tracking-tight">STATUS: NOMINAL // LOCAL CPU INFRASTRUCTURE</div>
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
        
        {/* The 3D Engine Canvas */}
        <div className="absolute inset-0 w-full h-full pointer-events-auto">
           <OdinCore isListening={isListening} isProcessing={isProcessing} onClick={handleToggleListen} />
        </div>

        {/* THE INTERACTION BAR */}
        <form onSubmit={handleTextSubmit} className="w-full max-w-xl relative z-20 flex gap-2 items-center bg-black/80 border border-red-600/40 rounded px-3 py-2 backdrop-blur-md shadow-[0_0_20px_rgba(0,0,0,0.8)] hover:border-red-600/80 transition-all mb-4">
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

      {/* BOTTOM LEFT: ENVIRONMENT / MATRIX DATA */}
      <div className="row-span-1 col-span-1 border border-red-600/40 bg-black/60 p-4 rounded backdrop-blur-md shadow-[0_0_15px_rgba(220,38,38,0.15)] flex flex-col justify-between z-10">
        <div className="flex items-center gap-2 border-b border-red-600/30 pb-2">
          <CloudLightning className="w-5 h-5 text-red-500" />
          <h2 className="text-sm font-bold tracking-widest text-red-400">ENV_FEED // MATRIX</h2>
        </div>
        <div className="my-2 space-y-1 text-xs">
          <div className="flex justify-between"><span>THERMAL_INDEX</span><span className="text-red-400">24°C</span></div>
          <div className="flex justify-between"><span>HUMIDITY</span><span>54%</span></div>
          <div className="flex justify-between"><span>AIR_THREAT_LVL</span><span className="text-green-400">0.00%</span></div>
        </div>
        <div className="flex items-center gap-2 text-[10px] text-green-500">
          <Shield className="w-3 h-3" />
          <span>ENVIRONMENT CONDITIONS SAFE</span>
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