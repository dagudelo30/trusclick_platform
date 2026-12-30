"""Aplica todas las migraciones, en orden, sobre bases SQLite vacías (la plataforma y la tienda) y revisa que queden coherentes.

Uso: python db/check_migrations.py
"""
import sqlite3
from pathlib import Path

BASES = {"plataforma": "migrations", "tienda": "tienda"}


def revisar(nombre: str, carpeta: str) -> None:
    base = sqlite3.connect(":memory:")
    base.execute("PRAGMA foreign_keys = ON")
    for archivo in sorted((Path(__file__).parent / carpeta).glob("*.sql")):
        base.executescript(archivo.read_text(encoding="utf-8"))
        print(f"aplicada {carpeta}/{archivo.name}")
    rotas = base.execute("PRAGMA foreign_key_check").fetchall()
    if rotas:
        raise SystemExit(f"llaves foráneas rotas: {rotas}")
    tablas = [f[0] for f in base.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    print(f"{nombre}: {len(tablas)} tablas: {', '.join(tablas)}")


def main() -> None:
    for nombre, carpeta in BASES.items():
        revisar(nombre, carpeta)


if __name__ == "__main__":
    main()
