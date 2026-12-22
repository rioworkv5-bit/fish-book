# Ready-made depth contours (vector tiles, format FBC1)

Depth lines computed on the PC, so the phone only draws them. Built by `D:\bathy-icesat2\scripts\dg_contours.py`.

- `index.json` : `box` = [south, west, north, east] covered (whole zoom-12 tiles), `ext` = units per tile side, `major` = the bold levels, and two `sets`.
- `lo/<x>_<y>.bin` : web-mercator tiles of zoom 10, for map zoom 9 to 12 (levels every 10/20/100 m, simplified).
- `hi/<x>_<y>.bin` : web-mercator tiles of zoom 12, for map zoom 13 and closer (every level `ctLevels()` can ask for).
- A name missing from `sets.<set>.tiles` (value = bytes) has no lines: do not fetch it.
- Outside `box` the app must keep its present on-phone contours (`ctLy`); the box edge is a zoom-12 tile edge, so from zoom 12 the choice can be made per map tile. Never draw both in one place.
- Filter with `new Set(ctLevels(zoom,0,3000))`; the file holds more levels than one zoom should show.

Why vector and not PNG (measured on this area): vector 0.75 MB in 100 files and sharp at any zoom and screen; transparent PNG-8 for a 2x screen 33 MB to zoom 15 and about 178 MB to zoom 17 (53 and 270 MB for 3x). Decoding and drawing a full phone screen took 1 to 5 ms on the PC (not yet timed on a phone).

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
Allen Coral Atlas (CC BY 4.0) · NASA ICESat-2 ATL24 v003 · GMRT (CC BY 4.0) · coastline © OpenStreetMap contributors (ODbL)

## What the lines are worth
Step A, 50 m grid from the sources the app already had. Not for navigation. Shallower than about 8 m the lines follow the Atlas and the NASA laser. Deeper than that, away from laser tracks, they come from a ~480 m world grid: the general shape only, small shoals and holes are not there.
