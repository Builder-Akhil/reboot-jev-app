#!/usr/bin/env bash
# Post five sample tickets, one after another, and print one summary line each.
set -euo pipefail

base="${BASE_URL:-http://localhost:3000}"

messages=(
  "I was charged twice for my Pro plan this month. Please refund one."
  "The app keeps logging me out since yesterday's update."
  "Third wrong charge this year. Fix it now or I'm cancelling and going to my bank."
  "Order 4821 arrived with one item missing."
  "Hi, do you have a student discount?"
)

for message in "${messages[@]}"; do
  body=$(MESSAGE="$message" python3 -c 'import json, os; print(json.dumps({"customer_id": "1042", "channel": "web", "message": os.environ["MESSAGE"]}))')
  tmp=$(mktemp)
  code=$(curl -sS --max-time 30 -o "$tmp" -w "%{http_code}" \
    -X POST "${base}/api/tickets" \
    -H "Content-Type: application/json" \
    --data "$body")
  if [[ "$code" != "201" ]]; then
    echo "POST failed (${code}): $(cat "$tmp")" >&2
    rm -f "$tmp"
    exit 1
  fi
  python3 -c 'import json, sys
d = json.load(open(sys.argv[1]))
def show(value):
    return "null" if value is None else str(value)
print(", ".join(show(d.get(key)) for key in ("ticket_id", "team", "urgency", "escalate", "status")))' "$tmp"
  rm -f "$tmp"
done
