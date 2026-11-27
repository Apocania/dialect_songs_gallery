import importlib.util
import json
from http.client import HTTPConnection
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread

import pytest


@pytest.fixture(scope="module")
def studio():
    path = Path(__file__).resolve().parents[2] / "scripts/content-studio.py"
    spec = importlib.util.spec_from_file_location("studio_forwarding_test", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    server = ThreadingHTTPServer(("127.0.0.1", 0), module.Handler)
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield module, server.server_port
    server.shutdown()
    server.server_close()
    thread.join()


def request(studio, method, path, headers, body=None):
    connection = HTTPConnection("127.0.0.1", studio[1], timeout=5)
    try:
        connection.request(method, path, body=body, headers=headers)
        response = connection.getresponse()
        return response.status, response.read()
    finally:
        connection.close()


@pytest.mark.parametrize("host", ["127.0.0.1:8190", "127.0.0.1:18190", "localhost:18190"])
def test_forwarded_editor_can_load_and_validate(studio, host):
    module, _ = studio
    status, html = request(studio, "GET", "/", {"Host": host})
    assert status == 200
    assert module.TOKEN.encode() in html
    status, body = request(studio, "GET", "/api/content", {"Host": host})
    assert status == 200
    status, body = request(
        studio,
        "POST",
        "/api/validate",
        {"Host": host, "Origin": f"http://{host}", "X-Studio-Token": module.TOKEN},
        body=body,
    )
    assert status == 200
    assert json.loads(body) == {"ok": True}


@pytest.mark.parametrize(
    "host",
    [
        "evil.test:18190",
        "127.0.0.1.evil.test:18190",
        "localhost@evil.test:18190",
        "127.0.0.1:0",
        "127.0.0.1:65536",
        "127.0.0.1:abc",
        "",
        "127.0.0.1:18190/path",
    ],
)
def test_untrusted_host_cannot_read_editor(studio, host):
    assert request(studio, "GET", "/", {"Host": host})[0] == 403


@pytest.mark.parametrize(
    "origin",
    [
        "http://evil.test",
        "http://127.0.0.1:8190",
        "http://localhost:18190",
        "null",
    ],
)
def test_cross_origin_request_rejected_even_with_token(studio, origin):
    status, _ = request(
        studio,
        "POST",
        "/api/validate",
        {
            "Host": "127.0.0.1:18190",
            "Origin": origin,
            "X-Studio-Token": studio[0].TOKEN,
        },
        body="{}",
    )
    assert status == 403


@pytest.mark.parametrize("token", ["", "incorrect"])
def test_forwarded_write_still_requires_session_token(studio, token):
    status, _ = request(
        studio,
        "POST",
        "/api/validate",
        {
            "Host": "127.0.0.1:18190",
            "Origin": "http://127.0.0.1:18190",
            "X-Studio-Token": token,
        },
        body="{}",
    )
    assert status == 403
