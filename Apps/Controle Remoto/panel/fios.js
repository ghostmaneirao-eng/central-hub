const e=1920,t=(e,t,n)=>Math.min(n,Math.max(t,e));function n(e,t,n){let r=e.createShader(t);return r?(e.shaderSource(r,n),e.compileShader(r),e.getShaderParameter(r,e.COMPILE_STATUS)?r:(e.deleteShader(r),null)):null}function r(e,t,r){let i=n(e,e.VERTEX_SHADER,t),a=n(e,e.FRAGMENT_SHADER,r),o=e.createProgram();return!i||!a||!o?null:(e.attachShader(o,i),e.attachShader(o,a),e.linkProgram(o),e.deleteShader(i),e.deleteShader(a),e.getProgramParameter(o,e.LINK_STATUS)?o:(e.deleteProgram(o),null))}const i=(e,t,n)=>Object.fromEntries(n.map(n=>[n,e.getUniformLocation(t,n)]));function a(e){let{color:n=[1,1,1],accentColor:r,amplitude:i=1.7,distance:a=.4,enableMouseInteraction:o=!1,lineCount:s=90,thickness:c=.6,softness:l=1.3,speed:u=.6,waves:d=1.05,split:f=.04,fray:p=.5,angle:m=25,seed:h=0,parting:g=0,taper:_=.85,brightness:v=1.4,fade:y=0,opacity:b=1,paused:x=!1}=e;return{color:n,accentColor:r,chaveCor:`${Array.isArray(n)?n.join(`,`):String(n)}|${Array.isArray(r)?r.join(`,`):String(r??``)}`,amplitude:i,distance:a,enableMouseInteraction:o,lineCount:t(Math.round(s),1,400),thickness:Math.max(0,c),softness:Math.max(0,l),speed:u,waves:Math.max(0,d),split:t(f,0,1),fray:t(p,0,1),angle:m,seed:h,parting:t(g,0,1),taper:t(_,0,1),brightness:t(v,.25,2),fade:t(y,0,1),opacity:t(b,0,1),paused:x}}function o(n,a,o){let s=a?.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!s)return null;let c=r(s,`#version 300 es
precision highp float;
in vec2 aPoint;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uFrame;
uniform float uAmplitude;
uniform float uDistance;
uniform vec2 uMouse;
uniform float uCount;
uniform float uThickness;
uniform float uSoftness;
uniform float uWaves;
uniform float uSplit;
uniform float uFray;
uniform float uSeed;
uniform vec2 uTurn;
uniform vec4 uPart;
uniform float uTaper;
out float vEdge;
out float vBand;
out float vDraw;
out float vAlpha;
out float vIndex;

float Perlin2D(vec2 P) {
  vec2 Pi = floor(P);
  vec4 Pf_Pfmin1 = P.xyxy - vec4(Pi, Pi + 1.0);
  vec4 Pt = vec4(Pi.xy, Pi.xy + 1.0);
  Pt = Pt - floor(Pt * (1.0 / 71.0)) * 71.0;
  Pt += vec2(26.0, 161.0).xyxy;
  Pt *= Pt;
  Pt = Pt.xzxz * Pt.yyww;
  vec4 hash_x = fract(Pt * (1.0 / 951.135664));
  vec4 hash_y = fract(Pt * (1.0 / 642.949883));
  vec4 grad_x = hash_x - 0.49999;
  vec4 grad_y = hash_y - 0.49999;
  vec4 grad_results = inversesqrt(grad_x * grad_x + grad_y * grad_y) * (grad_x * Pf_Pfmin1.xzxz + grad_y * Pf_Pfmin1.yyww);
  grad_results *= 1.4142135623730950;
  vec2 blend = Pf_Pfmin1.xy * Pf_Pfmin1.xy * Pf_Pfmin1.xy * (Pf_Pfmin1.xy * (Pf_Pfmin1.xy * 6.0 - 15.0) + 10.0);
  vec4 blend2 = vec4(blend, vec2(1.0 - blend));
  return dot(grad_results, blend2.zxzx * blend2.wwyy);
}

void main() {
  float perc = float(gl_InstanceID) / uCount;
  float x = aPoint.x;
  float pixel = 1.0 / max(uResolution.x, uResolution.y);
  float splitPoint = uSplit + perc * uFray;
  float amplitudeNormal = smoothstep(splitPoint, max(0.7, splitPoint + 0.2), x);
  float finalAmplitude = amplitudeNormal * 0.5 * uAmplitude * (1.0 + (uMouse.y - 0.5) * 0.2);
  float timeScaled = uTime / 10.0 + (uMouse.x - 0.5);
  float blur = smoothstep(splitPoint, splitPoint + 0.05, x) * perc;
  float xnoise = mix(
    Perlin2D(vec2(timeScaled * 2.5 + uSeed, (x * uWaves + perc) * 2.5)),
    Perlin2D(vec2(timeScaled * 3.5 + uSeed, (x * uWaves + timeScaled) * 3.5)) / 1.5,
    x * 0.3
  );
  float y = 0.5 + (perc - 0.5) * uDistance + xnoise / 2.0 * finalAmplitude;
  vec2 local = vec2((x - 0.5) * uFrame.x, (y - 0.5) * uFrame.y);
  if (uPart.z > 0.0) {
    vec2 delta = local - uPart.xy;
    float reach = uPart.w;
    float pull = exp(-dot(delta, delta) / (reach * reach));
    local.y += delta.y * pull * uPart.z;
  }
  float width = 7.0 * uThickness * pixel * (1.0 - perc);
  float band = (width / 2.0 + 10.0 * uSoftness * pixel * blur) * uFrame.y;
  float draw = max(band, 1.0);
  local.y += aPoint.y * draw;
  vec2 turned = vec2(local.x * uTurn.x - local.y * uTurn.y, local.x * uTurn.y + local.y * uTurn.x);
  gl_Position = vec4(turned / (uResolution * 0.5), 0.0, 1.0);
  vEdge = aPoint.y * draw;
  vBand = band;
  vDraw = draw;
  vAlpha = 1.0 - smoothstep(0.0, 1.0, pow(perc, 0.3)) * uTaper;
  vIndex = perc;
}`,`#version 300 es
precision highp float;
in float vEdge;
in float vBand;
in float vDraw;
in float vAlpha;
in float vIndex;
uniform vec3 uColor;
uniform vec3 uAccent;
out vec4 outColor;
void main() {
  float coverage = (1.0 - smoothstep(0.0, vDraw, abs(vEdge))) * (vBand / vDraw) * vAlpha;
  outColor = vec4(mix(uColor, uAccent, vIndex) * coverage, coverage);
}`),l=r(s,`#version 300 es
in vec2 aPosition;
out vec2 vUv;
void main() {
  vUv = aPosition * 0.5 + 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`,`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uLines;
uniform vec2 uResolution;
uniform float uFade;
uniform float uOpacity;
uniform float uCurve;
out vec4 outColor;

float smootherstep(float edge, float x) {
  float t = clamp(x / edge, 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

void main() {
  vec4 lines = texture(uLines, vUv);
  float alpha = lines.a;
  vec3 color = alpha > 0.0001 ? lines.rgb / alpha : vec3(0.0);
  float mask = uOpacity;
  if (uFade > 0.0) {
    vec2 px = vUv * uResolution;
    float edge = uFade * min(uResolution.x, uResolution.y) * 0.5;
    mask *= smootherstep(edge, px.x) * smootherstep(edge, uResolution.x - px.x);
    mask *= smootherstep(edge, px.y) * smootherstep(edge, uResolution.y - px.y);
  }
  outColor = vec4(color * pow(alpha, uCurve), alpha) * mask;
}`);if(!c||!l)return null;let u=i(s,c,[`uTime`,`uResolution`,`uFrame`,`uAmplitude`,`uDistance`,`uMouse`,`uCount`,`uThickness`,`uSoftness`,`uWaves`,`uSplit`,`uFray`,`uSeed`,`uTurn`,`uPart`,`uTaper`,`uColor`,`uAccent`]),d=i(s,l,[`uLines`,`uResolution`,`uFade`,`uOpacity`,`uCurve`]),f=s.createVertexArray(),p=s.createBuffer();s.bindVertexArray(f),s.bindBuffer(s.ARRAY_BUFFER,p);let m=s.getAttribLocation(c,`aPoint`);s.enableVertexAttribArray(m),s.vertexAttribPointer(m,2,s.FLOAT,!1,0,0);let h=s.createVertexArray(),g=s.createBuffer();s.bindVertexArray(h),s.bindBuffer(s.ARRAY_BUFFER,g),s.bufferData(s.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),s.STATIC_DRAW);let _=s.getAttribLocation(l,`aPosition`);s.enableVertexAttribArray(_),s.vertexAttribPointer(_,2,s.FLOAT,!1,0,0),s.bindVertexArray(null);let v=s.createTexture(),y=s.createFramebuffer();s.bindTexture(s.TEXTURE_2D,v),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MAG_FILTER,s.NEAREST),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE);let b=document.createElement(`canvas`);b.width=b.height=1;let x=b.getContext(`2d`,{willReadFrequently:!0}),S=window.matchMedia?.(`(prefers-reduced-motion: reduce)`).matches??!1,C={time:0,width:1,height:1,segments:0,chaveCor:``,color:[1,1,1],accent:[1,1,1],mouse:[.5,.5],targetMouse:[.5,.5],pointer:[0,0],targetPointer:[0,0],presence:0,inside:!1},w=0,T=0,E=!0,D=!0,O=e=>{if(Array.isArray(e))return[0,1,2].map(n=>t(Number(e[n]??1),0,1));if(!x)return[1,1,1];x.clearRect(0,0,1,1),x.fillStyle=`#ffffff`,x.fillStyle=String(e),x.fillRect(0,0,1,1);let[n,r,i]=x.getImageData(0,0,1,1).data;return[n/255,r/255,i/255]},k=e=>{e.chaveCor!==C.chaveCor&&(C.chaveCor=e.chaveCor,C.color=O(e.color),C.accent=e.accentColor==null?C.color:O(e.accentColor))},A=e=>{if(e===C.segments)return;C.segments=e;let t=new Float32Array((e+1)*4);for(let n=0;n<=e;n++){let r=n/e;t.set([r,-1,r,1],n*4)}s.bindBuffer(s.ARRAY_BUFFER,p),s.bufferData(s.ARRAY_BUFFER,t,s.STATIC_DRAW)},j=()=>{let e=o();k(e);let t=a.width,n=a.height,r=e.angle*Math.PI/180,i=Math.cos(r),p=Math.sin(r),m=Math.abs(t*i)+Math.abs(n*p),g=Math.abs(t*p)+Math.abs(n*i),_=t/C.width,b=e.enableMouseInteraction?C.mouse:[.5,.5],x=e.parting*C.presence*2,S=C.pointer[0]*_,w=C.pointer[1]*_,T=[S*i+w*p,-S*p+w*i];s.bindFramebuffer(s.FRAMEBUFFER,y),s.viewport(0,0,t,n),s.clearColor(0,0,0,0),s.clear(s.COLOR_BUFFER_BIT),s.enable(s.BLEND),s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s.useProgram(c),s.uniform1f(u.uTime,C.time),s.uniform2f(u.uResolution,t,n),s.uniform2f(u.uFrame,m,g),s.uniform1f(u.uAmplitude,e.amplitude),s.uniform1f(u.uDistance,e.distance),s.uniform2f(u.uMouse,b[0],b[1]),s.uniform1f(u.uCount,e.lineCount),s.uniform1f(u.uThickness,e.thickness),s.uniform1f(u.uSoftness,e.softness),s.uniform1f(u.uWaves,e.waves),s.uniform1f(u.uSplit,e.split),s.uniform1f(u.uFray,e.fray),s.uniform1f(u.uSeed,e.seed*13.37),s.uniform2f(u.uTurn,i,p),s.uniform4f(u.uPart,T[0],T[1],x,Math.min(t,n)*.16),s.uniform1f(u.uTaper,e.taper),s.uniform3f(u.uColor,C.color[0],C.color[1],C.color[2]),s.uniform3f(u.uAccent,C.accent[0],C.accent[1],C.accent[2]),s.bindVertexArray(f),s.drawArraysInstanced(s.TRIANGLE_STRIP,0,(C.segments+1)*2,e.lineCount),s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,t,n),s.disable(s.BLEND),s.clear(s.COLOR_BUFFER_BIT),s.useProgram(l),s.activeTexture(s.TEXTURE0),s.bindTexture(s.TEXTURE_2D,v),s.uniform1i(d.uLines,0),s.uniform2f(d.uResolution,t,n),s.uniform1f(d.uFade,e.fade),s.uniform1f(d.uOpacity,e.opacity),s.uniform1f(d.uCurve,2/e.brightness),s.bindVertexArray(h),s.drawArrays(s.TRIANGLES,0,3),s.bindVertexArray(null)},M=()=>{let r=Math.max(1,n.clientWidth),i=Math.max(1,n.clientHeight),o=Math.min(window.devicePixelRatio||1,2),c=Math.max(r,i)*o,l=c>e?o*e/c:o;a.width=Math.max(1,Math.round(r*l)),a.height=Math.max(1,Math.round(i*l)),C.width=r,C.height=i,s.bindTexture(s.TEXTURE_2D,v),s.texImage2D(s.TEXTURE_2D,0,s.RGBA,a.width,a.height,0,s.RGBA,s.UNSIGNED_BYTE,null),s.bindFramebuffer(s.FRAMEBUFFER,y),s.framebufferTexture2D(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,v,0),s.bindFramebuffer(s.FRAMEBUFFER,null),A(t(Math.round(r/3),96,640)),j()},N=e=>{if(w=0,!D||!E||document.hidden)return;let t=o(),n=T?Math.min(.05,(e-T)/1e3):1/60;T=e;let r=!t.paused&&!S;r&&(C.time+=n*t.speed);let i=1-Math.exp(-n*3);C.mouse[0]+=(C.targetMouse[0]-C.mouse[0])*i,C.mouse[1]+=(C.targetMouse[1]-C.mouse[1])*i;let a=1-Math.exp(-n*10);C.pointer[0]+=(C.targetPointer[0]-C.pointer[0])*a,C.pointer[1]+=(C.targetPointer[1]-C.pointer[1])*a;let s=C.inside&&t.parting>0?1:0;C.presence+=(s-C.presence)*(1-Math.exp(-n*4)),j();let c=Math.abs(C.targetMouse[0]-C.mouse[0])>5e-4||Math.abs(C.targetMouse[1]-C.mouse[1])>5e-4||Math.abs(C.targetPointer[0]-C.pointer[0])>.05||Math.abs(C.targetPointer[1]-C.pointer[1])>.05||Math.abs(s-C.presence)>.002;r||c?w=requestAnimationFrame(N):T=0},P=()=>{!w&&D&&E&&!document.hidden&&(w=requestAnimationFrame(N))},F=e=>{let t=n.getBoundingClientRect(),r=(e.clientX-t.left)/Math.max(1,t.width),i=(e.clientY-t.top)/Math.max(1,t.height),a=r>=0&&r<=1&&i>=0&&i<=1;a?(C.targetMouse=[r,1-i],C.targetPointer=[e.clientX-t.left-t.width/2,t.height/2-(e.clientY-t.top)],!C.inside&&C.presence<.01&&(C.pointer=[...C.targetPointer])):C.inside&&(C.targetMouse=[.5,.5]),C.inside=a,P()},I=()=>{C.inside=!1,C.targetMouse=[.5,.5],P()},L=()=>{T=0,P()},R=new ResizeObserver(M);R.observe(n);let z=new IntersectionObserver(e=>{E=e.some(e=>e.isIntersecting),E&&(T=0,P())});return z.observe(n),window.addEventListener(`pointermove`,F,{passive:!0}),document.documentElement.addEventListener(`pointerleave`,I),document.addEventListener(`visibilitychange`,L),M(),{redesenhar:()=>{w||j(),P()},destruir:()=>{D=!1,cancelAnimationFrame(w),R.disconnect(),z.disconnect(),window.removeEventListener(`pointermove`,F),document.documentElement.removeEventListener(`pointerleave`,I),document.removeEventListener(`visibilitychange`,L),s.deleteFramebuffer(y),s.deleteTexture(v),s.deleteBuffer(p),s.deleteBuffer(g),s.deleteVertexArray(f),s.deleteVertexArray(h),s.deleteProgram(c),s.deleteProgram(l)}}}const s={color:`#ffffff`,lineCount:56,thickness:.5,softness:1.3,amplitude:1.3,distance:.4,waves:1.05,speed:.35,split:.04,fray:.5,angle:25,taper:.85,brightness:1.3,fade:.4,opacity:.42,enableMouseInteraction:!1};function c(e,t=s){let n=document.createElement(`div`);n.className=`threads-container`,n.style.cssText=`position:absolute;inset:0;width:100%;height:100%;pointer-events:none`;let r=document.createElement(`canvas`);r.className=`threads-canvas`,r.setAttribute(`aria-hidden`,`true`),r.style.cssText=`position:absolute;inset:0;display:block;width:100%;height:100%`,n.append(r),e.append(n);let i=a({...s,...t}),c=o(n,r,()=>i);return{atualizar(e){i=a({...s,...e}),c?.redesenhar()},destruir(){c?.destruir(),n.remove()}}}export{s as PADRAO_PROGRAMA,c as montarFios};