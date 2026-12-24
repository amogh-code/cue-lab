const HEAD = `#version 300 es
precision highp float;
precision highp int;
`;

const COMMON = `
uniform vec3 uEye; uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunCol;
uniform vec3 uLow; uniform vec3 uMid; uniform vec3 uHigh; uniform vec4 uSkyA; uniform vec4 uSkyB; uniform vec3 uCloudCol;
uniform vec3 uFog; uniform vec2 uFogK; uniform float uExposure;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p=fract(p*vec3(443.897,441.423,437.195)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vnoise(p); p=p*2.03+vec2(17.,9.2); a*=.5; } return s; }
// uSkyA: sun size, stars, clouds, aurora. uSkyB: mode (0 air, 1 water, 2 space, 3 none).
vec3 skyAt(vec3 d){
  float h=d.y; float sunA=max(dot(d,uSunDir),0.);
  if(uSkyB.x>2.5) return uFog;
  if(uSkyB.x>.5&&uSkyB.x<1.5){
    vec3 c=mix(uLow,uMid,smoothstep(-.35,.25,h)); c=mix(c,uHigh,smoothstep(.2,1.,h));
    float ray=fbm(vec2(atan(d.x,d.z)*7.,uTime*.12))*fbm(vec2(atan(d.x,d.z)*13.+4.,-uTime*.08));
    return c+uSunCol*ray*smoothstep(-.1,.9,h)*.9;
  }
  vec3 c=mix(uLow,uMid,smoothstep(0.,.28,h)); c=mix(c,uHigh,smoothstep(.18,.85,h));
  if(uSkyA.y>0.){ vec3 g=d*140.; vec3 ip=floor(g); float s=hash3(ip); vec3 f=fract(g)-.5;
    float tw=.65+.35*sin(uTime*2.+s*900.); c+=vec3(.9,.95,1.)*smoothstep(.994-.006*uSkyA.y,1.,s)*smoothstep(.42,.05,length(f))*tw*uSkyA.y*smoothstep(-.02,.25,h+uSkyB.x); 
    if(uSkyB.x>1.5){ float band=exp(-pow(dot(d,normalize(vec3(.4,.75,.3)))*3.,2.)); c+=vec3(.35,.3,.5)*band*fbm(d.xz*4.+d.y*3.)*.35; } }
  if(uSkyA.w>0.&&h>.02){ vec2 p=d.xz/(h+.18); float a=0.; for(int i=0;i<5;i++){ float fi=float(i); float w=fbm(vec2(p.x*.55+fi*3.1+uTime*.015,fi*2.+uTime*.02)); float l=abs(p.y-(-1.2-fi*.55)-(w-.5)*2.6); a+=exp(-l*3.2)*(.5+.5*vnoise(vec2(p.x*9.+fi*9.,uTime*.25+fi)))*exp(-fi*.25); }
    float f=smoothstep(.02,.22,h)*smoothstep(.95,.35,h); c+=mix(vec3(.08,.95,.5),vec3(.5,.22,.95),smoothstep(.15,.6,h))*a*f*uSkyA.w; }
  c+=uSunCol*(pow(sunA,6.)*.10+pow(sunA,48.)*.28);
  if(uSkyA.x>0.) c=mix(c,uSunCol*2.6,smoothstep(1.-uSkyA.x*.0022-.0004,1.-uSkyA.x*.0022+.0002,sunA));
  if(uSkyA.z>0.&&h>.01){ vec2 p=d.xz/(h+.12)*.55; float n=fbm(p*1.6+vec2(uTime*.012,0.)); float n2=fbm(p*1.6+uSunDir.xz*.35+vec2(uTime*.012,0.));
    float k=smoothstep(1.-uSkyA.z*.62,1.12-uSkyA.z*.4,n+.18)*smoothstep(.01,.16,h); vec3 cc=uCloudCol*(.78+clamp((n-n2)*2.6,-.25,.6))+uSunCol*pow(sunA,8.)*.3; c=mix(c,cc,k*.92); }
  return c;
}
vec3 fogged(vec3 c,vec3 p){ vec3 v=p-uEye; float d=length(v); float f=1.-exp(-pow(d*uFogK.x,1.35)); float s=pow(max(dot(v/d,uSunDir),0.),6.); return mix(c,mix(uFog,uFog+uSunCol*.35,s*uFogK.y),f); }
vec3 tone(vec3 c){ c*=uExposure; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); return pow(clamp(c,0.,1.),vec3(1./2.2)); }
float grain(){ return (hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018; }
`;

export const MESH_VS = HEAD + `
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec4 aCol; layout(location=3) in vec2 aX;
uniform mat4 uVP; uniform mat4 uModel; uniform mat4 uShadowVP; uniform float uTime; uniform float uWind; uniform float uFlip;
out vec3 vPos; out vec3 vNor; out vec4 vCol; out float vGloss; out vec4 vSh;
void main(){
  vec4 p=uModel*vec4(aPos,1.);
  float s=aX.x*uWind; if(s>0.){ float ph=dot(p.xz,vec2(.35,.27)); p.x+=s*(sin(uTime*1.3+ph)*.55+sin(uTime*2.7+ph*2.1)*.18); p.z+=s*cos(uTime*1.1+ph)*.3; }
  vPos=p.xyz; vNor=mat3(uModel)*aNor; vCol=vec4(pow(aCol.rgb,vec3(2.2)),aCol.a); vGloss=aX.y; vSh=uShadowVP*p;
  gl_Position=uVP*p;
}`;

export const MESH_FS = HEAD + COMMON + `
in vec3 vPos; in vec3 vNor; in vec4 vCol; in float vGloss; in vec4 vSh;
uniform vec3 uAmbUp; uniform vec3 uAmbDown; uniform float uHasShadow; uniform highp sampler2DShadow uShadow; uniform float uClip; uniform float uCaustic; uniform float uLinear; uniform float uBare;
out vec4 o;
float lit(){ if(uHasShadow<.5) return 1.; vec3 q=vSh.xyz/vSh.w*.5+.5; if(any(lessThan(q,vec3(0.)))||any(greaterThan(q,vec3(1.)))) return 1.;
  float t=1./2048.; float s=0.; for(int i=0;i<4;i++){ vec2 k=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.); s+=texture(uShadow,vec3(q.xy+k*t,q.z-.0016)); } return s*.25; }
void main(){
  if(vPos.y<uClip) discard;
  vec3 n=normalize(vNor); vec3 v=normalize(uEye-vPos);
  if(uBare>1.5){ vec3 b=uBare>2.5?vec3(.5):vCol.rgb; o=vec4(pow(b*(.42+.5*max(dot(n,normalize(vec3(.45,.8,.4))),0.)+.16*max(n.z,0.)),vec3(.4545)),1.); return; }
  float nl=max(dot(n,uSunDir),0.); float sh=nl>0.?lit():0.;
  vec3 amb=mix(uAmbDown,uAmbUp,n.y*.5+.5);
  vec3 c=vCol.rgb*(amb+uSunCol*nl*sh);
  if(uCaustic>0.){ float k=pow(1.-abs(vnoise(vPos.xz*.9+uTime*.35)-vnoise(vPos.xz*1.1-uTime*.3+7.)),14.); c+=vCol.rgb*uSunCol*k*uCaustic*max(n.y,0.)*sh; }
  vec3 hv=normalize(v+uSunDir); c+=uSunCol*pow(max(dot(n,hv),0.),mix(12.,90.,vGloss))*vGloss*sh*1.2;
  c+=vGloss*.22*pow(1.-max(dot(n,v),0.),4.)*amb;
  c=mix(c,vCol.rgb*1.7,vCol.a);
  if(uBare<.5) c=fogged(c,vPos);
  o=vec4(uLinear>.5?c/(1.+c):tone(c)+grain(),1.);
}`;

export const DEPTH_FS = HEAD + `out vec4 o; void main(){ o=vec4(1.); }`;

export const SKY_VS = HEAD + `
uniform mat4 uInvVP; uniform vec3 uEye; out vec3 vDir;
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2)*2.-1.; vec4 q=uInvVP*vec4(p,1.,1.); vDir=q.xyz/q.w-uEye; gl_Position=vec4(p,1.,1.); }`;
export const SKY_FS = HEAD + COMMON + `
in vec3 vDir; uniform float uLinear; out vec4 o; void main(){ vec3 c=skyAt(normalize(vDir)); o=vec4(uLinear>.5?c/(1.+c):tone(c)+grain(),1.); }`;

export const WATER_VS = HEAD + `
uniform mat4 uVP; uniform vec4 uPlane; out vec3 vPos; out vec4 vClip;
void main(){ vec2 k=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; vPos=vec3(k.x*uPlane.x,uPlane.y,k.y*uPlane.x+uPlane.z); vClip=uVP*vec4(vPos,1.); gl_Position=vClip; }`;
export const WATER_FS = HEAD + COMMON + `
in vec3 vPos; in vec4 vClip; uniform sampler2D uMirror; uniform vec3 uWater; uniform vec2 uWaterK; out vec4 o;
void main(){
  vec3 v=uEye-vPos; float dist=length(v); v/=dist; vec2 p=vPos.xz; float t=uTime;
  vec2 g=vec2(vnoise(p*1.3+vec2(t*.6,t*.2))-vnoise(p*1.3+vec2(.12,0.)+vec2(t*.6,t*.2)),vnoise(p*1.3+vec2(t*.6,t*.2))-vnoise(p*1.3+vec2(0.,.12)+vec2(t*.6,t*.2)))*3.2;
  g+=vec2(vnoise(p*.35-vec2(t*.22,0.))-vnoise(p*.35+vec2(.1,0.)-vec2(t*.22,0.)),vnoise(p*.35-vec2(t*.22,0.))-vnoise(p*.35+vec2(0.,.1)-vec2(t*.22,0.)))*4.;
  g*=uWaterK.y/(1.+dist*.02); vec3 n=normalize(vec3(g.x,1.,g.y));
  float f=.03+.97*pow(1.-max(dot(n,v),0.),5.);
  vec2 uv=vClip.xy/vClip.w*.5+.5; uv+=n.xz*.13; vec3 m=texture(uMirror,clamp(uv,.002,.998)).rgb; m=m/(1.001-min(m,vec3(.985)));
  vec3 c=mix(uWater*(.55+.45*max(uSunDir.y,0.))*(.6+dot(uSunCol,vec3(.2))),m,clamp(f+.18,0.,1.));
  vec3 r=reflect(-v,n); c+=uSunCol*pow(max(dot(r,uSunDir),0.),220.)*2.2;
  c=fogged(c,vPos); o=vec4(tone(c)+grain(),mix(1.,clamp(f+.45,0.,1.),uWaterK.x));
}`;

export const GLOW_VS = HEAD + `
layout(location=0) in vec4 aAt; layout(location=1) in vec4 aCol; layout(location=2) in float aFlick;
uniform mat4 uVP; uniform vec3 uRight; uniform vec3 uUp; uniform float uTime; out vec2 vK; out vec3 vCol; out vec3 vPos;
void main(){ vec2 k=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; float s=aAt.w*(1.+aFlick*.16*sin(uTime*9.+aAt.x*7.)*sin(uTime*13.7+aAt.z*3.));
  vPos=aAt.xyz; vec3 p=aAt.xyz+(uRight*k.x+uUp*k.y)*s; vK=k; vCol=pow(aCol.rgb,vec3(2.2))*aCol.a; gl_Position=uVP*vec4(p,1.); }`;
export const GLOW_FS = HEAD + COMMON + `
in vec2 vK; in vec3 vCol; in vec3 vPos; out vec4 o;
void main(){ float r=length(vK); if(r>1.) discard; float a=pow(1.-r,3.)*.75+smoothstep(.16,.06,r)*.9; float f=exp(-length(vPos-uEye)*uFogK.x*.6); o=vec4(vCol*a*f*uExposure,1.); }`;

export const DUST_VS = HEAD + `
uniform mat4 uVP; uniform vec3 uRight; uniform vec3 uUp; uniform float uTime; uniform vec3 uBox; uniform vec3 uSpeed; uniform vec4 uDust; uniform vec3 uCenter; uniform vec3 uEye;
out vec2 vK; out float vA; out vec3 vPos;
float h1(float n){ return fract(sin(n*127.1)*43758.5453); }
void main(){
  float id=float(gl_InstanceID); vec3 s=vec3(h1(id+.1),h1(id+31.7),h1(id+77.3)); float r=h1(id+5.5);
  vec3 p=s*uBox+uSpeed*uTime*(.7+.6*r); p+=uDust.x*vec3(sin(uTime*.7+r*40.),sin(uTime*.5+r*70.),cos(uTime*.6+r*55.));
  p=mod(p,uBox)-uBox*.5+uCenter; vPos=p;
  vec2 k=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.; vK=k; float z=uDust.y*(.55+.9*r);
  vec3 q; if(uDust.z>.5&&uDust.z<1.5){ vec3 d=normalize(uSpeed); vec3 side=normalize(cross(d,p-uEye)); q=p+d*k.y*z*14.+side*k.x*z*.35; }
  else if(uDust.z>1.5&&uDust.z<2.5){ float a=uTime*(1.+r*2.)+r*20.; q=p+(uRight*cos(a)+vec3(0.,sin(a),0.))*k.x*z+(uUp*cos(a*.7)+uRight*.4)*k.y*z*.6; }
  else q=p+(uRight*k.x+uUp*k.y)*z;
  float d=length(p-uEye); vA=smoothstep(.4,2.5,d)*smoothstep(uBox.x*.62,uBox.x*.3,length(p.xz-uCenter.xz)); if(uDust.z>2.5) vA*=.5+.5*sin(uTime*(1.+r*1.7)+r*90.);
  gl_Position=uVP*vec4(q,1.);
}`;
export const DUST_FS = HEAD + COMMON + `
in vec2 vK; in float vA; in vec3 vPos; uniform vec4 uDustCol; uniform vec4 uDust; out vec4 o;
void main(){ float r=length(vK); float a; if(uDust.z>.5&&uDust.z<1.5) a=(1.-abs(vK.x))*(1.-vK.y*vK.y); else if(uDust.z>1.5&&uDust.z<2.5) a=smoothstep(1.,.8,r); else a=uDust.z>2.5?pow(max(1.-r,0.),2.)*1.6:smoothstep(1.,.35,r);
  float f=exp(-pow(length(vPos-uEye)*uFogK.x,1.35)); a*=vA*uDustCol.a*mix(.35,1.,f); if(a<.01) discard; o=vec4(tone(uDustCol.rgb),a); }`;
