#!/bin/bash
# rec.sh start <name> | rec.sh stop   (records the booted simulator to footage/<name>.mp4)
D="$(cd "$(dirname "$0")/.." && pwd)/footage"
if [ "$1" = start ]; then
  pkill -INT -f "recordVideo" 2>/dev/null; sleep 0.5
  nohup xcrun simctl io B9C34040-EF25-4478-9911-2C4EE7113AAB recordVideo --codec=h264 --force "$D/$2.mp4" >/dev/null 2>&1 &
  sleep 1.2; echo "recording $2"
else
  pkill -INT -f "recordVideo"; sleep 1.5; ls -la "$D" | tail -3
fi
