"""Fingerprints for the five PDF entries and the documented assignment additions."""

import hashlib
import json


ORIGINAL_IDS = {f"kb-{number:03d}" for number in range(1, 6)}
# SHA-256 of each verified [id, topic, text] JSON array. A changed entry loses its label.
FINGERPRINTS = {
    "kb-001": "710c33a2ce7ff32788e1885c33a309e3d4d7037227c640208208bdaf911dbeb5",
    "kb-002": "d3da46677134fe38e50aa77ea23b5c027937683eeba9b1f8065b2d21af4f1b4e",
    "kb-003": "76c68e8a2e361bb844dd7c9902296bfefacfa80d79c86e1ec3db20f8d17ce52e",
    "kb-004": "2c4d052330460d21052970bc75bcd90c093bdef840f9d1b88f69b1db8e7fc012",
    "kb-005": "2da970410606cb5aa73bbe7d217acecf78b01c9c3003fd5d54baf712153c536a",
    "kb-006": "c147314263ae69e528a76701625228b90474ba03afbc8d900ba1834cd71d1631",
    "kb-007": "aabd9185690dadfb2111b85f3641ce67034ac4a4adc2f1e8e18a1c4e46fc906b",
    "kb-008": "0c691494058ca3c5e7c488ce7775a061746c3a19f19886d91e7b6efa30653d1f",
    "kb-009": "bca85b68161f5837f38909530aee017bb33a344e46ffe97ef79a8c7dbfa19dd9",
    "kb-010": "dc9d296529a42b43ba74219b518e8fb5f84a235a438e071deaf31a903e7ed0fa",
    "kb-011": "f25ed18da02acaf623a2989be719d90e6821068294ebef182c1df2afc07c4806",
    "kb-012": "291248aaa02e8c1a8b6e44cf908b9e97ee25017219517d3a4538ca71913f402a",
    "kb-013": "8dfa3d20990cc60703ccb988a385d816eda614c89f07c6f6ffa1b9bb4e54612f",
    "kb-014": "222c5b804ad6364b447f44e70094680cbb585eb2fa250e10836df8fa5577d173",
    "kb-015": "06acb5118826996b452e9e1b8c092caca28286c2857277b7105e925b9a47eaf4",
    "kb-016": "2ced7646ed40bc2cfc4cd7f74645b3d9a75345b85c31359d85d5320c576eff45",
    "kb-017": "7c7d24774ee0c44e75b6380af199b08539d2740646a827211625b27c302e3093",
    "kb-018": "00c72cf8ff46740ab52e1259f88a9d865864a0ce5810690d135b00bed2454e32",
    "kb-019": "cd3ab11ed1b875a0265891e9c262fd91531d2c4196c9ad95424494dfc9055a9a",
    "kb-020": "bb47b20cd12d9881ccca57f02b40e3184dc4916026549724eeadb7df1317bd4f",
}


def entry_origin(entry):
    fields = [entry.id, entry.topic, entry.text]
    content = json.dumps(fields, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if FINGERPRINTS.get(entry.id) != hashlib.sha256(content).hexdigest():
        return None
    return "original" if entry.id in ORIGINAL_IDS else "additional"
