#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
node --check "$ROOT/agency-website/netlify/functions/submit-lead.mjs"
for file in "$ROOT"/website/netlify/functions/*.mjs "$ROOT"/website/netlify/functions/_shared/*.mjs; do node --check "$file"; done
python -m py_compile "$ROOT/agensi-skill/scripts/transcribe.py"
python "$ROOT/agensi-skill/scripts/transcribe.py" --help >/dev/null
python "$ROOT/tools/package-agensi.py"
echo "Static checks passed. Run npm install, npm run check, and npm run build inside website/ for frontend validation."
