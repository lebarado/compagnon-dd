"""Génère les icônes PNG de la PWA à partir de public/icone.svg, rendues par Chrome sans fenêtre
(MuPDF ignore les dégradés). usage: python tools/generer_icones.py [chemin de chrome]"""
import subprocess
import sys
import tempfile
from pathlib import Path

public = Path(__file__).resolve().parent.parent / "public"
chrome = sys.argv[1] if len(sys.argv) > 1 else r"C:\Program Files\Google\Chrome\Application\chrome.exe"
svg = (public / "icone.svg").as_uri()

with tempfile.TemporaryDirectory() as dossier:
    for taille in (180, 192, 512):
        page = Path(dossier) / f"i{taille}.html"
        page.write_text(
            f'<html><body style="margin:0"><img src="{svg}" width="{taille}" height="{taille}" style="display:block"></body></html>',
            encoding="utf-8",
        )
        sortie = public / f"icone-{taille}.png"
        subprocess.run(
            [chrome, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
             f"--window-size={taille},{taille}", f"--screenshot={sortie}", page.as_uri()],
            check=True, capture_output=True,
        )
        print(sortie.name, sortie.stat().st_size, "octets")
