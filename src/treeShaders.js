// Generated from christmas_tree.py (GLSL 330 -> WebGL2)
export const POINT_VERTEX = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 viewport;
uniform vec2 framing;  // camera target height and framing scale
uniform float time;
uniform int halos;
in vec3 position;
in vec3 pigment;
in float size;
in float glyph;
in float material;
in float phase;
in vec3 normal;
in vec3 cue;
in vec3 anchor;
flat out int letter;
flat out int kind;
out vec3 ink;
out float opacity;
const float pitch = 0.15;
vec3 spin(vec3 p, float a) {
    return vec3(cos(a)*p.x + sin(a)*p.z, p.y, -sin(a)*p.x + cos(a)*p.z);
}
const int GROUND = 0;
const int NEEDLE = 1;
const int METAL = 2;
const int LIGHT = 3;
const int STAR = 4;
const int SNOW = 5;
const int PARCEL = 6;
const int TRUNK = 7;
const int WIRE = 8;
const int RIBBON = 9;
const int BOW = 10;
const int SEED = 11;
const int EMBER = 12;
const int GLINT = 13;
const int TRAIL = 14;
float smoother(float x) {
    return x*x*x*(x*(x*6.0-15.0)+10.0);
}
vec3 bezier(vec3 a, vec3 b, vec3 c, vec3 d, float u) {
    return mix(mix(mix(a,b,u), mix(b,c,u),u), mix(mix(b,c,u), mix(c,d,u),u),u);
}

// cue = start time, duration, path variation. All displacements are in tree space.
void choreograph(inout vec3 p, inout float pointSize, out float accent) {
    float age = time - cue.x;
    float u = clamp(age/cue.y, 0.0, 1.0);
    float e = smoother(u);
    float seed = cue.z;
    accent = 0.0;
    if (kind == SEED) {
        float release = 1.0-smoothstep(2.0, 2.78, time);
        if (seed < 0.0) {
            opacity = 0.74*e*release;
        } else {
            p = spin(p, 3.65*e);
            p.xz *= 1.0 - 0.98*e;
            p.y = mix(p.y, 0.12, e) + 0.39*sin(3.14159*u);
            opacity = smoothstep(0.0,0.24,u)*release*(1.0-0.8*e);
        }
    } else if (kind == TRUNK && u < 1.0) {
        p.y = mix(max(0.07,p.y-0.80),p.y,e);
        p.xz = spin(p, 2.1*(1.0-e)).xz;
        opacity = smoothstep(0.0,0.33,u);
        accent = 0.40*(1.0-e);
    } else if (kind == NEEDLE && u < 1.0) {
        vec3 limb = p - anchor;
        if (seed < 0.14) {
            float a = phase + 1.9;
            vec3 drift = vec3(cos(a),0,sin(a));
            vec3 source = p + drift*(0.62+0.78*seed/0.14) + vec3(0,0.60,0);
            p = bezier(source, source + cross(drift,vec3(0,0.52,0)),
                       p + 0.47*drift - vec3(0,0.22,0), p, e);
        } else {
            float spring = sin(9.0*u)*exp(-3.2*u)*(1.0-u);
            p = anchor + spin(limb, 0.58*(1.0-e)) * (0.08 + 0.92*e);
            p.y += length(limb.xz)*(0.23*sin(3.14159*u) + 0.13*spring);
        }
        pointSize *= mix(0.48,1.0,e);
        opacity = smoothstep(0.0,0.28,u);
        accent = 0.14*(1.0-e);
    } else if (kind == WIRE || kind == LIGHT || kind == TRAIL) {
        if (age < 0.56) {
            vec3 radial = normalize(vec3(p.x,0.0,p.z));
            vec3 tangent = vec3(-radial.z,-0.12,radial.x);
            p += (0.61*tangent + 0.32*radial)*(1.0-e);
            opacity = smoothstep(0.0,0.37,u);
            accent = 0.97*(1.0-smoothstep(0.18,0.56,age));
            if (kind == WIRE) pointSize *= 1.0+1.6*accent;
            if (kind == TRAIL) {
                p += vec3(0.08*cos(phase), 0.19, 0.08*sin(phase))*smoothstep(0.1,0.55,age);
                opacity *= (1.0-smoothstep(0.18,0.55,age));
            }
        }
    } else if (kind == METAL || kind == GLINT) {
        float landed = age - cue.y;
        if (kind == GLINT) {
            opacity = 0.62*smoothstep(-0.09,0.02,landed)*(1.0-smoothstep(0.02,0.31,landed));
        } else {
            float swing = 0.045*sin(time*1.72 + seed);
            if (landed < 2.0) {
                float t = max(0.0,landed);
                swing += 0.27*sin(10.0*t)*exp(-3.6*t);
            }
            vec3 local = p-anchor;
            local.xy = mat2(cos(swing),sin(swing),-sin(swing),cos(swing))*local.xy;
            p = anchor + local;
            if (u < 1.0) {
                vec3 ray = vec3(cos(seed),0,sin(seed));
                vec3 across = vec3(-ray.z,0,ray.x);
                vec3 start = ray*(1.7 + 0.67*cos(seed*2.7)) + vec3(0,0.57+0.88*sin(seed*2.3),0);
                p = anchor + local*mix(0.40,1.0,e)
                    + bezier(start, start + across*0.78 + vec3(0,0.70,0),
                             across*(0.30+0.50*sin(seed)) + vec3(0,0.45,0), vec3(0), e);
                opacity = smoothstep(0.0,0.25,u);
            }
        }
    } else if ((kind == PARCEL || kind == RIBBON || kind == BOW) && u < 1.0) {
        vec3 local = p-anchor;
        if (kind == PARCEL) {
            p = anchor + spin(local,0.51*(1.0-e))*mix(1.34,1.0,e);
            p.y += (0.28+0.12*sin(phase))*(1.0-e);
        } else if (kind == RIBBON) {
            p = anchor + spin(local,0.68*(1.0-e))*(1.0+0.32*(1.0-e));
            p.y += 0.25*(1.0-e);
        } else {
            p = anchor + local*e + vec3(0,0.065*sin(3.14159*u),0);
        }
        opacity = smoothstep(0.0,0.40,u);
    } else if (kind == STAR) {
        if (seed < 0.0) {
            opacity = e;
        } else if (u < 1.0) {
            float a = floor(phase/2.0)*1.25664 + 6.65*e + 0.33*seed;
            float radius = (2.12 + 0.32*seed)*pow(max(0.0,1.0-e),0.64);
            vec3 path = vec3(radius*cos(a),mix(0.52 + seed*0.66,6.04,e),radius*sin(a));
            p = path + (p-vec3(0,6.04,0))*e;
            pointSize *= mix(1.66,1.0,e);
            opacity = smoothstep(0.0,0.18,u)*mix(0.39+0.51*seed,1.0,e);
            if (halos == 1) opacity *= 0.48*(1.0-e);
        }
        accent = 0.68*exp(-20.0*abs(time-15.39));
    } else if (kind == EMBER) {
        float drift = time-16.0;
        p = spin(p,0.19*drift + 0.11*sin(seed+drift*0.51));
        p.y += 0.20*sin(seed + drift*0.74);
        opacity = e*(0.14+0.67*pow(0.5+0.5*sin(seed+drift*0.97),2.0));
    }
}

void main() {
    kind = int(material);
    letter = int(glyph);
    // Continue turning from the staged reveal into the indefinite final scene.
    float angle = min(time, 16.0)*0.095 - 1.20; // stops turning once built, like the forest
    if (time < cue.x || (kind == SEED && time >= 2.78)
        || (kind == STAR && halos == 1 && cue.z >= 0.0 && time >= cue.x+cue.y)
        || (kind == TRAIL && time >= cue.x+0.55)
        || (kind == GLINT && (time < cue.x+cue.y-0.09 || time >= cue.x+cue.y+0.31))) {
        gl_Position = vec4(2,2,2,1);
        gl_PointSize = 1.0;
        return;
    }
    vec3 p = position;
    vec3 n = normalize(spin(normal, angle));
    opacity = 1.0;
    float pointSize = size;
    float accent;
    choreograph(p,pointSize,accent);
    if (kind == SNOW) {
        float speed = 0.24 + 0.16 * fract(phase * 2.71);
        p.y = mod(p.y + 2.0 - time * speed, 12.0) - 2.0;
        p.x += 0.34*sin(time*0.34 + phase + p.y*0.3);
        p.z += 0.19*cos(time*0.29 + phase);
        opacity = smoothstep(-1.0, 0.05, p.y) * (1.0 - smoothstep(8.8, 10.0, p.y));
        opacity *= smoothstep(1.48,3.8,time) * (0.64+0.36*smoothstep(15.32,16.0,time));
    } else if (kind == GROUND) {
        opacity *= smoothstep(0.4,3.0,time);
    } else if (kind == STAR) {
        p = spin(p, 0.44*sin(angle));
    } else {
        p = spin(p, angle);
    }
    vec3 camera = p - vec3(0, framing.x, 0);
    float cs = cos(pitch), sn = sin(pitch);
    float depth = 14.0 - (camera.z*cs + camera.y*sn);
    float halfH = framing.y * max(3.86, 2.26*viewport.y/viewport.x);
    vec2 scale = vec2(viewport.y / viewport.x, 1) * 14.0 / halfH;
    gl_Position = vec4(vec2(camera.x, camera.y*cs-camera.z*sn)*scale,
                       depth*(41.0/39.0)-80.0/39.0, depth);
    gl_PointSize = max(1.0, pointSize * viewport.y * 7.0 / (halfH*depth));
    vec3 key = normalize(vec3(-0.65, 0.81, 0.78));
    float diffuse = max(0.0, dot(n, key));
    ink = pigment;
    if (kind == NEEDLE || kind == TRUNK) {
        float rim = max(dot(n, normalize(vec3(0.64, 0.55, -0.65))), 0.0);
        float shade = 0.43 + 0.80*diffuse + 0.30*rim;
        float warmth = 0.5 + 0.5*sin(6.7*p.y + 2.1*p.z + time*0.73);
        ink *= shade * mix(0.78, 1.06, smoothstep(-1.3, 1.0, p.z));
        ink += vec3(0.085, 0.034, 0.004) * pow(warmth, 5.0) * diffuse;
    } else if (kind == METAL) {
        vec3 halfVector = normalize(key + normalize(vec3(0, 5.13, 13.84)-p));
        float highlight = pow(max(dot(n, halfVector), 0.0), 22.0);
        ink = pigment*(0.39 + 0.7*diffuse) + highlight*vec3(1.0, 0.89, 0.71);
    } else if (kind == LIGHT || kind == STAR) {
        float flicker = 0.78 + 0.22*sin(time*1.83 + phase);
        ink = pigment * (kind == LIGHT ? flicker : 1.0);
        if (halos == 1) {
            opacity *= flicker * (kind == LIGHT ? 0.19 + 0.78*smoothstep(-0.2,0.7,p.z) : 0.80);
        }
    } else if (kind == SNOW) {
        opacity *= (0.40 + 0.59*smoothstep(-8.0, 5.0, p.z)) * (0.81+0.19*sin(phase+time));
    } else if (kind == PARCEL || kind == RIBBON || kind == BOW || kind == WIRE) {
        ink *= 0.86 + 0.14*cos(angle - 0.3);
    }
    if (accent > 0.0) ink = mix(ink,vec3(1.0,0.81,0.42),accent);
    if (time > 15.37 && time < 16.0 && (kind == NEEDLE || kind == METAL || kind == LIGHT)) {
        float crest = 6.46 - 11.6*(time-15.37);
        float wave = 1.0 - smoothstep(0.0,0.75,abs(position.y-crest));
        ink += vec3(0.36,0.23,0.075)*wave;
    }
}
`;
export const POINT_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D atlas;
uniform int halos;
flat in int letter;
flat in int kind;
in vec3 ink;
in float opacity;
out vec4 frag;
void main() {
    vec2 uv = gl_PointCoord;
    if (halos == 1) {
        vec2 d = uv*2.0-1.0;
        float r = length(d);
        float a = exp(-3.9*r)*max(0.0, 1.0-r);
        if (kind == 4) {
            vec2 crossRay = abs(d);
            a += 0.18 * exp(-38.0*min(crossRay.x,crossRay.y)) * pow(max(1.0-r,0.0),2.0);
        }
        frag = vec4(ink, a*opacity);
    } else {
        vec2 cell = vec2(letter % 16, letter / 16);
        float coverage = texture(atlas, (cell + uv) / vec2(16, 6)).r;
        if (coverage < 0.067 || opacity < 0.01) discard;
        frag = vec4(ink, min(1.0, coverage*1.27)*opacity);
    }
}
`;
export const BACK_VERTEX = `#version 300 es
precision highp float;
precision highp int;
out vec2 uv;
void main() {
    vec2 corner = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
    uv = corner*2.0 - 1.0;
    gl_Position = vec4(uv, 0, 1);
}
`;
export const BACK_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
uniform vec2 viewport;
uniform vec2 framing;
uniform float time;
out vec4 frag;
void main() {
    vec2 q = uv * vec2(viewport.x/viewport.y, 1.0) * framing.y * max(3.86, 2.26*viewport.y/viewport.x);
    vec2 ground = (q - vec2(0,-framing.x*0.984)) / vec2(2.42, 0.27);
    float pool = exp(-dot(ground,ground)*1.5);
    float shadow = exp(-dot(ground*vec2(1.65,2.4),ground*vec2(1.65,2.4)));
    float air = exp(-dot(q*vec2(0.62,0.32),q*vec2(0.62,0.32)));
    float kindle = smoothstep(0.12,1.88,time)*(1.0-smoothstep(2.08,3.54,time));
    vec2 foot = ground * vec2(3.0,1.25);
    vec3 reflection = vec3(0.16,0.076,0.019)*kindle*exp(-dot(foot,foot));
    frag = vec4(reflection + smoothstep(-0.12,2.4,time)*(vec3(0.001,0.002,0.004) + air*vec3(0.008,0.021,0.021)
                + pool*(1.0-0.77*shadow)*vec3(0.085,0.12,0.135)), 1.0);
}
`;