import os
import sys
import time
import subprocess
import urllib.request

# Force UTF-8 encoding for Windows consoles
if sys.stdout and hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
if sys.stderr and hasattr(sys.stderr, "reconfigure"):
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

def check_engine_health(url="http://127.0.0.1:8420/health", timeout=1.0):
    try:
        with urllib.request.urlopen(url, timeout=timeout) as response:
            return response.status == 200
    except Exception:
        return False

def main():
    root_dir = os.path.dirname(os.path.abspath(__file__))
    desktop_dir = os.path.join(root_dir, "desktop")
    
    print("=" * 60)
    print("[*] Starting Cuboidal V1: The Obsidian Pill")
    print("=" * 60)

    # 1. Start Python FastAPI Engine
    print("[1/2] Launching Python Core Engine on port 8420...")
    engine_cmd = [sys.executable, "-m", "uvicorn", "engine.main:app", "--port", "8420", "--host", "127.0.0.1"]
    engine_proc = subprocess.Popen(
        engine_cmd,
        cwd=root_dir,
        stdout=sys.stdout,
        stderr=sys.stderr
    )

    # 2. Wait for Engine to be healthy
    print("Waiting for Cuboidal Engine to be ready...")
    retries = 60
    healthy = False
    for _ in range(retries):
        if check_engine_health():
            healthy = True
            break
        time.sleep(0.5)

    if not healthy:
        print("[!] Error: Cuboidal Engine failed to start on port 8420.")
        engine_proc.terminate()
        sys.exit(1)

    # 3. Check if production build exists, build if needed
    dist_index = os.path.join(desktop_dir, "dist", "index.html")
    if not os.path.exists(dist_index):
        print("Building desktop assets (first run)...")
        subprocess.run("npm run build", shell=True, cwd=desktop_dir, check=True)

    # 4. Start Electron Obsidian Pill Dock directly
    print("[2/2] Launching Obsidian Pill Dock...")
    electron_bin = os.path.join(desktop_dir, "node_modules", "electron", "dist", "electron.exe")
    
    if os.path.exists(electron_bin):
        desktop_proc = subprocess.Popen(
            [electron_bin, "."],
            cwd=desktop_dir,
            stdout=sys.stdout,
            stderr=sys.stderr
        )
    else:
        # Fallback to npm start
        desktop_proc = subprocess.Popen(
            "npx electron .",
            shell=True,
            cwd=desktop_dir,
            stdout=sys.stdout,
            stderr=sys.stderr
        )

    try:
        desktop_proc.wait()
    except KeyboardInterrupt:
        print("\nStopping Cuboidal services...")
    finally:
        desktop_proc.terminate()
        engine_proc.terminate()
        print("Cuboidal shutdown complete.")

if __name__ == "__main__":
    main()
