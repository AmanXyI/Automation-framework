#!/bin/bash
set -e

# Remove stale X lock files from previous container runs
rm -f /tmp/.X99-lock /tmp/.X11-unix/X99 2>/dev/null || true

# Start virtual framebuffer display
Xvfb :99 -screen 0 1920x1080x24 -ac +extension GLX +render -noreset &

# Wait until the display is actually accepting connections (up to 10s)
for i in $(seq 1 10); do
    DISPLAY=:99 xdpyinfo > /dev/null 2>&1 && break
    sleep 1
done

# Start VNC server on port 5900
x11vnc -display :99 -forever -nopw -quiet -rfbport 5900 &
sleep 1

# Start noVNC (WebSocket proxy + web UI) on port 6080
websockify --web /usr/share/novnc/ 6080 localhost:5900 &

# Start the FastAPI backend
exec uvicorn main:app --reload --host 0.0.0.0 --port 8000
