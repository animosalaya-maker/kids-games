/* «بلدة بوبو» vehicles: our own low-poly designs, each one merged mesh + one small light mesh (siren / headlights).
   Local axes: the vehicle faces +z; seat 0 is the driver. Seat positions are where the sitting character's feet-root goes. */
export function makeVehicles(THREE, C){
  const { Merge, G } = C;
  const MAT = C.MAT;
  const VEH = [
    { id:'car',     e:'🚗', n:['سيارة العيلة', 'Family car', 'Aile arabası'], len:3.9, wid:1.9, sp:15, acc:9, turn:2.1, land:1,
      seats:[[.42, .32, .3], [-.42, .32, .3], [.42, .32, -.75], [-.42, .32, -.75]] },
    { id:'bus',     e:'🚌', n:['باص', 'Bus', 'Otobüs'], len:9, wid:2.7, sp:11, acc:6, turn:1.4, land:1,
      seats:[[.7, .72, 3.3], [-.7, .72, 2], [.7, .72, 1], [-.7, .72, 1], [.7, .72, -.2], [-.7, .72, -.2], [.7, .72, -1.4], [-.7, .72, -1.4], [.7, .72, -2.6], [-.7, .72, -2.6]] },
    { id:'amb',     e:'🚑', n:['إسعاف', 'Ambulance', 'Ambulans'], len:5, wid:2.2, sp:15, acc:8, turn:1.9, land:1, siren:0xff3040,
      seats:[[.5, .5, 1.2], [-.5, .5, 1.2], [.5, .5, -.6], [-.5, .5, -.6]] },
    { id:'fire',    e:'🚒', n:['سيارة إطفاء', 'Fire truck', 'İtfaiye aracı'], len:7, wid:2.4, sp:12, acc:6, turn:1.6, land:1, siren:0xff3040,
      seats:[[.55, .62, 2.3], [-.55, .62, 2.3], [.55, .62, 1.3], [-.55, .62, 1.3]] },
    { id:'police',  e:'🚓', n:['سيارة شرطة', 'Police car', 'Polis arabası'], len:4.1, wid:1.95, sp:16, acc:10, turn:2.1, land:1, siren:0x3a7dff,
      seats:[[.42, .32, .3], [-.42, .32, .3], [.42, .32, -.75], [-.42, .32, -.75]] },
    { id:'bike',    e:'🚲', n:['بسكليت', 'Bike', 'Bisiklet'], len:1.8, wid:.6, sp:9, acc:7, turn:2.8, land:1, seats:[[0, .38, -.15]] },
    { id:'scooter', e:'🛴', n:['سكوتر', 'Scooter', 'Scooter'], len:1.3, wid:.5, sp:7.5, acc:7, turn:3, land:1, stand:1, seats:[[0, .14, -.05]] },
    { id:'boat',    e:'🚤', n:['قارب', 'Boat', 'Tekne'], len:4.4, wid:2, sp:10, acc:5, turn:1.6, water:1,
      seats:[[.45, .2, .4], [-.45, .2, .4], [.45, .2, -.9], [-.45, .2, -.9]] },
    { id:'plane',   e:'🛩️', n:['طيّارة صغيرة', 'Small plane', 'Küçük uçak'], len:7.5, wid:2, sp:14, acc:5, turn:1.3, air:1,
      seats:[[0, .75, 1.4], [0, .75, .3], [0, .75, -.8], [0, .75, -1.9]] }
  ];
  const VID = VEH.map(v => v.id);
  const lightMat = new THREE.MeshLambertMaterial({ color:0xffffff, emissive:0xffffff, emissiveIntensity:.15 });
  const wheel = (M, x, y, z, r, w) => M.add(G.cyl, x, y, z, r, w, r, 0, 0, Math.PI / 2, '#262a33');
  function openCabin(M, x0, x1, z0, z1, y0, y1, col){
    for(const x of [x0, x1]) for(const z of [z0, z1]) M.b(x, (y0 + y1) / 2, z, .1, y1 - y0, .1, col);
    M.b((x0 + x1) / 2, y1, (z0 + z1) / 2, x1 - x0 + .2, .08, z1 - z0 + .2, col);
  }
  function geoFor(id){
    const M = new Merge(), Lg = new Merge();
    switch(id){
      case 'car': case 'police': {
        const c = id === 'car' ? '#3a8fd0' : '#2b3f8f', c2 = id === 'car' ? '#2f78b4' : '#ffffff';
        M.b(0, .55, 0, 1.9, .55, 3.9, c); M.b(0, .85, 1.45, 1.8, .1, .9, c2);
        M.b(0, .5, 1.96, 1.6, .2, .05, '#cfd6e0'); M.b(0, .5, -1.96, 1.6, .2, .05, '#cfd6e0');
        if(id === 'police') for(const s of [-1, 1]) M.b(s * .96, .6, -.1, .02, .4, 1.6, '#ffffff');
        M.b(0, .36, -.25, 1.7, .1, 2.2, '#4a4f5c');            // floor
        M.b(0, .62, -1.2, 1.6, .18, .5, '#3b3f4a'); M.b(0, .62, .02, 1.6, .18, .5, '#3b3f4a');   // seat bases
        openCabin(M, -.85, .85, -1.55, .55, .85, 1.75, c2 === '#ffffff' ? '#e9eef6' : c);
        M.add(G.cyl, .42, 1.0, .85, .2, .04, .2, Math.PI / 2.6, 0, 0, '#262a33');
        for(const s of [-1, 1]) for(const z of [1.25, -1.25]) wheel(M, s * .92, .36, z, .36, .26);
        for(const s of [-1, 1]) Lg.b(s * .6, .6, 1.97, .3, .14, .03, '#fff6c8');
        if(id === 'police'){ Lg.b(0, 1.83, -.5, .9, .14, .24, '#3a7dff'); }
        break;
      }
      case 'bus': {
        const c = '#ffc23d';
        M.b(0, .5, 0, 2.7, .5, 9, c); M.b(0, .74, 0, 2.6, .06, 8.8, '#5a5f6c');
        for(const s of [-1, 1]) M.b(s * 1.32, 1.05, -.6, .06, .6, 7.6, c);
        M.b(0, 1.0, -4.46, 2.7, 1.0, .08, c); M.b(0, 2.25, -4.46, 2.7, 1.5, .08, '#cfe9ff');
        M.b(0, 1.2, 4.4, 2.7, .9, .2, c); M.b(0, 2.2, 4.4, 2.5, 1.1, .05, '#cfe9ff');
        for(const z of [-4.3, -2, 0, 2, 4.3]) for(const s of [-1, 1]) M.b(s * 1.3, 2.0, z, .12, 2.2, .12, c);
        M.b(0, 3.1, 0, 2.8, .14, 9, '#ffffff');
        for(const sd of VEH[1].seats.slice(1)) M.b(sd[0], .95, sd[2] - .05, .7, .3, .55, '#e8304f');
        M.b(.7, .95, 3.25, .6, .3, .55, '#3b3f4a'); M.add(G.cyl, .7, 1.4, 3.85, .3, .05, .3, Math.PI / 2.4, 0, 0, '#262a33');
        for(const s of [-1, 1]) for(const z of [3, -3]) wheel(M, s * 1.3, .5, z, .5, .34);
        for(const s of [-1, 1]) Lg.b(s * .9, .8, 4.52, .4, .2, .04, '#fff6c8');
        break;
      }
      case 'amb': case 'fire': {
        const amb = id === 'amb', c = amb ? '#ffffff' : '#e8304f', L = amb ? 5 : 7;
        M.b(0, .62, 0, 2.2 + (amb ? 0 : .2), .6, L, c);
        M.b(0, 1.45, L / 2 - 1.1, 2.1, 1.0, 1.4, c); M.b(0, 1.6, L / 2 - .38, 1.9, .55, .06, '#cfe9ff');
        M.b(0, 1.0, L / 2 - 1.2, 2.0, .08, 1.6, '#4a4f5c');
        for(const s of [-1, 1]) M.b(s * 1.07, 1.55, L / 2 - 1.1, .05, .5, 1, '#cfe9ff');
        if(amb){ M.b(0, 1.5, -.9, 2.2, 1.3, 2.8, c); for(const s of [-1, 1]){ M.b(s * 1.11, 1.5, -.9, .02, .3, .3, '#e8304f', Math.PI / 4); M.add(G.sph, s * 1.1, 1.66, -.9 + .1, .03, .12, .12, 0, 0, 0, '#e8304f'); M.add(G.sph, s * 1.1, 1.66, -.9 - .1, .03, .12, .12, 0, 0, 0, '#e8304f'); } M.b(0, 1.06, -.6, .8, .12, 1.6, '#cfe9ff'); }
        else { M.b(0, 1.0, -1.2, 2.4, .3, 4.4, '#c22a40'); M.b(0, 1.35, -1.3, .9, .12, 4.4, '#c8ccd4'); for(let z = -3.2; z < .6; z += .5) M.b(0, 1.42, z, .9, .04, .06, '#9aa0aa'); M.add(G.cyl, .9, 1.4, -3, .4, .5, .4, 0, 0, Math.PI / 2, '#ffd23f'); }
        for(const sd of VEH[amb ? 2 : 3].seats) M.b(sd[0], .95, sd[2] - .05, .65, .3, .5, '#3b3f4a');
        for(const s of [-1, 1]) for(const z of amb ? [1.6, -1.6] : [2.4, -1, -2.6]) wheel(M, s * 1.06, .42, z, .42, .3);
        Lg.b(0, 2.0, L / 2 - 1.1, 1.2, .16, .3, amb ? '#ff3040' : '#ff3040');
        for(const s of [-1, 1]) Lg.b(s * .7, .72, L / 2 + .02, .34, .16, .03, '#fff6c8');
        break;
      }
      case 'bike': {
        wheel(M, 0, .34, .62, .34, .06); wheel(M, 0, .34, -.62, .34, .06);
        M.b(0, .55, 0, .06, .06, 1.2, '#2fb7a6', .3); M.b(0, .5, -.25, .06, .5, .06, '#2fb7a6', -.3);
        M.b(0, .78, -.35, .2, .06, .3, '#3b3f4a'); M.b(0, .8, .55, .06, .5, .06, '#2fb7a6'); M.b(0, 1.04, .55, .6, .05, .05, '#3b3f4a');
        Lg.b(0, .9, .62, .1, .08, .05, '#fff6c8');
        break;
      }
      case 'scooter': {
        wheel(M, 0, .1, .5, .1, .06); wheel(M, 0, .1, -.5, .1, .06);
        M.b(0, .16, 0, .2, .05, 1.0, '#ff8fb1'); M.b(0, .6, .52, .05, 1.0, .05, '#ff8fb1', -.12); M.b(0, 1.08, .58, .5, .05, .05, '#3b3f4a');
        Lg.b(0, .4, .6, .08, .06, .04, '#fff6c8');
        break;
      }
      case 'boat': {
        M.b(0, .2, -.2, 2, .6, 3.6, '#ffffff'); M.add(G.cone, 0, .2, 1.9, 1.0, 1.0, .3, Math.PI / 2, 0, 0, '#ffffff');
        M.b(0, .5, -.2, 2.04, .1, 3.64, '#2fb7a6');
        M.b(0, .06, -.2, 1.7, .1, 3.2, '#8a5a2b');
        M.b(0, .95, 1.15, 1.6, .6, .06, '#cfe9ff');
        for(const sd of VEH[7].seats) M.b(sd[0], .32, sd[2] - .05, .6, .25, .5, '#3a8fd0');
        Lg.b(0, .62, 2.1, .2, .12, .06, '#fff6c8');
        break;
      }
      case 'plane': {
        const c = '#ffffff', a = '#3a8fd0';
        M.add(G.cyl, 0, 1.2, 0, .9, 7.2, .9, Math.PI / 2, 0, 0, c); M.add(G.cone, 0, 1.2, 4.2, .9, 1.2, .9, Math.PI / 2, 0, 0, a);
        M.b(0, 1.0, .3, 9, .14, 1.4, a); M.b(0, 1.5, -3.2, 3, .1, .9, a); M.b(0, 2.2, -3.3, .1, 1.4, .9, a);
        M.b(0, 1.85, 0, 1.4, .06, 4.8, '#cfe9ff');           // glass top (you see the seats)
        M.b(0, .62, -.2, 1.3, .1, 4.4, '#4a4f5c');
        for(const sd of VEH[8].seats) M.b(0, .92, sd[2] - .05, .6, .26, .5, '#3b3f4a');
        M.b(0, 1.2, 4.85, .1, 1.6, .12, '#3b3f4a');
        wheel(M, .9, .3, .5, .3, .2); wheel(M, -.9, .3, .5, .3, .2); wheel(M, 0, .25, 3.5, .25, .16);
        M.b(.9, .6, .5, .08, .5, .08, '#9aa0aa'); M.b(-.9, .6, .5, .08, .5, .08, '#9aa0aa');
        Lg.b(4.4, 1.0, .3, .2, .14, .3, '#fff6c8'); Lg.b(-4.4, 1.0, .3, .2, .14, .3, '#fff6c8');
        break;
      }
    }
    return { g:M.geometry(), l:Lg.empty ? null : Lg.geometry() };
  }
  const cache = new Map();
  function build(k){
    const id = VEH[k].id; if(!cache.has(id)) cache.set(id, geoFor(id));
    const q = cache.get(id), grp = new THREE.Group();
    const body = new THREE.Mesh(q.g, MAT); body.castShadow = true; grp.add(body);
    let lights = null;
    if(q.l){ lights = new THREE.Mesh(q.l, lightMat.clone()); grp.add(lights); }
    let prop = null;
    if(id === 'plane'){ prop = new THREE.Mesh(new THREE.BoxGeometry(2.2, .16, .05), new THREE.MeshLambertMaterial({ color:0x3b3f4a })); prop.position.set(0, 1.2, 4.95); grp.add(prop); }
    grp.userData = { k, body, lights, prop };
    return grp;
  }
  /* lights: siren flashing (one colour per vehicle) or headlights at night */
  function setLights(grp, siren, night, t){
    const u = grp.userData, V = VEH[u.k]; if(!u.lights) return;
    const m = u.lights.material;
    if(siren && V.siren){ const on = Math.sin(t * 14) > 0; m.emissive.setHex(on ? V.siren : 0x222222); m.emissiveIntensity = on ? 1.2 : .3; }
    else { m.emissive.setHex(0xfff2c0); m.emissiveIntensity = night ? 1.3 : .12; }
  }
  return { VEH, VID, build, setLights };
}
