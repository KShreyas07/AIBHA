"""Build the source-code deposit for the copyright application (Copyright Rules 2013, rule 70(5)):
the full numbered listing of AIBHA's own source code, and an extract of its first 10 and last 10 pages.

Run from the repository root, in any Python with reportlab (the backend image has it):
    docker run --rm -v "$PWD":/repo -w /repo -e VERSION=$(git rev-parse --short HEAD) \
        aibha-backend:latest python copyright/build_source_listing.py
"""
import os
from datetime import date
from pathlib import Path

from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

TITLE = "AIBHA - AI Business Health Analyzer"
OUT_DIR = Path("copyright")
FONT, SIZE, LEADING = "Courier", 7.5, 9
MARGIN, WIDTH, HEIGHT = 36, *A4
COLS = int((WIDTH - 2 * MARGIN - 30) / (SIZE * 0.6))  # Courier glyphs are 0.6 em wide; 30pt for line numbers
ROWS = int((HEIGHT - 2 * MARGIN - 30) / LEADING)

# Backend first (entry point, then the layers in the order a request flows), then the frontend.
ORDER = ["backend/app/main.py", "backend/app/core", "backend/app/database", "backend/app/models", "backend/app/schemas",
         "backend/app/api", "backend/app/services", "backend/app/ml", "backend/app/utils",
         "frontend/src/main.jsx", "frontend/src/App.jsx", "frontend/src"]


def source_files() -> list[str]:
    files = [str(p) for root in ("backend/app", "frontend/src") for p in Path(root).rglob("*")
             if p.suffix in {".py", ".js", ".jsx", ".css"} and p.name != "__init__.py" and "__pycache__" not in p.parts]
    rank = lambda f: (next(i for i, p in enumerate(ORDER) if f == p or f.startswith(p + "/")), f)  # noqa: E731
    return sorted(files, key=rank)


def pages(files: list[str]) -> list[tuple[str, list[str]]]:
    """Every page as (file shown, printed lines). Long lines wrap with a continuation mark."""
    rows: list[tuple[str, str]] = []
    for f in files:
        rows += [(f, ""), (f, f"=== FILE: {f} ==="), (f, "")]
        for n, line in enumerate(Path(f).read_text(encoding="utf-8").expandtabs(4).splitlines(), 1):
            chunks = [line[i:i + COLS] for i in range(0, len(line), COLS)] or [""]
            rows.append((f, f"{n:>5}  {chunks[0]}"))
            rows += [(f, f"    +  {c}") for c in chunks[1:]]
    return [(rows[i][0], [r[1] for r in rows[i:i + ROWS]]) for i in range(0, len(rows), ROWS)]


def draw(path: Path, all_pages, keep: list[int], version: str) -> None:
    c = canvas.Canvas(str(path), pagesize=A4)
    c.setTitle(f"{TITLE} - source code")
    for i in keep:
        shown, lines = all_pages[i]
        c.setFont("Helvetica-Bold", 8)
        c.drawString(MARGIN, HEIGHT - MARGIN, f"{TITLE} - Source Code (Computer Programme)")
        c.drawRightString(WIDTH - MARGIN, HEIGHT - MARGIN, f"Page {i + 1} of {len(all_pages)}")
        c.setFont("Helvetica", 7)
        c.drawString(MARGIN, HEIGHT - MARGIN - 10, f"{shown}    |    version {version}")
        c.setFont(FONT, SIZE)
        y = HEIGHT - MARGIN - 28
        for line in lines:
            c.drawString(MARGIN, y, line)
            y -= LEADING
        c.showPage()
    c.save()


if __name__ == "__main__":
    version = f"{os.environ.get('VERSION', 'unversioned')}, {date.today().isoformat()}"
    files = source_files()
    all_pages = pages(files)
    n = len(all_pages)
    draw(OUT_DIR / "AIBHA_source_code_full.pdf", all_pages, list(range(n)), version)
    extract = list(range(n)) if n <= 20 else list(range(10)) + list(range(n - 10, n))
    draw(OUT_DIR / "AIBHA_source_code_first_last_10_pages.pdf", all_pages, extract, version)
    lines = sum(len(Path(f).read_text(encoding="utf-8").splitlines()) for f in files)
    print(f"{len(files)} files, {lines} lines, {n} pages; extract has {len(extract)} pages")
