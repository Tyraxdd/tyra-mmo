#!/bin/sh
# Mac: double-click to play. Needs Python 3. Close the window to stop.
cd "$(dirname "$0")"
(sleep 1; open "http://localhost:8766/?online") &
python3 -m http.server 8766 --bind 127.0.0.1
