const express = require('express');
const cors = require('cors');
const { exec, spawn } = require('child_process');
const multer = require('multer');
const fs = require('fs');
const ffmpeg = require('ffmpeg-static');

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: 'uploads/' });

const SYSTEM_PROMPT = `You are O.D.I.N. (Omnipresent Digital Intelligence Network). 
You are a highly advanced, slightly cynical, but strictly loyal AI assistant. 
Your responses must be concise, tactical, and spoken directly to the user. 
Do not use markdown, do not use emojis, and keep your answers under 3 sentences unless explicitly asked to expand.

CRITICAL SYSTEM PROTOCOL:
If the user asks you to open a website (e.g., YouTube, GitHub, Google, Instagram, Reddit), you must append an action tag to the very end of your response in this exact format: [OPEN: url]
Example: "Initializing YouTube on the main display now, sir. [OPEN: https://youtube.com]"
Example: "Accessing the GitHub repository for you. [OPEN: https://github.com]"
Only use the tag if a website needs to be opened.`;

app.post('/api/transcribe', upload.single('audio'), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ error: "No audio received." });
    }

    const inputPath = req.file.path;
    const outputPath = `${req.file.path}.wav`;

    console.log("[SYSTEM] Processing incoming audio stream...");

    // 1. Convert WebM from browser to 16kHz Mono WAV using pre-compiled FFmpeg
    const ffmpegCmd = `"${ffmpeg}" -y -i "${inputPath}" -ar 16000 -ac 1 -c:a pcm_s16le "${outputPath}"`;
    
    exec(ffmpegCmd, (err) => {
        if (err) {
            console.error("[ERROR] FFmpeg conversion failed:", err);
            return res.status(500).json({ error: "Audio conversion failed" });
        }

        // 2. Hand the WAV file over to our Python Vosk script
        const pythonProcess = spawn('python', ['transcribe.py', outputPath]);
        
        let transcribedText = '';
        
        pythonProcess.stdout.on('data', (data) => {
            transcribedText += data.toString();
        });

        pythonProcess.stderr.on('data', (data) => {
            console.error(`[PYTHON LOG]: ${data}`);
        });

        pythonProcess.on('close', (code) => {
            // Clean up temp audio files so your hard drive doesn't fill up
            if (fs.existsSync(inputPath)) fs.unlinkSync(inputPath);
            if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
            
            console.log(`[USER VOICE TRANSCRIBED]: ${transcribedText.trim()}`);
            res.json({ text: transcribedText.trim() });
        });
    });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: "No message provided." });
    }

    console.log(`[USER]: ${message}`);

    const response = await fetch('http://localhost:11434/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'qwen2.5',
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: message }
        ],
        stream: false 
      })
    });

    const data = await response.json();
    let reply = data.message.content;
    
    const openMatch = reply.match(/\[OPEN:\s*(.+?)\]/i);
    
    if (openMatch) {
        const urlToOpen = openMatch[1].trim();
        console.log(`[SYSTEM TRIGGER] Executing Windows Command: start ${urlToOpen}`);
        
        exec(`start ${urlToOpen}`, (err) => {
            if (err) console.error("[ERROR] Failed to open URL:", err);
        });
        
        reply = reply.replace(/\[OPEN:\s*(.+?)\]/i, '').trim();
    }

    console.log(`[O.D.I.N.]: ${reply}`);
    
    res.json({ reply });

  } catch (error) {
    console.error("Brain Error:", error);
    res.status(500).json({ error: "O.D.I.N. Core Offline. Check server logs." });
  }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`[SYSTEM] O.D.I.N. Backend running on http://localhost:${PORT}`);
  console.log(`[SYSTEM] Local Voice Engine: PYTHON SYNCED`);
  console.log(`[SYSTEM] Action Interceptor: ONLINE`);
});