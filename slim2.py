"""slim2: holders array -> count (only .length is used by the index; probe ignores it).
Keeps a copy in data/holders.json for the v2 API surface / future use."""
import json, pathlib

root = pathlib.Path(r"C:/Users/Lucas Percy/moriavault-site")
p = root / "data" / "slice.json"
D = json.loads(p.read_text(encoding="utf-8"))

if "holders" in D and isinstance(D["holders"], list):
    holders = D.pop("holders")
    D["holder_count"] = len(holders)
    (root / "data" / "holders.json").write_text(
        json.dumps(holders, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    p.write_text(json.dumps(D, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")
    print("slice:", p.stat().st_size, "B | holders.json:", (root/"data"/"holders.json").stat().st_size, "B")
else:
    print("already slimmed; holder_count =", D.get("holder_count"))
