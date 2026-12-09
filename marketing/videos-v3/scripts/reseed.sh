#!/bin/bash
# Re-creates the demo student on the local dev DB and applies the video look
# (Christmas mode off, Frost light theme with the blue accent). Needs SEED_PASSWORD (a throwaway local value).
set -e
cd "$(dirname "$0")/../../.."
SEED_KEEP_TODAY=1 npx tsx scripts/seedtest-video.ts > /dev/null
J=$(mktemp); B=${BASE:-http://localhost:3007}
curl -s -c "$J" -H 'Content-Type: application/json' -d "{\"email\":\"seedtest-video@example.com\",\"password\":\"$SEED_PASSWORD\"}" "$B/api/auth/login" -o /dev/null -w "login %{http_code}\n"
curl -s -b "$J" -H 'Content-Type: application/json' -d '{"type":"prefs","prefs":{"xmas":false,"xmasScene":false,"xmasSound":false}}' "$B/api/rewards" -o /dev/null -w "prefs %{http_code}\n"
curl -s -b "$J" -X PUT -H 'Content-Type: application/json' -d '{"theme":"light","scene":"frost","still":false,"accent":"#0a6cdc"}' "$B/api/user/look" -o /dev/null -w "look %{http_code}\n"
BIO=$(curl -s -b "$J" "$B/api/courses" | python3 -c 'import json,sys;print([c["id"] for c in json.load(sys.stdin)["courses"] if c["name"]=="AP Biology"][0])')
DECK=$(python3 - "$BIO" <<'PY'
import json,sys,datetime
cards=[["Where does glycolysis happen?","In the cytoplasm"],["How much ATP does glycolysis make?","2 ATP (net)"],["Where is the Krebs cycle?","The mitochondrial matrix"],["What makes most of the ATP?","The electron transport chain (about 34 ATP)"],["Final electron acceptor?","Oxygen"],["What does fermentation do?","Lets glycolysis keep going without oxygen"]]
print(json.dumps({"type":"save","deck":{"id":"seedtest-deck1","title":"Unit 4: cell respiration","courseId":sys.argv[1],"noteId":None,"createdAt":datetime.datetime.utcnow().isoformat()+"Z","studiedAt":None,"cards":[{"id":f"seedtest-card{i}","front":f,"back":b,"box":0,"due":None} for i,(f,b) in enumerate(cards)]}}))
PY
)
curl -s -b "$J" -H 'Content-Type: application/json' -d "$DECK" "$B/api/flashcards" -o /dev/null -w "deck %{http_code}\n"
# Count three weeks of past work toward the streak and XP.
sqlite3 "$(dirname "$0")/../../../dev.db" "update RewardState set startedAt='$(date -u -v-21d +%Y-%m-%dT%H:%M:%S.000Z)' where userId=(select id from User where email='seedtest-video@example.com');"
# No real Canvas behind the demo: mark it synced (and ahead) so no sync runs or fails on camera.
sqlite3 "$(dirname "$0")/../../../dev.db" "update CanvasConnection set lastSyncStatus='ok', lastSyncError=null, lastSyncedAt=strftime('%Y-%m-%dT%H:%M:%S.000+00:00','now','+2 days') where userId=(select id from User where email='seedtest-video@example.com');"
rm -f "$J"
