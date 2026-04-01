#!/bin/bash
# Test the /animation API endpoint
# Make sure the SPM3000 app is running before executing this.

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
URL="http://127.0.0.1:3777/animation"
JSON_FILE="${1:-$SCRIPT_DIR/bouncing_ball.json}"

if [ ! -f "$JSON_FILE" ]; then
  echo "File not found: $JSON_FILE"
  echo "Usage: $0 [path-to-animation.json]"
  exit 1
fi

echo "Posting $JSON_FILE to $URL ..."
echo "---"
curl -s -X POST "$URL" \
  -H "Content-Type: application/json" \
  -d @"$JSON_FILE" | python3 -m json.tool
