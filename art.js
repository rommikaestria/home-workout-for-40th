// The first pose is also rendered at build time. Reuse SVG nodes during playback.
function picture() {
  const parts=[], stack=[];
  let transform='';
  return {
    parts,
    save(){ stack.push(transform); },
    restore(){ transform=stack.pop(); },
    translate(x,y){transform+=' translate('+x+' '+y+')';},
    rotate(r){transform+=' rotate('+(r*180/Math.PI)+')';},
    scale(x,y){transform+=' scale('+x+' '+y+')';},
    add(tag,attrs){
      if(transform) attrs.transform=transform;
      parts.push({tag,attrs});
    }
  };
}
function paint(parts) {
  const root=document.getElementById('exercise-art');
  parts.forEach(({tag,attrs},i)=>{
    let el=root.children[i];
    if(!el || el.localName!==tag){
      const fresh=document.createElementNS('http://www.w3.org/2000/svg',tag);
      if(el) el.replaceWith(fresh); else root.appendChild(fresh);
      el=fresh;
    }
    for(const key of el.getAttributeNames()) if(!(key in attrs)) el.removeAttribute(key);
    for(const key in attrs) if(el.getAttribute(key)!==String(attrs[key])) el.setAttribute(key,attrs[key]);
  });
  while(root.children.length>parts.length) root.lastElementChild.remove();
}
function shape(c,d,fill){c.add('path',{d,fill});}
function trace(c,d,stroke,width){c.add('path',{d,stroke,fill:'none','stroke-width':width,'stroke-linecap':'round','stroke-linejoin':'round'});}
function oval(c,cx,cy,rx,ry,fill){c.add('ellipse',{cx,cy,rx,ry,fill});}
function rounded(c,x,y,width,height,rx,fill){c.add('rect',{x,y,width,height,rx,fill});}

const colors = {
  ink: '#182a3f',
  hair: '#243448',
  near: '#263d59',
  far: '#64778c',
  shirt: '#df8049',
  shirtLight: '#f5a36d',
  shirtShade: '#bf6038',
  skin: '#be7652',
  lightSkin: '#e3a17b',
  skinShade: '#a75e44',
  guide: '#6544b6'
};

// Positive stride raises the right knee. Rotate each segment about its joint.
function marchPose(stride) {
  const joint=(x,y,length,angle)=>[x+length*Math.sin(angle),y+length*Math.cos(angle)];
  const arm=(side)=>{
    const swing=side*stride;
    const elbow=joint(127+side*4,60,23,-.26+.59*swing);
    return [...elbow,...joint(...elbow,20,.74+.88*swing)];
  };
  const leg=(side)=>{
    const lift=Math.max(0,-side*stride);
    const knee=joint(124+side*3,96,22,.09+1.26*lift);
    return [...knee,...joint(...knee,23.25,-.09-.36*lift)];
  };
  return [132,34,127,55,124,98,...arm(-1),...arm(1),...leg(-1),...leg(1)];
}

const demos = {
  march: {
    labels: ['Kedua kaki menapak', 'Angkat lutut kanan', 'Kedua kaki menapak', 'Angkat lutut kiri'],
    poses: [0,1,0,-1],
    travel: 520,
    arrows: ['', 'M165 126q9-14 3-29', '', 'M165 126q9-14 3-29']
  },
  wall: {
    labels: ['Lengan lurus, telapak menempel', 'Tekuk siku, dekati dinding', 'Dorong kembali'],
    poses: [
      [145,39,137,61,114,100, 163,66,197,67,169,61,197,62, 103,121,93,141,112,121,103,141],
      [177,54,167,73,131,105, 157,97,197,67,164,89,197,62, 111,123,93,141,122,124,103,141],
      [145,39,137,61,114,100, 163,66,197,67,169,61,197,62, 103,121,93,141,112,121,103,141]
    ],
    arrows: ['', 'M148 22q18 2 29 12', 'M177 34q-10-10-29-12']
  },
  chair: {
    labels: ['Duduk, telapak kaki menapak', 'Condongkan badan ke depan', 'Berdiri tegak', 'Duduk kembali perlahan'],
    poses: [
      [111,57,104,79,101,113, 125,90,151,84,124,83,147,78, 137,112,138,141,145,111,149,141],
      [137,62,126,82,104,112, 147,92,169,88,143,86,164,80, 140,112,138,141,147,111,149,141],
      [146,33,140,53,139,96, 147,79,145,106,151,76,153,103, 137,119,138,141,149,119,149,141],
      [111,57,104,79,101,113, 125,90,151,84,124,83,147,78, 137,112,138,141,145,111,149,141]
    ],
    arrows: ['', 'M110 29q20-1 36 10', 'M174 91Q177 65 166 43', 'M79 55q-14 24-8 46']
  },
  calf: {
    labels: ['Telapak kaki menapak', 'Angkat tumit, ujung kaki tetap menapak', 'Turunkan tumit perlahan'],
    poses: [
      [104,36,101,57,99,99, 128,72,164,68,133,67,171,68, 96,120,94,141,105,120,104,141],
      [110,20,107,41,104,83, 134,57,164,68,138,53,171,68, 103,104,102,125,112,104,112,125],
      [104,36,101,57,99,99, 128,72,164,68,133,67,171,68, 96,120,94,141,105,120,104,141]
    ],
    arrows: ['', 'M73 139v-24', 'M73 115v24']
  },
  shoulder: {
    labels: ['Rilekskan bahu', 'Angkat bahu', 'Putar bahu ke belakang', 'Turunkan bahu',
      'Angkat bahu dari belakang', 'Putar bahu ke depan', 'Turunkan bahu'],
    offsets: [[0,0], [0,-9], [-8,-5], [0,0], [-8,-5], [4,-9], [0,0]],
    arrows: ['', 'M175 72q8-14-2-22', 'M175 72q8-14-2-22', 'M175 72q8-14-2-22',
      'M173 50q10 8 2 22', 'M173 50q10 8 2 22', 'M173 50q10 8 2 22']
  },
  breathe: {
    labels: ['Tarik napas perlahan', 'Hembuskan napas perlahan'],
    poses: [
      [116,54,109,75,101,112, 120,101,136,99,125,96,139,96, 142,111,140,141,151,109,150,141],
      [116,54,109,75,101,112, 120,101,136,99,125,96,139,96, 142,111,140,141,151,109,150,141]
    ],
    travel: 1550
  }
};

const shoulderPose = ([dx, dy]) => [
  133,34,124 + dx,55 + dy,123,98,
  119 + dx,80 + dy,122 + dx,104 + dy,130 + dx,80 + dy,133 + dx,103 + dy,
  115,120,112,141,128,120,129,141
];
demos.shoulder.poses = demos.shoulder.offsets.map(shoulderPose);

function drawSupport(c, key) {
  if (key === 'wall') {
    rounded(c, 199, 17, 29, 130, 4, '#dce6f9');
    trace(c, 'M199 18v129', '#526a99', 3);
    trace(c, 'M206 45h22m-22 26h22m-22 26h22m-22 26h22', '#a7badf', 1.4);
  }
  if (key === 'chair' || key === 'breathe') {
    trace(c, 'M72 61l8 55-4 30m4-5h43m-34-24-3 29m35-30 4 30m6-30 4 30', '#6d83ad', 3.5);
    trace(c, 'M72 61h11l9 53', '#50658d', 4);
    rounded(c, 77, 112, 62, 8, 3, '#526b98');
  }
  if (key === 'calf') {
    trace(c, 'M166 68l-8 45-3 33m17-78-5 45m-5 28h53m-8-28 7 33m3-33 7 33', '#6d83ad', 3.5);
    trace(c, 'M164 68h11', '#50658d', 5);
    rounded(c, 156, 109, 66, 8, 3, '#526b98');
  }
}

// Draw an articulated, flat-vector adult male instructor. The original keyframes
// control joints; filled tapered silhouettes keep limbs readable through movement.
function limb(c, x1, y1, x2, y2, w1, w2, color) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  if (length < .01) return;
  c.save();
  c.translate(x1, y1);
  c.rotate(Math.atan2(y2 - y1, x2 - x1));
  shape(c, `M0 ${-w1/2} Q${length*.53} ${-w1*.48} ${length} ${-w2/2} Q${length+w2*.26} 0 ${length} ${w2/2} Q${length*.53} ${w1*.48} 0 ${w1/2} Q${-w1*.26} 0 0 ${-w1/2}Z`, color);
  c.restore();
}

function hand(c, x, y, ex, ey, far, wall) {
  c.save();
  c.translate(x, y);
  c.rotate(wall ? -Math.PI/2 : Math.atan2(y-ey, x-ex));
  shape(c, 'M-3.1-3.3Q.7-4.1 3.8-2.5L6.2-.8Q7.5 1 5.1 3L1.5 3.8-3.5 2.4Z', far ? '#bb7958' : colors.lightSkin);
  trace(c, 'M2.8-1.3L4.7-.8', far ? '#98634e' : colors.skinShade, .45);
  c.restore();
}

function sneaker(c, x, y, toeX, toeY, far) {
  const angle = Math.atan2(toeY-y, toeX-x);
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  const length = Math.min(18, Math.max(13, Math.hypot(toeX-x,toeY-y)));
  shape(c, `M-5-3Q-2-7 2-5L${length*.57} -2Q${length} -2 ${length} 2.5L${length} 4L-5 4Z`, far ? '#d0dce4' : '#fcfaf8');
  shape(c, `M-5 3L${length} 3Q${length+1} 4 ${length} 5L-5 5Z`, far ? '#738da2' : '#304b62');
  trace(c, `M3-3L6-2 M6-2L9-1`, '#8da4b6', .9);
  c.restore();
}

function drawFigure(c, key, pose, lift, active) {
  const [hx, hy, sx, sy, px, py, ex1, ey1, wx1, wy1, ex2, ey2, wx2, wy2,
    kx1, ky1, ax1, ay1, kx2, ky2, ax2, ay2] = pose;
  const lean = Math.atan2(sx-px, py-sy);
  const shoulderWidth = 12;
  const leg = (kx, ky, ax, ay, near) => {
    const side = near ? -1 : 1;
    const hipX = px + side*3;
    const base = near ? colors.near : colors.far;
    limb(c, hipX,py-2,kx,ky,16,11.5,base);
    oval(c,kx,ky,5.8,5.8,base);
    limb(c,kx,ky,ax,ay,11.5,7.5,base);
    // A seam and cuff visually separate the thigh, shin and shoe.
    if (near) trace(c,`M${hipX-2} ${py+4}L${kx-2} ${ky-1}L${ax-1.5} ${ay-4}`,'#49617a',.9);
    oval(c,ax,ay-1,3.8,2.5,near ? '#20354c' : '#4c6278');
    if (key === 'calf') {
      sneaker(c,ax-2,ay+1,ax+10-5*lift,144,!near);
    } else sneaker(c,ax,ay,ax+12,ay+2,!near);
  };
  const arm = (ex,ey,wx,wy,near) => {
    const side = near ? -1 : 1;
    const ox = sx + side*4;
    const oy = sy+5;
    const fill = near ? colors.lightSkin : colors.skin;
    limb(c,ox,oy,ex,ey,10,7,fill);
    oval(c,ex,ey,3.6,3.6,fill);
    limb(c,ex,ey,wx,wy,7.1,4.9,fill);
    const sleeveX = ox+(ex-ox)*.46, sleeveY = oy+(ey-oy)*.46;
    limb(c,ox,oy,sleeveX,sleeveY,13,11,near ? colors.shirtLight : colors.shirtShade);
    hand(c,wx,wy,ex,ey,!near,key==='wall');
  };
  leg(kx2,ky2,ax2,ay2,false);
  arm(ex2,ey2,wx2,wy2,false);
  leg(kx1,ky1,ax1,ay1,true);
  // Broad shoulders, fitted crew-neck shirt and naturally tapered waist.
  c.save();
  c.translate(sx,sy);
  c.rotate(lean);
  const torsoHeight = Math.hypot(px-sx,py-sy);
  const top = -2, bottom = torsoHeight;
  shape(c,`M${-shoulderWidth} 4 Q${-shoulderWidth-1} -2 -7 -5L7 -5Q${shoulderWidth+1} -2 ${shoulderWidth} 4L${10} ${bottom-3}Q0 ${bottom+3} ${-10} ${bottom-3}Z`,colors.shirt);
  shape(c,`M${-shoulderWidth} 4Q-6 -1 -3 1L-5 ${bottom-4}L${-10} ${bottom-3}Z`,colors.shirtLight);
  shape(c,`M${shoulderWidth} 4L${10} ${bottom-3}Q4 ${bottom} 0 ${bottom-1}L5 4Z`,colors.shirtShade);
  trace(c,`M-7 -3Q0 5 7 -3`,'#983f2a',1.5);
  trace(c,`M-8 ${bottom-5}Q0 ${bottom-2} 8 ${bottom-5}`,'#b65d37',.8);
  c.restore();
  // Short neck, squared jaw, dark cropped hair, and restrained facial detail.
  limb(c,hx-3,hy+8,sx,sy-1,9,8,colors.skin);
  arm(ex1,ey1,wx1,wy1,true);
  c.save(); c.translate(hx,hy); c.rotate(lean*.35);
    shape(c,'M-8-8Q-2-15 7-11L10-5 10-1 13 2 10 4 10 8 5 12-2 11Q-10 6-10-1Z',colors.lightSkin);
    oval(c,-5,1,2.6,3.8,colors.skin);
    trace(c,'M-5 2Q-7-1-4-1',colors.skinShade,.65);
    shape(c,'M-11 3L-12-3Q-12-13-5-15Q5-17 10-10L10-6Q3-6 1-9L-3-5-5-2-5 3-8 5Z',colors.hair);
    trace(c,'M5-2L9-1',colors.hair,1);
    oval(c,7.2,1,.95,1.1,colors.ink);
    trace(c,'M7 7L10 6.6M-1 10Q3 12 6 10',colors.skinShade,.8);
  c.restore();
  if(key==='wall') trace(c,'M197 60v10',colors.skin,3.8);
}

function exerciseParts(key, index = 0, next = index, progress = 0) {
  const c = picture();
  rounded(c, 28, 4, 204, 152, 16, '#f7f9fd');
  oval(c, 130, 147, 91, 5, '#e0e7ef');
  trace(c, 'M32 149h196', '#b7c5d9', 1.2);
  if (key === 'rest') {
    trace(c, 'M133 127c-10-27-26-37-48-43 1 23 16 45 48 47 30-1 46-23 50-47-23 4-41 18-50 43zM113 100c0-19 8-33 20-42 13 11 20 23 20 42', '#3d796a', 3);
    trace(c, 'M73 69h12m-6-6v12m99-5h12m-6-6v12', '#7da99b', 2);
    return c.parts;
  }

  const { poses, arrows } = demos[key];
  const pose = key === 'march'
    ? marchPose(poses[index] + (poses[next] - poses[index]) * progress)
    : poses[index].map((value, i) => value + (poses[next][i] - value) * progress);
  const active = progress > 0 ? next : index;
  const lift = (141 - pose[17]) / 16;
  drawSupport(c, key);
  drawFigure(c, key, pose, lift, active);
  if (arrows?.[active]) {
    trace(c, arrows[active], colors.guide, 2.7);
    const end = {
      march: [[0,0,0],[168,97,-1.95],[0,0,0],[168,97,-1.95]],
      wall: [[0,0,0],[177,34,.7],[148,22,-3]],
      chair: [[0,0,0],[146,39,.65],[166,43,-1.9],[71,101,1.33]],
      calf: [[0,0,0],[73,115,-Math.PI / 2],[73,139,Math.PI / 2]],
      shoulder: [[0,0,0],[173,50,-2.29],[173,50,-2.29],[173,50,-2.29],
        [175,72,2.12],[175,72,2.12],[175,72,2.12]]
    }[key][active];
    const [x, y, angle] = end;
    const wing = side => `${x - 7 * Math.cos(angle + side * .6)} ${y - 7 * Math.sin(angle + side * .6)}`;
    trace(c, `M${wing(-1)}L${x} ${y}L${wing(1)}`, colors.guide, 2.7);
  }
  if (key === 'breathe') {
    const size = 9 + 13 * (1 - (index + (next - index) * progress));
    c.add('circle',{cx:185,cy:66,r:size,fill:'#d9c9fa',stroke:colors.guide,'stroke-width':2.3});
  }
  return c.parts;
}
function drawExercise(...args) { paint(exerciseParts(...args)); }
