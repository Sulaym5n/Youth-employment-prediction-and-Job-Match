"""Inspect the LFS .dta file before building the variable mapping.

    python -m training.explore_lfs datasets/LFS_Final.dta [--search educ age sex lga status]

Writes docs/database/../ml report to reports/lfs_variables.md with every
variable, its Stata label, missing rate and value labels, so the mapping in
training/lfs_mapping.json can be filled in from evidence rather than guesses.
"""
from __future__ import annotations

import argparse
from pathlib import Path

import pandas as pd


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("dataset", type=Path)
    ap.add_argument("--search", nargs="*", default=[], help="keywords to highlight in variable names/labels")
    ap.add_argument("--out", type=Path, default=Path("reports/lfs_variables.md"))
    args = ap.parse_args()

    with pd.io.stata.StataReader(args.dataset) as reader:
        var_labels = reader.variable_labels()
        value_labels = reader.value_labels()
        lbl_names = dict(zip(reader.varlist, reader.lbllist)) if hasattr(reader, "lbllist") else {}
        df = reader.read(convert_categoricals=False)

    print(f"Rows: {len(df):,}  Variables: {df.shape[1]}")
    lines = [f"# LFS variable inventory\n\nSource: `{args.dataset.name}` — {len(df):,} rows, {df.shape[1]} variables.\n"]
    lines.append("| Variable | Label | dtype | Missing % | Distinct | Value labels |")
    lines.append("|---|---|---|---|---|---|")
    keywords = [k.lower() for k in args.search]
    for col in df.columns:
        label = var_labels.get(col, "")
        lbl = lbl_names.get(col)
        values = value_labels.get(lbl, {}) if lbl else {}
        vl = "; ".join(f"{k}={v}" for k, v in list(values.items())[:25])
        missing = 100 * df[col].isna().mean()
        lines.append(f"| `{col}` | {label} | {df[col].dtype} | {missing:.1f} | {df[col].nunique(dropna=True)} | {vl} |")
        if keywords and any(k in col.lower() or k in label.lower() for k in keywords):
            print(f"\n== {col}: {label}  (missing {missing:.1f}%)")
            counts = df[col].value_counts(dropna=False).head(15)
            for code, n in counts.items():
                print(f"   {code!r:>8} {values.get(code, ''):<45} {n:>8,}")

    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text("\n".join(lines) + "\n")
    print(f"\nFull inventory written to {args.out}")


if __name__ == "__main__":
    main()
