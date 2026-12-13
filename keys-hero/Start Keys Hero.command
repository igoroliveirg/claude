#!/bin/bash
# Double-click this file on your Mac to start Keys Hero.
# It serves the app locally and opens it in Google Chrome (Safari has no Web MIDI).
cd "$(dirname "$0")"
PORT=8765
if ! lsof -i :$PORT >/dev/null 2>&1; then
  python3 -m http.server $PORT >/dev/null 2>&1 &
  sleep 1
fi
URL="http://localhost:$PORT/index.html"
if [ -d "/Applications/Google Chrome.app" ]; then
  open -a "Google Chrome" --args --app="$URL"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
  open -a "Microsoft Edge" --args --app="$URL"
else
  echo "Please install Google Chrome (Safari does not support MIDI keyboards)."
  open "https://www.google.com/chrome/"
fi
