"""
Re-run val_bpb evaluation for a saved checkpoint (uses prepare.evaluate_bpb).

Usage:
  python eval_checkpoint.py --checkpoint artifacts/checkpoints/exp_xxx.pt
  python eval_checkpoint.py --checkpoint path.pt --batch-size 8 --json
"""

from __future__ import annotations

import argparse
import json
import os
import sys

import torch

TRAINING_DIR = os.path.dirname(os.path.abspath(__file__))
if TRAINING_DIR not in sys.path:
    sys.path.insert(0, TRAINING_DIR)

from prepare import EVAL_TOKENS, MAX_SEQ_LEN, Tokenizer, evaluate_bpb  # noqa: E402
from train import GPT, GPTConfig, load_checkpoint  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Evaluate checkpoint val_bpb")
    parser.add_argument("--checkpoint", required=True)
    parser.add_argument("--batch-size", type=int, default=8)
    parser.add_argument("--device", default="cuda" if torch.cuda.is_available() else "cpu")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()

    if not os.path.isfile(args.checkpoint):
        raise SystemExit(f"Checkpoint not found: {args.checkpoint}")

    device_s = args.device
    if device_s == "cuda" and not torch.cuda.is_available():
        device_s = "cpu"
    device = torch.device(device_s)

    payload = load_checkpoint(args.checkpoint, map_location=str(device))
    config = GPTConfig(**payload["config"])
    model = GPT(config)
    missing, unexpected = model.load_state_dict(payload["model_state_dict"], strict=False)
    missing = [m for m in missing if m not in ("cos", "sin")]
    if missing:
        raise SystemExit(f"Missing weights: {missing}")
    model.to(device)
    model.eval()

    tokenizer = Tokenizer.from_directory()
    # evaluate_bpb uses CUDA token bytes / dataloader device from model
    if device.type == "cuda":
        autocast = torch.amp.autocast(device_type="cuda", dtype=torch.bfloat16)
    else:
        # CPU path: still run eval (slower)
        from contextlib import nullcontext

        autocast = nullcontext()

    with torch.no_grad():
        with autocast:
            val_bpb = evaluate_bpb(model, tokenizer, args.batch_size)

    result = {
        "checkpoint": os.path.abspath(args.checkpoint),
        "dataset": "tinystories-val",
        "status": "completed",
        "metrics": {
            "val_bpb": float(val_bpb),
        },
        "configuration": {
            "batch_size": args.batch_size,
            "max_seq_len": MAX_SEQ_LEN,
            "eval_tokens": EVAL_TOKENS,
            "device": str(device),
            "model": payload["config"],
        },
        "meta": payload.get("meta") or {},
    }
    if args.json:
        print(json.dumps(result))
    else:
        print(f"val_bpb: {val_bpb:.6f}")
        print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
