// A small standalone viewer for the Mighty website. Six flat product illustrations
// cover two rounded aluminium shells. All readings are examples, never device data.
(() => {
'use strict';
const rad = Math.PI / 180, aspect = 900 / 680, lens = Math.tan(11 * rad);
const clamp = (n,lo,hi)=>Math.min(hi,Math.max(lo,n));
// yaw, elevation, focus height and depth, vertical span, lid angle, cover reveal
const presets = {
  home:    [-24,19,94,-24,404,12,0],
  cpu:     [-17,52,72,-54,505,17,1],
  ram:     [ 17,59,69,-56,505,17,1],
  fans:    [ -5,60,71,-56,476,17,1],
  battery: [ -9,48,69,-51,480,17,1]
};
const vertex = `#version 300 es
layout(location = 0) in vec3 point;
layout(location = 1) in vec2 uv;
layout(location = 2) in float surface;
layout(location = 3) in float light;
uniform mat3 basis;
uniform vec3 focus;
uniform vec2 hinge;
uniform float distanceToFocus;
uniform vec2 scale;
uniform float reveal;
out vec2 texCoord;
out float reflection;
flat out int part;
void main(){
  part=int(surface);
  texCoord=uv;
  reflection=light;
  vec3 world=point;
  if(part==1 || part==4) {
    world.yz=vec2(12.35,-120.)+mat2(hinge.x,-hinge.y,hinge.y,hinge.x)*point.yz;
  } else if(part==0) {
    world.y-=1.6*reveal;
  }
  vec3 eye=basis*(world-focus);
  float d=distanceToFocus-eye.z;
  vec2 screen=eye.xy*scale;
  gl_Position=vec4(screen.x,screen.y-.016*d,1.028*d-112.,d);
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D keys;
uniform sampler2D circuit;
uniform sampler2D displayArt;
uniform float reveal;
uniform float ink;
uniform float angle;
uniform float spin;
in vec2 texCoord;
in float reflection;
flat in int part;
out vec4 color;
void main(){
  vec2 p=texCoord;
  if(part==5){
    vec2 q=(p-.5)*2.;
    float blur=exp(-4.7*dot(q,q));
    float contact=1.-smoothstep(.48,.8,length(q*vec2(.95,1.12)));
    color=vec4(.065,.105,.18,(.45*blur+.105*contact)*(1.-.64*ink));
  }else if(part==1){
    vec3 rgb=texture(displayArt,p).rgb;
    color=vec4(rgb,1.);
  }else if(part==0){
    vec3 rgb=texture(keys,p).rgb;
    float shine=smoothstep(.6,1.,1.-abs(p.x+.35*p.y-.16+angle*.6));
    vec3 silver=vec3(.88,.9,.94)+.09*shine-.06*p.y;
    rgb=mix(rgb*silver,rgb,ink);
    if(reveal>.0){
      vec2 center=vec2(p.x<.5?.193:.807,.326);
      vec2 delta=(p-center)*vec2(355.7,248.1);
      if(spin>0. && length(delta)<29.5) {
        float a=spin*sign(.5-p.x);
        p=center+(mat2(cos(a),-sin(a),sin(a),cos(a))*delta)/vec2(355.7,248.1);
      }
      rgb=mix(rgb,texture(circuit,p).rgb,reveal);
    }
    color=vec4(rgb,1.);
  }else if(part==6){
    color=vec4(.085,.11,.155,1.);
  }else{
    float ridge=pow(abs(sin(texCoord.x*2.+angle*.72)),16.);
    vec3 metal=vec3(.88,.914,.975)*reflection*(.91+.17*ridge);
    vec3 contour=vec3(reflection<.64?.07:.975);
    color=vec4(mix(metal,contour,ink),1.);
  }
}`;

// A rounded rim with beveled highlights, a seam and seven recessed ports.
function geometry(){
  const data=[];
  const triangle=(a,b,c)=>data.push(...a,...b,...c);
  const quad=(a,b,c,d)=>{triangle(a,b,c);triangle(c,d,a)};
  const rectangle=(w,h,r)=>{
    const points=[];
    for(let i=0;i<4;i++)for(let j=0;j<=12;j++){
      const t=(i+j/12)*Math.PI/2;
      points.push([(i===0||i===3?1:-1)*(w/2-r)+r*Math.cos(t),
        (i<2?1:-1)*(h/2-r)+r*Math.sin(t),t]);
    }
    return points;
  };
  const shadow=(u,v)=>[(u-.5)*600,-.7,(v-.5)*438+7,u,v,5,1];
  quad(shadow(0,0),shadow(1,0),shadow(1,1),shadow(0,1));
  function shell(lid){
    const w=355.7, h=lid?239.6:248.1, r=lid?13:16;
    const bands=lid
      ? [[-4.5,1.4,.59],[-3.6,0,.8],[-1,0,1.1],[-.35,0,.52],[0,.55,.45]]
      : [[1,3,.58],[2.1,1,.77],[3,0,.9],[8.4,0,.97],[9.05,.16,1.22],
        [9.7,.25,.55],[10.2,.2,.35],[10.65,0,.85],[12,0,1.25],[12.8,.45,.88]];
    let previous;
    for(const [depth,inset,value] of bands){
      const contour=rectangle(w-inset*2,h-inset*2,r-inset).map(([x,y,t])=>[
        x,lid?h/2-y:depth,lid?depth:y,t,0,lid?4:2,value
      ]);
      if(previous)contour.forEach((a,i)=>{
        const next=(i+1)%contour.length;
        quad(previous[i],previous[next],contour[next],a);
      });
      previous=contour;
    }
    const cover=rectangle(w-.8,h-.8,r-.4).map(([x,y])=>[
      x,lid?h/2-y:12.8,lid?0:y, .5+x/w,.5+y/h,lid?1:0,1
    ]);
    const center=[0,lid?h/2:12.8,0,.5,.5,lid?1:0,1];
    cover.forEach((p,i)=>triangle(center,p,cover[(i+1)%cover.length]));
  }
  shell(false);
  shell(true);
  for(const [side,z,w,h] of [[-1,-93,19,3.6],[-1,-70,10,3.8],[-1,-53,10,3.8],
      [-1,-31,4,4],[1,-91,15.4,4.8],[1,-64,10,3.9],[1,-36,27,2.5]]){
    const border=rectangle(w,h,h*.45).map(([a,b])=>[side*177.98,7.36+b,z+a,0,0,6,0]);
    for(let i=1;i<border.length-1;i++)triangle(border[0],border[i],border[i+1]);
  }
  return new Float32Array(data);
}
function pipeline(gl){
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const mesh=geometry();
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
  [3,2,1,1].forEach((n,i)=>{
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i,n,gl.FLOAT,false,28,[0,12,20,24][i]);
  });
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const u={};
  for(const name of ['basis','focus','scale','hinge','distanceToFocus','angle','reveal','ink','spin'])
    u[name]=gl.getUniformLocation(program,name);
  gl.uniform2f(u.scale,1/(aspect*lens),1/lens);
  ['keys','circuit','displayArt'].forEach((name,i)=>gl.uniform1i(gl.getUniformLocation(program,name),i));
  return {u,count:mesh.length/7};
}


function project(pose,zoom,orbit){
  const [yaw,el,height,depth,span,open]=pose;
  const a=yaw*rad,b=el*rad,tilt=open*rad;
  const sx=Math.sin(a),cx=Math.cos(a),sy=Math.sin(b),cy=Math.cos(b);
  const ct=Math.cos(tilt),st=Math.sin(tilt);
  const basis=[cx,-sx*sy,sx*cy, 0,cy,sy, -sx,-cx*sy,cx*cy];
  const local=(x,y,z)=>{
    const h=sx*x+cx*(z-depth);
    return [cx*x-sx*(z-depth),cy*(y-height)-sy*h,cy*h+sy*(y-height)];
  };
  let range=span/(lens*2);
  // Respect the silhouette of the opened display when the visitor rotates it.
  if(orbit)for(const side of [-174,174]){
    for(const [y,z] of [[0,120],[0,-120],[13,120],[13,-120],[12+240*ct,-120-240*st]]){
      const [u,v,d]=local(side,y,z);
      range=Math.max(range,d+Math.max(Math.abs(u)/aspect,Math.abs(v))/(.94*lens));
    }
  }
  range/=zoom;
  const point=(x,z)=>{
    const [u,v,d]=local(x,12,z);
    return [.5+u/(2*(range-d)*lens*aspect),.508-v/(2*(range-d)*lens)];
  };
  return {basis,range,ct,st,point};
}
function loadPlate(surface,ink){
  const img=new Image();
  img.src='assets/plate-'+surface+(ink?'-ink':'')+'.webp';
  return img.decode().then(()=>img);
}

window.createMightyView = function(slot,{ru,failed,changed}){
  const canvas=document.createElement('canvas');
  canvas.tabIndex=0;
  canvas.setAttribute('aria-label',ru?
    'MacBook в 3D. Стрелки поворачивают, плюс и минус меняют масштаб. Ноль возвращает исходный ракурс.':
    '3D MacBook. Rotate with arrow keys, zoom with plus or minus, and press zero to reset.');
  const gl=canvas.getContext('webgl2',{powerPreference:'low-power',alpha:true,antialias:true,failIfMajorPerformanceCaveat:true});
  if(!gl)return null;
  const {u,count}=pipeline(gl);
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const textures=new Map(), captions=[];
  let id='home',pose=presets.home.slice(),zoom=1,rotated=false;
  let ink=false,shown=false,paused=false,raf=0,move=null,drag=null,dead=false,spinStart=null;
  let generation=0;
  slot.append(canvas);
  const unit=ru?' об/мин':' rpm';
  const readings={
    home:[],cpu:[[1,-56,25,-19,'CPU · 28%']],
    ram:[[-13,-30,-24,15,ru?'Память · 24,8 ГБ':'Memory · 24.8 GB']],
    fans:[[-109,-43,-5,-26,'2 380'+unit],[109,-43,5,-26,'2 410'+unit]],
    battery:[[42,48,18,-21,(ru?'Батарея':'Battery')+' · 82%']]
  };
  const color={cpu:'#0074ff',ram:'#7953f7',fans:'#009d92',battery:'#019954'};
  for(let j=0;j<2;j++){
    const place=document.createElement('span'),text=document.createElement('strong'),line=document.createElement('i');
    place.className='callout';place.hidden=true;place.setAttribute('aria-hidden','true');
    place.append(line,text);slot.appendChild(place);
    captions.push({place,text,line});
  }
  function labels(view){
    const w=slot.clientWidth,h=slot.clientHeight;
    captions.forEach(({place,text,line},i)=>{
      const item=readings[id][i];
      place.hidden=!item||!!move||!!drag;
      if(place.hidden)return;
      const [x,z,dx,dy,message]=item;
      if(text.textContent!==message)text.textContent=message;
      const [fx,fy]=view.point(x,z),px=fx*w,py=fy*h;
      if(px<8||px>w-8||py<5||py>h-10){place.hidden=true;return}
      const pad=text.offsetWidth/2+10;
      let ox=clamp(px+dx*w/100,pad,w-pad)-px;
      let oy=clamp(py+dy*h/100,32,h-28)-py;
      if(oy+py<64 && ox+px+pad>w-76)oy=Math.max(oy,70-py);
      place.style.setProperty('--tint',ink?'#151a26':color[id]);
      place.style.transform='translate3d('+px+'px,'+py+'px,0)';
      text.style.transform='translate('+ox+'px,'+oy+'px) translate(-50%,-50%)';
      line.style.width=Math.hypot(ox,oy)+'px';
      line.style.transform='rotate('+Math.atan2(oy,ox)+'rad)';
    });
  }
  function texture(image){
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }
  async function style(outline){
    const token=++generation;
    if(!textures.has(outline)){
      const images=await Promise.all(['deck','board','screen'].map(face=>loadPlate(face,outline)));
      if(token!==generation||dead)return;
      textures.set(outline,images.map(texture));
    }
    ink=outline;
    textures.get(ink).forEach((tex,i)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)});
    shown=true;
    draw(performance.now());
  }
  const wake=()=>{if(shown&&!dead&&!paused&&!raf)raf=requestAnimationFrame(t=>{raf=0;draw(t)})};
  function draw(time){
    if(!shown||paused||dead)return;
    const w=slot.clientWidth,h=slot.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(devicePixelRatio||1,2.2,Math.sqrt(2200000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;gl.viewport(0,0,width,height)}
    if(move){
      const t=reduced.matches?1:clamp((time-move.start)/620,0,1);
      const k=t*t*(3-2*t);
      pose=move.from.map((n,i)=>n+(presets[id][i]-n)*k);
      pose[4]+=Math.sin(Math.PI*k)*18;
      zoom=move.zoom*(1-k)+k;
      if(t===1){move=null;rotated=false}
    }
    const view=project(pose,zoom,rotated);
    gl.uniformMatrix3fv(u.basis,false,view.basis);
    gl.uniform3f(u.focus,0,pose[2],pose[3]);
    gl.uniform2f(u.hinge,view.ct,view.st);
    gl.uniform1f(u.distanceToFocus,view.range);
    gl.uniform1f(u.angle,pose[0]*rad);
    gl.uniform1f(u.reveal,pose[6]);
    gl.uniform1f(u.ink,ink?1:0);
    const t=spinStart===null||reduced.matches?1:clamp((time-spinStart)/4800,0,1);
    gl.uniform1f(u.spin,id==='fans'&&t<1?Math.PI*6*(2*t-t*t):0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,count);
    labels(view);
    if(move||t<1)wake();
    if(!move)canvas.dataset.view=id;
  }
  function select(view,instant=false){
    if(!Object.hasOwn(presets,view)||dead)return;
    id=view;
    spinStart=view==='fans'?performance.now():null;
    delete canvas.dataset.view;
    if(!shown||instant||paused||reduced.matches){
      pose=presets[id].slice();zoom=1;rotated=false;move=null;
    }else move={start:performance.now(),from:pose.slice(),zoom};
    wake();
  }
  function orbit(horizontal,vertical,scale=1){
    if(move){
      // Finish revealing the right component if a drag interrupts the dolly.
      pose[6]=presets[id][6]; move=null;
    }
    rotated=true;
    pose[0]=clamp(pose[0]+horizontal,-74,74);
    pose[1]=clamp(pose[1]+vertical,6,82);
    zoom=clamp(zoom*scale,.76,1.65);
    changed();wake();
  }
  const resize=new ResizeObserver(wake);resize.observe(slot);
  canvas.addEventListener('webglcontextlost',failed,{once:true});
  canvas.addEventListener('keydown',e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const keys={ArrowUp:[0,7],ArrowDown:[0,-7],ArrowLeft:[-10,0],ArrowRight:[10,0],
      '+':[0,0,1.12],'=':[0,0,1.12],'-':[0,0,1/1.12]};
    if(e.key==='0')select(id);
    else if(Object.hasOwn(keys,e.key)){e.preventDefault();orbit(...keys[e.key])}
  });
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0||drag)return;
    drag=e;canvas.setPointerCapture(e.pointerId);canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove',e=>{
    if(drag?.pointerId!==e.pointerId)return;
    const speed=128/Math.max(canvas.clientWidth,360);
    orbit((drag.clientX-e.clientX)*speed,(e.clientY-drag.clientY)*speed);
    drag=e;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;canvas.classList.remove('dragging');wake()});
  canvas.addEventListener('dblclick',()=>select(id));
  return {
    select,style,
    pause(state){paused=state;if(state){cancelAnimationFrame(raf);raf=0}else wake()},
    close(){
      dead=true;generation++;cancelAnimationFrame(raf);resize.disconnect();
      textures.forEach(list=>list.forEach(tex=>gl.deleteTexture(tex)));
      slot.replaceChildren();
    }
  };
};
})();
