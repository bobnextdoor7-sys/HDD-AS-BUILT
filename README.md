# ZUCS HDD As-Built Profile Maker

A professional, browser-based tool by **ZARI UG Construction (ZUCS)** for generating as-built drilling profiles for **Horizontal Directional Drilling (HDD)** projects.

## Features

### ✅ Completed Features
- **Project Information Panel** — Contractor, client, operator, rig, pipe, job number, date
- **Entry & Exit Parameters** — Entry/exit angles, coordinates, initial azimuth
- **Zero-Datum Elevation** — Bore starts from elevation 0 (ground level at entry = datum)
- **Rod-by-Rod Survey Data Table** — Inclination, azimuth, rod length, measured depth, notes per rod
  - **Pre-loaded with 10 empty rows** ready for data entry
  - **Enter key navigation** — Press Enter on inclination to jump to the next row (auto-adds rows at end)
  - **Dynamic Calculated Depth column** — Shows real-time calculated TVD as you type
  - **Dynamic Ground Level column** — Auto-derived from `measDepth − calcTVD` showing terrain variation
- **Ground Level from Measured Depth** — When measured depth differs from calculated depth, it reveals the ground surface elevation profile along the bore:
  - `ground_elev = measuredDepth − calculatedTVD`
  - Positive = ground is above entry datum (hill/rise)
  - Negative = ground is below entry datum (dip/valley)
- **Unit Toggle** — Imperial (ft) / Metric (m) switching
- **Geometry Engine** — Minimum Curvature Method (industry standard for HDD surveys)
- **Vertical Profile Chart** — Side-view elevation profile with:
  - Brown ground surface line (from interpolated/default data)
  - Blue calculated drill path
  - **Green dashed "Ground Level (Field Survey)" line** — derived from measured vs calculated depth difference, shown separately from the bore path
- **Plan View Chart** — Top-down azimuth/deviation track with straight-line reference
- **Calculated Data Tables** — H. Distance, TVD, Elevation, DLS, Meas. Depth, Ground Level, Depth Diff per rod
- **Printable As-Built Report** — Full PDF-ready report with charts, project info, survey table, signature blocks
  - **Chart images reliably captured** — Charts are rendered in off-screen panels before image capture, ensuring both Vertical Profile and Plan View charts always appear in print/PDF output
  - **Re-capture on print** — Charts are freshly re-rendered before every print operation to reflect the latest data
- **ZUCS Branding** — ZARI UG Construction logo in header and printable reports
- **CSV Import** — Import rod survey data from CSV files
- **CSV Export** — Export survey input data and full calculated profile with ground level data
- **Chart PNG Export** — Save vertical profile and plan view as PNG images
- **Sample Data Loader** — Pre-loaded example bore with measured depth readings that show terrain variation
- **Responsive Design** — Works on desktop, tablet, mobile

## Key Concept: Ground Level Derivation

The core insight: if the **measured depth** (field locator reading from ground to pipe) differs from the **calculated depth** (TVD from MCM geometry), that difference reveals the **ground elevation** at that station relative to the entry datum.

```
ground_elevation = measured_depth − calculated_TVD
```

| Scenario | Meas. Depth | Calc. TVD | Ground Level | Meaning |
|----------|-------------|-----------|--------------|---------|
| Flat ground | 10.0 ft | 10.0 ft | 0.00 ft | Ground same as entry |
| Road crown (hill) | 13.0 ft | 10.0 ft | +3.00 ft | Ground 3ft above entry |
| Ditch (low spot) | 8.0 ft | 10.0 ft | −2.00 ft | Ground 2ft below entry |

## Entry Points

| Path | Description |
|------|-------------|
| `index.html` | Main application (single page) |
| `index.html#tab-input` | Data Entry tab |
| `index.html#tab-profile` | Vertical Profile tab |
| `index.html#tab-planview` | Plan View tab |
| `index.html#tab-report` | Printable Report tab |

## CSV Import Format

```
Rod #, Inclination (°), Azimuth (°), Rod Length (ft), Meas. Depth (ft), Notes
1, 12.0, 90.0, 10, 2.4, Entry rod
2, 14.5, 90.5, 10, 5.6,
...
```

## Calculation Method

Uses the **Minimum Curvature Method** (MCM), the industry-standard algorithm for directional drilling surveys:

- **Dogleg Severity (DLS)** — Angular change per 100 ft (or 30 m)
- **True Vertical Depth (TVD)** — Vertical depth from surface datum (0)
- **Horizontal Distance** — Projected distance along E-N plane
- **Easting / Northing** — 3D coordinate tracking from entry point

## Project Structure

```
index.html          Self-contained single-file application (all CSS + JS inlined)
images/
  logo.png          ZARI UG Construction logo (source file; embedded as base64 data URI in index.html)
css/
  style.css         Stylesheet (source copy, inlined into index.html)
js/
  calculations.js   Minimum Curvature geometry engine + ground level derivation (source copy)
  charts.js         Chart.js rendering (source copy)
  report.js         Printable report HTML generator (source copy)
  app.js            Main application controller (source copy)
README.md           This file
```

> **Note**: All CSS, JS, and the logo image are inlined into `index.html` (logo as base64 data URI) to ensure the published URL works correctly without subdirectory file access.
> The separate `css/`, `js/`, and `images/` files are kept as source references but are not loaded at runtime.

## Technologies Used

- **Chart.js** — Profile and plan view charts
- **Font Awesome 6** — Icons
- **Google Fonts (Inter, Roboto Mono)** — Typography
- **Vanilla JavaScript** — No framework dependencies

## Recommended Next Steps

- [ ] Add depth annotation labels directly on the profile chart
- [ ] Support importing from survey instrument CSV formats (DigiTrak, DCI, etc.)
- [ ] Add utility crossings / obstacle markers on the profile
- [ ] Add borehole path 3D view
- [ ] Add tolerance band overlay on profile chart
- [ ] Add company logo upload for the report header
- [ ] LocalStorage persistence for project data
