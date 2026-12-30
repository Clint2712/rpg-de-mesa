// Animações de tela cheia do combate. Uso: await efeito("corte", { foto, nome, foco }). A foto é uma função que recebe a imagem.
// Cada uma tem um desenho em WebGL ao fundo e, algumas, uma figura por cima.
(() => {
  const VERTICE = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const BASE = `precision highp float;
uniform vec2 tela; uniform float t, p; uniform vec3 cor;
float h(vec2 v){v=fract(v*vec2(.1031,.1030));v+=dot(v,v.yx+33.33);return fract((v.x+v.y)*v.x);}
vec2 h2(vec2 v){return vec2(h(v),h(v+71.7));}
float n(vec2 v){vec2 i=floor(v),f=fract(v);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 v){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(v);v=mat2(1.6,1.2,-1.2,1.6)*v;a*=.5;}return s;}
float S(float a,float b,float x){return smoothstep(a,b,x);}
float faixa(float a,float b){return S(0.,a,p)*(1.-S(b,1.,p));}
float seg(vec2 q,vec2 a,vec2 b){q-=a;b-=a;return length(q-b*clamp(dot(q,b)/dot(b,b),0.,1.));}
vec4 cena(vec2 u,vec2 m);
void main(){float menor=min(tela.x,tela.y);vec2 u=(gl_FragCoord.xy-.5*tela)/menor;vec4 c=cena(u,.5*tela/menor);c=clamp(c,0.,1.);gl_FragColor=vec4(c.rgb*c.a,c.a);}
`;
  // u: centro em 0, o lado menor da tela vai de -.5 a .5; m: metade da tela.
  const CENAS = {
    corte: `vec4 cena(vec2 u,vec2 m){
      vec2 d=normalize(vec2(1.,m.y/m.x*.8)),q=vec2(dot(u,d),dot(u,vec2(-d.y,d.x)));float L=length(m)*1.1;
      q.y+=.10*(q.x*q.x/(L*L)-.4);float av=mix(-L,L*1.3,S(.03,.17,p)),ja=S(av+.02,av-.05,q.x);
      float abre=.075*S(.12,.3,p)*(1.-S(.72,1.,p))+.004;float larg=abre*(1.-pow(abs(q.x)/L,2.))*(.8+.45*n(vec2(q.x*9.,1.)));
      float dist=abs(q.y)-larg;float dentro=S(.004,-.004,dist)*ja;
      vec3 c=mix(vec3(.20,.0,.01),vec3(.72,.04,.03),fbm(vec2(q.x*7.,q.y*24.))+.25*S(-.05,.0,dist));
      float borda=S(.016,.0,abs(dist))*ja;c=mix(c,vec3(1.,.93,.86),borda*(1.-S(.3,.75,p)*.65));
      float brilho=exp(-abs(q.y)*34.)*exp(-abs(q.x-av)*3.2)*(1.-S(.17,.32,p));
      float a=max(dentro,borda);
      vec2 g=vec2(q.x*13.,q.y*13.+p*p*9.);vec2 i=floor(g);float go=0.;
      for(int k=0;k<14;k++){float j=float(k);vec2 z=vec2(-L*.75+1.5*L*h(vec2(j,3.)),0.);float v=S(.12,.9,p);z+=vec2(.25*(h(vec2(j,5.))-.5),(h(vec2(j,8.))-.4)*.9)*v;z=z.x*d+z.y*vec2(-d.y,d.x);z.y-=1.1*v*v;float r=.008+.018*h(vec2(j,9.));go=max(go,S(r,r-.006,length((u-z)*vec2(1.,.75))));}
      go*=S(.12,.2,p)*(1.-S(.8,1.,p));c=mix(c,vec3(.62,.02,.02),go*(1.-a));a=max(a,go);
      c=mix(c,vec3(1.),brilho);a=max(a,brilho);
      float esc=.42*S(.05,.2,p)*(1.-S(.7,1.,p));return vec4(mix(vec3(.12,.0,.0),c,a/max(a+esc*(1.-a),.001)),a+esc*(1.-a));}`,
    furo: `vec4 cena(vec2 u,vec2 m){
      float bate=S(.16,.2,p),fim=1.-S(.75,1.,p),r=length(u),an=atan(u.y,u.x);
      float rb=.085*(1.+.35*(n(vec2(an*4.+20.,2.))-.5)+.2*(n(vec2(an*13.+50.,7.))-.5))*bate;
      float id=floor((an+3.1416)/6.2832*13.),fr=fract((an+3.1416)/6.2832*13.);float des=.5+.34*(n(vec2(r*13.,id*5.))-.5)+.16*(n(vec2(r*41.,id*3.))-.5);
      float alc=(.22+.75*h(vec2(id,4.)))*S(.16,.3,p)*length(m);float ra=S(.011,.002,abs(fr-des)*r*.48)*S(alc,alc-.12,r)*step(rb,r);
      float aro=abs(r-(.19+.13*h(vec2(id,8.)))*1.0-.03*fr);ra=max(ra,S(.0045,.001,aro)*bate*step(.35,h(vec2(id,2.))));
      float aro2=abs(r-(.36+.14*h(vec2(id,18.)))+.03*fr);ra=max(ra,S(.004,.001,aro2)*S(.2,.32,p)*step(.5,h(vec2(id,12.))));
      vec3 c=mix(vec3(.82,.9,.96),vec3(1.),ra);float a=ra*.95;
      float lasca=.16*h(vec2(id,floor(r*5.)))*S(alc*.9,.0,r)*bate;c=mix(vec3(.75,.85,.95),c,ra);a=max(a,lasca);
      float buraco=S(rb+.004,rb-.004,r);vec3 b=mix(vec3(.0),vec3(.25,.02,.02),S(rb*.5,rb,r)*fbm(u*30.));c=mix(c,b,buraco);a=max(a,buraco);
      float lab=S(.014,.0,abs(r-rb))*bate;c=mix(c,vec3(1.,.95,.9),lab*.8);a=max(a,lab*.9);
      float ve=S(.0,.17,p);vec2 vem=mix(vec2(m.x*1.5,m.y*1.2),vec2(0.),ve);vec2 dd=normalize(vec2(m.x*1.5,m.y*1.2));float lan=seg(u,vem,vem+dd*2.);float pon=dot(u-vem,dd);float larg=.022*S(.0,.14,pon)+.001;
      float some=1.-S(.19,.34,p);float l=S(larg+.004,larg,lan)*step(-.002,pon)*some;c=mix(c,mix(vec3(.95,.97,1.),vec3(.42,.27,.14),S(.13,.16,pon))*(.65+.5*S(.03,-.03,dot(u-vem,vec2(-dd.y,dd.x)))),l);a=max(a,l);
      float fl=exp(-r*6.)*S(.15,.18,p)*(1.-S(.18,.34,p));c=mix(c,vec3(1.),fl);a=max(a,fl);return vec4(c,a*fim);}`,
    impacto: `vec4 cena(vec2 u,vec2 m){
      float bate=S(.1,.14,p),fim=1.-S(.72,1.,p),r=length(u),an=atan(u.y,u.x);
      float f=1.-abs(2.*fbm(u*3.2+4.)-1.);float rac=S(.955,.995,f+.02*exp(-r*3.))*S(1.1*S(.1,.35,p),.0,r-.1);
      float id=floor((an+3.1416)*2.2282+.5*n(vec2(r*5.,2.)));float fx=fract((an+3.1416)*2.2282+.5*n(vec2(r*5.,2.)));rac=max(rac,S(.016,.003,abs(fx-.5+.3*(n(vec2(r*15.,id*4.))-.5))*r*.45)*S(.75*S(.1,.3,p)*(.5+h(vec2(id,1.))),.0,r)*bate);
      float on=abs(r-S(.1,.6,p)*1.3),a=S(.05,.0,on)*(1.-S(.3,.6,p));vec3 c=vec3(1.,.93,.8);
      float po=fbm(u*4.+vec2(0.,-t*.4))*S(.12,.3,p)*S(.9,.1,r);c=mix(mix(vec3(.56,.46,.36),vec3(.07,.04,.03),rac),c,a);a=max(max(a,rac),max(po*.8,.45*bate));
      float es=pow(max(0.,1.-abs(fract((an+3.1416)*1.9099)-.5)*3.2),1.)*S(.62*bate,.0,r)*(1.-S(.16,.34,p));c=mix(c,mix(vec3(1.,.75,.2),vec3(1.),S(.3,.0,r)),es);a=max(a,es);return vec4(c,a*fim);}`,
    bola: `vec4 cena(vec2 u,vec2 m){
      float ve=S(.0,.3,p);vec2 z=mix(vec2(-m.x*.9,m.y*1.1),vec2(0.),ve*ve);float ex=S(.28,.55,p),r=length(u-z);
      float R=mix(.09+.05*ve,length(m)*1.25,ex);vec2 q=(u-z)*mix(9.,2.6,ex);float f=fbm(q+vec2(fbm(q-t*2.),t*2.2));
      float d=(R-r)/R+ (f-.5)*mix(.9,.75,ex);
      vec2 dir=normalize(vec2(-m.x*.9,m.y*1.1));float ao=dot(u-z,dir),lado=abs(dot(u-z,vec2(-dir.y,dir.x)));float cauda=S(.0,.1,ao)*S(.75,.0,ao)*S(.12*(1.-ao),.0,lado+.07*(f-.3))*(1.-ex);
      d=max(d,cauda*.75);float ap=S(.55,1.,p);d-=ap*1.5*(.35+f);
      vec3 c=mix(vec3(.35,.02,.0),vec3(.96,.25,.02),S(.0,.25,d));c=mix(c,vec3(1.,.66,.12),S(.2,.55,d));c=mix(c,vec3(1.,.96,.75),S(.55,.95,d+(1.-ex)*.25));
      float a=S(.0,.12,d);float fum=S(.5,.8,p)*(1.-S(.8,1.,p))*fbm(u*3.-vec2(0.,t))*.8;return vec4(mix(vec3(.08,.06,.06),c,a),max(a,fum));}`,
    raio: `float galho(vec2 u,vec2 a,vec2 b,float s){vec2 d=b-a;float L=length(d);d/=L;float x=dot(u-a,d),y=dot(u-a,vec2(-d.y,d.x));float k=x/L;if(k<-.02||k>1.02)return 9.;
        y+=(fbm(vec2(x*5.,s))-.47)*.42*sin(clamp(k,0.,1.)*3.14159)+(n(vec2(x*38.,s+3.))-.5)*.035;return abs(y)+.5*S(.9,1.02,k)+.5*S(.1,-.02,k)*step(.5,0.);}
      vec4 cena(vec2 u,vec2 m){float a=0.,luz=0.;for(int i=0;i<4;i++){float j=float(i),ini=.02+.19*j,v=S(ini,ini+.02,p)*(1.-S(ini+.08,ini+.26,p));float s=j*7.+floor(t*16.);
        vec2 A=vec2((h(vec2(j,1.))-.5)*m.x*1.6,m.y*1.05),B=vec2((h(vec2(j,2.))-.5)*m.x*.9,-m.y*(.35+.6*h(vec2(j,6.))));float d=galho(u,A,B,s);
        for(int k=0;k<3;k++){float w=float(k);vec2 c0=mix(A,B,.25+.22*w);d=min(d,galho(u,c0,c0+vec2((h(vec2(w,j))-.5)*1.1,-.35-.2*w),s+w*3.)*1.7);}
        a+=(S(.011,.002,d)+.6*exp(-d*30.)+.16*exp(-d*7.))*v;luz+=v*(.22+.25*step(.55,h(vec2(floor(t*20.),j))));}
      float nu=fbm(u*2.+t*.2);vec3 c=mix(vec3(.10,.12,.32)*(.5+nu),vec3(.55,.72,1.),clamp(a*.9,0.,1.));c=mix(c,vec3(1.),S(.6,1.3,a));return vec4(c+luz*.25,clamp(a+faixa(.08,.7)*.62+luz*.2,0.,1.));}`,
    gelo: `vec4 cena(vec2 u,vec2 m){float f=faixa(.38,.7);vec2 g=u*5.,i=floor(g),fr=fract(g);float d1=9.,d2=9.;vec2 id=vec2(0.),o=vec2(0.);
      for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 k=vec2(float(x),float(y)),w=k+.1+.8*h2(i+k)-fr;w=mat2(.9,.5,-.5,.9)*w*vec2(1.,.62);float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+k;o=w;}else if(d<d2)d2=d;}
      float bd=sqrt(d2)-sqrt(d1),e=max(abs(u.x)/m.x,abs(u.y)/m.y),cob=S(.0,.12,e+.35*h(id)-1.32+f*1.5);
      float lu=.55+.55*dot(normalize(vec3(-o,.4)),normalize(vec3(-.5,.8,.5)));vec3 c=mix(vec3(.12,.42,.72),vec3(.78,.94,1.),lu)*(.8+.35*fbm(u*24.));c=mix(vec3(1.),c,S(.0,.07,bd));
      float ne=0.;for(int k=0;k<3;k++){float w=float(k)+1.;vec2 q=u*(5.+3.*w)+vec2(t*(1.5+w),t*2.4),j=floor(q);ne+=S(.13,.0,length(fract(q)-.25-.5*h2(j)))*step(.55,h(j+w));}
      float nv=fbm(u*3.+vec2(t*1.2,t*.3))*.55*f;float a=max(cob*.9,nv);c=mix(vec3(.8,.92,1.),c,cob);c=mix(c,vec3(1.),ne);return vec4(c,max(a,ne*f*.9));}`,
    veneno: `vec4 cena(vec2 u,vec2 m){float f=faixa(.35,.62);float a=0.;vec3 c=vec3(.0);
      float col=u.x*7.,id=floor(col),x=fract(col)-.5;float cai=(.25+.95*h(vec2(id,2.)))*2.*m.y*S(.02,.6,p);float topo=m.y-cai,larg=.28+.16*h(vec2(id,4.));float q=S(larg+.04,larg-.04,abs(x)+.05*sin(u.y*19.+id))*step(topo,u.y);q=max(q,S(larg+.12,larg+.04,length(vec2(x,(u.y-topo)*7.))));
      float pi=S(.0,.02,u.y-(m.y-.1-.09*fbm(vec2(u.x*5.,t*.4))));q=max(q,pi);float br=S(.16,.0,abs(x+.13))*.5;c=mix(vec3(.05,.24,.02),vec3(.45,.86,.1),.35+.5*fbm(vec2(u.x*9.,u.y*3.+t))+br);
      float nu=S(.42,.85,fbm(u*2.6+vec2(fbm(u*3.+t*.6),-t*.5)))*.9;vec3 cn=mix(vec3(.1,.32,.04),vec3(.52,.8,.16),nu);c=mix(cn,c,q);a=max(q*.96,nu*.85+.2);
      vec2 g=vec2(u.x*6.,u.y*6.-t*2.4),j=floor(g);float R=.12+.18*h(j+5.),l=length(fract(g)-.35-.3*h2(j)),bo=step(.62,h(j))*(S(.05,.0,abs(l-R))+.25*S(R,R-.05,l)+S(.05,.0,length(fract(g)-.35-.3*h2(j)+vec2(R*.35,-R*.4))));c+=bo*vec3(.5,.75,.2);a=max(a,bo*.8);return vec4(c,a*f);}`,
    arcano: `vec4 cena(vec2 u,vec2 m){float f=faixa(.2,.65),r=length(u),an=atan(u.y,u.x);float R=.12+.3*S(.0,.35,p)+S(.6,1.,p)*.9;
      float a=0.;a+=S(.008,.001,abs(r-R))+S(.005,.001,abs(r-R*.86))+S(.005,.001,abs(r-R*.52));
      for(int k=0;k<2;k++){float g=t*.9*(k==0?1.:-1.);for(int i=0;i<3;i++){float b=g+float(i)*2.0944;vec2 A=R*.86*vec2(cos(b),sin(b)),B=R*.86*vec2(cos(b+2.0944),sin(b+2.0944));a+=S(.006,.001,seg(u,A,B));}}
      float se=(an+t*.7)/6.2832*18.,id=floor(se);vec2 z=vec2(fract(se)-.5,(r/R-.93)*9.);float ru=S(.09,.02,min(abs(z.x-.2*sin(id*3.)),min(abs(z.y-.3*cos(id*5.)),abs(z.x+z.y*.6*sin(id)))))*S(.5,.4,abs(z.y))*S(.42,.36,abs(z.x));a+=ru*.9;
      float fio=pow(1.-abs(2.*fbm(u*3.5+vec2(sin(t+r*6.),cos(t*.8+an))*.5)-1.),7.);float br=exp(-abs(r-R)*9.)*.75+exp(-r*5.)*.8;
      vec3 c=mix(cor*.55,cor*1.15+.12,clamp(br+fio,0.,1.));c=mix(c,vec3(1.),clamp(a,0.,1.)*.85);return vec4(c,clamp(a+br+fio*.8+.35,0.,1.)*f);}`,
    escudo: `vec4 cena(vec2 u,vec2 m){float f=faixa(.12,.7),r=length(u),an=atan(u.y,u.x);float b=S(.3,.33,p);
      float on=S(.04,.0,abs(r-S(.3,.75,p)*1.2))*b*(1.-S(.45,.75,p));float fa=0.;for(int k=0;k<22;k++){float j=float(k),g=h(vec2(j,1.))*6.2832,v=S(.3,.85,p);vec2 d=vec2(cos(g),sin(g));vec2 z=d*(.16+v*(.35+.6*h(vec2(j,2.))));z.y-=.45*v*v;fa+=S(.012,.0,seg(u,z,z-d*.05*(1.-v)))*(1.-v);}fa*=b;
      float ra=pow(max(0.,1.-abs(fract((an+t*.1)*2.5465)-.5)*2.6),2.)*exp(-r*2.)*.6*b;vec3 c=mix(vec3(.04,.06,.1),vec3(1.,.8,.4),clamp(on+fa+ra,0.,1.));c=mix(c,vec3(1.),S(.6,1.4,fa+on));return vec4(c,clamp(.55+on+fa+ra,0.,1.)*f);}`,
    barreira: `float hex(vec2 q,out vec2 id){vec2 s=vec2(1.,1.7320508);vec2 a=mod(q,s)-.5*s,b=mod(q-.5*s,s)-.5*s;vec2 g=dot(a,a)<dot(b,b)?a:b;id=q-g;g=abs(g);return .5-max(dot(g,normalize(s)),g.x);}
      vec4 cena(vec2 u,vec2 m){float f=faixa(.18,.7),r=length(u*vec2(1.,.86)),R=.44*S(.0,.2,p);vec2 q=u/(max(.25,sqrt(max(0.,1.-r*r/(R*R+.001)))))*1.;
      float d=r-R,den=S(.004,-.004,d);vec2 id;float e=hex(q*9.,id);float bat=S(.3,.33,p),lo=length(u-vec2(.1,.08));float on=S(.09,.0,abs(lo-S(.3,.72,p)*.95))*bat*(1.-S(.6,.8,p));
      float li=S(.05,.0,e),pu=.25+.3*sin(t*5.+h(id)*6.)*h(id+3.);float borda=exp(-abs(d)*22.);float nev=fbm(u*5.+vec2(t*.6,-t*.9));
      vec3 c=mix(cor*.35,cor,nev);c=mix(c,cor*.5+.6,clamp(li*.7+on+borda*.6,0.,1.));float a=den*(.42+.3*li+.18*pu+.5*on+.2*nev)+borda*.85*step(.01,R);
      float fl=exp(-lo*8.)*bat*(1.-S(.33,.55,p));c=mix(c,vec3(1.),fl);a=max(a,fl);return vec4(c,(clamp(a,0.,1.)+.3*(1.-clamp(a,0.,1.)))*f);}`,
    esquiva: `vec4 cena(vec2 u,vec2 m){float f=faixa(.1,.72);float y=u.y*46.,id=floor(y),v=.6+h(vec2(id,1.)),x=u.x*(.7+h(vec2(id,2.)))-t*(3.+5.*v);float l=S(.62,.95,n(vec2(x*1.6,id*7.)))*S(.5,.1,abs(fract(y)-.5));l*=S(.1,.45,abs(u.y)/m.y+.25);
      vec3 c=mix(vec3(.03,.10,.14),vec3(.85,.97,1.),l);return vec4(c,max(.58,l*.9)*f);}`,
    vencedor: `vec4 cena(vec2 u,vec2 m){float f=S(.0,.1,p)*(1.-S(.9,1.,p));vec2 v=u-vec2(0.,.08);float r=length(v),an=atan(v.y,v.x);float ra=S(.35,.65,.5+.5*sin(an*12.+t*.7))*exp(-r*1.1);
      vec3 c=mix(vec3(.10,.03,.05),vec3(.96,.62,.12),ra*.85+.55*exp(-r*3.));float a=.9;for(int k=0;k<34;k++){float j=float(k);vec2 z=vec2((h(vec2(j,1.))-.5)*2.*m.x+.05*sin(t*2.+j),m.y*1.1-mod(t*(.22+.25*h(vec2(j,2.)))+h(vec2(j,3.))*2.4*m.y,2.3*m.y));vec2 w=u-z;float g=t*(2.+3.*h(vec2(j,4.)))+j;w=mat2(cos(g),-sin(g),sin(g),cos(g))*w;w.x/=max(.15,abs(sin(g*1.3)));float q=S(.003,-.001,max(abs(w.x)-.013,abs(w.y)-.008));vec3 cc=j<12.?vec3(1.,.85,.35):j<23.?vec3(.85,.16,.12):vec3(.97,.95,.88);c=mix(c,cc*(.7+.4*abs(sin(g))),q);}
      return vec4(c,a*f);}`,
    morte: `vec4 cena(vec2 u,vec2 m){float f=S(.0,.22,p)*(1.-S(.92,1.,p));float r=length(u/m)*.72;vec2 q=u*2.6;q+=1.3*vec2(fbm(q+t*.4),fbm(q+5.-t*.35));float s=fbm(q);float k=r+s*1.2-1.7+f*2.3,a=S(.3,.95,k);
      float fio=pow(1.-abs(2.*s-1.),7.);vec3 c=vec3(.015,.01,.015)+vec3(.42,.03,.03)*fio*.7;float ci=0.;for(int i=0;i<18;i++){float j=float(i);vec2 z=vec2((h(vec2(j,1.))-.5)*2.*m.x+.06*sin(t*1.3+j),-m.y*1.05+mod(t*(.15+.2*h(vec2(j,2.)))+h(vec2(j,3.))*2.2*m.y,2.2*m.y));ci+=S(.008,.0,length(u-z))+.12*S(.035,.0,length(u-z));}
      c+=vec3(1.,.28,.08)*ci*.8;return vec4(c,max(a*.97,ci*f));}`
  };
  const CORES = { fogo: [1, .36, .08], agua: [.12, .55, .95], ar: [.62, .92, .95], terra: [.62, .44, .2], luz: [1, .82, .3], trevas: [.55, .16, .85], arcano: [.45, .4, 1] };
  // O golpe da foice na tela, e a tela trincada no ponto em que ela bateu.
  const risco = () => `<svg class="risco" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path fill="#ff2a6a" opacity=".3" d="M106 2Q68 57-8 86Q60 78 106 2z"/><path fill="#ff4a86" opacity=".75" d="M104 6Q66 58-6 84Q62 74 104 6z"/><path fill="#fff" d="M103 9Q66 60-4 83Q63 70 103 9z"/></svg>`;
  function vidro() {
    const w = innerWidth, a = innerHeight, x = w * .5, y = a * .5, n = 13, linhas = [];
    const raios = Array.from({ length: n }, (_, i) => { let g = (i + Math.random() * .7) / n * 2 * Math.PI, q = 0; const l = [[x, y]]; while (q < Math.max(w, a) * .75) { q += 30 + Math.random() * 70; g += Math.random() * .16 - .08; l.push([x + Math.cos(g) * q, y + Math.sin(g) * q]); } return l; });
    raios.forEach((l, i) => { linhas.push(l); for (const k of [1, 2]) if (Math.random() < .4 && raios[(i + 1) % n][k]) linhas.push([l[k], raios[(i + 1) % n][k]]); });
    const d = linhas.map(l => "M" + l.map(p => p.map(v => v.toFixed(0)).join(" ")).join("L")).join("");
    return `<svg class="vidro" viewBox="0 0 ${w} ${a}" aria-hidden="true"><path d="${d}" fill="none" stroke="#ff2a3a" stroke-width="5" opacity=".28"/><path d="${d}" fill="none" stroke="#ffe3e6" stroke-width="1.3"/></svg>`;
  }
  const ESCUDO = `<svg viewBox="0 0 200 240" aria-hidden="true"><defs><linearGradient id="ef-aco" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e9eef4"/><stop offset=".45" stop-color="#8795a6"/><stop offset=".55" stop-color="#56657a"/><stop offset="1" stop-color="#2a3546"/></linearGradient><linearGradient id="ef-ouro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffeeb0"/><stop offset=".5" stop-color="#d69a35"/><stop offset="1" stop-color="#6d430f"/></linearGradient></defs>
    <path fill="url(#ef-ouro)" stroke="#2b1a06" stroke-width="3" d="M100 4c26 18 56 24 90 24 2 92-18 158-90 206C28 186 8 120 10 28c34 0 64-6 90-24z"/><path fill="url(#ef-aco)" stroke="#2b1a06" stroke-width="2" d="M100 24c22 13 46 19 73 20-1 74-19 126-73 166C46 170 28 118 27 44c27-1 51-7 73-20z"/><path fill="#fff" opacity=".22" d="M100 24c-22 13-46 19-73 20 1 74 19 126 73 166z"/>
    <path fill="url(#ef-ouro)" stroke="#2b1a06" stroke-width="2" d="m100 62 11 33 33 11-33 11-11 45-11-45-33-11 33-11z"/>${[[24, 38], [176, 38], [36, 118], [164, 118], [100, 218], [100, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="#ffe7a3" stroke="#5a370d"/>`).join("")}</svg>`;
  const folhas = Array.from({ length: 9 }, (_, i) => { const g = (172 - i * 17) * Math.PI / 180, x = 100 + 84 * Math.sin(g), y = 104 - 84 * Math.cos(g), giro = 172 - i * 17 - 90;
    return [-34, 34].map(a => `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(giro + 180 + a).toFixed(1)})" d="M0 0C9-10 22-9 31 0 22 9 9 10 0 0z" fill="url(#ef-louro)" stroke="#5a370d" stroke-width="1.2"/>`).join(""); }).join("");
  const LOURO = `<svg viewBox="-20 -5 240 220" aria-hidden="true"><defs><linearGradient id="ef-louro" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0b5"/><stop offset=".6" stop-color="#e0a53b"/><stop offset="1" stop-color="#8a5a17"/></linearGradient></defs><g id="ef-ramo"><path d="M112 187A84 84 0 0 0 158 43" fill="none" stroke="#8a5a17" stroke-width="4"/>${folhas}</g><use href="#ef-ramo" transform="matrix(-1 0 0 1 200 0)"/></svg>`;
  const DURA = { vencedor: 4200, morte: 4800, bola: 1900, raio: 1700, escudo: 1700, barreira: 1800, esquiva: 1500, arcano: 1900 };

  let caixa, quadro, gl, figura, vez = 0;
  const prontos = {};
  function montar() {
    const estilo = document.createElement("style");
    estilo.textContent = `#efeito{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;color:#fff;overflow:hidden;pointer-events:none}
#efeito canvas{position:absolute;inset:0;width:100%;height:100%}
#efeito .figura{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;font:700 2.2rem/1.1 Alegreya,Georgia,serif;text-shadow:0 2px 10px #000,0 0 3px #000}
#efeito .figura small{display:block;font-size:1.25rem;color:#ffdf9a}
#efeito .redonda{border-radius:50%;object-fit:cover;border:4px solid #efb84d;box-shadow:0 0 0 2px #3a230a,0 8px 30px #000a;background:#28453c}
#efeito .escudo svg{width:min(56vw,46vh,300px);filter:drop-shadow(0 14px 22px #000c);animation:ef-escudo 1.7s both}
@keyframes ef-escudo{0%{transform:translateY(60%) scale(.5) rotate(-14deg);opacity:0}18%{transform:none;opacity:1}29%{transform:none}33%{transform:scale(.9) rotate(3deg);filter:brightness(1.9) drop-shadow(0 14px 22px #000c)}48%,76%{transform:none;opacity:1}100%{transform:scale(1.06);opacity:0}}
#efeito .corpo{position:relative;width:150px;height:150px}#efeito .corpo img{position:absolute;inset:0;width:150px;height:150px;animation:ef-esquiva 1.5s both cubic-bezier(.3,0,.2,1)}
#efeito .corpo img:nth-child(1){opacity:.18;animation-delay:.12s}#efeito .corpo img:nth-child(2){opacity:.35;animation-delay:.06s}
#efeito .golpe{position:absolute;left:50%;top:50%;width:130vmax;height:7px;margin:-3px 0 0 -65vmax;background:linear-gradient(90deg,transparent,#fff 45%,#ffe9b8 55%,transparent);transform:rotate(-62deg);animation:ef-golpe 1.5s both}
@keyframes ef-esquiva{0%,14%{transform:none}34%,66%{transform:translateX(-31vw) rotate(-22deg) scale(.9)}88%,100%{transform:none}}
@keyframes ef-golpe{0%,22%{clip-path:inset(0 100% 0 0);opacity:1}38%{clip-path:inset(0 0 0 0);opacity:1}58%,100%{clip-path:inset(0 0 0 60%);opacity:0}}
#efeito .vence{position:relative;width:min(62vw,280px);aspect-ratio:240/220;animation:ef-cresce .7s .25s both cubic-bezier(.2,1.6,.4,1)}#efeito .vence svg{position:absolute;inset:0;width:100%;filter:drop-shadow(0 4px 8px #0009)}#efeito .vence img{position:absolute;left:24%;top:23.5%;width:52%;aspect-ratio:1}
#efeito .varios{display:flex;flex-wrap:wrap;justify-content:center;gap:.8rem;max-width:88vw;margin-bottom:1rem;animation:ef-cresce .7s .25s both}#efeito .varios img{width:88px;height:88px}
#efeito .texto{max-width:92vw;overflow-wrap:anywhere;animation:ef-sobe .6s .7s both}
@keyframes ef-cresce{from{transform:scale(0);opacity:0}}@keyframes ef-sobe{from{transform:translateY(24px);opacity:0}}
#efeito .morre{position:relative;width:min(40vw,190px);aspect-ratio:1;margin-top:40vh}#efeito .morre img{position:absolute;inset:0;width:100%;height:100%;animation:ef-parte 4.8s both}#efeito .morre img:nth-child(1){clip-path:polygon(0 0,100% 0,100% 30%,0 74%);--x:-16%;--y:-24%;--g:-13deg}#efeito .morre img:nth-child(2){clip-path:polygon(0 74%,100% 30%,100% 100%,0 100%);--x:16%;--y:38%;--g:12deg}
#efeito .ruinas{animation:ef-ruinas 4.8s both}#efeito .vulto{animation:ef-ataca 4.8s both}
#efeito .corte{position:absolute;inset:0}#efeito .corte svg{position:absolute;inset:0;width:100%;height:100%}#efeito .corte .risco{animation:ef-risco 4.8s both}#efeito .corte .vidro{animation:ef-vidro 4.8s both}#efeito .corte i{position:absolute;inset:0;background:radial-gradient(#fff,#ff3a5a 45%,#5a0010);animation:ef-clarao 4.8s both}
@keyframes ef-parte{0%,33%{transform:none;filter:none;opacity:1}38%{filter:grayscale(1) brightness(1.6)}55%{transform:translate(var(--x),var(--y)) rotate(var(--g));filter:grayscale(1) brightness(.6);opacity:1}68%,100%{transform:translate(calc(var(--x)*1.8),calc(var(--y)*3)) rotate(calc(var(--g)*2.5));filter:grayscale(1) brightness(.2);opacity:0}}
@keyframes ef-ruinas{0%{opacity:.6}4%,32%{opacity:1;transform:none}34%{transform:translate(-14px,9px)}36%{transform:translate(12px,-10px)}38%{transform:translate(-8px,-6px)}40%{transform:translate(6px,5px)}43%{transform:none}100%{opacity:.75}}
@keyframes ef-ataca{0%{opacity:.7;transform:scale(1.12)}4%{opacity:1;transform:scale(1.12)}22%{opacity:1;transform:translate(5%,-3%) scale(.92) rotate(16deg);animation-timing-function:cubic-bezier(.7,0,1,.6)}35%{opacity:1;transform:translate(-4%,16%) scale(2.3) rotate(-20deg)}44%,100%{opacity:0;transform:translate(-9%,34%) scale(3.6) rotate(-30deg)}}
@keyframes ef-risco{0%,31%{clip-path:inset(0 0 0 100%);opacity:1}38%{clip-path:inset(0);opacity:1}56%,100%{clip-path:inset(0);opacity:0}}
@keyframes ef-vidro{0%,35%{opacity:0;transform:scale(.7)}38%,50%{opacity:1;transform:none}62%,90%{opacity:.4;transform:none}100%{opacity:0}}
@keyframes ef-clarao{0%,33%{opacity:0}36%{opacity:.65}46%,100%{opacity:0}}
#efeito .morte .texto{position:relative;z-index:1;animation-delay:2.7s;color:#ff8b7c;font-size:2.8rem}
#efeito .figura{animation:ef-fim var(--dura) both}@keyframes ef-fim{0%,90%{opacity:1}100%{opacity:0}}`;
    document.head.append(estilo);
    caixa = document.createElement("div"); caixa.id = "efeito"; caixa.popover = "manual"; caixa.setAttribute("role", "status");
    quadro = document.createElement("canvas"); figura = document.createElement("div");
    caixa.append(quadro, figura);
    gl = quadro.getContext("webgl", { alpha: true, antialias: false, depth: false });
    if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }
  // Cada desenho é montado na primeira vez que aparece.
  function programa(nome) {
    if (prontos[nome] || !gl || gl.isContextLost()) return prontos[nome];
    const x = gl.createProgram();
    for (const [tipo, texto] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, BASE + CENAS[nome]]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(nome, gl.getShaderInfoLog(s));
      gl.attachShader(x, s);
    }
    gl.bindAttribLocation(x, 0, "a"); gl.linkProgram(x);
    if (!gl.getProgramParameter(x, gl.LINK_STATUS)) return null;
    return prontos[nome] = { x, u: Object.fromEntries(["tela", "t", "p", "cor"].map(n => [n, gl.getUniformLocation(x, n)])) };
  }
  const foto = (src, classe) => { const i = document.createElement("img"); i.className = classe; i.alt = ""; if (src) src(i); else i.src = "visual/jogador.svg"; return i; };
  const dizer = (texto, menor) => { const d = document.createElement("div"); d.className = "texto"; if (menor) { const s = document.createElement("small"); s.textContent = menor; d.append(s); } d.append(texto); return d; };
  function porFigura(nome, o) {
    figura.className = "figura " + nome; figura.replaceChildren();
    const bloco = (classe, ...f) => { const d = document.createElement("div"); d.className = classe; d.append(...f); return d; };
    const svg = s => { const d = document.createElement("template"); d.innerHTML = s; return d.content.firstElementChild; };
    if (nome === "escudo") figura.append(svg(ESCUDO));
    if (nome === "esquiva") figura.append(bloco("corpo", foto(o.foto, "redonda"), foto(o.foto, "redonda"), foto(o.foto, "redonda")), bloco("golpe"));
    if (nome === "vencedor") figura.append(o.fotos.length === 1 ? bloco("vence", svg(LOURO), foto(o.fotos[0], "redonda")) : bloco("varios", ...o.fotos.map(f => foto(f, "redonda"))), dizer(o.nome, o.fotos.length === 1 ? "Vencedor" : "Vencedores"));
    if (nome === "morte") figura.append(bloco("ceifador", bloco("ruinas")), bloco("morre", foto(o.foto, "redonda"), foto(o.foto, "redonda")), dizer(`${o.nome || "O personagem"} morreu`), bloco("ceifador", bloco("vulto", document.createElement("i"))), bloco("corte", svg(risco()), svg(vidro()), document.createElement("i")));
  }
  // parado: de 0 a 1, desenha só aquele momento (para os testes).
  window.efeito = (nome, o = {}, parado) => new Promise(pronto => {
    if (document.hidden) return pronto();
    // Os elementos que já existem na lista de magias servem também de ataque.
    if (!CENAS[nome]) { animarElemento(nome); return setTimeout(pronto, 2200); }
    if (!caixa) montar();
    const minha = ++vez, dura = DURA[nome] || 1600, quieto = parado == null && matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Com "reduzir movimento", só o vencedor e a morte aparecem, parados.
    if (quieto && nome !== "vencedor" && nome !== "morte") return pronto();
    if (quieto) parado = .7;
    const x = programa(nome);
    document.body.append(caixa); caixa.style.setProperty("--dura", dura + "ms");
    porFigura(nome, o); caixa.showPopover();
    if (parado != null) for (const a of caixa.getAnimations({ subtree: true })) { a.pause(); a.currentTime = parado * dura; }
    if (parado == null) setTimeout(() => acabar(), dura + 1500); // se a aba for escondida no meio, o navegador para os quadros
    const acabar = () => { if (minha === vez) caixa.remove(); pronto(); };
    if (x) {
      const escala = Math.min(1, 520 / Math.min(innerWidth, innerHeight));
      quadro.width = innerWidth * escala; quadro.height = innerHeight * escala;
      gl.viewport(0, 0, quadro.width, quadro.height); gl.useProgram(x.x);
      gl.uniform2f(x.u.tela, quadro.width, quadro.height); gl.uniform3f(x.u.cor, ...(CORES[o.foco] || CORES.arcano));
    }
    let inicio = null;
    const passo = agora => {
      if (minha !== vez) return pronto();
      const p = parado ?? (inicio === null ? 0 : agora - inicio) / dura;
      if (p >= 1) return acabar();
      if (x) { gl.uniform1f(x.u.t, 3 + p * dura / 1000); gl.uniform1f(x.u.p, p); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      if (inicio === null && agora) { inicio = agora; if (parado == null) somDe(nome); }
      if (parado == null) requestAnimationFrame(passo);
    };
    passo(0);
    if (quieto) somDe(nome);
    if (quieto) setTimeout(acabar, dura);
  });

  // ---------- Som dos dados, feito na hora: batidas curtas de osso em madeira ----------
  let som;
  const ligar = () => { try { som ??= new (window.AudioContext || window.webkitAudioContext)(); if (som.state === "suspended") som.resume(); } catch { /* sem som */ } };
  // O navegador só libera o som depois de um toque na página.
  for (const e of ["pointerup", "keydown"]) addEventListener(e, ligar, { capture: true, passive: true });
  window.somDosDados = (quantos = 1) => {
    try {
      if (!som || som.state !== "running" || document.hidden) return;
      const agora = som.currentTime + .02, ruido = som.createBuffer(1, som.sampleRate * .08, som.sampleRate), d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9);
      const bater = (quando, forca) => {
        const b = som.createBufferSource(), f = som.createBiquadFilter(), g = som.createGain(), o = som.createOscillator(), og = som.createGain();
        b.buffer = ruido; b.playbackRate.value = .8 + Math.random() * .7;
        f.type = "bandpass"; f.frequency.value = 1700 + Math.random() * 1900; f.Q.value = 2.2; g.gain.value = forca * 1.5;
        b.connect(f).connect(g).connect(som.destination); b.start(quando);
        o.frequency.setValueAtTime(230 + Math.random() * 90, quando); o.frequency.exponentialRampToValueAtTime(90, quando + .05);
        og.gain.setValueAtTime(forca * .35, quando); og.gain.exponentialRampToValueAtTime(.001, quando + .07);
        o.connect(og).connect(som.destination); o.start(quando); o.stop(quando + .08);
      };
      for (let k = 0; k < Math.min(quantos, 5); k++) for (const [q, f] of [[.03, .3], [.12, .35], [.34, 1], [.44, .4], [1.02, .7], [1.1, .28], [1.18, .18], [1.62, .22]]) bater(agora + q + Math.random() * .07 + k * .035, f * (.75 + Math.random() * .4) / Math.sqrt(Math.min(quantos, 5)));
    } catch { /* sem som, o dado rola igual */ }
  };
})();
