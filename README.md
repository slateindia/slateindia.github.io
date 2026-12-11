# SLATE: Slope Landslide Analytics and Triggering Explorer

<p align="center"><img src="docs/slate-logo.png" alt="SLATE logo" width="480"></p>

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.23068752.svg)](https://doi.org/10.5281/zenodo.23068752)

**Open SLATE: https://slateindia.github.io**

SLATE is an interactive research platform for landslide susceptibility and rainfall-triggering analysis in India.
It maps national landslide susceptibility on a 0.05° grid and evaluates rainfall thresholds and machine-learning
nowcasts for any 0.25° rainfall cell and any day from 1991 to 2025, using India Meteorological Department gridded
rainfall. All computation runs in the browser; no installation or login is needed.

> Research model output. Not an official landslide warning.

## Repository layout

| Path | Content |
|---|---|
| `frontend/lib/engine.ts` | The engine: rainfall-event state, features, thresholds, slope stability and model inference. Runs in a Web Worker in the browser and unchanged in Node.js |
| `frontend/public/data` | The published archive read by the engine ([format](docs/DATA_FORMAT.md)) |
| `frontend/app`, `frontend/components` | The interface (Next.js static export, MapLibre GL) |
| `reference/` | Independent Python implementation with the original libraries, the fitted models and the archive derivation check |
| `verification/` | Conformance test, precision ablation, benchmark, 35-year retrospective, figure scripts and their results |
| `docs/` | User manual, model cards, methods, archive format and reproduction guide |

## Requirements

- To use SLATE: a current browser. Nothing is installed and no data leave the device.
- To build the site or run the verification scripts: Node.js 20 or later.
- To rebuild the Python reference or the figures: Python 3.9 with the packages in `reference/requirements.txt`.

Time and memory for each task are listed in [docs/REPRODUCE.md](docs/REPRODUCE.md).

## Run locally

```bash
npm --prefix frontend ci
npm --prefix frontend run build
npm --prefix frontend run preview      # then open http://localhost:3001
```

## Verify and reproduce

```bash
npm run verify                         # engine against the Python reference: 232 224 cell-days, 16 quantities
python reference/export.py             # checkpoints and exported models regenerate identically
npm run ablation                       # effect of ignoring the float32 arithmetic of the libraries
npm run benchmark                      # data fetched and time per national day
npm run retrospective                  # every day from 1991 to 2025 on every cell
python verification/summarize.py && python verification/figures.py
```

The conformance test also runs on every push. Step-by-step instructions, expected outputs and two short tutorials
(using the engine from a script, adding a month of rainfall) are in [docs/REPRODUCE.md](docs/REPRODUCE.md).

## Documentation

- User manual and scientific background: in the app under *User manual*, or as [Markdown](docs/USER_MANUAL.md) and [PDF](docs/SLATE_User_Manual.pdf)
- [Archive format](docs/DATA_FORMAT.md) and [reproduction guide with tutorials](docs/REPRODUCE.md)
- [Model cards](docs/MODEL_CARD.md)
- [Scientific methods implemented](docs/SCIENTIFIC_METHODS.md)

## Data

The rainfall archive in `frontend/public/data/rain` is derived from the India Meteorological Department 0.25° daily
gridded rainfall (1991 to 2025). The analysis data behind the models (harmonised landslide inventory, predictor table,
susceptibility grids, predictions and validation tables) are archived at https://doi.org/10.5281/zenodo.23069045.
Input datasets come from the India Meteorological Department, Copernicus GLO-90, SoilGrids 2.0, ESA WorldCover,
WorldPop, GEM Global Active Faults, USGS ComCat, the Generalized Geology of the World, the NASA Global Landslide Catalog
and published event inventories, and remain subject to their providers' terms.

## Citation

Tiwari K (2026) SLATE: Slope Landslide Analytics and Triggering Explorer, version 1.1.0. Zenodo.
https://doi.org/10.5281/zenodo.23068752

## Licence and contact

Code: MIT licence (see `LICENSE`). Contact: Kishan Tiwari, kishantiwari@iitkgp.ac.in
