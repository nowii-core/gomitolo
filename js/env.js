/* Cielo con nuvole, mare di nubi, acqua e lava (shader) */
(function () {
  const T = THREE;
  const col = (h) => new T.Color(h);
  const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*vn(p);p=p*2.03+17.1;a*=.5;}return v;}`;
  const WORLD = 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}';
  const DIR = new T.Vector3(-.45, .2, -.87).normalize();

  function sky(theme, time) {
    return new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { top: { value: col(theme.sky[0]) }, low: { value: col(theme.sky[1]) }, sun: { value: col(theme.sun) },
        dir: { value: DIR }, time, night: { value: theme.night ? 1 : 0 } },
      vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform vec3 top,low,sun,dir;uniform float time,night;varying vec3 v;${NOISE}
        void main(){vec3 d=normalize(v);float h=pow(clamp(d.y*1.7,0.,1.),.65);vec3 c=mix(low,top,h);
        float s=max(dot(d,dir),0.);c+=sun*(pow(s,900.)*1.6+pow(s,24.)*.28+pow(s,4.)*.1);
        if(d.y>0.){vec2 p=d.xz/(d.y+.18);float n=fbm(p*1.7+vec2(time*.008,0.));
          float m=smoothstep(.46,.78,n)*smoothstep(0.,.14,d.y);
          vec3 cc=mix(low*1.08,vec3(1.),.45*(1.-night))+sun*pow(s,5.)*.35;cc*=1.-night*.6;
          c=mix(c,cc,m*.85);
          if(night>0.5){vec2 g=floor(p*90.);c+=vec3(step(.992,h21(g)))*(1.-m)*smoothstep(.05,.3,d.y);}}
        gl_FragColor=vec4(c,1.);}`
    }));
  }

  function layer(kind, theme, time, y, opacity) {
    const a = kind === 'clouds' ? theme.cloud[0] : kind === 'sea' ? theme.water[1] : 0xffc02a;
    const b = kind === 'clouds' ? theme.cloud[1] : kind === 'sea' ? theme.water[0] : 0x3a0d06;
    const body = {
      clouds: `vec2 p=w.xz*.035+vec2(time*.012,0.);float n=fbm(p+fbm(p*1.6)*1.1);
        float m=smoothstep(.34,.72,n);float lit=smoothstep(.45,.85,fbm(p+fbm(p*1.6)*1.1+vec2(.09,.16)));
        vec3 c=mix(cb,ca,clamp(m*.7+(n-lit)*1.6+.15,0.,1.));float al=m*opacity;`,
      sea: `vec2 p=w.xz*.16;float e=.08;
        #define H(q) (fbm(q+time*.09)+fbm(q*2.1-time*.12)*.5)
        float n0=H(p);vec3 nr=normalize(vec3(n0-H(p+vec2(e,0.)),e*1.6,n0-H(p+vec2(0.,e))));
        vec3 ed=normalize(cameraPosition-w);float fr=pow(1.-max(dot(ed,nr),0.),3.);
        vec3 c=mix(cb,ca,smoothstep(.45,1.,n0));c=mix(c,skyc,fr*.85);
        c+=sunc*pow(max(dot(reflect(-ed,nr),dir),0.),90.)*1.3;
        c+=vec3(.8)*smoothstep(1.02,1.18,n0)*.5;float al=1.;`,
      lava: `vec2 p=w.xz*.07;float n=fbm(p+fbm(p*1.7+time*.05)*2.);float k=smoothstep(.38,.62,n);
        vec3 c=mix(ca*1.3,cb,k)+vec3(1.,.3,.05)*pow(1.-abs(n-.5)*2.,8.)*.6;float al=1.;`
    }[kind];
    const m = new T.Mesh(new T.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), new T.ShaderMaterial({
      transparent: kind === 'clouds', depthWrite: kind !== 'clouds', fog: false,
      uniforms: { time, ca: { value: col(a) }, cb: { value: col(b) }, opacity: { value: opacity },
        skyc: { value: col(theme.sky[1]) }, sunc: { value: col(theme.sun) }, dir: { value: DIR }, horizon: { value: col(theme.sky[1]) } },
      vertexShader: WORLD,
      fragmentShader: `uniform float time,opacity;uniform vec3 ca,cb,skyc,sunc,dir,horizon;varying vec3 w;${NOISE}
        void main(){${body}
        float far=smoothstep(60.,300.,distance(w.xz,cameraPosition.xz));
        gl_FragColor=vec4(mix(c,horizon,far),mix(al,1.,far*far));}`
    }));
    m.position.y = y;
    m.frustumCulled = false;
    return m;
  }
  window.Env = { sky, layer };
})();
