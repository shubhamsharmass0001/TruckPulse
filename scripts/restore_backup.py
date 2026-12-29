"""Restore a TruckPulse encrypted snapshot into a new private directory."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import tarfile
import tempfile

from cryptography.hazmat.primitives.ciphers.aead import AESGCM


def restore(source, key_file, dest):
    cipher = AESGCM(bytes.fromhex(key_file.read_text().strip()))

    def decrypt(name, digest=None, size=None):
        raw = (source / name).read_bytes()
        if digest and (len(raw) != size or hashlib.sha256(raw).hexdigest() != digest):
            raise ValueError(f"Corrupt backup part {name}")
        return cipher.decrypt(raw[:12], raw[12:], name.encode())

    index = json.loads(decrypt("index.aes"))
    if not index["parts"]:
        raise ValueError("Empty snapshot")
    if dest.exists():
        raise FileExistsError(
            "Choose a new directory to avoid overwriting local state."
        )
    with tempfile.TemporaryFile(dir=dest.parent) as stream:
        for i, (name, digest, size) in enumerate(index["parts"]):
            if name != f"part-{i:04}.aes":
                raise ValueError("Unexpected backup sequence")
            stream.write(decrypt(name, digest, size))
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode="r:gz") as archive:
            members = archive.getmembers()
            if len(members) != index["entries"] or any(
                not (m.isfile() or m.isdir()) for m in members
            ):
                raise ValueError("Unexpected archive contents")
            dest.mkdir(mode=0o700)
            archive.extractall(dest, filter="data")
    print("Restored", len(members), "entries into", dest)


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ("source", "key_file", "dest"):
        parser.add_argument(arg, type=Path)
    restore(**vars(parser.parse_args()))
