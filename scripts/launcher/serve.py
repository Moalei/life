#!/usr/bin/env python3
"""Tiny local web server for Life (Python 3 standard library only).

Serves the ./app folder on http://localhost:4173 and opens your browser.
The port is fixed on purpose: browsers store Life's data per address, so a
different port would look like an empty copy of Life.
"""
import http.server
import os
import socketserver
import sys
import threading
import urllib.request
import webbrowser

PORT = 4173
URL = f"http://localhost:{PORT}/"
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "app")


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
        ".webmanifest": "application/manifest+json",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def log_message(self, *args):  # keep the console quiet
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def already_running() -> bool:
    try:
        with urllib.request.urlopen(URL, timeout=2) as r:
            return b"<title>Life" in r.read(4096)
    except Exception:
        return False


def main() -> int:
    if not os.path.isfile(os.path.join(ROOT, "index.html")):
        print(f"Can't find the app files in {ROOT}.\nMake sure you unzipped the whole folder.")
        return 1
    try:
        server = Server(("127.0.0.1", PORT), Handler)
    except OSError:
        if already_running():
            print(f"Life is already running - opening {URL}")
            webbrowser.open(URL)
            return 0
        print(f"Port {PORT} is being used by another program.\nClose it and try again (Life needs this port so your data stays put).")
        return 1

    print("=" * 52)
    print("  Life is running")
    print(f"  Open:  {URL}")
    print("  Stop:  press Ctrl+C or close this window")
    print("=" * 52)
    threading.Timer(0.6, lambda: webbrowser.open(URL)).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped. Your data is saved in your browser.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
