"""Indexed local icons with revisioned project assignments. Original custom art is PNG."""
import base64
import json
import struct
from pathlib import Path
from paths import ATLAS_ROOT
import store


def bank():
    return json.loads((ATLAS_ROOT / "icons.json").read_text(encoding="utf-8"))


def action(entries=None, expected_revision=None, desk=None, reason=None, thread_id=""):
    index = bank()
    with store.transaction(entries is not None) as db:
        row = db.execute("SELECT e.result FROM heads h JOIN events e USING(seq) WHERE h.task_id='NOTE-ICONS'").fetchone()
        old = json.loads(row[0]) if row else None
        revision = (old or {}).get("revision", 0)
        registry = (old or {}).get("icons", {"departments": {}, "harnesses": {}})
        if entries is None:
            return {"revision": revision, "bank": index, "assigned": {kind:{name:{k:v for k,v in entry.items() if k != "image"} for name,entry in values.items()} for kind,values in registry.items()}}
        store.check(expected_revision == revision, "Icon assignment revision changed. Read roadmap_icons first.")
        store.check(0 < len(entries) <= 64, "Choose 1–64 assignments")
        who = store.identity(desk, thread_id)
        changed = json.loads(json.dumps(registry))
        for entry in entries:
            store.check(isinstance(entry, dict) and set(entry) <= {"kind","name","icon","source"} and {"kind","name","icon"} <= set(entry), "Invalid icon assignment")
            kind = entry["kind"]
            store.check(kind in ("department", "harness"), "Choose department or harness")
            name = store.text(entry["name"], "icon name", 100, True)
            if kind == "harness": name = name.lower().strip()
            key = entry["icon"]
            out = {"icon": key}
            if key == "custom":
                source = store.text(entry.get("source", ""), "source", 512, True)
                receipt = store.receipt(source)
                store.check(receipt["bytes"] <= 65536 and Path(source).suffix.lower() == ".png", "Use an original PNG no larger than 64 KiB")
                raw = (store.PROJECT / source).read_bytes()
                store.check(len(raw) <= 65536 and len(raw) >= 33 and raw[:16] == b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR", "Invalid PNG header")
                width, height = struct.unpack(">II", raw[16:24])
                store.check(0 < width <= 512 and 0 < height <= 512, "Icon dimensions must be at most 512 × 512")
                out.update(source=source, image="data:image/png;base64,"+base64.b64encode(raw).decode("ascii"))
            else:
                store.check(isinstance(key,str) and key in index, "Choose an indexed icon or custom PNG")
                store.check(kind=="harness" or key not in ("codex","claude","cursor","openai","gemini","deepseek","qwen","mistral"), "Provider artwork belongs to harnesses")
            changed["harnesses" if kind=="harness" else "departments"][name] = out
        new = dict(id="NOTE-ICONS", title="Project icon assignments", description=f"{len(entries)} icon assignments updated", status="note", revision=revision+1, icons=changed)
        return store.append(db, who, "note", reason, old, new)
