// Landing background — a field of liquid-glass "scales", thousands of them, that shutter like
// grass in the wind. Calm, ambient; separate from the descent field. WebGL1.
precision highp float;
uniform vec2 u_res; uniform float u_time; uniform vec2 u_ptr;   // u_ptr = pointer/tilt 0..1
#define TAU 6.2831853
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p),f=fract(p),u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x), u.y); }
mat2 rot(float a){ float s=sin(a),c=cos(a); return mat2(c,-s,s,c); }

// one fractal layer of glassy scales, fluttering in a travelling wind
vec3 scaleLayer(vec2 uv, float dens, float t, float seed, vec3 tint){
  float wind = vnoise(uv*1.1 + vec2(t*0.22, t*0.10) + seed)*0.7
             + vnoise(uv*3.0 - vec2(t*0.5, 0.0) + seed*2.0)*0.3;     // travelling gusts across the field
  vec2 g = uv*dens; g.x += 0.5*floor(g.y);                          // brick offset → overlapping scales
  vec2 id = floor(g); vec2 f = fract(g) - 0.5;
  float r = hash(id + seed); float ph = r*TAU;
  float flick = sin(t*2.6 + ph + uv.x*4.0) * wind;                  // each scale shutters with the gust
  f += vec2(flick*0.16, flick*0.05);
  float d = length(f*vec2(1.7,1.0));                                // tall lens — blade-ish
  float body = smoothstep(0.5, 0.33, d);
  vec2 hl = f - vec2(0.10*sin(t*1.4+ph), 0.16);
  float spec = pow(max(0.0, 1.0 - length(hl)*2.3), 6.0);           // liquid-glass glint
  float rim = smoothstep(0.33,0.5,d) * smoothstep(0.56,0.4,d);     // glassy refractive edge
  vec3 irid = 0.5+0.5*cos(TAU*(vec3(0.0,0.33,0.67)+r+wind*0.4));
  return (tint*body*(0.44+0.6*wind) + irid*rim*0.4 + spec*(0.3+0.5*wind)) * (0.58+0.34*r);
}

void main(){
  vec2 uv=(gl_FragCoord.xy-0.5*u_res)/min(u_res.x,u_res.y);
  float t=u_time*0.5;                                              // calm pace
  vec3 col = mix(vec3(0.020,0.015,0.050), vec3(0.072,0.052,0.155), gl_FragCoord.y/u_res.y);   // deep-water base (quieter)
  vec2 par = (u_ptr-0.5)*0.10;                                     // gentle parallax
  vec2 suv = rot(0.20)*uv;                                         // scales sit slightly sideways
  col += scaleLayer(suv + par,         30.0, t,      0.0, vec3(0.42,0.35,0.74))*0.32;   // coarse violet (subtle)
  col += scaleLayer(suv*1.7 + par*1.5, 48.0, t*1.2,  7.3, vec3(0.20,0.52,0.56))*0.22;   // mid teal
  col += scaleLayer(suv*2.7 + par*2.0, 66.0, t*0.8,  3.1, vec3(0.58,0.46,0.30))*0.13;   // fine gold
  float r=length(uv);
  col += vec3(0.45,0.45,0.85)*smoothstep(0.95,0.0,r)*0.10;         // soft centre glow
  col += vec3(0.5,0.55,0.95)*smoothstep(0.55,0.0,length(uv-(u_ptr-0.5)*2.0))*0.10;     // pointer reactivity
  col *= 1.0 - 0.4*smoothstep(0.55,1.45,r);                        // vignette
  col = pow(max(col,0.0), vec3(0.92));
  gl_FragColor=vec4(col,1.0);
}
