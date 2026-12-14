#!/usr/bin/env bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." && pwd )"
cd "$DIR"

echo "Stopping macOS live wallpaper engine..."
if [ -f "bin/mac-live-wallpaper" ]; then
    ./bin/mac-live-wallpaper stop
    ./bin/mac-live-wallpaper uninstall-daemon
    echo "✓ Live wallpaper stopped and restored default desktop background."
else
    echo "Engine binary not found."
fi
