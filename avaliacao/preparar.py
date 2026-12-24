"""Uso: python avaliacao/preparar.py  (lê dados/parana.zip e grava dados/series.jsonl)

Base: Perin et al., doi 10.17632/48xv8626yv.1, CC BY 4.0.
"""
import datetime
import io
import json
import zipfile

EPOCA = datetime.date(1970, 1, 1)
externo = zipfile.ZipFile("dados/parana.zip")
interno = next(n for n in externo.namelist() if n.endswith("data.zip"))
base = zipfile.ZipFile(io.BytesIO(externo.read(interno)))

with open("dados/series.jsonl", "w", encoding="utf8") as saida:
    for nome in base.namelist():
        if not nome.endswith(".csv"):
            continue
        _, mercado, arquivo = nome.split("/")
        produto, grupo = arquivo[:-4].rsplit("_", 1)
        linhas = [l.split(",") for l in base.read(nome).decode("utf8").splitlines()[1:]]
        dias = [(datetime.date.fromisoformat(l[0]) - EPOCA).days for l in linhas]
        if dias != list(range(dias[0], dias[0] + len(dias))):
            raise SystemExit(f"dia faltando em {nome}")
        saida.write(json.dumps({
            "produto": produto, "grupo": f"{mercado[-1]}|{grupo}", "inicio": dias[0],
            "qtd": [int(float(l[1])) for l in linhas],
        }) + "\n")
