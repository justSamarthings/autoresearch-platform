def test_register_external_evaluation(client, sample_result):
    client.post("/api/v1/experiments", json=sample_result)
    checkpoints = client.get("/api/v1/checkpoints").json()["items"]
    checkpoint_id = checkpoints[0]["id"]

    resp = client.post(
        "/api/v1/evaluations",
        json={
            "checkpoint_id": checkpoint_id,
            "dataset": "tinystories-val",
            "run": False,
            "metrics": {"val_bpb": 0.91},
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "completed"
    assert body["metrics"]["val_bpb"] == 0.91
    assert body["checkpoint_id"] == checkpoint_id

    listing = client.get("/api/v1/evaluations")
    assert listing.status_code == 200
    assert listing.json()["total"] >= 1

    detail = client.get(f"/api/v1/evaluations/{body['id']}")
    assert detail.status_code == 200
    assert detail.json()["metrics"]["val_bpb"] == 0.91


def test_evaluation_requires_metrics_when_not_running(client, sample_result):
    client.post("/api/v1/experiments", json=sample_result)
    checkpoint_id = client.get("/api/v1/checkpoints").json()["items"][0]["id"]
    resp = client.post(
        "/api/v1/evaluations",
        json={"checkpoint_id": checkpoint_id, "run": False},
    )
    assert resp.status_code == 422


def test_evaluation_missing_checkpoint(client):
    resp = client.post(
        "/api/v1/evaluations",
        json={
            "checkpoint_id": "00000000-0000-0000-0000-000000000001",
            "run": False,
            "metrics": {"val_bpb": 1.0},
        },
    )
    assert resp.status_code == 404


def test_register_external_inference(client, sample_result):
    client.post("/api/v1/experiments", json=sample_result)
    checkpoint_id = client.get("/api/v1/checkpoints").json()["items"][0]["id"]

    resp = client.post(
        "/api/v1/inference",
        json={
            "checkpoint_id": checkpoint_id,
            "prompt": "Once upon a time",
            "run": False,
            "output_text": "there was a tiny dragon.",
        },
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["prompt"] == "Once upon a time"
    assert body["output_text"] == "there was a tiny dragon."

    listing = client.get("/api/v1/inference")
    assert listing.status_code == 200
    assert listing.json()["total"] >= 1

    detail = client.get(f"/api/v1/inference/{body['id']}")
    assert detail.status_code == 200
    assert "dragon" in detail.json()["output_text"]


def test_inference_requires_output_when_not_running(client, sample_result):
    client.post("/api/v1/experiments", json=sample_result)
    checkpoint_id = client.get("/api/v1/checkpoints").json()["items"][0]["id"]
    resp = client.post(
        "/api/v1/inference",
        json={
            "checkpoint_id": checkpoint_id,
            "prompt": "Hello",
            "run": False,
        },
    )
    assert resp.status_code == 422


def test_local_eval_without_file_marks_failed(client, sample_result):
    """When .pt is not on disk, run=true should persist a failed evaluation row."""
    client.post("/api/v1/experiments", json=sample_result)
    checkpoint_id = client.get("/api/v1/checkpoints").json()["items"][0]["id"]
    resp = client.post(
        "/api/v1/evaluations",
        json={"checkpoint_id": checkpoint_id, "run": True},
    )
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "failed"
    assert body["metrics"]["error"] == "checkpoint_file_unavailable"
