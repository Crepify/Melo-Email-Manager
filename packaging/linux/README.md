# Linux desktop integration (AppImage)

Running the AppImage without installing a desktop entry is what makes some
shells (CachyOS/KDE, Waybar) fall back to a wrong icon — e.g. the yellow "W".
The window itself will always show the correct Melo icon; this fixes the
taskbar/launcher entry too.

## One-time setup (2 commands)

```sh
# 1. put the AppImage on your PATH under the name the desktop file expects
mkdir -p ~/.local/bin
mv Melo_*.AppImage ~/.local/bin/melo && chmod +x ~/.local/bin/melo

# 2. install the desktop entry + icon
mkdir -p ~/.local/share/applications ~/.local/share/icons/hicolor/256x256/apps
cp packaging/linux/Melo.desktop ~/.local/share/applications/
cp packaging/linux/melo-256.png ~/.local/share/icons/hicolor/256x256/apps/
update-desktop-database ~/.local/share/applications 2>/dev/null || true
```

Log out/in (or restart the shell/panel) so the task manager picks it up.

Notes:
- `Exec=melo` matches `~/.local/bin/melo` above; adjust both if you rename.
- `StartupWMClass=melo` is what pairs the running window with this entry.
- Debian/Ubuntu users don't need any of this — the .deb ships the same
  desktop file and hicolor icons already.
