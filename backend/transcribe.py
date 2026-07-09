import sys
import warnings
import whisper
import wave
import numpy as np

# Suppress FP16/CPU warnings to keep the terminal output perfectly clean for Node
warnings.filterwarnings("ignore")

try:
    audio_path = sys.argv[1]
    
    # 1. Bypass Windows FFmpeg completely by reading the WAV natively
    wf = wave.open(audio_path, "rb")
    audio_data = wf.readframes(wf.getnframes())
    wf.close()
    
    # 2. Convert raw PCM audio into the float32 array Whisper expects
    audio_np = np.frombuffer(audio_data, np.int16).astype(np.float32) / 32768.0
    
    # 3. Load model and transcribe directly from the array
    model = whisper.load_model("base")
    result = model.transcribe(audio_np)
    
    # 4. Print the final text
    text = result["text"].strip()
    print(text)

except Exception as e:
    # If it crashes, output the exact error so it shows up in Node logs instead of failing silently
    print(f"CRITICAL PYTHON ERROR: {e}")