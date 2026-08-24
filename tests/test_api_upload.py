from pathlib import Path

from backend.app.services import storage as storage_service


def test_checkpoint_upload_and_file_available(client, sample_result, tmp_path, monkeypatch):
    # Isolate storage under tmp so tests don't write into training/artifacts
    store = tmp_path / "checkpoints"
    store.mkdir()
    monkeypatch.setenv("CHECKPOINT_STORAGE_DIR", str(store))
    get_settings = __import__("backend.app.config", fromlist=["get_settings"]).get_settings
    get_settings.cache_clear()

    client.post("/api/v1/experiments", json=sample_result)
    listing = client.get("/api/v1/checkpoints")
    assert listing.status_code == 200
    item = listing.json()["items"][0]
    checkpoint_id = item["id"]
    assert item["file_available"] is False

    payload = b"FAKE_CHECKPOINT_BYTES"
    resp = client.post(
        f"/api/v1/checkpoints/{checkpoint_id}/upload",
        files={"file": ("exp_smoke.pt", payload, "application/octet-stream")},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["file_available"] is True
    assert body["metadata"]["file_size_bytes"] == len(payload)
    assert Path(body["checkpoint_path"]).name.endswith(".pt")

    # File is resolvable for runtime
    resolved = storage_service.resolve_checkpoint_file(body["checkpoint_path"])
    assert resolved is not None
    assert resolved.read_bytes() == payload

    detail = client.get(f"/api/v1/checkpoints/{checkpoint_id}")
    assert detail.json()["file_available"] is True

    get_settings.cache_clear()


def test_checkpoint_upload_rejects_empty(client, sample_result, tmp_path, monkeypatch):
    store = tmp_path / "checkpoints"
    store.mkdir()
    monkeypatch.setenv("CHECKPOINT_STORAGE_DIR", str(store))
    get_settings = __import__("backend.app.config", fromlist=["get_settings"]).get_settings
    get_settings.cache_clear()

    client.post("/api/v1/experiments", json=sample_result)
    checkpoint_id = client.get("/api/v1/checkpoints").json()["items"][0]["id"]
    resp = client.post(
        f"/api/v1/checkpoints/{checkpoint_id}/upload",
        files={"file": ("empty.pt", b"", "application/octet-stream")},
    )
    assert resp.status_code == 422
    get_settings.cache_clear()


def test_checkpoint_upload_missing_id(client, tmp_path, monkeypatch):
    store = tmp_path / "checkpoints"
    store.mkdir()
    monkeypatch.setenv("CHECKPOINT_STORAGE_DIR", str(store))
    get_settings = __import__("backend.app.config", fromlist=["get_settings"]).get_settings
    get_settings.cache_clear()

    resp = client.post(
        "/api/v1/checkpoints/00000000-0000-0000-0000-000000000001/upload",
        files={"file": ("x.pt", b"abc", "application/octet-stream")},
    )
    assert resp.status_code == 404
    get_settings.cache_clear()
