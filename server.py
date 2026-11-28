"""Local-only web server. Run: python server.py"""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os

class Handler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin-allow-popups')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Referrer-Policy', 'strict-origin-when-cross-origin')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

if __name__ == '__main__':
    os.chdir(Path(__file__).parent / 'web')
    print('HMSlab | Mo http://localhost:8080 | Ctrl+C de dung', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 8080), Handler).serve_forever()
