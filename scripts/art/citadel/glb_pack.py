"""Citadel step C5: pack a GLB written by Blender's glTF exporter smaller,
with nothing the game draws changed. Plain Python with numpy (Blender's own
Python has both); no Blender needed.

- COLOR_0 (flat colours, floats) becomes unsigned bytes, normalised, four to
  a vertex (alpha 255). The colours are the kit's flat paint, so 8 bits a
  channel holds them (the largest change is under half a step of 255).
- A mesh drawn flat (every face its own normal: the citadel kit and tier
  one's own pieces) loses NORMAL and has its corners that share a position
  and a colour welded into one vertex. A glTF primitive without normals is
  drawn with flat normals (glTF 2.0, 3.7.2.1); three.js's GLTFLoader then
  sets flatShading on its material, so it looks as it did.
- A node with a mesh named kind/Piece is named Piece (the game finds the
  kit's pieces by node name).
- The placed copies of a shared piece (empty nodes with {"piece": name} in
  their extras) become one node per piece whose extras name three accessors
  of their translations, rotations and scales, one row a copy, as
  EXT_mesh_gpu_instancing lays them out ({"piece", "count", "TRANSLATION",
  "ROTATION", "SCALE"}); the game reads them (citadel/art.ts). The piece's
  mesh is in the other file (the shared kit), so the extension itself, which
  needs a mesh on the node, is not used.

Each primitive keeps its material, mode and bounds; the JSON's other parts
are kept as written.
"""

import json
import struct

import numpy as np

COMPONENT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDTH = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


def read(path):
    data = open(path, "rb").read()
    magic, version, total = struct.unpack("<III", data[:12])
    assert magic == 0x46546C67 and version == 2
    jl, jt = struct.unpack("<II", data[12:20])
    doc = json.loads(data[20:20 + jl])
    bl, bt = struct.unpack("<II", data[20 + jl:28 + jl])
    return doc, data[28 + jl:28 + jl + bl]


def accessor(doc, binary, index):
    a = doc["accessors"][index]
    view = doc["bufferViews"][a["bufferView"]]
    dtype = COMPONENT[a["componentType"]]
    width = WIDTH[a["type"]]
    start = view.get("byteOffset", 0) + a.get("byteOffset", 0)
    stride = view.get("byteStride", 0)
    if stride and stride != width * np.dtype(dtype).itemsize:
        raise ValueError("interleaved accessors are not handled")
    out = np.frombuffer(binary, dtype=dtype, count=a["count"] * width, offset=start).reshape(a["count"], width)
    if a.get("normalized") and dtype != np.float32:
        out = out.astype(np.float32) / np.iinfo(dtype).max
    return out.astype(np.float32) if dtype == np.float32 else out


class Writer:
    def __init__(self):
        self.chunks, self.length, self.views, self.accessors = [], 0, [], []

    def add(self, array, component, kind, target, normalized=False, bounds=False):
        raw = np.ascontiguousarray(array).tobytes()
        pad = (-self.length) % 4
        if pad:
            self.chunks.append(b"\0" * pad)
            self.length += pad
        view = dict(buffer=0, byteOffset=self.length, byteLength=len(raw))
        if target:
            view["target"] = target
        self.views.append(view)
        self.chunks.append(raw)
        self.length += len(raw)
        acc = dict(bufferView=len(self.views) - 1, componentType=component, count=int(array.shape[0]), type=kind)
        if normalized:
            acc["normalized"] = True
        if bounds:
            acc["min"] = [float(v) for v in array.min(axis=0)]
            acc["max"] = [float(v) for v in array.max(axis=0)]
        self.accessors.append(acc)
        return len(self.accessors) - 1

    def binary(self):
        data = b"".join(self.chunks)
        return data + b"\0" * ((-len(data)) % 4)


def flat_mesh(doc, binary, mesh):
    """True when every corner's normal is its face's own: the mesh was drawn flat."""
    for p in mesh["primitives"]:
        if "NORMAL" not in p["attributes"] or "indices" not in p:
            return False
        pos = accessor(doc, binary, p["attributes"]["POSITION"])
        nor = accessor(doc, binary, p["attributes"]["NORMAL"])
        tri = accessor(doc, binary, p["indices"]).reshape(-1, 3).astype(np.int64)
        a, b, c = pos[tri[:, 0]], pos[tri[:, 1]], pos[tri[:, 2]]
        face = np.cross(b - a, c - a)
        length = np.linalg.norm(face, axis=1)
        ok = length > 1e-9
        face[ok] /= length[ok, None]
        for k in range(3):
            dots = np.einsum("ij,ij->i", nor[tri[ok, k]], face[ok])
            if (dots < 0.999).any():
                return False
    return True


def instance_nodes(doc, w):
    """Fold the empty nodes that place a shared piece into one node a piece, their transforms in accessors."""
    nodes = doc.get("nodes", [])
    keep, groups = [], {}
    for node in nodes:
        piece = node.get("extras", {}).get("piece")
        if piece is None or "mesh" in node:
            keep.append(node)
            continue
        if node.get("children"):
            raise ValueError(f"placed piece {piece} has children")
        groups.setdefault(piece, []).append(node)
    if not groups:
        return
    if any(n.get("children") for n in keep):
        raise ValueError("nested nodes are not handled")
    for piece, group in sorted(groups.items()):
        t = np.array([n.get("translation", [0, 0, 0]) for n in group], np.float32)
        r = np.array([n.get("rotation", [0, 0, 0, 1]) for n in group], np.float32)
        s = np.array([n.get("scale", [1, 1, 1]) for n in group], np.float32)
        keep.append(dict(name=piece, extras=dict(
            piece=piece, count=len(group),
            TRANSLATION=w.add(t, 5126, "VEC3", None), ROTATION=w.add(r, 5126, "VEC4", None),
            SCALE=w.add(s, 5126, "VEC3", None))))
    doc["nodes"] = keep
    doc["scenes"] = [dict(name=doc["scenes"][0].get("name", "Scene"), nodes=list(range(len(keep))))]
    doc["scene"] = 0


def pack(path, out=None):
    """Rewrite the GLB at `path` (or into `out`). Returns (bytes before, bytes after, meshes drawn flat)."""
    doc, binary = read(path)
    before = len(open(path, "rb").read())
    w = Writer()
    flat_names = []
    for mesh in doc["meshes"]:
        flat = flat_mesh(doc, binary, mesh)
        if flat:
            flat_names.append(mesh.get("name", "?"))
        for p in mesh["primitives"]:
            attrs = p["attributes"]
            pos = accessor(doc, binary, attrs["POSITION"])
            col = accessor(doc, binary, attrs["COLOR_0"])[:, :3] if "COLOR_0" in attrs else None
            idx = accessor(doc, binary, p["indices"]).reshape(-1).astype(np.int64) if "indices" in p else np.arange(len(pos))
            rgba = None
            if col is not None:
                rgba = np.empty((len(col), 4), np.uint8)
                rgba[:, :3] = np.clip(np.round(col * 255), 0, 255)
                rgba[:, 3] = 255
            if flat:
                # Weld corners with the same position and colour.
                corners_p, corners_c = pos[idx], (rgba[idx] if rgba is not None else np.zeros((len(idx), 4), np.uint8))
                keys = np.concatenate([corners_p.view(np.uint8).reshape(len(idx), -1), corners_c], axis=1)
                _, first, inverse = np.unique(keys, axis=0, return_index=True, return_inverse=True)
                pos, rgba_new = corners_p[first], corners_c[first]
                rgba = rgba_new if rgba is not None else None
                idx = inverse.reshape(-1)
                nor = None
            else:
                nor = accessor(doc, binary, attrs["NORMAL"]) if "NORMAL" in attrs else None
            new = {"POSITION": w.add(pos.astype(np.float32), 5126, "VEC3", 34962, bounds=True)}
            if nor is not None:
                new["NORMAL"] = w.add(nor.astype(np.float32), 5126, "VEC3", 34962)
            if rgba is not None:
                new["COLOR_0"] = w.add(rgba, 5121, "VEC4", 34962, normalized=True)
            p["attributes"] = new
            big = len(pos) > 65535
            p["indices"] = w.add(idx.astype(np.uint32 if big else np.uint16).reshape(-1, 1), 5125 if big else 5123, "SCALAR", 34963)
    instance_nodes(doc, w)
    # A node with a mesh takes its mesh's piece name (kit/Wall -> Wall): Blender's object names carry
    # numbered suffixes where the scene held other objects of the same name.
    for node in doc.get("nodes", []):
        if "mesh" in node and "/" in doc["meshes"][node["mesh"]].get("name", ""):
            node["name"] = doc["meshes"][node["mesh"]]["name"].split("/", 1)[1]
    doc["bufferViews"], doc["accessors"] = w.views, w.accessors
    data = w.binary()
    doc["buffers"] = [dict(byteLength=len(data))]
    text = json.dumps(doc, separators=(",", ":")).encode()
    text += b" " * ((-len(text)) % 4)
    total = 12 + 8 + len(text) + 8 + len(data)
    blob = struct.pack("<III", 0x46546C67, 2, total) + struct.pack("<II", len(text), 0x4E4F534A) + text + \
        struct.pack("<II", len(data), 0x004E4942) + data
    open(out or path, "wb").write(blob)
    return before, len(blob), flat_names


def mesh_bytes(path):
    """Bytes of each mesh's vertex and index data, by mesh name (what the size check groups by kind)."""
    doc, _ = read(path)
    out = {}
    for mesh in doc["meshes"]:
        total = 0
        for p in mesh["primitives"]:
            for a in list(p["attributes"].values()) + ([p["indices"]] if "indices" in p else []):
                total += doc["bufferViews"][doc["accessors"][a]["bufferView"]]["byteLength"]
        out[mesh["name"]] = total
    return out
