"""Garde seulement les icônes utilisées par l'interface. Usage : python3 generer-icones.py <dossier src de @phosphor-icons/web 2.1.1>. À relancer quand une icône est ajoutée."""
import pathlib, re, sys
src, js = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).parent.parent / "public"
code = "".join(f.read_text() for f in (js / "js").glob("*.js")); tous = dict(re.findall(r"\.ph\.ph-([\w-]+):before \{\s*content: \"(\\[0-9a-f]+)\"", (src / "regular/style.css").read_text())); pleins = dict(re.findall(r"\.ph-fill\.ph-([\w-]+):before \{\s*content: \"(\\[0-9a-f]+)\"", (src / "fill/style.css").read_text()))
mots = set(re.findall(r"'([a-z]+(?:-[a-z]+)*)'", code)); utiles = sorted(m for m in mots if m in tous)
css = "/* Fichier généré par deploiement/generer-icones.py : ne pas modifier à la main. */\n@font-face{font-family:Phosphor;src:url(polices/phosphor.woff2) format('woff2');font-display:block}\n@font-face{font-family:PhosphorPlein;src:url(polices/phosphor-fill.woff2) format('woff2');font-display:block}\n.ph,.ph-fill{font-family:Phosphor;font-style:normal;font-weight:400;speak:never;-webkit-font-smoothing:antialiased}.ph-fill{font-family:PhosphorPlein}\n"
css += "".join(f".ph.ph-{u}::before{{content:'{tous[u]}'}}.ph-fill.ph-{u}::before{{content:'{pleins[u]}'}}\n" for u in utiles)
(js / "icones.css").write_text(css); print(len(utiles), "icônes :", " ".join(utiles))
