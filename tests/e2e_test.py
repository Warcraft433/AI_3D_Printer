"""Run against a disposable local stack. Never starts or controls a printer."""
import os
import secrets
from urllib.parse import urlsplit

import requests
from websockets.exceptions import InvalidStatus
from websockets.sync.client import connect


BASE = os.getenv("PRINTGUARD_TEST_URL", "http://127.0.0.1:8080").rstrip("/")
WS = BASE.replace("http", "ws", 1)


def register():
    user = {"username": "e2e_" + secrets.token_hex(6), "password": secrets.token_urlsafe(24)}
    user["email"] = user["username"] + "@example.invalid"
    response = requests.post(BASE + "/api/auth/register/", json=user, timeout=15)
    response.raise_for_status()
    login = requests.post(BASE + "/api/auth/login/", json=user, timeout=15)
    login.raise_for_status()
    return login.json()["access"]


def socket_check(path, token):
    with connect(WS + path, origin=BASE, subprotocols=["printguard", "auth." + token], open_timeout=10) as ws:
        assert ws.subprotocol == "printguard"
        ws.send("PING")
        assert "PONG" in ws.recv(timeout=5)


def run():
    if urlsplit(BASE).hostname not in ("localhost", "127.0.0.1"):
        raise ValueError("Use an isolated local test stack")
    token = register()
    session = requests.Session()
    session.headers["Authorization"] = "Bearer " + token
    print("Registration and login passed")
    socket_check("/ws/dashboard/", token)
    response = session.post(BASE + "/api/models/generate", timeout=150,
                            json={"prompt": "Chess Knight", "engine": "procedural", "format": "obj"})
    response.raise_for_status()
    model = response.json()
    assert model["status"] == "ready" and model["is_procedural"]
    mesh = session.get(BASE + model["file_url"], timeout=15)
    mesh.raise_for_status()
    assert b"\nv " in mesh.content and b"\nf " in mesh.content
    path = f"/ws/generation/{model['id']}/"
    socket_check(path, token)
    try:
        socket_check(path, register())
    except InvalidStatus as exc:
        assert exc.response.status_code == 403
    else:
        raise AssertionError("A different account could subscribe to the model")
    print("Model download, WebSocket handshake and owner isolation passed")
    response = session.post(BASE + "/api/print-jobs/", json={"model": model["id"]}, timeout=120)
    response.raise_for_status()
    job = response.json()
    assert job["status"] == "ready_to_print" and job["is_real_gcode"]
    socket_check(f"/ws/print-jobs/{job['id']}/", token)
    result = session.get(BASE + job["gcode_url"], timeout=30)
    result.raise_for_status()
    assert b"PrusaSlicer" in result.content and b"\nG1 " in result.content
    print("Slicing and authenticated download passed", len(result.content), "bytes")


if __name__ == "__main__":
    run()
