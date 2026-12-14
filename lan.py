"""Optional two-player server. Run from a private LAN with python lan.py."""
import json
import math
from pathlib import Path
import re
from threading import Lock
from time import monotonic
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

root = Path(__file__).resolve().parent
rooms = {}
lock = Lock()


def update(room, player, pose, now):
    with lock:
        for key, members in list(rooms.items()):
            for ident, (seen, _) in list(members.items()):
                if seen < now - 6:
                    del members[ident]
            if not members:
                del rooms[key]
        if len(rooms) >= 64 and room not in rooms:
            return 503, None
        members = rooms.setdefault(room, {})
        if player not in members and len(members) == 2:
            return 409, None
        members[player] = now, pose
        return 200, next((v for k, (_, v) in members.items() if k != player), None)


class Game(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(root))

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        if not path.is_relative_to(root) or any(x.startswith('.') for x in path.relative_to(root).parts):
            self.send_error(404)
            return
        return super().send_head()

    def list_directory(self, path):
        self.send_error(404)

    def do_POST(self):
        try:
            if self.path != '/tour-session' or self.headers.get_content_type() != 'application/json':
                raise ValueError()
            size = int(self.headers['Content-Length'])
            if not 0 < size < 240:
                raise ValueError()
            room, player, pose = json.loads(self.rfile.read(size))
            if not re.fullmatch('[0-9A-F]{12}', room) or not re.fullmatch('[0-9A-F]{16}', player):
                raise ValueError()
            if not isinstance(pose, list) or len(pose) != 4 or not all(
                type(x) in (float, int) and math.isfinite(x) and abs(x) < 50000 for x in pose
            ):
                raise ValueError()
        except (TypeError, ValueError, OverflowError):
            self.send_error(400)
            return
        status, other = update(room, player, pose, monotonic())
        data = json.dumps(other).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def log_request(self, code='-', size='-'):
        if self.command != 'POST':
            super().log_request(code, size)


if __name__ == '__main__':
    ThreadingHTTPServer(('0.0.0.0', 8080), Game).serve_forever()
