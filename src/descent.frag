precision highp float;uniform vec2 u_res;uniform float u_time,u_breath,u_coh,u_dep,u_voice;uniform vec2 u_tilt;
#define PI 3.14159265
#define TAU 6.2831853
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 hash2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);vec2 u=f*f*(3.0-2.0*f);float a=hash(i),b=hash(i+vec2(1,0)),c=hash(i+vec2(0,1)),d=hash(i+vec2(1,1));return mix(mix(a,b,u.x),mix(c,d,u.x),u.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*vnoise(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return s;}
mat2 rot(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}
float kali(vec2 z,vec2 c,out float orbit){float m=1e9;orbit=0.0;for(int i=0;i<7;i++){z=abs(z)/max(dot(z,z),1e-4)-c;m=min(m,dot(z,z));orbit+=length(z);}return m;}
// sparse star layer — random-placed, smooth, slow twinkle (no lattice)
float starLayer(vec2 uv,float scale,float dens,float tw,float t){
 uv=rot(scale)*uv*scale;vec2 id=floor(uv),f=fract(uv)-0.5;float pr=hash(id+11.7);
 if(pr<1.0-dens)return 0.0;vec2 o=(hash2(id)-0.5)*0.7;float d=length(f-o);
 float b=smoothstep(0.055,0.0,d);return b*(0.4+0.6*pr)*(0.55+0.45*sin(t*tw+pr*40.0));}
// pulsar/quasar beacon — bright core + diffraction spikes + pulse
// wormhole as CURVED SPACE: radial lens + frame-drag swirl pulling the field into a dark throat
vec2 wormhole(vec2 uv,float t,float wh){
 if(wh<=0.001) return uv;
 float r=length(uv)+1e-4,a=atan(uv.y,uv.x);
 a+=wh*0.85/(r+0.30)+t*wh*wh*0.10;              // swirl tightens toward the throat; travel eases in (wh²) very gently
 float rw=r-wh*0.30/(r+0.32);                    // radial lensing draws space inward
 rw=max(rw,0.0009);
 return vec2(cos(a),sin(a))*rw;}
// cosmic dust + stars, evaluated in whatever (warped) space it is handed → it bends too
vec3 cosmicTint(vec2 q,float t){
 float nb=fbm(q*1.3+vec2(0.0,t*0.03));
 vec3 neb=mix(vec3(0.16,0.05,0.32),vec3(0.05,0.20,0.38),smoothstep(0.2,0.7,nb))*0.7;
 float s=starLayer(q,9.0,0.5,1.2,t)+starLayer(q,17.0,0.4,2.0,t)*0.6;
 return neb+vec3(0.85,0.92,1.0)*s;}
// entropic chaos — churning, ridged, static
vec3 chaosField(vec2 uv,float t){vec2 p=uv*3.0;
 vec2 w=p+1.4*vec2(fbm(p*1.3+t*0.4),fbm(p*1.3-t*0.33+5.0));
 float n=fbm(w*1.7+t*0.28);float rb=1.0-abs(2.0*n-1.0);float ridge=rb*rb*rb;
 float grain=hash(uv*880.0+floor(t*28.0));
 vec3 col=mix(vec3(0.05,0.045,0.08),vec3(0.46,0.42,0.52),n);
 col+=vec3(0.95,0.32,0.18)*ridge*0.75;col+=(grain-0.5)*0.16;col*=0.7+0.6*n;return col;}
vec3 fractalField(vec2 uv,float t,float dep){
 float n1=fbm(uv*1.7+vec2(t*0.05,0.0)),n2=fbm(uv*1.7+vec2(4.0,-t*0.04));
 vec2 fuv=uv+(vec2(n1,n2)-0.5)*(0.18+0.35*dep);
 vec2 c=vec2(0.62+0.20*sin(t*0.061)+0.08*sin(t*0.029+1.3),0.60+0.20*cos(t*0.047)+0.08*sin(t*0.017+2.1));
 c=mix(vec2(0.92,0.70),c,0.5+0.5*dep);
 float orbit;float m=kali(fuv*(1.0+0.6*dep),c,orbit);
 float frac=exp(-m*mix(6.0,15.0,dep));float fila=0.5+0.5*sin(orbit*1.2-t*0.5);
 float pat=smoothstep(0.12,0.70,frac*(0.62+0.42*fila));
 float ang=atan(uv.y,uv.x),r=length(uv);
 vec3 spectral=0.5+0.5*cos(TAU*(vec3(0.0,0.33,0.67)+ang/TAU+r*0.45+orbit*0.05+t*0.04));
 vec3 irid=0.5+0.5*cos(TAU*(vec3(0.0,0.33,0.67)+orbit*0.14+m*2.0+0.3*dep));
 vec3 base=mix(vec3(0.86,0.84,0.98),vec3(1.0,0.85,0.5),smoothstep(0.0,0.85,dep));
 vec3 structure=mix(base,mix(spectral,irid,0.5),0.5+0.4*dep);
 vec3 bg=mix(vec3(0.22,0.16,0.40),base*0.5,0.4);
 vec3 col=mix(bg,structure,pat);col+=structure*pat*pat*(0.4+0.6*dep);
 col+=mix(base,vec3(1.0,0.95,0.82),dep)*smoothstep(0.34,0.0,r)*(0.4+0.8*dep);
 return col;}
void main(){
 vec2 uv=(gl_FragCoord.xy-0.5*u_res)/min(u_res.x,u_res.y);float t=u_time,dep=u_dep,br=u_breath;
 float syn=clamp(u_coh*1.05,0.0,1.0);
 uv*=(1.12-0.18*br);uv+=u_tilt*(0.05+0.10*dep);uv=rot(0.05*sin(t*0.045)*(1.0-0.5*syn))*uv;  // gentle sway, not a continuous spin
 float r=length(uv);                            // computed once; uv is fixed from here on
 // cluster field for particle-style dissolves (one sample, reused) — drifting blobs
 float cm=fbm(uv*4.3+vec2(t*0.05,-t*0.045))*0.7+fbm(uv*9.0-vec2(0.0,t*0.06))*0.3;
 vec3 col;
 if(syn<0.5){                                   // chaos dissolves into the fractal (clusters coalesce)
   float f=smoothstep(0.10,0.52,syn);
   float reveal=1.0-smoothstep(f-0.16,f+0.16,cm);
   float ent=1.0-smoothstep(0.0,0.5,syn);
   float dn=fbm(uv*2.0+t*0.3);vec2 cuv=uv+ent*0.30*vec2(dn-0.5,fbm(uv*2.0+vec2(5.0,-t*0.25))-0.5);
   vec3 A=chaosField(cuv,t);
   vec3 B=fractalField(uv,t,dep);
   col=mix(A,B,reveal);
   float sd=(cm-f)/0.10;col+=vec3(0.7,0.6,1.0)*exp(-sd*sd)*reveal*(1.0-reveal)*1.6; // shimmer where it forms
 } else {                                        // fractal SPACE curves into a wormhole; cosmos coalesces
   float wh=smoothstep(0.5,1.0,syn)*(0.4+0.6*dep);
   vec2 q=wormhole(uv,t,wh);                      // the visualization itself bends into the throat
   vec3 fr=fractalField(q,t,dep);
   float f=smoothstep(0.5,0.95,syn);
   float reveal=1.0-smoothstep(f-0.18,f+0.18,cm);
   col=fr+cosmicTint(q,t)*reveal;             // stars/dust emerge in clusters, bent by the same space
   col*=mix(1.0,0.42+0.58*smoothstep(0.0,0.24,r),wh);   // dark throat (no glare), deepens as it opens
   float sd2=(cm-f)/0.12;col+=vec3(0.55,0.65,1.0)*exp(-sd2*sd2)*reveal*(1.0-reveal)*1.0; // emergence shimmer
 }
 col+=mix(vec3(0.6,0.7,1.0),vec3(1.0,0.95,0.82),dep)*u_voice*(0.4+smoothstep(0.7,0.0,r))*0.7;col*=1.0+0.15*u_voice;
 col*=0.9+0.16*br;col*=1.0-0.34*smoothstep(0.7,1.65,r);
 col=pow(max(col,0.0),vec3(0.9));col+=(hash(gl_FragCoord.xy+t)-0.5)*0.012;
 gl_FragColor=vec4(col,1.0);}
