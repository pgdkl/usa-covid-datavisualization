#!/usr/bin/env bash
# Run the test suite and a production build.
set -euo pipefail
cd "$(dirname "$0")/.."
npm test "$@"
npm run build
