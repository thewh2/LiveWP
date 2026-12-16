#!/usr/bin/env bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )/.." && pwd )"
cd "$DIR"

echo "=== TheWH2 | LiveWP 3D Live Wallpaper Studio for macOS ==="

# 1. Compile native Swift engine if not present or updated
if [ ! -f "bin/mac-live-wallpaper" ] || [ "src/swift/MacLiveWallpaper.swift" -nt "bin/mac-live-wallpaper" ]; then
    echo "⚡ Compiling native macOS Swift live wallpaper engine..."
    mkdir -p bin
    swiftc -O src/swift/MacLiveWallpaper.swift -o bin/mac-live-wallpaper
fi

# 2. Check npm dependencies
if [ ! -d "node_modules" ]; then
    echo "📦 Installing server dependencies..."
    npm install
fi

# 3. Start server
echo "🚀 Starting TheWH2 | LiveWP Studio at http://localhost:4242..."
open "http://localhost:4242" 2>/dev/null || true
node server/index.js
