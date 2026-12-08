#!/usr/bin/env python3
"""Chrome Native Messaging bridge for the macOS Music app."""

import json
import os
from pathlib import Path
import struct
import subprocess
import sys
from typing import Any, Dict, Optional

HOST_NAME = "com.jacklipson.applemusicbridge"
PLAYLIST_NAME = "Summer of Solitude (Stolen)"
DEBUG_LOG = Path("/private/tmp/apple_music_bridge.log")


def debug_log(message: str) -> None:
    try:
        with DEBUG_LOG.open("a", encoding="utf-8") as log_file:
            log_file.write(message + "\n")
    except OSError:
        pass

STATUS_SCRIPT = '''
using terms from application "Music"
tell application "Music"
  set stateText to "stopped"
  if player state is playing then set stateText to "playing"
  if player state is paused then set stateText to "paused"
  set volumeValue to sound volume
  set shuffleValue to shuffle enabled
  set mutedValue to mute
  set playlistName to ""
  set trackName to ""
  set trackArtist to ""
  set trackNumber to 0
  set playlistTrackCount to 0
  set trackDuration to 0
  set trackPosition to 0
  try
    set activePlaylist to current playlist
    set playlistName to name of activePlaylist
  end try
  try
    set trackName to name of current track
    set trackArtist to artist of current track
    set trackDuration to duration of current track
    set trackPosition to player position
    set currentDatabaseID to database ID of current track
    set playlistTrackCount to count of tracks of activePlaylist
    set playlistDatabaseIDs to database ID of every track of activePlaylist
    repeat with candidateNumber from 1 to playlistTrackCount
      if (item candidateNumber of playlistDatabaseIDs) = currentDatabaseID then
        set trackNumber to candidateNumber
        exit repeat
      end if
    end repeat
  end try
  return stateText & linefeed & (volumeValue as string) & linefeed & (shuffleValue as string) & linefeed & playlistName & linefeed & (mutedValue as string) & linefeed & trackName & linefeed & trackArtist & linefeed & (trackNumber as string) & linefeed & (playlistTrackCount as string) & linefeed & (trackDuration as string) & linefeed & (trackPosition as string)
end tell
end using terms from
'''

PLAYLIST_SCRIPT = '''
using terms from application "Music"
on run argv
  set targetName to item 1 of argv
  set shuffleRequested to (item 2 of argv) as boolean
  tell application "Music"
    set matchingPlaylists to every user playlist whose name is targetName
    if (count of matchingPlaylists) is 0 then error "Playlist not found in your Music library: " & targetName
    set targetPlaylist to item 1 of matchingPlaylists
    set shuffle enabled to shuffleRequested
    play targetPlaylist
    delay 1
    set shuffle enabled to shuffleRequested
    set activePlaylistName to name of current playlist
    set shuffleValue to shuffle enabled
    return activePlaylistName & linefeed & (shuffleValue as string)
  end tell
end run
end using terms from
'''

ARTWORK_EXPORT_SCRIPT = '''
using terms from application "Music"
on run argv
  set targetName to item 1 of argv
  set destinationPath to item 2 of argv
  tell application "Music"
    set currentPlaylistName to name of current playlist
    if currentPlaylistName is not targetName then error "Current Music playlist is not " & targetName
    set playlistArtworks to artworks of current playlist
    if (count of playlistArtworks) is 0 then error "This playlist has no artwork in Music."
    set artworkItem to item 1 of playlistArtworks
    set artworkData to data of artworkItem
    set artworkFormat to format of artworkItem as string
  end tell
  set outputFile to open for access (POSIX file destinationPath) with write permission
  try
    set eof outputFile to 0
    write artworkData to outputFile
    close access outputFile
  on error errorMessage number errorNumber
    try
      close access outputFile
    end try
    error errorMessage number errorNumber
  end try
  return artworkFormat
end run
end using terms from
'''

SET_VOLUME_SCRIPT = '''
on run argv
  set volumeValue to (item 1 of argv) as integer
  tell application "Music"
    set sound volume to volumeValue
    if volumeValue is 0 then
      set mute to true
    else
      set mute to false
    end if
  end tell
  return "ok"
end run
'''

TOGGLE_MUTE_SCRIPT = '''
tell application "Music"
  set mutedValue to not mute
  set mute to mutedValue
  return mutedValue as string
end tell
'''

SEEK_SCRIPT = '''
using terms from application "Music"
on run argv
  set targetPosition to (item 1 of argv) as real
  tell application "Music"
    set player position to targetPosition
  end tell
end run
end using terms from
'''


def run_applescript(script: str, *args: str) -> str:
    result = subprocess.run(
        ["/usr/bin/osascript", "-e", script, *args],
        capture_output=True,
        text=True,
        timeout=35,
        check=False,
    )
    if result.returncode != 0:
        message = result.stderr.strip() or "Music did not complete the request."
        raise RuntimeError(message)
    return result.stdout.strip()


def music_is_running() -> bool:
    result = subprocess.run(
        ["/usr/bin/pgrep", "-x", "Music"],
        capture_output=True,
        text=True,
        check=False,
    )
    return result.returncode == 0


def get_status() -> dict[str, Any]:
    if not music_is_running():
        return {
            "playing": False, "volume": 50, "shuffle": False, "muted": False,
            "track": "", "artist": "", "trackNumber": 0,
            "playlistTrackCount": 0, "duration": 0, "position": 0, "running": False,
        }
    lines = run_applescript(STATUS_SCRIPT).splitlines()
    state = lines[0].strip().lower() if lines else "stopped"
    volume = int(lines[1]) if len(lines) > 1 and lines[1].strip().isdigit() else 50
    shuffle = len(lines) > 2 and lines[2].strip().lower() == "true"
    playlist = lines[3].strip() if len(lines) > 3 else ""
    muted = len(lines) > 4 and lines[4].strip().lower() == "true"
    track = lines[5].strip() if len(lines) > 5 else ""
    artist = lines[6].strip() if len(lines) > 6 else ""
    try:
        track_number = int(lines[7]) if len(lines) > 7 else 0
    except ValueError:
        track_number = 0
    try:
        playlist_track_count = int(lines[8]) if len(lines) > 8 else 0
    except ValueError:
        playlist_track_count = 0
    try:
        duration = float(lines[9]) if len(lines) > 9 else 0
    except ValueError:
        duration = 0
    try:
        position = float(lines[10]) if len(lines) > 10 else 0
    except ValueError:
        position = 0
    return {
        "playing": state == "playing",
        "volume": volume,
        "shuffle": shuffle,
        "playlist": playlist,
        "muted": muted,
        "track": track,
        "artist": artist,
        "trackNumber": track_number,
        "playlistTrackCount": playlist_track_count,
        "duration": duration,
        "position": position,
        "running": True,
    }


def handle(message: Dict[str, Any]) -> Dict[str, Any]:
    action = message.get("action")

    if action == "status":
        return {"ok": True, "status": get_status()}
    if action in {"select_playlist", "shuffle_playlist"}:
        target_name = str(message.get("playlist") or PLAYLIST_NAME).strip()
        if not target_name:
            raise ValueError("Choose a playlist first.")
        shuffle_requested = action == "shuffle_playlist"
        playlist_result = run_applescript(
            PLAYLIST_SCRIPT,
            target_name,
            "true" if shuffle_requested else "false",
        ).splitlines()
        status = get_status()
        active_playlist = playlist_result[0].strip() if playlist_result else ""
        shuffle_enabled = len(playlist_result) > 1 and playlist_result[1].strip().lower() == "true"
        playlist_matches = active_playlist.casefold() == target_name.casefold()
        if not playlist_matches or shuffle_enabled != shuffle_requested or not status["playing"]:
            raise RuntimeError(
                f"Music did not confirm playback of {target_name}. "
                f"Active playlist: {active_playlist or 'unknown'}; shuffle: {shuffle_enabled}."
            )
        return {"ok": True, "status": status}
    if action == "export_playlist_artwork":
        artwork_format = run_applescript(
            ARTWORK_EXPORT_SCRIPT,
            PLAYLIST_NAME,
            "/private/tmp/apple_music_playlist_artwork.bin",
        )
        debug_log(f"playlist artwork exported format={artwork_format!r}")
        return {"ok": True, "format": artwork_format}
    if action == "play":
        run_applescript('tell application "Music" to play')
        return {"ok": True, "status": get_status()}
    if action == "pause":
        run_applescript('tell application "Music" to pause')
        return {"ok": True, "status": get_status()}
    if action == "next":
        run_applescript('tell application "Music" to next track')
        return {"ok": True, "status": get_status()}
    if action == "previous":
        run_applescript('tell application "Music" to previous track')
        return {"ok": True, "status": get_status()}
    if action == "toggle_mute":
        run_applescript(TOGGLE_MUTE_SCRIPT)
        return {"ok": True, "status": get_status()}
    if action == "set_volume":
        volume = max(0, min(100, int(message.get("volume", 50))))
        run_applescript(SET_VOLUME_SCRIPT, str(volume))
        return {"ok": True, "status": get_status()}
    if action == "seek":
        position = max(0, float(message.get("position", 0)))
        run_applescript(SEEK_SCRIPT, str(position))
        return {"ok": True, "status": get_status()}

    raise ValueError("Unknown music control action.")


def read_message() -> Optional[Dict[str, Any]]:
    header = sys.stdin.buffer.read(4)
    if not header:
        return None
    if len(header) != 4:
        raise EOFError("Incomplete native message header.")
    length = struct.unpack("<I", header)[0]
    if length > 1_000_000:
        raise ValueError("Native message is too large.")
    payload = sys.stdin.buffer.read(length)
    if len(payload) != length:
        raise EOFError("Incomplete native message body.")
    return json.loads(payload.decode("utf-8"))


def write_message(message: Dict[str, Any]) -> None:
    payload = json.dumps(message, separators=(",", ":")).encode("utf-8")
    sys.stdout.buffer.write(struct.pack("<I", len(payload)))
    sys.stdout.buffer.write(payload)
    sys.stdout.buffer.flush()


def main() -> None:
    debug_log(f"start pid={os.getpid()} argv={sys.argv[1:]!r}")
    try:
        message = read_message()
        if message is None:
            debug_log("stdin closed before first message")
            return
        debug_log(f"received action={message.get('action')!r}")
        try:
            response = handle(message)
        except Exception as error:
            debug_log(f"action error={type(error).__name__}: {error}")
            response = {"ok": False, "error": str(error)}
        write_message(response)
        debug_log(f"response written ok={response.get('ok')!r} status={response.get('status')!r}")
    except (EOFError, BrokenPipeError):
        debug_log("native messaging pipe closed")
        return
    except Exception as error:
        debug_log(f"protocol error={type(error).__name__}: {error}")
        write_message({"ok": False, "error": str(error)})


if __name__ == "__main__":
    main()
