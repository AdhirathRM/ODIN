import sys
import subprocess
import time
import json
import pyaudio
import vosk
from PyQt6.QtWidgets import QApplication, QMainWindow, QWidget, QSystemTrayIcon, QMenu, QStyle
from PyQt6.QtCore import Qt, QUrl, QPoint, QThread, pyqtSignal
from PyQt6.QtGui import QCursor, QAction
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWebEngineCore import QWebEnginePage

def terminate_all_systems():
    """Hunts down and kills the Next.js and Node.js backend processes before killing the pet."""
    try:
        subprocess.run(["taskkill", "/f", "/im", "node.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as e:
        print("Cleanup failed:", e)
    QApplication.quit()

# --- THE BACKGROUND AUDIO LISTENER ---
class WakeWordThread(QThread):
    wake_word_detected = pyqtSignal()

    def run(self):
        try:
            # Keep the terminal logs perfectly clean, exactly like your transcription script
            vosk.SetLogLevel(-1)
            
            # Point directly to your existing "model" folder
            model = vosk.Model("model")
            
            # We use KaldiRecognizer for the live microphone stream 
            recognizer = vosk.KaldiRecognizer(model, 16000)
            
            p = pyaudio.PyAudio()
            stream = p.open(format=pyaudio.paInt16, channels=1, rate=16000, input=True, frames_per_buffer=8192)
            stream.start_stream()

            print("[VOSK] Wake-word engine active. Listening for 'Hey O.D.I.N.'...")

            while True:
                data = stream.read(4096, exception_on_overflow=False)
                if recognizer.AcceptWaveform(data):
                    result = json.loads(recognizer.Result())
                    text = result.get("text", "")
                    
                    # Expanded phonetic fuzzy match for the wake word
                    phonetics = ["odin", "ode", "open", "owen", "olden", "loading", "auden", "oh then", "holden", "oats in", "code in"]
                    
                    if "hey" in text and any(word in text for word in phonetics):
                        print(f"[VOSK] Wake word triggered on string: '{text}'")
                        self.wake_word_detected.emit()
                        
                        # Sleep for 3 seconds to prevent double-triggering while the UI loads
                        time.sleep(3)
                        
        except Exception as e:
            print("[VOSK ERROR] Could not start engine. Is the 'model' folder in the backend directory?", e)


class HUDWindow(QMainWindow):
    """A dedicated native desktop window for the main Next.js interface."""
    def __init__(self, pet_window):
        super().__init__()
        self.pet_window = pet_window
        self.setWindowTitle("O.D.I.N. Core Terminal")
        self.resize(1400, 800)
        
        self.setStyleSheet("background-color: black;")
        
        self.webview = QWebEngineView(self)
        self.webview.page().setBackgroundColor(Qt.GlobalColor.black)
        
        # Grant microphone access automatically so voice commands still work natively
        self.webview.page().featurePermissionRequested.connect(self.grant_permissions)
        
        self.webview.load(QUrl("http://localhost:3000"))
        self.setCentralWidget(self.webview)

    def grant_permissions(self, url, feature):
        if feature in (QWebEnginePage.Feature.MediaAudioCapture, QWebEnginePage.Feature.MediaAudioVideoCapture):
            self.webview.page().setFeaturePermission(url, feature, QWebEnginePage.PermissionPolicy.PermissionGrantedByUser)

    def closeEvent(self, event):
        # Instead of actually closing and killing the HUD, we just hide it
        # and instantly bring the pet back to the desktop!
        self.hide()
        self.pet_window.show()
        event.ignore()

class MouseOverlay(QWidget):
    def __init__(self, main_window):
        super().__init__(main_window)
        self.main_window = main_window
        self.drag_pos = QPoint()
        self.setCursor(Qt.CursorShape.PointingHandCursor)

    def mousePressEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            self.drag_pos = event.globalPosition().toPoint()
        elif event.button() == Qt.MouseButton.RightButton:
            terminate_all_systems()

    def mouseMoveEvent(self, event):
        if not self.drag_pos.isNull():
            delta = event.globalPosition().toPoint() - self.drag_pos
            self.main_window.move(self.main_window.pos() + delta)
            self.drag_pos = event.globalPosition().toPoint()

    def mouseDoubleClickEvent(self, event):
        if event.button() == Qt.MouseButton.LeftButton:
            # Hide the pet, and show our dedicated HUD window instead of a browser tab
            self.main_window.hide()
            self.main_window.hud_window.show()
            self.main_window.hud_window.activateWindow()

    def mouseReleaseEvent(self, event):
        self.drag_pos = QPoint()

class Odin3DPet(QMainWindow):
    def __init__(self):
        super().__init__()
        
        self.setWindowFlags(Qt.WindowType.FramelessWindowHint | Qt.WindowType.WindowStaysOnTopHint | Qt.WindowType.Tool)
        self.setAttribute(Qt.WidgetAttribute.WA_TranslucentBackground)
        
        self.webview = QWebEngineView(self)
        self.webview.page().setBackgroundColor(Qt.GlobalColor.transparent)
        self.webview.load(QUrl("http://localhost:3000/pet"))
        
        self.resize(300, 300)
        self.webview.setGeometry(0, 0, 300, 300)
        
        self.overlay = MouseOverlay(self)
        self.overlay.setGeometry(0, 0, 300, 300)
        self.overlay.raise_()
        
        screen = QApplication.primaryScreen().geometry()
        self.move(screen.width() - 360, screen.height() - 380)

        # Initialize the persistent HUD window silently in the background
        self.hud_window = HUDWindow(self)

        # --- INITIALIZE WAKE WORD ENGINE ---
        self.wake_thread = WakeWordThread()
        self.wake_thread.wake_word_detected.connect(self.on_wake_word)
        self.wake_thread.start()

        # --- SYSTEM TRAY INTEGRATION ---
        self.tray_icon = QSystemTrayIcon(self)
        icon = self.style().standardIcon(QStyle.StandardPixmap.SP_ComputerIcon)
        self.tray_icon.setIcon(icon)
        self.tray_icon.setToolTip("O.D.I.N. Core Active")

        tray_menu = QMenu()
        
        summon_action = QAction("Summon O.D.I.N.", self)
        summon_action.triggered.connect(self.show_pet)
        
        kill_action = QAction("Terminate Core", self)
        kill_action.triggered.connect(terminate_all_systems)
        
        tray_menu.addAction(summon_action)
        tray_menu.addAction(kill_action)
        self.tray_icon.setContextMenu(tray_menu)

        self.tray_icon.activated.connect(self.on_tray_click)
        self.tray_icon.show()

    def on_wake_word(self):
        # 1. If the HUD is hidden, pull it to the front
        if not self.hud_window.isVisible():
            self.hide()
            self.hud_window.show()
            self.hud_window.activateWindow()
            
        # 2. Inject JS into the Next.js app to trigger the microphone!
        self.hud_window.webview.page().runJavaScript("if (window.toggleOdinMic) window.toggleOdinMic();")

    def show_pet(self):
        # If the HUD is open, hide it before showing the pet again
        self.hud_window.hide()
        self.show()
        self.activateWindow()

    def on_tray_click(self, reason):
        if reason == QSystemTrayIcon.ActivationReason.DoubleClick:
            self.show_pet()

if __name__ == "__main__":
    app = QApplication(sys.argv)
    pet = Odin3DPet()
    pet.show()
    sys.exit(app.exec())