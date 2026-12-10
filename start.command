#!/bin/bash
# Double-click to run ADAPTED at http://localhost:8000 (the camera needs localhost or https).
cd "$(dirname "$0")"
PORT=8000
(sleep 1 && open "http://localhost:$PORT") &
echo "ADAPTED running at http://localhost:$PORT. Close this window to stop."
python3 -m http.server $PORT
