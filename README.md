# Forecast Front
This is a basic App for visualising weather data.

## Getting started

1. Install [Node.js](https://nodejs.org/) (20.19+ or 22.12+) and [uv](https://docs.astral.sh/uv/getting-started/installation/).
2. From the project root, download the latest weather data and convert it for the app:
   ```
   uv run --directory pipeline fetch.py
   uv run --directory pipeline convert.py
   ```
3. Install the web dependencies:
   ```
   npm --prefix web install
   ```
4. Start the app:
   ```
   npm --prefix web run dev
   ```
5. Open the URL shown in the terminal (usually http://localhost:5173).

## Map data
The base map uses [Natural Earth](https://www.naturalearthdata.com/) (public domain). The GeoJSON files are from the [nvkelso/natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson) repository, renamed and stored in `web/public/map/`:

| File here | File in the repository |
|---|---|
| `coastline.geojson` | `ne_50m_coastline.geojson` |
| `borders.geojson` | `ne_50m_admin_0_boundary_lines_land.geojson` |
| `lakes.geojson` | `ne_50m_lakes.geojson` |
