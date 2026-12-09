#!/bin/bash
# Re-creates the demo student on the local dev DB and applies the video look
# (Christmas mode off, Bloom light theme). Needs SEED_PASSWORD (a throwaway local value).
set -e
cd "$(dirname "$0")/../../.."
SEED_KEEP_TODAY=1 npx tsx scripts/seedtest-video.ts > /dev/null
J=$(mktemp); B=${BASE:-http://localhost:3007}
curl -s -c "$J" -H 'Content-Type: application/json' -d "{\"email\":\"seedtest-video@example.com\",\"password\":\"$SEED_PASSWORD\"}" "$B/api/auth/login" -o /dev/null -w "login %{http_code}\n"
curl -s -b "$J" -H 'Content-Type: application/json' -d '{"type":"prefs","prefs":{"xmas":false,"xmasScene":false,"xmasSound":false}}' "$B/api/rewards" -o /dev/null -w "prefs %{http_code}\n"
curl -s -b "$J" -X PUT -H 'Content-Type: application/json' -d '{"theme":"light","scene":"bloom","still":false,"accent":null}' "$B/api/user/look" -o /dev/null -w "look %{http_code}\n"
rm -f "$J"
