# Depth grid behind the contour lines

The surface the lines in `data/contour-tiles/` were drawn from, for the colours, the green reef tops and the number under the crosshair. 1.7 MB.

- `index.json`: `x0` west edge, `y1` north edge, `cellLat`, `cellLon` (25 m cells), `w`, `h`, `tile` = 512 cells. Tile name `<row>_<col>`, row 0 in the north. Cell row = floor((y1-lat)/cellLat), column = floor((lon-x0)/cellLon). A name missing from `tiles` is all land.
- `depth/<name>.png`, 8-bit grey: 0 = land; 1..200 = depth in decimetres (0.1 to 20 m); above 200 = `20*Math.exp((v-200)*0.075)` metres (7.5 % steps). Decode first, then interpolate between cells, and never across a 0.
- `quality/<name>.png`, 8-bit grey: 0 = land; 1..99 = expected error in decimetres (3 = a laser cell, others = satellite colour); 200 = transition, not tested; 250 = outside the pilot (the app's old sources); 255 = world grid only, rough and not tested. The 1..99 values are a model's estimate, not a measurement.

Attribution, accuracy and vertical reference: see `data/contour-tiles/README.md`.
