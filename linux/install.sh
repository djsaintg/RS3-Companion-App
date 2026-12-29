#!/usr/bin/env bash
# Adds "RS3 Complete Guide" to your app menu (run once; run again if you move the folder).
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APPS="${XDG_DATA_HOME:-$HOME/.local/share}/applications"
ICONS="${XDG_DATA_HOME:-$HOME/.local/share}/icons/hicolor/scalable/apps"
mkdir -p "$APPS" "$ICONS"
chmod +x "$HERE/rs3-guide.py"
cp "$HERE/rs3-guide.svg" "$ICONS/io.github.djsaintg.RS3Guide.svg"
cat > "$APPS/io.github.djsaintg.RS3Guide.desktop" <<DESK
[Desktop Entry]
Type=Application
Name=RS3 Complete Guide
Comment=Offline RuneScape 3 skills, money making and quest guide
Exec=python3 "$HERE/rs3-guide.py"
Icon=io.github.djsaintg.RS3Guide
Categories=Game;
StartupWMClass=io.github.djsaintg.RS3Guide
Terminal=false
DESK
update-desktop-database "$APPS" 2>/dev/null || true
echo "Installed: look for 'RS3 Complete Guide' in your app menu."
