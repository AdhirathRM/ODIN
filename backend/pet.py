import sys
import subprocess
from PyQt6.QtWidgets import QApplication, QMainWindow, QWidget, QSystemTrayIcon, QMenu, QStyle
from PyQt6.QtCore import Qt, QUrl, QPoint
from PyQt6.QtGui import QCursor, QAction
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWebEngineCore import QWebEnginePage

# --- THE CLEANUP PROTOCOL ---
def terminate_all_systems():
    """Hunts down and kills the Next.js and Node.js backend processes before killing the pet."""
    try:
        subprocess.run(["taskkill", "/f", "/im", "node.exe"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    except Exception as e:
        print("Cleanup failed:", e)
    
    QApplication.quit()

class HUDWindow(QMainWindow):
    """A dedicated native desktop window for the main Next.js interface."""
    def __init__(self, pet_window):
        super().__init__()
        self.pet_window = pet_window
        self.setWindowTitle("O.D.I.N. Core Terminal")
        self.resize(1400, 800)
        
        # Keep the background pitch black while Next.js loads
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