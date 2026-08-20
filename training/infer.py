"""
Generate TinyStories text from a saved AutoResearch checkpoint.

Usage (from training/ or repo root):
  python infer.py --checkpoint artifacts/checkpoints/exp_xxx.pt --prompt "Once upon a time"
  python infer.py --checkpoint path.pt --prompt "..." --max-new-tokens 64 --temperature 0.8 --json
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from dataclasses import asdict

import torch
import torch.nn.functional as F

# Allow running as script from training/ or via absolute path
TRAINING_DIR = os.path.dirname(os.path.abspath(__file__))
if TRAINING_DIR not in sys.path:
    sys.path.insert(0, TRAINING_DIR)

from prepare import BOS_TOKEN, Tokenizer  # noqa: E402
from train import GPT, GPTConfig, load_checkpoint  # noqa: E402


@torch.no_grad()
def generate(
    model: GPT,
    tokenizer: Tokenizer,
    prompt: str,
    *,
    max_new_tokens: int = 64,
    temperature: float = 0.8,
    top_k: int | None = 50,
    device: torch.device,
) -> str:
    model.eval()
    bos = tokenizer.get_bos_token_id()
    ids = tokenizer.encode(prompt, prepend=bos)
    if not ids:
        ids = [bos]
    x = torch.tensor([ids], dtype=torch.long, device=device)
    max_seq = model.config.sequence_len

    for _ in range(max_new_tokens):
        context = x[:, -max_seq:]
        logits = model(context)
        logits = logits[:, -1, :] / max(temperature, 1e-6)
        if top_k is not None and top_k > 0:
            v, _ = torch.topk(logits, min(top_k, logits.size(-1)))
            logits[logits < v[:, [-1]]] = -float("inf")
        probs = F.softmax(logits, dim=-1)
        next_id = torch.multinomial(probs, num_samples=1)
        x = torch.cat([x, next_id], dim=1)

    out_ids = x[0].tolist()
    # Decode full sequence; strip leading BOS for display if present
    if out_ids and out_ids[0] == bos:
        out_ids = out_ids[1:]
    return tokenizer.decode(out_ids)


def load_model_from_checkpoint(path: str, device: torch.device):
    payload = load_checkpoint(path, map_location=str(device))
    if "config" not in payload or "model_state_dict" not in payload:
        raise ValueError("Checkpoint missing config or model_state_dict")
    config = GPTConfig(**payload["config"])
    model = GPT(config)
    missing, unexpected = model.load_state_dict(payload["model_state_dict"], strict=False)
    missing = [m for m in missing if m not in ("cos", "sin")]
    if missing:
        raise ValueError(f"Missing weights: {missing}")
    if unexpected:
        raise ValueError(f"Unexpected weights: {unexpected}")
    model.to(device)
    model.eval()
    return model, config, payload.get("meta") or {}


def main() -> int:
    parser = argparse.ArgumentParser(description="Checkpoint text generation")
    parser.add_argument("--checkpoint", required=True, help="Path to .pt checkpoint")
    parser.add_argument("--prompt", required=True)
    parser.add_argument("--max-new-tokens", type=int, default=64)
    parser.add_argument("--temperature", type=float, default=0.8)
    parser.add_argument("--top-k", type=int, default=50)
    parser.add_argument("--device", default="cpu", help="cpu or cuda")
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON only")
    args = parser.parse_args()

    if not os.path.isfile(args.checkpoint):
        raise SystemExit(f"Checkpoint not found: {args.checkpoint}")

    device = torch.device(args.device if args.device != "cuda" or torch.cuda.is_available() else "cpu")
    tokenizer = Tokenizer.from_directory()
    model, config, meta = load_model_from_checkpoint(args.checkpoint, device)
    text = generate(
        model,
        tokenizer,
        args.prompt,
        max_new_tokens=args.max_new_tokens,
        temperature=args.temperature,
        top_k=args.top_k if args.top_k > 0 else None,
        device=device,
    )
    result = {
        "checkpoint": os.path.abspath(args.checkpoint),
        "prompt": args.prompt,
        "output_text": text,
        "generation_params": {
            "max_new_tokens": args.max_new_tokens,
            "temperature": args.temperature,
            "top_k": args.top_k,
            "device": str(device),
        },
        "model_config": asdict(config),
        "meta": meta,
    }
    if args.json:
        print(json.dumps(result))
    else:
        print(text)
        print("---")
        print(json.dumps(result, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
