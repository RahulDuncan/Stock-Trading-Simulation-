#!/bin/zsh
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
cd "$(dirname "$0")"

npm run dev -- --open
if [ $? -ne 0 ]; then
  echo ""
  echo "Server failed to start. Press Enter to close..."
  read
fi
