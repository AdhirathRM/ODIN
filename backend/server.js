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
- You can physically control the browser using an action tag placed at the absolute end of your response: [OPEN: url]
- CRITICAL CRITERIA: ONLY use the [OPEN: url] tag if the user explicitly commands you to open, launch, or navigate to a specific website or app.
- NEVER use the [OPEN: url] tag to search for information. You have live data access. Just answer the user directly.`;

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
    // We now look for an optional 'image' property (Base64 string)
    const { message, image } = req.body;
    if (!message && !image) return res.status(400).json({ error: "Data empty." });

    console.log(`[USER]: ${message} ${image ? '[ATTACHED SENSOR IMAGE]' : ''}`);
    
    // Construct the user message. If an image exists, strip the prefix and attach it.
    const userMessage = { role: 'user', content: message || "Analyze this image." };
    if (image) {
        // Ollama requires raw base64 without the "data:image/png;base64," prefix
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

    // DYNAMIC MODEL ROUTING: Swap to the stable LLaVA vision engine if an image is present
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
    
    // --- ADD THIS DEBUG LOG TO SEE WHAT THE AI ACTUALLY RETURNED ---
    console.log("Full AI Response Data:", JSON.stringify(data, null, 2));

    // Safely extract the reply
    let reply = "";
    if (data.message && data.message.content) {
        reply = data.message.content;
    } else if (data.response) { // Some models return 'response' instead of 'message.content'
        reply = data.response;
    } else {
        reply = "Core returned an unexpected format.";
    }
    
    // Push the assistant's reply back to history (without the image data to save memory)
    conversationHistory.push({ role: 'assistant', content: reply });

    const openMatch = reply.match(/\[OPEN:\s*(.+?)\]/i);
    if (openMatch) {
        const urlToOpen = openMatch[1].trim();
        exec(`start ${urlToOpen}`);
        reply = reply.replace(/\[OPEN:\s*(.+?)\]/i, '').trim();
    }

    console.log(`[O.D.I.N.]: ${reply}`);
    res.json({ reply });

  } catch (error) {
    console.error("Brain fault:", error);
    res.status(500).json({ error: "Core connection severed." });
  }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`[SYSTEM] O.D.I.N. Core Server online on port ${PORT}`);
});