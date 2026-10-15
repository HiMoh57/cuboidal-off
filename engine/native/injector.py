import time
import sys
from typing import Optional

try:
    import ctypes
    IS_WINDOWS = sys.platform == "win32" and hasattr(ctypes, "windll")
except Exception:
    IS_WINDOWS = False

try:
    import pyperclip
except Exception:
    pyperclip = None

# Virtual Key Codes
VK_CONTROL = 0x11
VK_MENU = 0x12    # Alt key
VK_SHIFT = 0x10
VK_SPACE = 0x20
VK_C = 0x43
VK_V = 0x56
KEYEVENTF_KEYUP = 0x0002

def release_modifiers():
    """Ensure modifier keys (Alt, Shift, Ctrl, Space) are physically released."""
    if not IS_WINDOWS:
        return
    ctypes.windll.user32.keybd_event(VK_MENU, 0, KEYEVENTF_KEYUP, 0)
    ctypes.windll.user32.keybd_event(VK_SHIFT, 0, KEYEVENTF_KEYUP, 0)
    ctypes.windll.user32.keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0)
    ctypes.windll.user32.keybd_event(VK_SPACE, 0, KEYEVENTF_KEYUP, 0)

def inject_text(text: str) -> bool:
    """
    Pastes text instantly into whatever text area or editor currently has cursor focus.
    Uses native Windows keybd_event to trigger Ctrl+V.
    """
    if not text or not IS_WINDOWS:
        return False

    try:
        # Wait for physical modifiers to be released by user's fingers
        for _ in range(35):
            alt_down = (ctypes.windll.user32.GetAsyncKeyState(VK_MENU) & 0x8000) != 0
            ctrl_down = (ctypes.windll.user32.GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0
            shift_down = (ctypes.windll.user32.GetAsyncKeyState(VK_SHIFT) & 0x8000) != 0
            space_down = (ctypes.windll.user32.GetAsyncKeyState(VK_SPACE) & 0x8000) != 0
            if not (alt_down or ctrl_down or shift_down or space_down):
                break
            time.sleep(0.01)

        release_modifiers()
        pyperclip.copy(text)
        time.sleep(0.05)

        # Press Ctrl + V
        ctypes.windll.user32.keybd_event(VK_CONTROL, 0, 0, 0)
        ctypes.windll.user32.keybd_event(VK_V, 0, 0, 0)
        time.sleep(0.03)
        # Release V + Ctrl
        ctypes.windll.user32.keybd_event(VK_V, 0, KEYEVENTF_KEYUP, 0)
        ctypes.windll.user32.keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0)
        return True
    except Exception as e:
        print(f"[Cuboidal Native] Error injecting text: {e}")
        return False

def capture_selection() -> str:
    """
    Simulates Ctrl+C to capture currently highlighted text in the active window.
    Uses Win32 GetClipboardSequenceNumber to detect if new text was actually copied.
    If no text is selected, returns an empty string.
    """
    if not IS_WINDOWS:
        return ""

    try:
        # Save previous clipboard content
        previous_clipboard = ""
        try:
            previous_clipboard = pyperclip.paste()
        except Exception:
            pass

        # Check initial clipboard sequence number
        seq_before = ctypes.windll.user32.GetClipboardSequenceNumber()

        # Wait up to 350ms for physical modifiers (Alt, Space, Ctrl, Shift) to be released
        for _ in range(35):
            alt_down = (ctypes.windll.user32.GetAsyncKeyState(VK_MENU) & 0x8000) != 0
            ctrl_down = (ctypes.windll.user32.GetAsyncKeyState(VK_CONTROL) & 0x8000) != 0
            shift_down = (ctypes.windll.user32.GetAsyncKeyState(VK_SHIFT) & 0x8000) != 0
            space_down = (ctypes.windll.user32.GetAsyncKeyState(VK_SPACE) & 0x8000) != 0
            if not (alt_down or ctrl_down or shift_down or space_down):
                break
            time.sleep(0.01)

        # Release any stuck modifiers (e.g. from Alt+Space hotkey)
        release_modifiers()
        time.sleep(0.03)

        # Press Ctrl + C
        ctypes.windll.user32.keybd_event(VK_CONTROL, 0, 0, 0)
        ctypes.windll.user32.keybd_event(VK_C, 0, 0, 0)
        time.sleep(0.03)
        # Release C + Ctrl
        ctypes.windll.user32.keybd_event(VK_C, 0, KEYEVENTF_KEYUP, 0)
        ctypes.windll.user32.keybd_event(VK_CONTROL, 0, KEYEVENTF_KEYUP, 0)

        # Wait for clipboard sequence number to change (up to 250ms)
        copied = False
        for _ in range(25):
            time.sleep(0.01)
            if ctypes.windll.user32.GetClipboardSequenceNumber() != seq_before:
                copied = True
                break

        if copied:
            new_text = pyperclip.paste()
            if new_text and new_text.strip():
                return new_text.strip()

        # If nothing was copied, restore previous clipboard so user clipboard is intact
        if previous_clipboard:
            try:
                pyperclip.copy(previous_clipboard)
            except Exception:
                pass

        return ""
    except Exception as e:
        print(f"[Cuboidal Native] Error capturing selection: {e}")
        return ""
