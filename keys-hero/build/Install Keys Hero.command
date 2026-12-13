#!/bin/bash
# One-time installer for Keys Hero.
# Copies the app to /Applications, removes the "downloaded from the internet"
# quarantine flag and signs it locally (ad hoc) so macOS lets it run.
cd "$(dirname "$0")"
APP="/Applications/Keys Hero.app"
echo "Installing Keys Hero to /Applications…"
rm -rf "$APP"
cp -R "Keys Hero.app" /Applications/ || { echo "Copy failed"; exit 1; }
xattr -cr "$APP"
codesign --force --deep --sign - "$APP" 2>/dev/null
echo "Done! Opening Keys Hero…"
open "$APP"
