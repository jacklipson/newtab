#!/usr/bin/env python3
"""Register the Apple Music native host for this Chrome extension on macOS."""

import json
import shlex
import re
import stat
import sys
from pathlib import Path

HOST_NAME = "com.jacklipson.applemusicbridge"


def main() -> int:
    if len(sys.argv) != 2 or not re.fullmatch(r"[a-p]{32}", sys.argv[1]):
        print("Usage: python3 native-host/install_host.py EXTENSION_ID")
        print("Copy the ID from the extension card at chrome://extensions.")
        return 2

    extension_id = sys.argv[1]
    source_host_path = Path(__file__).with_name("apple_music_host.py").resolve()
    install_directory = Path.home() / "Library/Application Support/AppleMusicBridge"
    install_directory.mkdir(parents=True, exist_ok=True)
    host_path = install_directory / "apple_music_host.py"
    staged_host_path = install_directory / "apple_music_host.py.new"
    staged_host_path.write_bytes(source_host_path.read_bytes())
    staged_host_path.chmod(0o755)
    staged_host_path.replace(host_path)

    launcher_path = install_directory / "apple_music_host_launcher.sh"
    launcher_path.write_text(
        "#!/bin/sh\nexec " + shlex.quote(sys.executable) + " " + shlex.quote(str(host_path)) + ' "$@"\n',
        encoding="utf-8",
    )
    launcher_path.chmod(launcher_path.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)

    manifest = {
        "name": HOST_NAME,
        "description": "Local bridge between the new-tab player and the macOS Music app",
        "path": str(launcher_path),
        "type": "stdio",
        "allowed_origins": [f"chrome-extension://{extension_id}/"],
    }

    host_directories = [
        Path.home() / "Library/Application Support/Google/Chrome/NativeMessagingHosts",
        Path.home() / "Library/Application Support/Google/Chrome Canary/NativeMessagingHosts",
    ]
    for host_directory in host_directories:
        host_directory.mkdir(parents=True, exist_ok=True)
        manifest_path = host_directory / f"{HOST_NAME}.json"
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        print(f"Installed Chrome Native Messaging host: {manifest_path}")
    print(f"Installed local Music helper: {install_directory}")
    print("Reload the extension at chrome://extensions, then open a new tab.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
