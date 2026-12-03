/* «بلدة بوبو» vehicles: our own low-poly designs, each one merged mesh + one small light mesh (siren / headlights).
   Local axes: the vehicle faces +z; seat 0 is the driver. Seat positions are where the sitting character's feet-root goes.
   paint:1 = one body colour the player picks from VCOLS (service vehicles keep their own colours). New ones are appended. */
export function makeVehicles(THREE, C){
  const { Merge, G } = C;
  const MAT = C.MAT;
  const VCOLS = ['#e8304f', '#ff8a3d', '#ffd23f', '#5ed66a', '#2fb7a6', '#3a8fd0', '#2b3f8f', '#7d5cff', '#ff8fb1', '#ffffff', '#c8ccd4', '#3b3f4a'];
  const VEH = [
    { id:'car',     e:'🚗', n:['سيارة العيلة', 'Family car', 'Aile arabası'], len:3.9, wid:1.9, sp:15, acc:9, turn:2.1, land:1, paint:1, dc:5,
      seats:[[.42, .32, .3], [-.42, .32, .3], [.42, .32, -.75], [-.42, .32, -.75]] },
    { id:'bus',     e:'🚌', n:['باص', 'Bus', 'Otobüs'], len:9, wid:2.7, sp:11, acc:6, turn:1.4, land:1, paint:1, dc:2,
      seats:[[.7, .72, 3.3], [-.7, .72, 2], [.7, .72, 1], [-.7, .72, 1], [.7, .72, -.2], [-.7, .72, -.2], [.7, .72, -1.4], [-.7, .72, -1.4], [.7, .72, -2.6], [-.7, .72, -2.6]] },
    { id:'amb',     e:'🚑', n:['إسعاف', 'Ambulance', 'Ambulans'], len:5, wid:2.2, sp:15, acc:8, turn:1.9, land:1, siren:0xff3040,
      seats:[[.5, .5, 1.2], [-.5, .5, 1.2], [.5, .5, -.6], [-.5, .5, -.6]] },
    { id:'fire',    e:'🚒', n:['سيارة إطفاء', 'Fire truck', 'İtfaiye aracı'], len:7, wid:2.4, sp:12, acc:6, turn:1.6, land:1, siren:0xff3040,
      seats:[[.55, .62, 2.3], [-.55, .62, 2.3], [.55, .62, 1.3], [-.55, .62, 1.3]] },
    { id:'police',  e:'🚓', n:['سيارة شرطة', 'Police car', 'Polis arabası'], len:4.1, wid:1.95, sp:16, acc:10, turn:2.1, land:1, siren:0x3a7dff,
      seats:[[.42, .32, .3], [-.42, .32, .3], [.42, .32, -.75], [-.42, .32, -.75]] },
    { id:'bike',    e:'🚲', n:['بسكليت', 'Bike', 'Bisiklet'], len:1.8, wid:.6, sp:9, acc:7, turn:2.8, land:1, paint:1, dc:4, seats:[[0, .5, -.15]] },
    { id:'scooter', e:'🛴', n:['سكوتر', 'Scooter', 'Scooter'], len:1.3, wid:.5, sp:7.5, acc:7, turn:3, land:1, stand:1, paint:1, dc:8, seats:[[0, .14, -.05]] },
    { id:'boat',    e:'🚤', n:['قارب', 'Boat', 'Tekne'], len:4.4, wid:2, sp:10, acc:5, turn:1.6, water:1, paint:1, dc:4,
      seats:[[.45, .2, .4], [-.45, .2, .4], [.45, .2, -.9], [-.45, .2, -.9]] },
    { id:'plane',   e:'🛩️', n:['طيّارة صغيرة', 'Small plane', 'Küçük uçak'], len:7.5, wid:2, sp:14, acc:5, turn:1.3, air:1, paint:1, dc:5,
      seats:[[0, .75, 1.4], [0, .75, .3], [0, .75, -.8], [0, .75, -1.9]] },
    { id:'sports',  e:'🏎️', n:['سيارة سبور', 'Sports car', 'Spor araba'], len:4.2, wid:1.95, sp:21, acc:13, turn:2.3, land:1, paint:1, dc:0,
      seats:[[.42, .12, -.2], [-.42, .12, -.2]] },
    { id:'suv',     e:'🚙', n:['جيب كبير', 'SUV', 'Arazi aracı'], len:4.6, wid:2.1, sp:15, acc:9, turn:1.9, land:1, paint:1, dc:3,
      seats:[[.45, .52, .5], [-.45, .52, .5], [.45, .52, -.65], [-.45, .52, -.65]] },
    { id:'pickup',  e:'🛻', n:['بيك أب', 'Pickup', 'Kamyonet'], len:5.2, wid:2.1, sp:14, acc:8, turn:1.8, land:1, paint:1, dc:1,
      seats:[[.45, .52, .95], [-.45, .52, .95], [.5, .72, -1.1], [-.5, .72, -1.1]] },
    { id:'van',     e:'🚐', n:['فان صغير', 'Mini van', 'Minibüs'], len:4.9, wid:2.0, sp:13, acc:7, turn:1.8, land:1, paint:1, dc:9,
      seats:[[.45, .5, 1.2], [-.45, .5, 1.2], [.45, .5, .1], [-.45, .5, .1], [.45, .5, -1.0], [-.45, .5, -1.0]] },
    { id:'taxi',    e:'🚕', n:['تاكسي', 'Taxi', 'Taksi'], len:4.1, wid:1.95, sp:16, acc:10, turn:2.1, land:1,
      seats:[[.42, .32, .3], [-.42, .32, .3], [.42, .32, -.75], [-.42, .32, -.75]] },
    { id:'golf',    e:'🛺', n:['عربة غولف', 'Golf cart', 'Golf arabası'], len:2.6, wid:1.3, sp:8, acc:6, turn:2.4, land:1, paint:1, dc:9,
      seats:[[.3, .22, .15], [-.3, .22, .15], [.3, .22, -.85], [-.3, .22, -.85]] },
    { id:'moto',    e:'🏍️', n:['موتور', 'Motorbike', 'Motosiklet'], len:2.1, wid:.7, sp:17, acc:11, turn:2.6, land:1, paint:1, dc:11,
      seats:[[0, .3, -.15], [0, .38, -.65]] }
  ];
  const VID = VEH.map(v => v.id);
  const lightMat = new THREE.MeshLambertMaterial({ color:0xffffff, emissive:0xffffff, emissiveIntensity:.15 });
  const wheel = (M, x, y, z, r, w) => { M.add(G.cyl, x, y, z, r, w, r, 0, 0, Math.PI / 2, '#262a33'); M.add(G.cyl6, x + Math.sign(x || 1) * (w / 2 + .005), y, z, r * .55, .02, r * .55, 0, 0, Math.PI / 2, '#c8ccd4'); };
  function openCabin(M, x0, x1, z0, z1, y0, y1, col){
    for(const x of [x0, x1]) for(const z of [z0, z1]) M.b(x, (y0 + y1) / 2, z, .1, y1 - y0, .1, col);
    M.b((x0 + x1) / 2, y1, (z0 + z1) / 2, x1 - x0 + .2, .08, z1 - z0 + .2, col);
  }
  const GLASS = '#bfe3f5', DARK = '#3b3f4a', TRIM = '#262a33';
  function seatsOf(M, id, y, col = DARK, w = .6, d = .5){ for(const sd of VEH[VID.indexOf(id)].seats) M.b(sd[0], y, sd[2] - .05, w, .26, d, col); }
  function geoFor(id, c){
    const M = new Merge(), Lg = new Merge();
    const dk = '#' + new THREE.Color(c).multiplyScalar(.82).getHexString();
    switch(id){
      case 'car': case 'police': case 'taxi': {
        const body = id === 'police' ? '#2b3f8f' : id === 'taxi' ? '#ffc23d' : c, top = id === 'police' ? '#ffffff' : id === 'taxi' ? '#ffc23d' : c;
        M.b(0, .55, 0, 1.9, .55, 3.9, body); M.b(0, .85, 1.45, 1.8, .1, .9, top);
        M.b(0, .5, 1.96, 1.6, .2, .05, '#cfd6e0'); M.b(0, .5, -1.96, 1.6, .2, .05, '#cfd6e0');
        if(id === 'police') for(const s of [-1, 1]) M.b(s * .96, .6, -.1, .02, .4, 1.6, '#ffffff');
        if(id === 'taxi') for(const s of [-1, 1]) for(let i = 0; i < 6; i++) M.b(s * .955, .62, -1.2 + i * .44, .02, .1, .22, i % 2 ? '#ffc23d' : '#262a33');
        M.b(0, .36, -.25, 1.7, .1, 2.2, '#4a4f5c');
        M.b(0, .62, -1.2, 1.6, .18, .5, DARK); M.b(0, .62, .02, 1.6, .18, .5, DARK);
        openCabin(M, -.85, .85, -1.55, .55, .85, 1.75, top === '#ffffff' ? '#e9eef6' : top);
        M.b(0, 1.3, .56, 1.6, .8, .04, GLASS, -.35);
        M.add(G.cyl, .42, 1.0, .85, .2, .04, .2, Math.PI / 2.6, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [1.25, -1.25]) wheel(M, s * .92, .36, z, .36, .26);
        for(const s of [-1, 1]) Lg.b(s * .6, .6, 1.97, .3, .14, .03, '#fff6c8');
        for(const s of [-1, 1]) M.b(s * .65, .6, -1.97, .3, .12, .03, '#e8304f');
        if(id === 'police'){ Lg.b(0, 1.83, -.5, .9, .14, .24, '#3a7dff'); }
        if(id === 'taxi'){ Lg.b(0, 1.92, -.5, .7, .22, .3, '#fff6c8'); M.b(0, 1.8, -.5, .74, .04, .34, TRIM); }
        break;
      }
      case 'sports': {
        M.b(0, .4, 0, 1.95, .4, 4.2, c); M.b(0, .62, 1.3, 1.85, .1, 1.5, c, -.08); M.b(0, .62, -1.5, 1.85, .14, 1.1, c);
        M.b(0, .26, -.2, 1.7, .1, 2.2, '#4a4f5c');
        for(const s of [-1, 1]) M.b(s * .42, .38, -.3, .6, .22, .55, DARK);
        M.b(0, .92, .45, 1.7, .55, .04, GLASS, -.75); for(const s of [-1, 1]) M.b(s * .86, .86, .35, .06, .5, .06, dk, -.75);
        M.b(0, 1.0, -2.0, 1.7, .06, .36, dk); for(const s of [-1, 1]) M.b(s * .6, .84, -2.0, .08, .3, .2, dk);
        for(const s of [-1, 1]) M.b(s * .99, .4, .3, .03, .14, 1.4, TRIM);
        M.add(G.cyl, .42, .72, .5, .18, .04, .18, Math.PI / 2.4, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [1.35, -1.35]) wheel(M, s * .93, .34, z, .34, .3);
        for(const s of [-1, 1]) Lg.b(s * .62, .5, 2.11, .4, .1, .03, '#fff6c8');
        for(const s of [-1, 1]) M.b(s * .62, .52, -2.11, .45, .08, .03, '#e8304f');
        break;
      }
      case 'suv': {
        M.b(0, .8, 0, 2.1, .8, 4.6, c); M.b(0, 1.24, 1.75, 2.0, .1, 1.0, c);
        M.b(0, .62, -.3, 1.9, .1, 2.8, '#4a4f5c');
        seatsOf(M, 'suv', .76);
        openCabin(M, -.95, .95, -2.15, .85, 1.2, 2.25, c);
        M.b(0, 1.72, .86, 1.8, .95, .04, GLASS, -.25);
        M.b(0, .62, 2.32, 1.9, .3, .06, '#c8ccd4'); M.b(0, .62, -2.32, 1.9, .3, .06, '#c8ccd4');
        M.b(0, 2.34, -.6, 1.6, .06, 2.4, TRIM);
        M.add(G.cyl, .45, 1.35, 1.15, .2, .04, .2, Math.PI / 2.6, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [1.5, -1.5]) wheel(M, s * 1.0, .45, z, .45, .32);
        for(const s of [-1, 1]) Lg.b(s * .65, 1.0, 2.31, .34, .16, .03, '#fff6c8');
        for(const s of [-1, 1]) M.b(s * .8, 1.0, -2.31, .2, .3, .03, '#e8304f');
        break;
      }
      case 'pickup': {
        M.b(0, .72, .2, 2.1, .6, 5.2, c); M.b(0, 1.1, 1.9, 2.0, .1, 1.3, c);
        M.b(0, .55, .6, 1.9, .1, 1.6, '#4a4f5c'); seatsOf(M, 'pickup', .7);
        openCabin(M, -.95, .95, .1, 1.25, 1.05, 2.0, c); M.b(0, 1.5, 1.26, 1.8, .9, .04, GLASS, -.25);
        M.b(0, 1.5, .08, 1.9, .9, .06, c);                                 // cab back wall
        M.b(0, .98, -1.4, 1.9, .08, 2.2, '#5a5f6c');                       // bed floor
        for(const s of [-1, 1]) M.b(s * 1.02, 1.2, -1.4, .08, .4, 2.3, c); M.b(0, 1.2, -2.52, 2.1, .4, .08, c);
        M.add(G.cyl, .45, 1.2, 1.5, .2, .04, .2, Math.PI / 2.6, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [1.8, -1.6]) wheel(M, s * 1.0, .45, z, .45, .32);
        for(const s of [-1, 1]) Lg.b(s * .65, .85, 2.81, .34, .16, .03, '#fff6c8');
        for(const s of [-1, 1]) M.b(s * .85, 1.1, -2.57, .16, .24, .03, '#e8304f');
        break;
      }
      case 'van': {
        M.b(0, .75, -.15, 2.0, .7, 4.6, c); M.b(0, 1.0, 2.1, 1.9, .5, .4, c, -.3);
        M.b(0, .5, -.2, 1.85, .1, 4.0, '#4a4f5c'); seatsOf(M, 'van', .64);
        for(const x of [-.95, .95]) for(const z of [1.75, .65, -.45, -1.55, -2.4]) M.b(x, 1.75, z, .1, 1.3, .1, c);
        M.b(0, 2.42, -.3, 2.1, .1, 4.4, c); M.b(0, 1.75, -2.43, 1.9, 1.3, .06, GLASS); M.b(0, 1.75, 1.85, 1.8, 1.2, .04, GLASS, -.3);
        M.b(0, 2.49, -.3, 1.4, .04, 3.4, '#ffffff');
        M.add(G.cyl, .45, 1.3, 1.55, .2, .04, .2, Math.PI / 2.4, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [1.55, -1.7]) wheel(M, s * .96, .4, z, .4, .3);
        for(const s of [-1, 1]) Lg.b(s * .62, .85, 2.31, .32, .15, .03, '#fff6c8');
        for(const s of [-1, 1]) M.b(s * .82, 1.0, -2.47, .18, .3, .03, '#e8304f');
        break;
      }
      case 'golf': {
        M.b(0, .38, 0, 1.3, .24, 2.6, c); M.b(0, .62, 1.05, 1.2, .3, .5, c);
        M.b(0, .36, -.35, 1.2, .1, 1.7, '#5a5f6c');
        seatsOf(M, 'golf', .45, '#f4f1ea', .5, .45); M.b(0, .75, -.2, 1.1, .4, .08, '#f4f1ea'); M.b(0, .75, -.6, 1.1, .4, .08, '#f4f1ea');
        for(const s of [-1, 1]){ M.b(s * .55, 1.35, .75, .05, 1.5, .05, '#f4f1ea'); M.b(s * .55, 1.35, -1.15, .05, 1.5, .05, '#f4f1ea'); }
        M.b(0, 2.12, -.2, 1.42, .06, 2.3, c); M.b(0, 1.55, .78, 1.1, .7, .03, GLASS, -.1);
        M.add(G.cyl, .3, .95, .55, .16, .03, .16, Math.PI / 2.4, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [.85, -.85]) wheel(M, s * .62, .24, z, .24, .2);
        for(const s of [-1, 1]) Lg.b(s * .38, .62, 1.31, .16, .1, .03, '#fff6c8');
        break;
      }
      case 'moto': {
        wheel(M, 0, .34, .72, .34, .14); wheel(M, 0, .34, -.72, .34, .14);
        M.b(0, .62, .05, .3, .3, 1.1, c); M.b(0, .82, .25, .36, .22, .55, c);          // tank
        M.b(0, .82, -.45, .3, .1, .8, DARK);                                         // seat
        M.b(0, .5, -.1, .26, .26, .6, '#9aa0aa'); M.add(G.cyl6, .14, .36, -.55, .05, .7, .05, Math.PI / 2, 0, 0, '#c8ccd4');
        M.b(0, .86, .74, .08, .7, .08, '#9aa0aa', .35); M.b(0, 1.18, .62, .7, .05, .05, TRIM);
        M.b(0, .48, .72, .14, .08, .5, c); M.b(0, .5, -.72, .14, .08, .5, c);
        Lg.b(0, 1.02, .82, .16, .12, .05, '#fff6c8'); M.b(0, .72, -.86, .16, .06, .03, '#e8304f');
        break;
      }
      case 'bus': {
        M.b(0, .5, 0, 2.7, .5, 9, c); M.b(0, .74, 0, 2.6, .06, 8.8, '#5a5f6c');
        for(const s of [-1, 1]) M.b(s * 1.32, 1.05, -.6, .06, .6, 7.6, c);
        M.b(0, 1.0, -4.46, 2.7, 1.0, .08, c); M.b(0, 2.25, -4.46, 2.7, 1.5, .08, GLASS);
        M.b(0, 1.2, 4.4, 2.7, .9, .2, c); M.b(0, 2.2, 4.4, 2.5, 1.1, .05, GLASS);
        for(const z of [-4.3, -2, 0, 2, 4.3]) for(const s of [-1, 1]) M.b(s * 1.3, 2.0, z, .12, 2.2, .12, c);
        M.b(0, 3.1, 0, 2.8, .14, 9, '#ffffff');
        for(const sd of VEH[1].seats.slice(1)) M.b(sd[0], .95, sd[2] - .05, .7, .3, .55, '#e8304f');
        M.b(.7, .95, 3.25, .6, .3, .55, DARK); M.add(G.cyl, .7, 1.4, 3.85, .3, .05, .3, Math.PI / 2.4, 0, 0, TRIM);
        for(const s of [-1, 1]) for(const z of [3, -3]) wheel(M, s * 1.3, .5, z, .5, .34);
        for(const s of [-1, 1]) Lg.b(s * .9, .8, 4.52, .4, .2, .04, '#fff6c8');
        break;
      }
      case 'amb': case 'fire': {
        const amb = id === 'amb', cc = amb ? '#ffffff' : '#e8304f', L = amb ? 5 : 7;
        M.b(0, .62, 0, 2.2 + (amb ? 0 : .2), .6, L, cc);
        M.b(0, 1.45, L / 2 - 1.1, 2.1, 1.0, 1.4, cc); M.b(0, 1.6, L / 2 - .38, 1.9, .55, .06, GLASS);
        M.b(0, 1.0, L / 2 - 1.2, 2.0, .08, 1.6, '#4a4f5c');
        for(const s of [-1, 1]) M.b(s * 1.07, 1.55, L / 2 - 1.1, .05, .5, 1, GLASS);
        if(amb){ M.b(0, 1.5, -.9, 2.2, 1.3, 2.8, cc); for(const s of [-1, 1]){ M.b(s * 1.11, 1.5, -.9, .02, .3, .3, '#e8304f', Math.PI / 4); M.add(G.sph, s * 1.1, 1.66, -.9 + .1, .03, .12, .12, 0, 0, 0, '#e8304f'); M.add(G.sph, s * 1.1, 1.66, -.9 - .1, .03, .12, .12, 0, 0, 0, '#e8304f'); } M.b(0, 1.06, -.6, .8, .12, 1.6, '#cfe9ff'); }
        else { M.b(0, 1.0, -1.2, 2.4, .3, 4.4, '#c22a40'); M.b(0, 1.35, -1.3, .9, .12, 4.4, '#c8ccd4'); for(let z = -3.2; z < .6; z += .5) M.b(0, 1.42, z, .9, .04, .06, '#9aa0aa'); M.add(G.cyl, .9, 1.4, -3, .4, .5, .4, 0, 0, Math.PI / 2, '#ffd23f'); }
        for(const sd of VEH[amb ? 2 : 3].seats) M.b(sd[0], .95, sd[2] - .05, .65, .3, .5, DARK);
        for(const s of [-1, 1]) for(const z of amb ? [1.6, -1.6] : [2.4, -1, -2.6]) wheel(M, s * 1.06, .42, z, .42, .3);
        Lg.b(0, 2.0, L / 2 - 1.1, 1.2, .16, .3, '#ff3040');
        for(const s of [-1, 1]) Lg.b(s * .7, .72, L / 2 + .02, .34, .16, .03, '#fff6c8');
        break;
      }
      case 'bike': {
        wheel(M, 0, .34, .62, .34, .06); wheel(M, 0, .34, -.62, .34, .06);
        M.b(0, .55, 0, .06, .06, 1.2, c, .3); M.b(0, .5, -.25, .06, .5, .06, c, -.3);
        M.b(0, .78, -.35, .2, .06, .3, DARK); M.b(0, .8, .55, .06, .5, .06, c); M.b(0, 1.04, .55, .6, .05, .05, DARK);
        Lg.b(0, .9, .62, .1, .08, .05, '#fff6c8');
        break;
      }
      case 'scooter': {
        wheel(M, 0, .1, .5, .1, .06); wheel(M, 0, .1, -.5, .1, .06);
        M.b(0, .16, 0, .2, .05, 1.0, c); M.b(0, .6, .52, .05, 1.0, .05, c, -.12); M.b(0, 1.08, .58, .5, .05, .05, DARK);
        Lg.b(0, .4, .6, .08, .06, .04, '#fff6c8');
        break;
      }
      case 'boat': {
        M.b(0, .2, -.2, 2, .6, 3.6, '#ffffff'); M.add(G.cone, 0, .2, 1.9, 1.0, 1.0, .3, Math.PI / 2, 0, 0, '#ffffff');
        M.b(0, .5, -.2, 2.04, .1, 3.64, c);
        M.b(0, .06, -.2, 1.7, .1, 3.2, '#8a5a2b');
        M.b(0, .95, 1.15, 1.6, .6, .06, GLASS);
        for(const sd of VEH[7].seats) M.b(sd[0], .32, sd[2] - .05, .6, .25, .5, dk);
        Lg.b(0, .62, 2.1, .2, .12, .06, '#fff6c8');
        break;
      }
      case 'plane': {
        const w = '#ffffff', a = c === '#ffffff' ? '#3a8fd0' : c;
        M.add(G.cyl, 0, 1.2, 0, .9, 7.2, .9, Math.PI / 2, 0, 0, w); M.add(G.cone, 0, 1.2, 4.2, .9, 1.2, .9, Math.PI / 2, 0, 0, a);
        M.b(0, 1.0, .3, 9, .14, 1.4, a); M.b(0, 1.5, -3.2, 3, .1, .9, a); M.b(0, 2.2, -3.3, .1, 1.4, .9, a);
        M.b(0, 1.85, 0, 1.4, .06, 4.8, GLASS);
        M.b(0, .62, -.2, 1.3, .1, 4.4, '#4a4f5c');
        for(const sd of VEH[8].seats) M.b(0, .92, sd[2] - .05, .6, .26, .5, DARK);
        M.b(0, 1.2, 4.85, .1, 1.6, .12, DARK);
        wheel(M, .9, .3, .5, .3, .2); wheel(M, -.9, .3, .5, .3, .2); wheel(M, 0, .25, 3.5, .25, .16);
        M.b(.9, .6, .5, .08, .5, .08, '#9aa0aa'); M.b(-.9, .6, .5, .08, .5, .08, '#9aa0aa');
        Lg.b(4.4, 1.0, .3, .2, .14, .3, '#fff6c8'); Lg.b(-4.4, 1.0, .3, .2, .14, .3, '#fff6c8');
        break;
      }
    }
    return { g:M.geometry(), l:Lg.empty ? null : Lg.geometry() };
  }
  const cache = new Map();
  const colOf = (k, ci) => { const V = VEH[k]; return V.paint ? VCOLS[ci != null && ci >= 0 && ci < VCOLS.length ? ci : V.dc] : '#ffffff'; };
  function build(k, ci){
    const id = VEH[k].id, c = colOf(k, ci), key = id + c; if(!cache.has(key)) cache.set(key, geoFor(id, c));
    const q = cache.get(key), grp = new THREE.Group();
    const body = new THREE.Mesh(q.g, MAT); body.castShadow = true; grp.add(body);
    let lights = null;
    if(q.l){ lights = new THREE.Mesh(q.l, lightMat.clone()); grp.add(lights); }
    let prop = null;
    if(id === 'plane'){ prop = new THREE.Mesh(new THREE.BoxGeometry(2.2, .16, .05), new THREE.MeshLambertMaterial({ color:0x3b3f4a })); prop.position.set(0, 1.2, 4.95); grp.add(prop); }
    grp.userData = { k, ci, body, lights, prop };
    return grp;
  }
  /* lights: siren flashing (one colour per vehicle) or headlights at night */
  function setLights(grp, siren, night, t){
    const u = grp.userData, V = VEH[u.k]; if(!u.lights) return;
    const m = u.lights.material;
    if(siren && V.siren){ const on = Math.sin(t * 14) > 0; m.emissive.setHex(on ? V.siren : 0x222222); m.emissiveIntensity = on ? 1.2 : .3; }
    else { m.emissive.setHex(0xfff2c0); m.emissiveIntensity = night ? 1.3 : .12; }
  }
  return { VEH, VID, VCOLS, build, setLights };
}
