/* Galileo STP — termografia simulata.
   Temperatura di un punto = fuori + (dentro - fuori) * k, dove k dipende dalla parte di casa.
   Valori illustrativi, non misure reali. */
(function () {
  'use strict';

  var canvas = document.getElementById('thermo');
  if (!canvas) return;
  var lab = canvas.closest('.lab');
  var view = canvas.parentElement;
  var $ = function (id) { return document.getElementById(id); };
  var REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- zone sulla foto (coordinate 1024x768): [punti, k oggi, k dopo, classe] ----------
     classe: 0 casa · 40 case vicine · 128 cielo · 255 terreno e piante */
  function R(x1, y1, x2, y2) { return [x1, y1, x2, y1, x2, y2, x1, y2]; }
  var ZONE = [
    [[730, 0, 1024, 0, 1024, 300, 960, 310, 900, 305, 850, 260, 832, 225, 862, 188, 810, 160, 760, 140, 733, 108], 0, 0, 255],
    [[603, 168, 640, 130, 668, 124, 692, 142, 720, 158, 700, 170], 0, 0, 255],
    [[0, 165, 28, 190, 47, 262, 97, 264, 106, 282, 50, 302, 42, 340, 22, 600, 0, 600], .12, .12, 40],
    [[925, 328, 962, 312, 940, 300, 1024, 256, 1024, 540, 940, 525], .15, .15, 40],
    [R(931, 446, 950, 520), .40, .40, 40],
    /* tetto */
    [[5, 320, 222, 158, 363, 161, 345, 200, 345, 282, 625, 282, 625, 200, 612, 166, 745, 168, 865, 320, 962, 326, 940, 334, 18, 334], .19, .045, 0],
    /* abbaino */
    [[345, 208, 487, 84, 625, 210, 625, 282, 345, 282], .25, .06, 0],
    [[322, 200, 487, 60, 646, 208, 637, 238, 625, 212, 487, 88, 347, 218, 344, 244], .34, .08, 0],
    [R(412, 189, 560, 278), .38, .12, 0],
    [R(419, 207, 455, 272), .50, .17, 0], [R(465, 196, 506, 272), .52, .17, 0], [R(516, 206, 551, 272), .49, .16, 0],
    /* pareti */
    [[40, 334, 408, 334, 408, 624, 20, 624], .22, .055, 0],
    [[565, 334, 918, 334, 943, 622, 565, 622], .21, .052, 0],
    [R(10, 317, 958, 337), .60, .11, 0],
    /* finestre */
    [R(173, 383, 265, 531), .34, .11, 0], [R(180, 388, 258, 523), .50, .17, 0],
    [R(706, 385, 798, 529), .33, .11, 0], [R(713, 391, 791, 521), .48, .165, 0],
    /* ingresso */
    [R(408, 334, 566, 606), .26, .09, 0],
    [R(411, 338, 563, 379), .30, .07, 0],
    [R(440, 406, 531, 584), .40, .14, 0],
    [R(461, 426, 511, 536), .55, .18, 0],
    [R(440, 576, 531, 591), .66, .16, 0],
    [R(481, 383, 497, 403), .62, .55, 0],
    /* zoccolo */
    [R(40, 624, 346, 678), .30, .09, 0], [R(630, 620, 938, 674), .30, .09, 0],
    /* scale e ringhiere: esterne, fredde */
    [[364, 616, 612, 616, 622, 694, 350, 694], .035, .035, 0],
    [[339, 678, 361, 503, 372, 509, 353, 682], .012, .012, 0],
    [[608, 500, 621, 505, 635, 690, 623, 690], .012, .012, 0],
    /* terreno e cespugli */
    [[0, 678, 350, 678, 350, 694, 624, 694, 634, 675, 1024, 668, 1024, 768, 0, 768], 0, 0, 255],
    [[0, 595, 45, 590, 105, 650, 100, 682, 0, 682], 0, 0, 255],
    [[938, 528, 1024, 478, 1024, 672, 943, 672], 0, 0, 255]
  ];

  var MW = 512, MH = 384;
  var mapCanvas = document.createElement('canvas');
  mapCanvas.width = MW; mapCanvas.height = MH;
  var mctx = mapCanvas.getContext('2d');
  mctx.fillStyle = 'rgb(0,0,128)';
  mctx.fillRect(0, 0, MW, MH);
  mctx.scale(.5, .5);
  ZONE.forEach(function (z) {
    var p = z[0];
    mctx.beginPath();
    mctx.moveTo(p[0], p[1]);
    for (var i = 2; i < p.length; i += 2) mctx.lineTo(p[i], p[i + 1]);
    mctx.closePath();
    mctx.fillStyle = 'rgb(' + Math.round(z[1] * 360) + ',' + Math.round(z[2] * 360) + ',' + z[3] + ')';
    mctx.fill();
  });
  var mapData = mctx.getImageData(0, 0, MW, MH).data;

  /* dispersione dell'involucro: somma dei k pesata sull'area, solo sulla casa */
  var sumNow = 0, sumAfter = 0;
  for (var i = 0; i < mapData.length; i += 4) {
    if (mapData[i + 2] === 0) { sumNow += mapData[i]; sumAfter += mapData[i + 1]; }
  }
  var RATIO = sumAfter / sumNow;

  /* ---------- stato ---------- */
  var S = {
    ir: 1, after: 0, scan: 0, tOut: -5, tIn: 20, sun: 0,
    hour: 6, lapse: !REDUCED, visible: false, gl: false, t: 0
  };
  var want = { ir: 1, after: 0 };
  var tweens = {};
  function ease(p) { return p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; }
  function tween(key, to, dur, done) {
    tweens[key] = { from: S[key], to: to, t0: performance.now(), dur: (REDUCED ? .25 : dur) * 1000, done: done };
  }
  function stepTweens(now) {
    Object.keys(tweens).forEach(function (k) {
      var w = tweens[k], p = Math.min(1, (now - w.t0) / w.dur);
      S[k] = w.from + (w.to - w.from) * ease(p);
      if (p >= 1) { delete tweens[k]; if (w.done) w.done(); }
    });
  }

  function afterAt(x, y) {
    var d = Math.hypot(x - 219, y - 455) / 1024;
    var e = S.after * 1.35;
    var p = Math.max(0, Math.min(1, (d - (e - .1)) / .1));
    return 1 - p * p * (3 - 2 * p);
  }
  function temperature(x, y) {
    var i = ((Math.max(0, Math.min(MH - 1, y / 2 | 0))) * MW + Math.max(0, Math.min(MW - 1, x / 2 | 0))) * 4;
    var cls = mapData[i + 2];
    var live = REDUCED ? 0 : Math.sin(S.t * 1.7 + x * .05) * .12 + Math.sin(S.t * .63 + y * .09) * .18;
    if (cls > 190) return S.tOut + .6 + S.sun * 2.5 + live;
    if (cls > 64) return S.tOut - 7 + y / 768 * 3 + live;
    var a = afterAt(x, y);
    var k = (mapData[i] * (1 - a) + mapData[i + 1] * a) / 360;
    return S.tOut + (S.tIn - S.tOut) * k + S.sun * 1.4 + live;
  }

  /* ---------- WebGL ---------- */
  var VERT = 'attribute vec2 p;varying vec2 vUv;void main(){vUv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    '#ifdef GL_FRAGMENT_PRECISION_HIGH',
    'precision highp float;',
    '#else',
    'precision mediump float;',
    '#endif',
    'varying vec2 vUv;',
    'uniform sampler2D uPhoto,uMap;',
    'uniform float uTime,uIr,uAfter,uScan,uOut,uIn,uSun,uSimple;',
    'const vec2 RES=vec2(1024.,768.);',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){return .55*noise(p)+.3*noise(p*2.03+7.1)+.15*noise(p*4.1+3.7);}',
    'float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}',
    'vec3 iron(float t){t=clamp(t,0.,1.);',
    ' vec3 c=mix(vec3(0.,0.,.07),vec3(.13,.02,.44),smoothstep(0.,.2,t));',
    ' c=mix(c,vec3(.50,.02,.60),smoothstep(.2,.38,t));',
    ' c=mix(c,vec3(.83,.16,.36),smoothstep(.38,.55,t));',
    ' c=mix(c,vec3(.96,.43,.06),smoothstep(.55,.72,t));',
    ' c=mix(c,vec3(1.,.80,.05),smoothstep(.72,.87,t));',
    ' return mix(c,vec3(1.,.99,.88),smoothstep(.87,1.,t));}',
    /* aria calda che sale da una fessura */
    'float plume(vec2 px,vec2 src,float w,float h){',
    ' float up=src.y-px.y; if(up<0.||up>h) return 0.;',
    ' float u=up/h;',
    ' float sway=(noise(vec2(up*.025-uTime*1.1,src.x*.1))-.5)*40.*u;',
    ' float dx=(px.x-src.x-sway)/(w*(.6+u));',
    ' float turb=fbm(vec2(px.x*.032,px.y*.032+uTime*1.5));',
    ' return exp(-dx*dx*1.6)*(1.-u)*(1.-u)*smoothstep(0.,.14,u)*smoothstep(.18,.8,turb);}',
    'void main(){',
    ' vec2 uv=vUv;',
    ' vec2 c=(uv-.5)*vec2(1.333,1.);',
    /* fronte a spirale tra visibile e infrarossi */
    ' float ang=atan(c.y,c.x)/6.2831853+.5;',
    ' float field=fract(ang*.35+length(c)*1.1)*.85+noise(uv*vec2(40.,30.))*.15;',
    ' float front=uIr*1.04-.02;',
    ' float mask=smoothstep(field-.015,field+.015,front);',
    ' float edge=(1.-smoothstep(0.,.028,abs(front-field)))*step(.002,uIr)*step(uIr,.998);',
    ' if(uSimple>.5){mask=uIr;edge=0.;}',
    ' float line=1.-uScan;',
    ' mask=max(mask,step(line,uv.y)*step(.002,uScan));',
    ' float scanLine=exp(-abs(uv.y-line)*150.)*step(.002,uScan)*step(uScan,.998);',
    /* leggero movimento: mano, aria, calore */
    ' float live=1.-uSimple;',
    ' vec2 j=vec2(sin(uTime*.9)+.5*sin(uTime*2.3+1.),cos(uTime*1.1)+.4*sin(uTime*3.1))*.0017*live;',
    ' vec2 wob=(vec2(noise(uv*22.+vec2(0.,uTime*1.3)),noise(uv*22.+vec2(5.,uTime*1.7)))-.5)*.0032*live;',
    ' vec2 q=(uv-.5)*.988+.5+j+wob;',
    ' vec3 photo=texture2D(uPhoto,uv).rgb;',
    ' vec2 o=vec2(3./1024.,4./1024.);',
    ' vec4 m=texture2D(uMap,q);',
    ' vec2 kk=(m.rg*2.+texture2D(uMap,q+vec2(o.x,0.)).rg+texture2D(uMap,q-vec2(o.x,0.)).rg',
    '  +texture2D(uMap,q+vec2(0.,o.y)).rg+texture2D(uMap,q-vec2(0.,o.y)).rg)/6.;',
    ' float d=length((q*RES-vec2(219.,455.))/1024.);',
    ' float am=1.-smoothstep(uAfter*1.35-.1,uAfter*1.35,d);',
    ' float k=mix(kk.x,kk.y,am)*255./360.;',
    ' vec3 ph=texture2D(uPhoto,q).rgb; float L=lum(ph);',
    ' float dT=uIn-uOut;',
    ' float temp;',
    ' if(m.b>.75){temp=uOut+.6+(fbm(q*vec2(50.,38.))-.5)*3.+(L-.4)*1.6+uSun*2.5;}',
    ' else if(m.b>.25){temp=uOut-7.+(fbm(q*vec2(3.,5.)+vec2(uTime*.03,0.))-.5)*2.4+q.y*3.;}',
    ' else{float air=fbm(q*vec2(13.,10.)+vec2(uTime*.07,uTime*.26))-.5;',
    '  temp=uOut+dT*k*(1.+air*.26)+air*1.4+(L-.5)*1.5+uSun*(1.-L)*4.;}',
    ' float n=(temp-(uOut-7.))/22.;',
    ' vec2 px=q*RES;',
    ' float leak=mix(1.,.16,uAfter)*clamp(dT/25.,0.,1.3)*live;',
    ' float p=plume(px,vec2(219.,388.),34.,150.)+plume(px,vec2(752.,390.),34.,140.)',
    '  +plume(px,vec2(487.,62.),40.,62.)+plume(px,vec2(486.,196.),50.,120.)',
    '  +plume(px,vec2(125.,319.),46.,190.)+plume(px,vec2(862.,319.),42.,170.)+plume(px,vec2(486.,590.),30.,130.);',
    ' n+=p*.36*leak;',
    ' vec2 e1=vec2(1.3/1024.,0.),e2=vec2(0.,1.7/1024.);',
    ' float e=abs(lum(texture2D(uPhoto,q+e1).rgb)-lum(texture2D(uPhoto,q-e1).rgb))',
    '  +abs(lum(texture2D(uPhoto,q+e2).rgb)-lum(texture2D(uPhoto,q-e2).rgb));',
    ' vec3 th=iron(n);',
    ' th+=smoothstep(.07,.32,e)*.13;',
    ' th+=(hash(floor(uv*RES*.5)+fract(uTime*7.)*61.)-.5)*.065*live;',
    ' th*=1.-.22*dot(c,c);',
    /* in luce visibile, "dopo" evidenzia le parti isolate */
    ' float saved=(kk.x-kk.y)*255./360.;',
    ' float hatch=step(.5,fract((uv.x*RES.x+uv.y*RES.y)/15.-uTime*.7));',
    ' vec3 vis=mix(photo,vec3(.584,.765,.212),am*smoothstep(.06,.14,saved)*(.08+.28*hatch)*step(m.b,.1));',
    ' vec3 col=mix(vis,th,mask);',
    ' col+=vec3(.96,.69,.29)*edge*.9;',
    ' col+=vec3(1.)*scanLine*.9;',
    ' float fg=exp(-abs(d-(uAfter*1.35-.05))*48.)*step(.004,uAfter)*step(uAfter,.996);',
    ' col+=vec3(.58,.76,.21)*fg*.75;',
    ' gl_FragColor=vec4(col,1.);',
    '}'
  ].join('\n');

  var gl = null, U = {};

  function fail() {
    S.gl = false;
    canvas.hidden = true;
    view.querySelector('.thermo-fallback').hidden = false;
    lab.classList.add('no-gl');
  }

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function texture(unit, source) {
    var t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    /* texture non quadrate di potenza 2: servono CLAMP e niente mipmap */
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
  }

  function initGL(photo) {
    try {
      gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
      if (!gl) return fail();
      var prog = gl.createProgram();
      gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      texture(0, photo);
      texture(1, mapCanvas);
      ['uPhoto', 'uMap', 'uTime', 'uIr', 'uAfter', 'uScan', 'uOut', 'uIn', 'uSun', 'uSimple'].forEach(function (n) {
        U[n] = gl.getUniformLocation(prog, n);
      });
      gl.uniform1i(U.uPhoto, 0);
      gl.uniform1i(U.uMap, 1);
      gl.uniform1f(U.uSimple, REDUCED ? 1 : 0);
      gl.viewport(0, 0, canvas.width, canvas.height);
      S.gl = true;
      draw();
      kick();
    } catch (err) {
      console.warn('Termografia non disponibile:', err.message);
      fail();
    }
  }

  function draw() {
    if (!S.gl) return;
    gl.uniform1f(U.uTime, S.t % 600);
    gl.uniform1f(U.uIr, S.ir);
    gl.uniform1f(U.uAfter, S.after);
    gl.uniform1f(U.uScan, S.scan);
    gl.uniform1f(U.uOut, S.tOut);
    gl.uniform1f(U.uIn, S.tIn);
    gl.uniform1f(U.uSun, S.sun);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* ---------- HUD ---------- */
  var PUNTI = [['Finestra', 219, 455], ['Gronda', 160, 327], ['Porta', 486, 480], ['Parete', 862, 500], ['Tetto', 735, 245], ['Zoccolo', 180, 652]];
  var spotsBox = view.querySelector('.spots');
  var spots = PUNTI.map(function (p) {
    var el = document.createElement('div');
    el.className = 'spot' + (p[1] > 660 ? ' sx' : ''); /* a destra l'etichetta va verso sinistra */
    el.style.left = p[1] / 10.24 + '%';
    el.style.top = p[2] / 7.68 + '%';
    el.innerHTML = '<i></i><span>' + p[0] + ' <b></b></span>';
    spotsBox.appendChild(el);
    return el.querySelector('b');
  });
  var aim = view.querySelector('.aim');
  var aimOut = aim.querySelector('output');
  var aimPos = { x: 219, y: 455 }, pointer = null, pointerAt = 0;
  var GIRO = [[219, 455], [160, 327], [486, 200], [735, 245], [752, 455], [862, 540], [486, 584], [300, 500]];

  function deg(v) { return v.toFixed(1).replace('.', ',') + ' °C'; }
  function intero(v) { return String(Math.round(v)).replace('-', '−'); }

  function moveAim(dt) {
    var tx, ty;
    if (pointer) { tx = pointer.x; ty = pointer.y; }
    else if (performance.now() - pointerAt < 2200) return;
    else {
      var g = GIRO[Math.floor(S.t / 2.8) % GIRO.length];
      tx = g[0] + (REDUCED ? 0 : Math.sin(S.t * 1.9) * 9); ty = g[1] + (REDUCED ? 0 : Math.cos(S.t * 1.4) * 7);
    }
    var f = 1 - Math.exp(-dt * (pointer ? 18 : 3.2));
    aimPos.x += (tx - aimPos.x) * f;
    aimPos.y += (ty - aimPos.y) * f;
    aim.style.left = aimPos.x / 10.24 + '%';
    aim.style.top = aimPos.y / 7.68 + '%';
    aim.classList.toggle('low', aimPos.y > 660);
    aim.classList.toggle('a-sx', aimPos.x < 130);
    aim.classList.toggle('a-dx', aimPos.x > 800);
  }

  function hud() {
    var irOn = want.ir === 1;
    view.classList.toggle('vis', !irOn);
    $('hud-mode').textContent = (irOn ? 'IR' : 'FOTO') + ' · LIVE';
    var h = Math.floor(S.hour), min = Math.floor((S.hour - h) * 6) * 10;
    $('hud-clock').textContent = (h < 10 ? '0' : '') + h + ':' + (min < 10 ? '0' : '') + min;
    $('hud-lo').textContent = intero(S.tOut - 7) + '°';
    $('hud-hi').textContent = intero(S.tOut + 15) + '°';
    PUNTI.forEach(function (p, i) { spots[i].textContent = deg(temperature(p[1], p[2])); });
    aimOut.textContent = deg(temperature(aimPos.x, aimPos.y));
    var loss = 100 * (1 - S.after * (1 - RATIO));
    $('loss-bar').style.width = loss + '%';
    $('loss-val').textContent = Math.round(loss) + '%';
    var dT = S.tIn - S.tOut, note;
    if (dT < 8) note = 'Con poca differenza tra dentro e fuori le dispersioni si leggono male';
    else if (want.after) note = 'Con l’intervento: circa −' + Math.round(100 * (1 - RATIO)) + '% in questa simulazione';
    else note = 'Situazione di partenza';
    if ($('loss-note').textContent !== note) $('loss-note').textContent = note;
  }

  /* ---------- time-lapse ---------- */
  var rOut = $('rng-out'), rIn = $('rng-in'), bLapse = $('lapse');
  function setOut() { $('out-t').textContent = intero(S.tOut) + ' °C'; }
  function setIn() { $('in-t').textContent = intero(S.tIn) + ' °C'; }
  function setLapse(on) {
    S.lapse = on;
    bLapse.setAttribute('aria-pressed', on);
    bLapse.textContent = (on ? 'Ferma' : 'Avvia') + ' il time-lapse di 24 ore';
  }
  function lapseStep(dt) {
    S.hour = (S.hour + dt * 24 / 36) % 24;
    S.tOut = -1 - 6 * Math.cos((S.hour - 3) / 24 * 2 * Math.PI);
    var sun = S.hour > 7 && S.hour < 17 ? Math.sin((S.hour - 7) / 10 * Math.PI) : 0;
    S.sun += (sun - S.sun) * Math.min(1, dt * 4);
    rOut.value = S.tOut;
    setOut();
  }

  /* ---------- ciclo ---------- */
  var raf = 0, last = 0, lastHud = 0;
  function frame(now) {
    raf = 0;
    if (!S.visible) return;
    raf = requestAnimationFrame(frame);
    if (now - last < 31) return;
    var dt = Math.min(.1, (now - last) / 1000);
    last = now;
    if (!REDUCED) S.t += dt;
    stepTweens(now);
    if (S.lapse) lapseStep(dt);
    moveAim(dt);
    draw();
    if (now - lastHud > 110) { lastHud = now; hud(); }
  }
  function kick() { if (!raf && S.visible) { last = performance.now() - 33; raf = requestAnimationFrame(frame); } }

  new IntersectionObserver(function (es) {
    S.visible = es[0].isIntersecting;
    kick();
  }, { rootMargin: '80px' }).observe(view);

  /* ---------- comandi ---------- */
  function press(sel, attr, value) {
    lab.querySelectorAll(sel).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute(attr) === String(value))); });
  }
  function pulse(el) {
    if (el && el.animate && !REDUCED) el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
      { duration: 450, easing: 'cubic-bezier(.3,1.3,.6,1)' });
  }
  function setIr(v) {
    want.ir = v;
    press('[data-ir]', 'data-ir', v);
    delete tweens.scan; S.scan = 0;
    tween('ir', v, 1.1);
    hud(); kick();
  }
  function setAfter(v) {
    want.after = v;
    press('[data-after]', 'data-after', v);
    tween('after', v, 1.8);
    hud(); kick();
  }
  lab.querySelectorAll('[data-ir]').forEach(function (b) { b.addEventListener('click', function () { setIr(+b.dataset.ir); }); });
  lab.querySelectorAll('[data-after]').forEach(function (b) { b.addEventListener('click', function () { setAfter(+b.dataset.after); }); });
  rOut.addEventListener('input', function () { setLapse(false); S.sun = 0; S.tOut = +rOut.value; setOut(); hud(); kick(); });
  rIn.addEventListener('input', function () { setLapse(false); S.sun = 0; S.tIn = +rIn.value; setIn(); hud(); kick(); });
  bLapse.addEventListener('click', function () { setLapse(!S.lapse); kick(); });

  function track(e) {
    var r = view.getBoundingClientRect();
    pointer = { x: (e.clientX - r.left) / r.width * 1024, y: (e.clientY - r.top) / r.height * 768 };
    pointerAt = performance.now();
  }
  view.addEventListener('pointermove', track);
  view.addEventListener('pointerdown', track);
  view.addEventListener('pointerleave', function () { pointer = null; pointerAt = performance.now(); });
  view.addEventListener('pointercancel', function () { pointer = null; });

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); S.gl = false; });
  canvas.addEventListener('webglcontextrestored', function () { initGL(img); });

  setLapse(S.lapse); setOut(); setIn(); hud();

  var img = new Image();
  img.onload = function () { initGL(img); };
  img.onerror = fail;
  img.src = window.CASA_SRC || 'img/casa.webp';

  var prepared = false;
  window.Thermo = {
    /* stato iniziale dell'ingresso: casa in luce visibile */
    prepare: function () {
      if (REDUCED) return;
      prepared = true;
      S.ir = 0; want.ir = 0; press('[data-ir]', 'data-ir', 0); hud(); draw();
    },
    /* la scansione sale dal basso e resta agli infrarossi */
    enter: function () {
      if (!prepared) return;
      prepared = false;
      if (want.ir === 1) return;
      want.ir = 1; press('[data-ir]', 'data-ir', 1);
      tween('scan', 1, 1.7, function () { S.ir = 1; S.scan = 0; });
      pulse(lab.querySelector('[data-ir="1"]'));
      hud(); kick();
    },
    state: S,
    temperature: temperature
  };
})();
