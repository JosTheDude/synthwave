"""The old Python synthwave's last update: runs the new installer, which swaps this for the native binary.

uv and pipx installs update by reinstalling this package from git, so it has to stay installable.
"""
import os, subprocess, sys

RAW = "https://raw.githubusercontent.com/JosTheDude/synthwave/main"


def main():
    print("  synthwave: moving you to the new native version…\n", flush=True)
    if os.name == "nt":
        cmd = ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", f"irm {RAW}/install.ps1 | iex"]
    else:
        cmd = ["sh", "-c", f"curl -fsSL {RAW}/install.sh | sh"]
    if subprocess.run(cmd).returncode != 0:
        sys.exit("  synthwave: the installer didn't finish; run it again from the README")
    exe = os.path.expanduser(os.path.join("~", ".local", "bin", "synthwave.exe" if os.name == "nt" else "synthwave"))
    sys.exit(subprocess.call([exe, *sys.argv[1:]]))  # straight into the new version


if __name__ == "__main__":
    main()
