#!/bin/sh
# Tell Bing, Yandex and other IndexNow engines about Docket's public pages.
# Run after a deploy that adds or changes them: sh scripts/indexnow.sh
KEY=421b4b478a7ea81be21ba754d2997ce5
HOST=docketplanner.me
URLS=$(curl -s "https://$HOST/sitemap.xml" | grep -o '<loc>[^<]*</loc>' | sed 's/<[^>]*>//g' | sed 's/.*/"&"/' | paste -sd, -)
curl -s -o /dev/null -w "IndexNow: %{http_code}\n" -X POST https://api.indexnow.org/indexnow \
  -H "Content-Type: application/json; charset=utf-8" \
  -d "{\"host\":\"$HOST\",\"key\":\"$KEY\",\"keyLocation\":\"https://$HOST/$KEY.txt\",\"urlList\":[$URLS]}"
