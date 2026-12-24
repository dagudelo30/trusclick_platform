"""Aplica todas las migraciones, en orden, sobre una base SQLite vacía y revisa que queden coherentes.

Uso: python db/check_migrations.py
"""
import sqlite3
from pathlib import Path

MIGRACIONES = sorted((Path(__file__).parent / "migrations").glob("*.sql"))


def main() -> None:
    base = sqlite3.connect(":memory:")
    base.execute("PRAGMA foreign_keys = ON")
    for archivo in MIGRACIONES:
        base.executescript(archivo.read_text(encoding="utf-8"))
        print(f"aplicada {archivo.name}")
    rotas = base.execute("PRAGMA foreign_key_check").fetchall()
    if rotas:
        raise SystemExit(f"llaves foráneas rotas: {rotas}")
    tablas = [f[0] for f in base.execute("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    print(f"{len(tablas)} tablas: {', '.join(tablas)}")


if __name__ == "__main__":
    main()
