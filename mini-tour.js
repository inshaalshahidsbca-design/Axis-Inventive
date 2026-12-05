// Render an equirectangular panorama with a perspective camera; no external library.
window.mountAxisTour = function (root) {
  if (!root) return () => {};
  const canvas = root.querySelector('canvas');
  const status = root.querySelector('.tour-status');
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) {
    canvas.hidden = true;
    root.querySelector('.tour-controls').hidden = true;
    status.textContent = 'Interactive view is unavailable on this device. View the panorama below.';
    const img = new Image(); img.src = root.dataset.panorama; img.alt = 'Gallery panorama'; root.append(img);
    return () => {};
  }
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vertex, 'attribute vec2 p; varying vec2 uv; void main(){uv=p;gl_Position=vec4(p,0.,1.);}');
  gl.compileShader(vertex);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fragment, `precision mediump float;
    varying vec2 uv; uniform sampler2D scene; uniform vec2 angle; uniform float aspect; uniform float lens;
    void main(){
      vec3 d=normalize(vec3(uv.x*aspect*lens,uv.y*lens,1.));
      float c=cos(angle.y),s=sin(angle.y);
      d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);
      c=cos(angle.x);s=sin(angle.x);
      d=vec3(d.x*c+d.z*s,d.y,d.z*c-d.x*s);
      vec2 coord=vec2(fract(atan(d.x,d.z)/6.2831853+0.5),0.5-asin(clamp(d.y,-1.,1.))/3.14159265);
      gl_FragColor=texture2D(scene,coord);
    }`);
  gl.compileShader(fragment);
  const program = gl.createProgram();
  gl.attachShader(program, vertex); gl.attachShader(program, fragment); gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    status.textContent = 'Unable to display the interactive view on this device.';
    gl.deleteProgram(program); gl.deleteShader(vertex); gl.deleteShader(fragment);
    return () => {};
  }
  gl.useProgram(program);
  const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
  const p = gl.getAttribLocation(program, 'p'); gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0);
  const texture = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const uniforms = Object.fromEntries(['angle','aspect','lens'].map(key=>[key,gl.getUniformLocation(program,key)]));
  let yaw=0, pitch=0, fov=75, ready=false, disposed=false, drag;
  function draw() {
    if (!ready || disposed) return;
    pitch=Math.max(-1.45,Math.min(1.45,pitch)); fov=Math.max(35,Math.min(100,fov));
    const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.max(1,Math.round(canvas.clientWidth*ratio)); canvas.height=Math.max(1,Math.round(canvas.clientHeight*ratio));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(uniforms.angle,yaw,pitch); gl.uniform1f(uniforms.aspect,canvas.width/canvas.height);
    gl.uniform1f(uniforms.lens,Math.tan(fov*Math.PI/360)); gl.drawArrays(gl.TRIANGLES,0,6);
    root.dataset.yaw=String(yaw); root.dataset.pitch=String(pitch); root.dataset.fov=String(fov);
  }
  const img=new Image();
  img.onload=()=>{if(disposed)return;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,img);ready=true;root.dataset.ready='true';status.textContent='Drag to explore · Arrow keys to look · + / − to zoom';draw();};
  img.onerror=()=>{if(!disposed)status.textContent='The panorama could not load. Please reload the page.';};
  img.src=root.dataset.panorama;
  const events=new AbortController(); const opts={signal:events.signal};
  canvas.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.focus();},opts);
  canvas.addEventListener('pointermove',e=>{if(!drag)return;yaw-=(e.clientX-drag.x)*0.005;pitch+=(e.clientY-drag.y)*0.005;drag={x:e.clientX,y:e.clientY};draw();},opts);
  canvas.addEventListener('pointerup',()=>{drag=null;},opts);
  canvas.addEventListener('pointercancel',()=>{drag=null;},opts);
  canvas.addEventListener('lostpointercapture',()=>{drag=null;},opts);
  function action(type){
    if(type==='left')yaw-=0.2;if(type==='right')yaw+=0.2;if(type==='up')pitch+=0.15;if(type==='down')pitch-=0.15;
    if(type==='in')fov-=10;if(type==='out')fov+=10;if(type==='reset'){yaw=0;pitch=0;fov=75;}draw();
  }
  root.querySelectorAll('[data-tour-action]').forEach(button=>button.addEventListener('click',()=>action(button.dataset.tourAction),opts));
  canvas.addEventListener('keydown',e=>{const key={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down','+':'in','=':'in','-':'out',Home:'reset'}[e.key];if(key){e.preventDefault();action(key);}},opts);
  const resize=new ResizeObserver(draw);resize.observe(canvas);
  return ()=>{disposed=true;events.abort();resize.disconnect();img.onload=null;img.onerror=null;gl.deleteTexture(texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.deleteShader(vertex);gl.deleteShader(fragment);gl.getExtension('WEBGL_lose_context')?.loseContext();};
};
