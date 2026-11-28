#!/usr/bin/env python3
"""Local-only content editor. No public deployment routes or shell execution."""

import hashlib
import json
import os
import re
import secrets
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import mkstemp
from threading import Lock
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from app.content import CONTENT_PATH, PUBLIC_ROOT, ROOT, validate_content

TOKEN = secrets.token_urlsafe(32)
PORT = 8190
LOCK = Lock()
BACKUPS = ROOT / ".runtime/content-history"
UPLOADS = PUBLIC_ROOT / "assets/uploads"


def revision():
    return hashlib.sha256(CONTENT_PATH.read_bytes()).hexdigest()


def media_extension(data):
    if data.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if data[:6] in (b"GIF87a", b"GIF89a"):
        return ".gif"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return ".wav"
    if data.startswith(b"OggS"):
        return ".ogg"
    if data.startswith(b"\x1a\x45\xdf\xa3"):
        return ".webm"
    if data[4:8] == b"ftyp":
        return ".mp4"
    if data.startswith(b"ID3") or (len(data) > 1 and data[0] == 255 and data[1] & 224 == 224):
        return ".mp3"
    raise ValueError("仅接受 JPG、PNG、GIF、WebP、WAV、MP3、MP4、WebM、Ogg 媒体")


def save_catalog(content):
    fd, name = mkstemp(dir=CONTENT_PATH.parent, prefix=".catalog-", suffix=".tmp")
    temp = Path(name)
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as staged:
            json.dump(content.model_dump(), staged, ensure_ascii=False, indent=2)
            staged.write("\n")
        if os.name == "nt":
            # ReplaceFileW preserves the existing file's attributes and works with mapped readers.
            import ctypes
            from ctypes import wintypes

            replace = ctypes.WinDLL("kernel32", use_last_error=True).ReplaceFileW
            replace.argtypes = [
                wintypes.LPCWSTR,
                wintypes.LPCWSTR,
                wintypes.LPCWSTR,
                wintypes.DWORD,
                wintypes.LPVOID,
                wintypes.LPVOID,
            ]
            replace.restype = wintypes.BOOL
            if not replace(str(CONTENT_PATH), str(temp), None, 0, None, None):
                raise ctypes.WinError(ctypes.get_last_error())
        else:
            temp.replace(CONTENT_PATH)
    finally:
        temp.unlink(missing_ok=True)


class Handler(BaseHTTPRequestHandler):
    server_version = "MujicaStudio/1.0"

    def reply(self, status, data, content_type="application/json; charset=utf-8"):
        body = (
            data.encode()
            if isinstance(data, str)
            else json.dumps(data, ensure_ascii=False).encode()
        )
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.end_headers()
        self.wfile.write(body)

    def allowed(self, write=False):
        host = self.headers.get("Host", "")
        # SSH forwarding preserves the browser's Host, including its local port.
        match = re.fullmatch(r"(?:127\.0\.0\.1|localhost)(?::([0-9]{1,5}))?", host)
        if not match or (match[1] is not None and not 1 <= int(match[1]) <= 65535):
            self.reply(403, {"error": "仅允许本机访问"})
            return False
        origin = self.headers.get("Origin")
        if origin and origin != f"http://{host}":
            self.reply(403, {"error": "拒绝跨站请求"})
            return False
        if write and not secrets.compare_digest(self.headers.get("X-Studio-Token", ""), TOKEN):
            self.reply(403, {"error": "编辑会话失效，请刷新页面"})
            return False
        return True

    def do_GET(self):
        if not self.allowed():
            return
        path = urlsplit(self.path).path
        if path == "/":
            html = (
                (ROOT / "scripts/studio/index.html")
                .read_text(encoding="utf-8")
                .replace("__TOKEN__", TOKEN)
            )
            self.reply(200, html, "text/html; charset=utf-8")
        elif path == "/api/content":
            with LOCK:
                self.reply(
                    200,
                    {
                        "content": json.loads(CONTENT_PATH.read_text(encoding="utf-8")),
                        "revision": revision(),
                    },
                )
        elif path == "/api/schema":
            from app.content import CatalogContent

            self.reply(200, CatalogContent.model_json_schema())
        else:
            self.reply(404, {"error": "页面不存在"})

    def do_POST(self):
        if not self.allowed(write=True):
            # Windows can reset a connection with an unread request body before
            # the editor receives the error. Discard bounded JSON after replying.
            size = self.headers.get("Content-Length", "")
            if (
                size.isascii()
                and size.isdecimal()
                and len(size) <= 8
                and int(size) <= 8 * 1024 * 1024
            ):
                self.connection.settimeout(1)
                try:
                    self.rfile.read(int(size))
                except OSError:
                    pass
            return
        path = urlsplit(self.path).path
        try:
            length = int(self.headers.get("Content-Length", "0"))
            limit = 100 * 1024 * 1024 if path == "/api/upload" else 8 * 1024 * 1024
            if not 0 < length <= limit:
                self.reply(
                    413, {"error": f"请求大小必须在 1 字节至 {limit // 1024 // 1024} MB 之间"}
                )
                return
            body = self.rfile.read(length)
            if path == "/api/upload":
                extension = media_extension(body)
                name = hashlib.sha256(body).hexdigest()[:24] + extension
                UPLOADS.mkdir(parents=True, exist_ok=True)
                target = UPLOADS / name
                with LOCK:
                    if not target.exists():
                        target.write_bytes(body)
                self.reply(200, {"url": "/assets/uploads/" + name})
            elif path in {"/api/content", "/api/validate"}:
                payload = json.loads(body)
                content = validate_content(payload["content"])
                if path == "/api/validate":
                    self.reply(200, {"ok": True})
                    return
                with LOCK:
                    if payload.get("revision") != revision():
                        self.reply(
                            409, {"error": "配置已被其他窗口修改。请先导出当前草稿，再重新载入。"}
                        )
                        return
                    BACKUPS.mkdir(parents=True, exist_ok=True)
                    (BACKUPS / f"{time.time_ns()}.json").write_bytes(CONTENT_PATH.read_bytes())
                    save_catalog(content)
                    self.reply(200, {"ok": True, "revision": revision()})
            else:
                self.reply(404, {"error": "接口不存在"})
        except OSError:
            self.reply(500, {"error": "文件写入失败，请检查目录权限或文件占用后重试。"})
        except (ValueError, KeyError, TypeError) as error:
            self.reply(422, {"error": str(error)})


if __name__ == "__main__":
    print(f"开发者编辑工具：http://127.0.0.1:{PORT}（仅本机，Ctrl+C 停止）", flush=True)
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    server.timeout = 30
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
