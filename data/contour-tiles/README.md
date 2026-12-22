# Ready-made depth contours (vector tiles, format FBC1)

Depth lines computed on the PC, so the phone only draws them. The same surface as numbers is in `data/depth-grid/`.

- `index.json` : `box` = [south, west, north, east] covered (whole zoom-12 tiles), `ext` = units per tile side, `major` = the bold levels, and two `sets`.
- `lo/<x>_<y>.bin` : web-mercator tiles of zoom 10, for map zoom 9 to 12 (levels every 10/20/100 m, simplified).
- `hi/<x>_<y>.bin` : web-mercator tiles of zoom 12, for map zoom 13 and closer (every level `ctLevels()` can ask for).
- A name missing from `sets.<set>.tiles` (value = bytes) has no lines: do not fetch it.
- Outside `box` the app must keep its present on-phone contours (`ctLy`); the box edge is a zoom-12 tile edge, so from zoom 12 the choice can be made per map tile. Never draw both in one place.
- Filter with `new Set(ctLevels(zoom,0,3000))`; the file holds more levels than one zoom should show.

Why vector and not PNG (measured on this area): vector 1.1 MB in 100 files and sharp at any zoom and screen; transparent PNG-8 for a 2x screen about 39 MB to zoom 15 and 200 MB to zoom 17 (63 and 310 MB for 3x). Decoding and drawing one full phone screen took 2 to 5 ms on the PC (not yet timed on a phone).

## File layout
All numbers are zigzag varints (7 bits per byte, low first).
`"FBC1"`, number of levels, then per level: depth in metres, number of lines, and per line: number of points, then dx,dy per point. The dx,dy run on through all the lines of a level, starting from 0,0. x is east, y is south, 0..`ext` inside the tile (up to 24 units outside, so lines join).
Then labels: count, and per label dx, dy, depth, angle in degrees (never upside down), and the map zoom from which it may be shown. Labels are already spaced about 130 px apart.

## Reader (tested in Chrome)
```js
function fbcRead(buf){
  const b=new Uint8Array(buf);let p=4;if(String.fromCharCode(b[0],b[1],b[2],b[3])!=='FBC1')throw 0;
  const v=()=>{let r=0,m=1,x;do{x=b[p++];r+=(x&127)*m;m*=128}while(x>127);return r%2?-(r+1)/2:r/2};
  const T={lines:[],labels:[]};
  for(let n=v();n>0;n--){const d=v();let k=v(),x=0,y=0;const parts=[];
    for(;k>0;k--){const c=v(),a=new Int16Array(c*2);for(let i=0;i<c;i++){x+=v();y+=v();a[i*2]=x;a[i*2+1]=y}parts.push(a)}
    T.lines.push({d,parts})}
  let x=0,y=0;for(let n=v();n>0;n--){x+=v();y+=v();T.labels.push({x,y,d:v(),ang:v(),z:v()})}
  return T}
/* Draw tile T (tile zoom tz, column tx, row ty) on a canvas whose top-left is world pixel (ox,oy) at zoom z; r = devicePixelRatio.
   levels = Set of depths to show (use ctLevels(z,0,3000)); style(d,major) sets strokeStyle and lineWidth. */
function fbcDraw(x,T,tz,tx,ty,z,ox,oy,r,ext,levels,style,major){
  const S=256*Math.pow(2,z-tz),k=S/ext*r,X0=(tx*S-ox)*r,Y0=(ty*S-oy)*r;x.lineJoin=x.lineCap='round';
  for(const L of T.lines){if(!levels.has(L.d))continue;style(x,L.d,major.includes(L.d),r);x.beginPath();
    for(const a of L.parts){const n=a.length;x.moveTo(X0+a[0]*k,Y0+a[1]*k);
      if(z<15||n<6){for(let i=2;i<n;i+=2)x.lineTo(X0+a[i]*k,Y0+a[i+1]*k)}
      else{for(let i=2;i<n-2;i+=2)x.quadraticCurveTo(X0+a[i]*k,Y0+a[i+1]*k,X0+(a[i]+a[i+2])/2*k,Y0+(a[i+1]+a[i+3])/2*k);x.lineTo(X0+a[n-2]*k,Y0+a[n-1]*k)}}
    x.stroke()}}
function fbcLabels(x,T,tz,tx,ty,z,ox,oy,r,ext,levels,font){
  const S=256*Math.pow(2,z-tz),k=S/ext*r,X0=(tx*S-ox)*r,Y0=(ty*S-oy)*r;x.font=font;x.textAlign='center';x.textBaseline='middle';
  for(const l of T.labels){if(l.z>z||!levels.has(l.d))continue;x.save();x.translate(X0+l.x*k,Y0+l.y*k);x.rotate(l.ang*Math.PI/180);
    x.lineWidth=3*r;x.strokeStyle='rgba(20,50,62,.85)';x.strokeText(l.d,0,0);x.fillStyle=l.d<12?'#fff':'#BFEFFF';x.fillText(l.d,0,0);x.restore()}}
```
`ox,oy` = world pixel of the canvas corner at zoom `z` (tile x*256, y*256), `r` = devicePixelRatio (canvas size 256*r), `levels` = the Set above, `style(ctx,depth,isMajor,r)` sets strokeStyle and lineWidth. One map tile of zoom z lies in contour tile `x >> (z-tz)`, `y >> (z-tz)` when z >= tz.

## Attribution (must be shown)
Contains modified Copernicus Sentinel-2 data 2023-2026 · NASA ICESat-2 ATL24 v003 · Allen Coral Atlas (CC BY 4.0) · GMRT (CC BY 4.0) · coastline © OpenStreetMap contributors (ODbL)

## What the lines are worth (not for navigation)
- **Pilot, 27.30-27.80 N, 33.50-34.09 E** (Tawila, Gubal, Shadwan west, El Gouna north): 25 m grid from 20 calm Sentinel-2 days calibrated on NASA laser depths, laser used directly where it passed. Good down to about 18-20 m. `data/depth-grid/quality` says it cell by cell.
- **Rest of the box** (Hurghada and south, Sinai side): 50 m grid from the sources the app already had. Atlas and laser under about 8 m, world grid below that.
- **Deeper than about 20 m, everywhere**: still the ~480 m world grid (GMRT), only blended in without a jump. General shape only; small shoals, holes and wrecks are not there. No new depth was made up to fill it.

Error against NASA laser cells of the pilot. Five rounds, each keeping whole 10 km regions of laser data (and 1 km around them) out of calibration and of the grid. Mean absolute error in metres, in brackets the error 90 % of cells stay under:

| true depth | cells | new grid | app today (without its laser dots) | new grid, bias | Atlas | GMRT |
|---|---|---|---|---|---|---|
| 0-2 m | 40223 | 0.2 (0.4) | 0.6 (1.0) | +0.0 | 0.6 | 3.6 |
| 2-5 m | 19517 | 0.4 (0.7) | 1.3 (2.3) | -0.0 | 1.2 | 2.2 |
| 5-8 m | 17541 | 0.5 (1.1) | 1.4 (2.6) | +0.0 | 1.4 | 2.4 |
| 8-10 m | 10668 | 0.6 (1.3) | 2.3 (4.1) | -0.0 | 1.5 | 2.5 |
| 10-14 m | 12136 | 0.8 (1.7) | 3.1 (6.2) | -0.1 | 1.9 | 2.9 |
| 14-20 m | 6052 | 1.1 (2.4) | 5.4 (9.8) | -0.4 | 3.7 | 5.2 |
| 20-30 m | 665 | 3.6 (6.0) | 8.4 (14.4) | -2.9 | 8.5 | 8.3 |
| all | 106802 | 0.5 (1.1) | 1.6 (3.5) | +0.0 | 1.3 | 3.1 |

The new grid is better in every band that could be tested. 20-30 m rests on few cells and still reads about 3 m too shallow; below 30 m there is no laser, so nothing could be tested. The blending settings were chosen while looking at these same tests, so expect slightly worse in new places. "Truth" here is the laser itself (two passes over one cell differ by about 0.2 m), and it exists only where the laser could see a bottom. Under 5 m, 553 of 59740 laser cells (0.9 %) still come out more than 2 m too deep; in the app today it is 476. This is the one count where the new grid is slightly worse.

Depths are from the average water level of the satellite passes, not from low tide as on official charts. The passes themselves differed by about ±0.5 m, so at low water there can be half a metre to one metre less than shown.

Pictures and the raw numbers: `docs/depth-grid/`.

## Colours of the reference chart (the owner asked for this look, 2026-12-22)
land `#533B0F` · reef top, under about 1 m `#345916` · then `#24578D`, `#194167` (5 m), `#153858` (10 m), `#102E46` (20 m) · black from about 40 m · lines `#4697EF`. Take the depth for these colours from `data/depth-grid`, so colours and lines agree.

## Build again
Scripts in `D:\bathy-icesat2\scripts`, heavy files in `E:\fishbook-depthgrid`: `dg_stepa.py` → `dg_s2_fetch.py` → `dg_atl24_area.py` → `dg_s2_features.py` → `dg_stepb_fuse.py --cv` → `dg_merge.py` → `dg_contours.py` → `dg_grid_tiles.py`.
