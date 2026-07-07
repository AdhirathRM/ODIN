import sys
import vosk
import wave
import json

# Keep the terminal logs clean
vosk.SetLogLevel(-1) 

audio_path = sys.argv[1]
model = vosk.Model("model")

wf = wave.open(audio_path, "rb")

# THE FIX: Python uses KaldiRecognizer, not Recognizer
rec = vosk.KaldiRecognizer(model, wf.getframerate())

while True:
    data = wf.readframes(4000)
    if len(data) == 0:
        break
    rec.AcceptWaveform(data)

result = json.loads(rec.FinalResult())
print(result['text'])   