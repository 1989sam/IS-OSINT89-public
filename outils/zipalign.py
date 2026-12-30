#!/usr/bin/env python3
"""Équivalent minimal de zipalign : aligne sur 4 octets les fichiers non compressés d'une APK.
Usage : python3 zipalign.py entree.apk sortie.apk   |   python3 zipalign.py --check fichier.apk"""
import struct
import sys
import zipfile


def aligner(src, dst):
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(dst, "w") as zout:
        for info in zin.infolist():
            data = zin.read(info)
            ni = zipfile.ZipInfo(info.filename, date_time=info.date_time)
            ni.compress_type = info.compress_type
            ni.external_attr = info.external_attr
            ni.create_system = info.create_system
            if ni.compress_type == zipfile.ZIP_STORED:
                debut = zout.fp.tell() + 30 + len(ni.filename.encode("utf-8"))
                ni.extra = b"\0" * ((-debut) % 4)
            zout.writestr(ni, data)


def verifier(chemin):
    ok = True
    with open(chemin, "rb") as f, zipfile.ZipFile(chemin) as z:
        for info in z.infolist():
            if info.compress_type != zipfile.ZIP_STORED:
                continue
            f.seek(info.header_offset)
            h = f.read(30)
            n, e = struct.unpack("<HH", h[26:30])
            off = info.header_offset + 30 + n + e
            if off % 4:
                ok = False
                print("NON ALIGNÉ :", info.filename, off)
    print("Alignement OK" if ok else "Alignement incorrect")
    return ok


if __name__ == "__main__":
    if sys.argv[1] == "--check":
        sys.exit(0 if verifier(sys.argv[2]) else 1)
    aligner(sys.argv[1], sys.argv[2])
