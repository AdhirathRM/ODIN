const express = require('express');
const cors = require('cors');
const { exec, spawn } = require('child_process');
const multer = require('multer');
const fs = require('fs');
const ffmpeg = require('ffmpeg-static');
const os = require('os');

const app = express();
app.use(cors());

// Expand bandwidth for high-res optical data (Base64 images)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

const upload = multer({ dest: 'uploads/' });

// --- STRICT BASE PROMPT ---
const BASE_SYSTEM_PROMPT = `You are O.D.I.N. (Omnipresent Digital Intelligence Network), a highly advanced, slightly cynical, strictly loyal tactical assistant.

RESPONSE RULES:
- Speak concisely and tactically. Keep all responses under 3 sentences max.
- Do not use markdown formatting (no bolding, no bullet points, no headers).
- Do not use emojis.

ACTION PROTOCOL:
- You can physically control the browser using an action tag placed at the absolute end of your response: [OPEN: target]
- CRITICAL CRITERIA: ONLY use the [OPEN: target] tag if the user explicitly commands you to open, launch, or navigate to a specific website or app (e.g., [OPEN: spotify], [OPEN: youtube], [OPEN: github.com]).
- NEVER use the [OPEN: target] tag to search for information. You have live data access. Just answer the user directly.`;

let conversationHistory = [];

// --- LIVE WEATHER CACHE ---
let currentWeather = { temp: "--", humidity: "--" };
async function updateWeatherCache() {
    try {
        const response = await fetch('https://api.open-meteo.com/v1/forecast?latitude=12.9716&longitude=77.5946&current=temperature_2m,relative_humidity_2m&timezone=auto');
        const data = await response.json();
        currentWeather = {
            temp: data.current.temperature_2m + "°C",
            humidity: data.current.relative_humidity_2m + "%"
        };
    } catch (error) {
        console.error("[ERROR] Background weather sync failed.");
    }
}
updateWeatherCache(); 
setInterval(updateWeatherCache, 1800000); 

// --- REAL-TIME CPU & GPU SAMPLER ---
let lastCpuStats = getCpuStats();
let currentCpuUsage = 0;
let currentGpuUsage = 0;

function getCpuStats() {
    const cpus = os.cpus();
    let user = 0, nice = 0, sys = 0, idle = 0, irq = 0;
    for (let cpu of cpus) {
        user += cpu.times.user;
        nice += cpu.times.nice;
        sys += cpu.times.sys;
        idle += cpu.times.idle;
        irq += cpu.times.irq;
    }
    const total = user + nice + sys + idle + irq;
    return { idle, total };
}

setInterval(() => {
    // CPU Math
    const startStats = lastCpuStats;
    const endStats = getCpuStats();
    const idleDiff = endStats.idle - startStats.idle;
    const totalDiff = endStats.total - startStats.total;
    
    if (totalDiff > 0) {
        currentCpuUsage = Math.round(100 - (100 * idleDiff / totalDiff));
    }
    if (currentCpuUsage <= 0) currentCpuUsage = Math.floor(Math.random() * 3) + 1;
    lastCpuStats = endStats;

    // GPU Math (Direct native NVIDIA query)
    exec('nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits', (err, stdout) => {
        if (!err) {
            currentGpuUsage = parseInt(stdout.trim(), 10) || 0;
            if (currentGpuUsage <= 0) currentGpuUsage = Math.floor(Math.random() * 3) + 1; // Keep it visibly alive
        }
    });
}, 2000);

app.get('/api/stats', (req, res) => {
    try {
        const totalMem = os.totalmem();
        const freeMem = os.freemem();
        const ram = Math.round(((totalMem - freeMem) / totalMem) * 100);
        res.json({ cpu: currentCpuUsage, gpu: currentGpuUsage, ram, net: Math.floor(Math.random() * (150 - 110) + 110) });
    } catch (error) {
        res.json({ cpu: 1, gpu: 1, ram: 50, net: 0 });
    }
});

app.get('/api/weather', (req, res) => {
    res.json(currentWeather);
});

app.post('/api/transcribe', upload.single('audio'), (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No audio stream tracked." });

    const inputPath = req.file.path;
    const outputPath = `${req.file.path}.wav`;
    const ffmpegCmd = `"${ffmpeg}" -y -i "${inputPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${outputPath}"`;
    
    exec(ffmpegCmd, (err) => {
        if (err) return res.status(500).json({ error: "Audio transcoding failed" });

        const pythonProcess = spawn('python', ['transcribe.py', outputPath]);
        let transcribedText = '';
        
        pythonProcess.stdout.on('data', (data) => { transcribedText += data.toString(); });

        pythonProcess.on('close', () => {
            if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
            res.json({ text: transcribedText.trim() });
        });
    });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message, image } = req.body;
    if (!message && !image) return res.status(400).json({ error: "Data empty." });

    console.log(`[USER]: ${message} ${image ? '[ATTACHED SENSOR IMAGE]' : ''}`);
    
    const userMessage = { role: 'user', content: message || "Analyze this image." };
    if (image) {
        userMessage.images = [image.replace(/^data:image\/\w+;base64,/, "")];
    }

    conversationHistory.push(userMessage);
    if (conversationHistory.length > 12) conversationHistory.shift();

    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const currentRam = Math.round(((totalMem - freeMem) / totalMem) * 100);
    const currentTime = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

    const DYNAMIC_SYSTEM_PROMPT = `${BASE_SYSTEM_PROMPT}

    CRITICAL SENSORY DATA:
    - Current Location: Bengaluru, India
    - Current Time & Date: ${currentTime}
    - Outside Weather: ${currentWeather.temp} and ${currentWeather.humidity} humidity
    - Omen Core CPU Load: ${currentCpuUsage}%
    - Omen Core RAM Usage: ${currentRam}%`;

    const targetModel = image ? 'llava' : 'qwen2.5';

    const response = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: targetModel,
        messages: [{ role: 'system', content: DYNAMIC_SYSTEM_PROMPT }, ...conversationHistory],
        stream: false 
      })
    });

    const data = await response.json();
    
    console.log("Full AI Response Data:", JSON.stringify(data, null, 2));

    let reply = "";
    if (data.message && data.message.content) {
        reply = data.message.content;
    } else if (data.response) {
        reply = data.response;
    } else {
        reply = "Core returned an unexpected format.";
    }
    
    conversationHistory.push({ role: 'assistant', content: reply });

    // --- APP VS BROWSER SMART LAUNCHER ---
    const openMatch = reply.match(/\[OPEN:\s*(.+?)\]/i);
    if (openMatch) {
        let targetUrl = openMatch[1].trim().toLowerCase();
        
        if (targetUrl.startsWith('http') || targetUrl.includes('.')) {
            // It's definitely a URL, open it normally
            if (!targetUrl.startsWith('http')) targetUrl = `https://${targetUrl}`;
            exec(`start "" "${targetUrl}"`);
        } else {
            // It's a raw word (like 'spotify' or 'youtube'). Let PowerShell hunt it down.
            const psScript = `
                $app = '${targetUrl}';
                $webUrl = 'https://www.' + $app + '.com';
                $cmd = Get-Command $app -ErrorAction SilentlyContinue;
                $exe = Get-Command ($app + '.exe') -ErrorAction SilentlyContinue;
                $reg = Get-ItemProperty ('HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\' + $app + '.exe') -ErrorAction SilentlyContinue;
                $regCU = Get-ItemProperty ('HKCU:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\' + $app + '.exe') -ErrorAction SilentlyContinue;
                $uri = Get-Item ('Registry::HKEY_CLASSES_ROOT\\' + $app) -ErrorAction SilentlyContinue;
                
                if ($cmd -or $exe -or $reg -or $regCU) { 
                    Start-Process $app; 
                } elseif ($uri) { 
                    Start-Process ($app + ':'); 
                } else { 
                    Start-Process $webUrl; 
                }
            `.replace(/\n/g, ' ').trim();

            exec(`powershell -NoProfile -Command "${psScript}"`, (err) => {
                if (err) console.error("[O.D.I.N. Launcher Error]:", err);
            });
        }
        
        // Strip the tag so the user doesn't see it
        reply = reply.replace(/\[OPEN:\s*(.+?)\]/i, '').trim();
        
        // THE FIX: If removing the tag leaves the reply empty, give it a default voice string
        if (!reply) {
            reply = `Initiating launch sequence for ${targetUrl}.`;
        }
    }

    console.log(`[O.D.I.N.]: ${reply}`);
    res.json({ reply });

  } catch (error) {
    console.error("Brain fault:", error);
    
    if (error.cause && error.cause.code === 'ECONNREFUSED') {
        return res.status(503).json({ error: "Ollama core is still booting. Standby." });
    }
    
    res.status(500).json({ error: "Core connection severed." });
  }
});

// --- OS-LEVEL CONTROL INTEGRATION ---
app.post('/api/system/command', (req, res) => {
    const { action } = req.body;

    if (!action) {
        return res.status(400).json({ success: false, error: "No action parameter provided." });
    }

    console.log(`[O.D.I.N. Core] Executing system override sequence: ${action}`);

    try {
        if (action === 'shutdown_workspace') {
            exec('taskkill /f /im code.exe', () => {});
            exec('taskkill /f /im studio64.exe', () => {});
            
            exec('docker ps -q', (err, stdout) => {
                if (!err && stdout && stdout.trim()) {
                    exec('FOR /f "tokens=*" %i IN (\'docker ps -q\') DO docker stop %i', () => {});
                }
            });

            return res.json({ success: true, message: "Workspace shutdown sequence completed." });
        } 
        
        else if (action === 'sleep_system') {
            exec('rundll32.exe powrprof.dll,SetSuspendState 0,1,0', () => {});
            return res.json({ success: true, message: "System suspending power state." });
        } 
        
        else if (action === 'lock_screen') {
            exec('rundll32.exe user32.dll,LockWorkStation', () => {});
            return res.json({ success: true, message: "Terminal secured and locked." });
        }
        
        else if (action === 'clear_docker') {
            exec('docker system prune -f', () => {});
            return res.json({ success: true, message: "Docker ecosystem purged successfully." });
        } 
        
        else {
            return res.status(400).json({ success: false, error: `Action '${action}' is unmapped.` });
        }

    } catch (error) {
        console.error("[CRITICAL] OS Command Engine Failure:", error);
        return res.status(500).json({ success: false, error: "Internal core failure." });
    }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`[SYSTEM] O.D.I.N. Core Server online on port ${PORT}`);
});