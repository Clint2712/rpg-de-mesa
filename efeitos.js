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
// b: 0 no centro, 1 na beira da tela, um pouco mais nos cantos
float beira(vec2 u,vec2 m){vec2 q=abs(u)/m;return pow(pow(q.x,3.)+pow(q.y,3.),.3333);}
// fagulhas que sobem; s: tamanho da malha, v: velocidade, q: quantas
float fagulha(vec2 u,float s,float v,float q){vec2 g=vec2(u.x*s+.7*sin(t*1.5+u.y*5.),u.y*s-t*v),i=floor(g),w=fract(g)-.2-.6*h2(i);w=mat2(.8,.6,-.6,.8)*w;return step(1.-q,h(i+3.))*S(.13,.02,length(w*vec2(1.7,.8)));}
// faíscas que saltam de um ponto a partir de ini
float estouro(vec2 u,float ini,float alc){float a=0.,v=S(ini,ini+.5,p);if(p<ini||v>=1.)return 0.;for(int k=0;k<16;k++){float j=float(k),g=(j+h(vec2(j,1.)))*.3927;vec2 d=vec2(cos(g),sin(g)),z=d*(.03+v*alc*(.35+.8*h(vec2(j,2.))));z.y-=.35*v*v;float l=seg(u,z,z-d*.07*(1.-v)+vec2(0.,.03*v));a+=(S(.0045,.001,l)+.35*exp(-l*70.))*(1.-v)*S(.02,.14,v);}return a;}
// bolhas de vidro: x é o traço claro, y é o miolo
vec2 bolhas(vec2 u,float s,float v,float q){vec2 g=u*s+vec2(.3*sin(t*.9+u.y*4.),-t*v),i=floor(g);float j=h(i),R=.13+.2*h(i+4.);vec2 z=fract(g)-.5+.3*(h2(i)-.5);float l=length(z),e=s*.0034,b=step(1.-q,j);
  float br=S(R*.24,R*.06,length((z-vec2(-.38,.42)*R)*vec2(1.,1.5)))+.5*S(R*.16,R*.03,length(z-vec2(.42,-.45)*R));return b*vec2(max(S(e*2.,e*.5,abs(l-R+e*1.6))*.9,br),S(R,R-e*2.,l)*(.25+.75*pow(l/R,5.)));}
// gotas que escorrem: x é a cor (0 escuro a 1 brilho), y é a máscara. topo: altura de onde saem; de: comprimento
vec2 gota(float k,float topo,float de,float la){float fim=de-topo;la*=(1.+.75*exp(-pow((fim-.026)/.03,2.)))*sqrt(1.-pow(1.-clamp(fim/.022,0.,1.),2.));float nx=k/max(la,.0005);
  float br=S(.3,.0,abs(nx+.42))*.4+S(.35,.0,length(vec2(nx+.35,(fim-.03)*30.)));return vec2(.62-.5*pow(min(1.,abs(nx)),1.5)+br*.6,S(1.,.8,abs(nx))*step(.0,fim)*step(0.,topo)*step(.0008,la));}
vec4 cena(vec2 u,vec2 m);
void main(){float menor=min(tela.x,tela.y);vec2 u=(gl_FragCoord.xy-.5*tela)/menor;vec4 c=cena(u,.5*tela/menor);c=clamp(c,0.,1.);gl_FragColor=vec4(c.rgb*c.a,c.a);}
`;
  // u: centro em 0, o lado menor da tela vai de -.5 a .5; m: metade da tela.
  const CENAS = {
    corte: `vec4 cena(vec2 u,vec2 m){
      vec2 d=normalize(vec2(1.,m.y/m.x*.8)),q=vec2(dot(u,d),dot(u,vec2(-d.y,d.x)));float L=length(m)*1.1,fim=1.-S(.76,1.,p);
      q.y+=.10*(q.x*q.x/(L*L)-.4);float av=mix(-L,L*1.3,S(.03,.17,p)),ja=S(av+.02,av-.05,q.x);
      float abre=(.050*S(.12,.3,p)+.004)*fim;float larg=abre*(1.-pow(abs(q.x)/L,2.))*(.75+.5*n(vec2(q.x*8.,1.))+.12*n(vec2(q.x*37.,4.)));
      float dist=abs(q.y)-larg,dentro=S(.003,-.003,dist)*ja,fundo=clamp(-dist/.045,0.,1.),fio=fbm(vec2(q.x*9.,q.y*42.));
      vec3 c=mix(vec3(.60,.05,.045),vec3(.13,.0,.01),pow(fundo,.6))*(.65+.75*fio);c+=vec3(1.,.55,.48)*pow(S(.50,.80,fbm(vec2(q.x*13.,q.y*62.)+4.)),2.)*S(.0,.35,fundo)*.42;
      float lab=S(.011,.0,abs(dist-.004))*ja;c=mix(c,mix(vec3(.70,.16,.12),vec3(1.,.88,.7),S(.35,.1,p)+.35*step(q.y,0.)),lab*(1.-dentro*.6));float a=max(dentro,lab*.95);
      float co=u.x*13.,id=floor(co),qx=(id+.5)/13./d.x,c0=-.10*(qx*qx/(L*L)-.4);qx=((id+.5)/13.+c0*d.y)/d.x;float y0=qx*d.y+c0*d.x;
      vec2 go=gota((fract(co)-.5+.10*sin(u.y*6.+id))/13.,y0-u.y,(.05+.50*h(vec2(id,4.)))*S(.14,.62,p)*step(.25,h(vec2(id,2.)))*step(abs(qx),L*.75),.0062+.004*h(vec2(id,9.)));
      vec3 cg=mix(vec3(.17,.0,.01),vec3(.72,.03,.03),min(1.,go.x))+max(0.,go.x-.75)*vec3(1.4,1.1,1.);go.y*=(1.-dentro)*fim*ja;c=mix(c,cg,go.y);a=max(a,go.y*.97);
      for(int k=0;k<12;k++){float j=float(k);vec2 z=vec2(-L*.7+1.4*L*h(vec2(j,3.)),0.);float v=S(.12,.9,p);z+=vec2(.25*(h(vec2(j,5.))-.5),(h(vec2(j,8.))-.4)*.9)*v;z=z.x*d+z.y*vec2(-d.y,d.x);z.y-=1.1*v*v;float r=.005+.011*h(vec2(j,9.));vec2 w=(u-z)*vec2(1.,.72);float l=length(w),g=S(r,r-.004,l)*S(.12,.2,p)*fim*(1.-a);c=mix(c,mix(vec3(.62,.03,.03),vec3(.20,.0,.01),l/r)+S(r*.45,.0,length(w+vec2(r,-r)*.35))*.8,g);a=max(a,g);}
      float aco=S(.05,.0,abs(q.y))*exp(-abs(q.x-av)*3.)*(1.-S(.17,.32,p)),nuc=S(.010,.0,abs(q.y))*exp(-abs(q.x-av)*1.8)*(1.-S(.18,.34,p));c=mix(c,mix(vec3(.75,.88,1.),vec3(1.),nuc),max(aco*.7,nuc));a=max(a,max(aco*.7,nuc));
      float fa=0.;for(int k=0;k<12;k++){float j=float(k),nas=.05+.10*j/12.,v=S(nas,nas+.32,p);vec2 z=(mix(-L*.7,L*.7,j/12.)*d);vec2 w=normalize(vec2(h(vec2(j,3.))-.5,h(vec2(j,6.))-.35));z+=w*v*.32;z.y-=.3*v*v;float l=seg(u,z,z-w*.028*(1.-v));fa+=(S(.005,.001,l)+.3*exp(-l*80.))*(1.-v)*step(nas,p);}fa=min(fa,1.);c=mix(c,vec3(1.,.80,.42),fa);a=max(a,fa);
      float esc=S(.30,1.15,beira(u,m)+.35*(fbm(u*3.4)-.5))*.72*S(.08,.25,p)*fim;return vec4(mix(vec3(.24,.0,.01),c,a/max(a+esc*(1.-a),.001)),a+esc*(1.-a));}`,
    furo: `vec4 cena(vec2 u,vec2 m){
      float bate=S(.16,.2,p),fim=1.-S(.75,1.,p),r=length(u),an=atan(u.y,u.x);
      float rb=.066*(1.+.35*(n(vec2(an*4.+20.,2.))-.5)+.25*(n(vec2(an*13.+50.,7.))-.5))*bate;
      float gi=(an+3.1416)/6.2832*13.,id=floor(gi),fr=fract(gi),des=.5+.34*(n(vec2(r*13.,id*5.))-.5)+.16*(n(vec2(r*41.,id*3.))-.5);
      float alc=(.16+.42*h(vec2(id,4.)))*S(.16,.3,p)*length(m),dl=(fr-des)*r*.48,afina=S(alc,.0,r)*step(rb,r);float ra=S(.0052*afina+.0008,.0008,abs(dl))*step(.02,afina),som=S(.011,.002,abs(dl-.005))*afina;
      float aro=(.15+.13*h(vec2(id,8.)))-.03*fr,ar=S(.0032,.0008,abs(r-aro))*bate*step(.45,h(vec2(id,2.)));ra=max(ra,ar);
      vec3 c=mix(vec3(.05,.02,.02),vec3(.90,.95,1.),ra);float a=max(ra*.92,som*.55);
      float lasca=.20*h(vec2(id,floor(r*6.)))*S(alc*.8,.0,r)*bate;c=mix(vec3(.72,.84,.92),c,a/max(a+lasca,.001));a=max(a,lasca);
      float co=u.x*46.,ic=floor(co);vec2 go=gota((fract(co)-.5+.08*sin(u.y*15.+ic))/46.,-u.y,(.13+.36*h(vec2(ic,4.)))*S(.17,.62,p)*step(abs(ic+.5),2.6)*step(.2,h(vec2(ic,7.))),.0068);
      vec3 cg=mix(vec3(.17,.0,.01),vec3(.70,.03,.03),min(1.,go.x))+max(0.,go.x-.75)*vec3(1.4,1.1,1.);c=mix(c,cg,go.y);a=max(a,go.y*.97);
      float buraco=S(rb+.003,rb-.003,r),k=r/max(rb,.001);vec3 b=mix(vec3(.02,.0,.0),vec3(.52,.03,.03),S(.45,1.,k)*(.5+fbm(u*42.)));b+=vec3(1.,.7,.6)*pow(S(.5,.9,n(u*70.)),3.)*S(.5,.9,k)*.5;c=mix(c,b,buraco);a=max(a,buraco);
      float lab=S(.010,.0,abs(r-rb))*bate;c=mix(c,mix(vec3(.45,.02,.02),vec3(1.,.72,.55),S(-.2,.9,dot(u/max(r,.001),vec2(-.5,.8)))),lab*.85);a=max(a,lab*.9);
      float ve=S(.0,.17,p);vec2 ori=vec2(m.x*1.5,m.y*1.2),vem=mix(ori,vec2(0.),ve),dd=normalize(ori);float lado=dot(u-vem,vec2(-dd.y,dd.x)),pon=dot(u-vem,dd),some=1.-S(.22,.36,p);
      float larg=pon<.17?.034*S(.0,.12,pon)*(1.-.55*S(.12,.17,pon)):.0095+.004*S(.02,.0,abs(pon-.185));float l=S(larg+.002,larg-.001,abs(lado))*step(-.002,pon)*some;
      vec3 aco=mix(vec3(.34,.42,.50),vec3(.95,.98,1.),step(0.,lado)*.75+.25*n(vec2(pon*9.,lado*160.)));aco=mix(aco,vec3(1.),S(.003,.0,abs(lado)));vec3 pau=mix(vec3(.16,.08,.04),vec3(.52,.32,.15),S(-.009,.007,lado))*(.7+.6*n(vec2(pon*6.,lado*300.)));vec3 ouro=mix(vec3(.45,.26,.07),vec3(1.,.85,.45),S(-.01,.008,lado));
      c=mix(c,pon<.17?aco:pon<.205?ouro:pau,l);a=max(a,l);
      float fl=exp(-r*7.)*S(.15,.18,p)*(1.-S(.18,.34,p)),fa=min(1.,estouro(u,.16,.55))*(1.-l);c=mix(c,vec3(1.,.9,.7),max(fl,fa));a=max(a,max(fl,fa));
      float esc=S(.35,1.2,beira(u,m)+.3*(fbm(u*3.4)-.5))*.66*bate;return vec4(mix(vec3(.12,.0,.01),c,a/max(a+esc*(1.-a),.001)),(a+esc*(1.-a))*fim);}`,
    impacto: `vec4 cena(vec2 u,vec2 m){
      float bate=S(.1,.14,p),fim=1.-S(.72,1.,p),r=length(u),an=atan(u.y,u.x),ruge=fbm(u*5.+2.);
      vec2 g=u*3.6+vec2(ruge,fbm(u*5.+9.))*.8,i=floor(g),f=fract(g);float d1=9.,d2=9.;vec2 id=vec2(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=vec2(float(x),float(y)),w=q+.1+.8*h2(i+q)-f;float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+q;}else if(d<d2)d2=d;}
      float b=sqrt(d2)-sqrt(d1),area=S(.62*S(.1,.32,p),.06,r+.16*(ruge-.5));float gi=(an+3.1416)*1.75+1.1*n(vec2(r*7.,2.)),ix=floor(gi),fx=abs(fract(gi)-.5+.3*(n(vec2(r*17.,ix*4.))-.5))*r*.57;
      float rac=max(S(.085*area+.004,.004,b)*S(.04,.25,area),S(.011*area+.001,.001,fx)*S(.0,.2,area));float luz=S(.16,.0,b)*area*.35;
      vec3 c=mix(vec3(.42,.35,.28)*(.55+.9*fbm(u*24.)),vec3(.035,.02,.015),rac);float a=max(rac*.94,area*(.42+.30*h(id)));c+=vec3(1.,.42,.08)*rac*S(.26,.0,r)*(1.-S(.25,.7,p))*1.2;c=mix(c,vec3(.95,.86,.7),luz*(1.-rac)*.45);
      for(int k=0;k<13;k++){float j=float(k),q=(j+h(vec2(j,1.)))*.4833,v=S(.12,.85,p);vec2 z=vec2(cos(q),sin(q))*(.05+v*(.25+.5*h(vec2(j,2.))));z.y+=.30*v-.95*v*v;vec2 w=u-z;float gr=t*(3.+4.*h(vec2(j,5.)))+j;w=mat2(cos(gr),-sin(gr),sin(gr),cos(gr))*w;float R=.010+.022*h(vec2(j,7.)),l=max(max(abs(w.x)*1.1,abs(w.y)),abs(w.x+w.y)*.78)-R,pe=S(.002,-.002,l)*bate;c=mix(c,mix(vec3(.16,.12,.09),vec3(.74,.64,.50),S(-R,R,w.y-w.x*.5))*(.7+.6*n(w*160.+j)),pe);a=max(a,pe);}
      float on=abs(r-S(.1,.6,p)*1.25-.03*ruge),onda=S(.07,.0,on)*(1.-S(.28,.6,p))*bate;c=mix(c,vec3(1.,.90,.70),onda*.8);a=max(a,onda*.55);
      float po=S(.35,.85,fbm(u*3.2+vec2(0.,-t*.35)+ruge))*S(.12,.3,p)*S(.15,.9,beira(u,m)+.15);c=mix(c,vec3(.62,.52,.40),po*.7*(1.-rac));a=max(a,po*.62);
      float es=pow(max(0.,1.-abs(fract(an*1.2732+.13)-.5)*3.),2.)*S(.50*bate,.0,r)*(1.-S(.16,.32,p)),fl=exp(-r*7.)*bate*(1.-S(.14,.34,p)),fa=min(1.,estouro(u,.11,.7));fl=max(max(es,fl),fa);c=mix(c,mix(vec3(1.,.66,.18),vec3(1.,.97,.85),S(.35,.0,r)),fl);a=max(a,fl);return vec4(c,a*fim);}`,
    bola: `vec4 cena(vec2 u,vec2 m){
      float ve=S(.0,.3,p);vec2 dir=normalize(vec2(-m.x*.9,m.y*1.1)),z=mix(vec2(-m.x*.9,m.y*1.1),vec2(0.),ve*ve);float ex=S(.28,.58,p),r=length(u-z);
      float R=mix(.075+.05*ve,length(m)*1.1,ex);vec2 q=(u-z)*mix(9.,3.2,ex);float f=fbm(q+vec2(fbm(q-t*2.),t*2.2)),f2=fbm(q*2.7+vec2(f*2.,t*3.));
      float d=(R-r)/R+(f-.5)*mix(.9,.95,ex)+(f2-.5)*.35;float ao=dot(u-z,dir),lado=abs(dot(u-z,vec2(-dir.y,dir.x)));
      float cauda=S(.0,.1,ao)*S(.85,.0,ao)*S(.11*(1.-ao),.0,lado+.10*(f-.3)+.05*(f2-.5))*(1.-ex);d=max(d,cauda*.8);
      float oco=S(.36,.80,p);d-=oco*1.5*S(length(m)*(.25+.95*oco),.0,r)+S(.6,1.,p)*(.5+f);
      float ca=min(d,.8)*.55+f*.9+f2*.75-.85;vec3 c=mix(vec3(.40,.05,.01),vec3(.95,.30,.03),S(.0,.35,d));c=mix(c,vec3(1.,.66,.14),S(.08,.42,ca));c=mix(c,vec3(1.,.95,.68),S(.38,.75,ca+(1.-ex)*.30));
      float a=S(.0,.30,d)*mix(.55,.97,max(S(-.1,.35,ca),1.-ex));float fum=S(.45,.75,p)*(1.-S(.8,1.,p))*S(.35,.8,fbm(u*3.-vec2(0.,t)))*.55;c=mix(vec3(.10,.07,.06),c,a/max(a,max(fum,.001)));a=max(a,fum);
      float halo=exp(-r*mix(9.,2.2,ex))*.55*(1.-S(.5,.9,p));c=mix(vec3(1.,.42,.08),c,a/max(max(a,halo),.001));a=max(a,halo);
      float fa=max(min(1.,estouro(u,.29,1.1)),max(fagulha(u,14.,3.,.12),fagulha(u,24.,5.,.10))*S(.25,.45,p)*(1.-S(.8,1.,p)));c=mix(c,vec3(1.,.80,.38),fa*(1.-.6*a));a=max(a,fa);return vec4(c,a);}`,
    raio: `float galho(vec2 u,vec2 a,vec2 b,float s){vec2 d=b-a;float L=length(d);d/=L;float x=dot(u-a,d),y=dot(u-a,vec2(-d.y,d.x));float k=x/L;if(k<-.02||k>1.02)return 9.;
        y+=(fbm(vec2(x*5.,s))-.47)*.42*sin(clamp(k,0.,1.)*3.14159)+(n(vec2(x*38.,s+3.))-.5)*.035;return abs(y)*(.75+.8*k)+.5*S(.9,1.02,k)+.5*S(.1,-.02,k)*step(.5,0.);}
      vec4 cena(vec2 u,vec2 m){float nuc=0.,br=0.,luz=0.,chao=0.;for(int i=0;i<4;i++){float j=float(i),ini=.02+.19*j,v=S(ini,ini+.02,p)*(1.-S(ini+.08,ini+.26,p));float s=j*7.+floor(t*16.);
        vec2 A=vec2((h(vec2(j,1.))-.5)*m.x*1.6,m.y*1.05),B=vec2((h(vec2(j,2.))-.5)*m.x*.9,-m.y*(.25+.45*h(vec2(j,6.))));float d=galho(u,A,B,s);
        for(int k=0;k<3;k++){float w=float(k);vec2 c0=mix(A,B,.25+.22*w);d=min(d,galho(u,c0,c0+vec2((h(vec2(w,j))-.5)*1.1,-.35-.2*w),s+w*3.)*1.9);}
        nuc+=S(.0075,.0015,d)*v;br+=(.65*exp(-d*42.)+.20*exp(-d*9.))*v;luz+=v*(.5+.5*step(.55,h(vec2(floor(t*20.),j))));vec2 g=(u-B)*vec2(1.,2.2);chao+=(exp(-length(g)*9.)+.8*S(.012,.0,abs(length(g)-.05-.5*S(ini,ini+.24,p))))*v;}
      float nu=fbm(u*2.6+vec2(t*.25,0.)+fbm(u*4.-t*.2)),ce=S(.25,1.15,u.y/m.y+.7*(nu-.5)),e=beira(u,m);float f=faixa(.08,.7);
      vec3 c=mix(vec3(.045,.055,.12),vec3(.34,.40,.62),S(.45,.85,nu)*(.35+.65*min(1.,luz)));float a=max(ce*.88,S(.25,1.2,e+.3*(nu-.5))*.62+.14)*f;
      float g=clamp(br+chao*.8,0.,1.);c=mix(c,mix(vec3(.36,.34,1.),vec3(.72,.88,1.),g),g);a=max(a,g*.92);nuc=min(1.,nuc);c=mix(c,vec3(1.),nuc);a=max(a,nuc);
      float fa=0.;for(int k=0;k<10;k++){float j=float(k),pi=floor(j/3.),ini=.03+.19*pi,v=S(ini,ini+.24,p);vec2 B=vec2((h(vec2(pi,2.))-.5)*m.x*.9,-m.y*(.25+.45*h(vec2(pi,6.))));float q=.3+2.5*h(vec2(j,4.));vec2 d=vec2(cos(q),sin(q)),z=B+d*v*.34;z.y-=.3*v*v;float l=seg(u,z,z-d*.05*(1.-v));fa+=(S(.005,.001,l)+.3*exp(-l*80.))*(1.-v)*S(.02,.12,v);}fa=min(1.,fa);c=mix(c,vec3(.85,.93,1.),fa);a=max(a,fa);
      return vec4(c,a);}`,
    gelo: `vec4 cena(vec2 u,vec2 m){float f=faixa(.38,.7),e=1.-beira(u,m),z=fbm(u*5.),z2=fbm(u*13.+4.),x=f*.72+(z-.5)*.5-.16-e;
      vec2 g=u*3.1+vec2(z,z2)*.38,i=floor(g),r=fract(g);float d1=9.,d2=9.;vec2 id=vec2(0.),o=vec2(0.);for(int y=-1;y<=1;y++)for(int k=-1;k<=1;k++){vec2 q=vec2(float(k),float(y)),w=q+.1+.8*h2(i+q)-r;float d=dot(w,w);if(d<d1){d2=d1;d1=d;id=i+q;o=w;}else if(d<d2)d2=d;}
      float b=sqrt(d2)-sqrt(d1),gi=6.28*h(id+5.);vec2 q=mat2(cos(gi),sin(gi),-sin(gi),cos(gi))*u;float pena=pow(1.-abs(2.*fbm(vec2(q.x*3.,q.y*19.))-1.),3.),lu=.5+.5*dot(normalize(vec3(-o,.5)),normalize(vec3(-.4,.8,.45)));
      vec3 c=mix(vec3(.16,.38,.54),vec3(.66,.87,.97),clamp(lu*.55+z*.3+pena*.35,0.,1.));float a=S(-.20,.30,x)*mix(.55,.92,max(pena,lu*.7));
      float perto=S(-.60,.05,x),li=S(.032,.004,b)*perto,br=S(.16,.0,b)*.45*perto,w=max(li,br);c=mix(c,vec3(.94,.99,1.),w);a=max(a,w*.96);c+=pow(max(0.,sin(t*2.+40.*h(id))),16.)*S(.85,1.,lu)*.35;
      float co=(u.x+.004*sin(u.y*40.))*11.,ic=floor(co),lado=S(.10,.50,abs(ic+.5)/11./(2.*m.x)*1.1),topo=m.y-u.y,de=(.05+.26*h(vec2(ic,3.)))*(.25+lado)*f*(.6+.8*m.y),la=.48*pow(clamp(1.-topo/max(de,.001),0.,1.),.75),nx=(fract(co)-.5)/max(la,.001),pe=S(1.,.7,abs(nx))*step(topo,de);
      c=mix(c,mix(vec3(.48,.72,.88),vec3(.97,1.,1.),S(.55,.0,abs(nx+.3))+.3*z2),pe);a=max(a,pe*.92);
      float ne=0.;for(int k=0;k<3;k++){float j=float(k)+1.;vec2 v=u*(6.+4.*j)+vec2(t*(1.5+j),t*2.4),l=floor(v);ne+=S(.10,.01,length(fract(v)-.25-.5*h2(l)))*step(.62,h(l+j));}ne=min(1.,ne)*f;
      float nv=S(.45,.85,fbm(u*3.+vec2(t*1.2,t*.3)))*.42*f;c=mix(vec3(.86,.95,1.),c,a/max(a,max(nv,.001)));a=max(a,nv);c=mix(c,vec3(1.),ne);a=max(a,ne*.9);return vec4(c,a);}`,
    veneno: `vec4 cena(vec2 u,vec2 m){float f=faixa(.25,.68);vec2 w=vec2(fbm(u*2.6+t*.25),fbm(u*2.6+7.-t*.2));float z=fbm(u*3.+w*1.7+vec2(0.,-t*.35)),x=f*.95+(z-.5)*.85-(1.-beira(u,m))-.05;
      float v=pow(1.-abs(2.*fbm(u*3.1+w*2.4+t*.12)-1.),9.)*S(-.5,.2,x);vec3 c=mix(vec3(.05,.22,.05),vec3(.32,.80,.10),S(.3,.75,z));float a=S(-.15,.40,x)*mix(.42,.82,S(.25,.7,z));c=mix(c,vec3(.50,1.,.20),min(1.,v));a=max(a,min(.85,v));
      vec2 b1=bolhas(u,5.2,.9,.40),b2=bolhas(u+3.,8.8,1.5,.40);float mi=max(b1.y,b2.y),tr=max(b1.x,b2.x);c=mix(c,vec3(.55,.95,.40),mi*.5);a=max(a,mi*.42);c=mix(c,vec3(.90,1.,.78),tr);a=max(a,tr*.92);
      for(int k=0;k<2;k++){float s=8.+5.*float(k),co=u.x*s+float(k)*.37,id=floor(co);float de=(.12+.88*h(vec2(id,2.+float(k))))*1.8*m.y*S(.02,.75,p)*step(.3,h(vec2(id,6.+float(k))));vec2 go=gota((fract(co)-.5+.10*sin(u.y*6.+id*2.))/s,m.y-u.y,de,(.013+.012*h(vec2(id,4.)))*(1.-.35*float(k)));
        float som=S(.5,.0,abs(fract(co)-.42))*step(m.y-u.y,de)*.18;a=max(a,som);vec3 cg=mix(vec3(.02,.15,.02),vec3(.30,.74,.07),min(1.,go.x*1.25))+max(0.,go.x-.72)*vec3(1.2,1.3,.9);c=mix(c,cg,go.y);a=max(a,go.y*.93);}
      return vec4(c,a*S(0.,.12,p)*(1.-S(.72,1.,p)));}`,
    arcano: `vec4 cena(vec2 u,vec2 m){float f=faixa(.2,.65),r=length(u),an=atan(u.y,u.x);float R=.12+.28*S(.0,.35,p)+S(.62,1.,p)*.9;
      float d=min(min(abs(r-R),abs(r-R*.85)),min(abs(r-R*.50),abs(r-R*1.06)+.0015));
      for(int k=0;k<2;k++){float g=t*.9*(k==0?1.:-1.);for(int i=0;i<3;i++){float b=g+float(i)*2.0944;vec2 A=R*.85*vec2(cos(b),sin(b)),B=R*.85*vec2(cos(b+2.0944),sin(b+2.0944));d=min(d,seg(u,A,B));d=min(d,abs(length(u-A)-R*.09));}}
      float g3=(an-t*.5)/6.2832*8.;vec2 pt=vec2(fract(g3)-.5,(r/R-.66)*5.5);d=min(d,(abs(pt.x)*1.6+abs(pt.y)-.20)*.10*R/.4+.0*r);d=abs(d);
      float se=(an+t*.7)/6.2832*20.,id=floor(se);vec2 z=vec2(fract(se)-.5,(r/R-.925)*9.);float ru=S(.09,.02,min(abs(z.x-.2*sin(id*3.)),min(abs(z.y-.3*cos(id*5.)),abs(z.x+z.y*.6*sin(id)))))*S(.5,.4,abs(z.y))*S(.40,.34,abs(z.x));
      float li=max(S(.0034,.0008,d),ru*.9),br=.70*exp(-d*70.)+.24*exp(-d*16.)*S(R*1.5,R,r)+.55*exp(-r*7.)*(.7+.3*sin(t*9.));
      float fum=fbm(u*3.+vec2(fbm(u*4.+t*.4),-t*.3)),fio=pow(1.-abs(2.*fbm(u*3.2+vec2(sin(t+r*6.),cos(t*.8+an))*.4)-1.),9.)*S(R*.9,R*1.6,r);
      vec3 c=mix(cor*.22,cor*.8,S(.3,.8,fum));float a=max(S(.35,1.15,beira(u,m)+.5*(fum-.5))*.72,.22+.20*S(R*1.1,R*.9,r));float g=clamp(br+fio*.8,0.,1.);c=mix(c,mix(cor,vec3(1.,.90,.70),.25+.35*g),g);a=max(a,g*.9);c=mix(c,vec3(1.,.95,.80),li);a=max(a,li);
      float fa=max(fagulha(u,13.,1.6,.14),fagulha(u,22.,2.6,.12));c=mix(c,mix(cor,vec3(1.),.65),fa);a=max(a,fa);return vec4(c,a*f);}`,
    escudo: `vec4 cena(vec2 u,vec2 m){float f=faixa(.12,.7),r=length(u),an=atan(u.y,u.x),b=S(.3,.33,p),nu=fbm(u*3.+vec2(t*.2,-t*.15));
      float on=abs(r-S(.3,.75,p)*1.15),onda=(S(.012,.0,on)+.35*exp(-on*24.))*b*(1.-S(.45,.75,p));float fa=min(1.,estouro(u*.8,.31,1.)+estouro(u*.62+vec2(0.,.02),.33,1.));
      float ra=(.35*n(vec2(an*5.+20.,t*.5))+.65*pow(n(vec2(an*15.+40.,3.+t*.3)),2.))*exp(-r*1.9)*1.1*S(.30,.40,p),halo=exp(-r*3.4)*(.35+.5*b*(1.-S(.33,.6,p)));
      vec3 c=mix(vec3(.030,.028,.034),vec3(.13,.11,.10),nu);float a=S(-.1,1.1,beira(u,m)+.3*(nu-.5))*.72+.16;float g=clamp(ra+halo,0.,1.);c=mix(c,mix(vec3(.92,.50,.12),vec3(1.,.88,.58),g),g);a=max(a,g*.85);c=mix(c,vec3(1.,.90,.62),clamp(onda,0.,1.));a=max(a,onda);c=mix(c,vec3(1.,.90,.60),fa);a=max(a,fa);return vec4(c,a*f);}`,
    barreira: `float hex(vec2 q,out vec2 id){vec2 s=vec2(1.,1.7320508);vec2 a=mod(q,s)-.5*s,b=mod(q-.5*s,s)-.5*s;vec2 g=dot(a,a)<dot(b,b)?a:b;id=q-g;g=abs(g);return .5-max(dot(g,normalize(s)),g.x);}
      vec4 cena(vec2 u,vec2 m){float f=faixa(.18,.7),R=.44*S(.0,.2,p)+.001,r=length(u),k=min(r/R,1.),al=sqrt(1.-k*k);vec2 q=u/max(.28,al);
      float d=r-R,den=S(.002,-.002,d);vec2 id;float e=hex(q*8.,id);float bat=S(.3,.33,p),lo=length(u-vec2(.1,.08)),on=S(.08,.0,abs(lo-S(.3,.72,p)*.95))*bat*(1.-S(.6,.8,p));
      float li=S(.045,.008,e),pu=.5+.5*sin(t*5.+h(id)*6.28),fre=pow(k,5.),nev=fbm(u*4.+vec2(t*.5,-t*.7)+fbm(u*6.)),aro=S(.007,.001,abs(d+.004)),fora=exp(-max(d,0.)*20.)*(1.-den);
      vec3 cl=mix(cor,vec3(1.),.55);vec3 c=mix(cor*.45,cor,S(.3,.8,nev));float a=den*(.24+.55*fre+.24*S(.45,.85,nev)+.22*pu*step(.55,h(id+2.)));float hx=li*den*(.42+.5*fre+.85*on);c=mix(c,cl,clamp(hx+on*.5*den,0.,1.));a=max(a,hx);a=max(a,on*.45*den);
      c=mix(c,cor*.7+.25,fora);a=max(a,fora*.55);c=mix(c,vec3(1.,.97,.90),aro);a=max(a,aro*.95);
      vec2 v=u/R;float br=S(.20,.0,length((v-vec2(-.42,.56))*mat2(.8,.6,-.6,.8)*vec2(.7,1.9)))+.5*S(.10,.0,length((v-vec2(.52,-.52))*vec2(1.,1.4)));br*=den;c=mix(c,vec3(1.),br*.9);a=max(a,br*.85);
      float fl=exp(-lo*10.)*bat*(1.-S(.33,.55,p)),fa=min(1.,estouro(u-vec2(.1,.08),.31,.6));fl=max(fl,fa);c=mix(c,mix(cl,vec3(1.),.6),fl);a=max(a,fl);
      float esc=S(.1,1.15,beira(u,m)+.35*(nev-.5))*.66*(1.-den);c=mix(cor*.10,c,a/max(a+esc*(1.-a),.001));a+=esc*(1.-a);return vec4(c,a*f);}`,
    esquiva: `vec4 cena(vec2 u,vec2 m){float f=faixa(.1,.72),l=0.,e=abs(u.y)/m.y,po=fbm(vec2(u.x*1.6-t*2.2,u.y*5.));for(int k=0;k<2;k++){float s=34.+30.*float(k),y=(u.y+.018*sin(u.x*3.+t*2.))*s,id=floor(y),v=.6+h(vec2(id,1.)),x=u.x*(.7+h(vec2(id,2.)))-t*(3.+5.*v);
        l=max(l,S(.62,.95,n(vec2(x*1.5,id*7.)))*S(.5,.0,abs(fract(y)-.5))*(1.-.35*float(k)));}l*=S(.02,.5,e+.12);
      float ve=S(.42,.85,po)*S(.05,.6,e+.1);vec3 c=mix(vec3(.02,.05,.075),vec3(.52,.68,.76),ve);c=mix(c,vec3(.93,.98,1.),l);float a=max(max(.34+.42*S(.2,1.1,beira(u,m)),ve*.55),l*.88);
      float fa=min(1.,estouro(u*.85,.30,.8));c=mix(c,vec3(1.,.88,.58),fa);a=max(a,fa);return vec4(c,a*f);}`,
    vencedor: `vec4 cena(vec2 u,vec2 m){float f=S(.0,.1,p)*(1.-S(.9,1.,p));vec2 v=u-vec2(0.,.08);float r=length(v),an=atan(v.y,v.x);vec2 di=v/max(r,.001);
      float ra=.55*fbm(di*3.+vec2(t*.10,-t*.06))+.65*pow(n(di*9.+vec2(-t*.16,t*.12)),2.)+.25*n(di*21.+t*.2);ra*=exp(-r*1.15);float nu=fbm(u*2.4+vec2(t*.08,-t*.12)+fbm(u*3.));
      vec3 c=mix(vec3(.055,.012,.014),vec3(.24,.06,.045),S(.3,.8,nu))*S(1.35,.3,beira(u,m));float g=clamp(ra*1.15+.50*exp(-r*3.2),0.,1.);c+=mix(vec3(.80,.34,.06),vec3(1.,.80,.42),g)*g*.95;
      float an2=abs(r-.05-S(.06,.30,p)*1.1);c+=vec3(1.,.8,.4)*S(.03,.0,an2)*(1.-S(.12,.32,p))*.8;
      for(int k=0;k<26;k++){float j=float(k);vec2 z=vec2((h(vec2(j,1.))-.5)*2.*m.x+.06*sin(t*1.6+j),m.y*1.1-mod(t*(.14+.20*h(vec2(j,2.)))+h(vec2(j,3.))*2.4*m.y,2.3*m.y)),w=u-z;float q=t*(1.5+2.5*h(vec2(j,4.)))+j,vi=sin(q*1.3);w=mat2(cos(q),-sin(q),sin(q),cos(q))*w;w.x/=max(.18,abs(vi));float R=.006+.009*h(vec2(j,6.)),l=length(vec2(max(abs(w.x)-R*.2,0.),w.y*1.7));float o=S(R,R-.0025,l);c=mix(c,mix(vec3(.50,.27,.06),vec3(1.,.90,.55),S(-.4,1.,vi+w.y/R*.5)),o);}
      float fa=max(fagulha(u,12.,1.1,.16),fagulha(u,21.,1.9,.14));c+=vec3(1.,.72,.30)*fa;return vec4(c,.93*f);}`
  };
  const CORES = { fogo: [1, .36, .08], agua: [.12, .55, .95], ar: [.62, .92, .95], terra: [.62, .44, .2], luz: [1, .82, .3], trevas: [.55, .16, .85], arcano: [.45, .4, 1] };
  const ESCUDO = `<img src="visual/escudo.webp?v=29" alt="">`, LOURO = `<img class="louro" src="visual/louro.webp?v=29" alt="">`;
  // O escudo e o louro já ficam guardados antes do primeiro combate.
  addEventListener("load", () => setTimeout(() => { for (const n of ["escudo", "louro"]) new Image().src = `visual/${n}.webp?v=29`; }, 3000));
  const DURA = { vencedor: 4200, bola: 1900, raio: 1700, escudo: 1700, barreira: 1800, esquiva: 1500, arcano: 1900 };

  let caixa, quadro, gl, figura, vez = 0;
  const prontos = {};
  function montar() {
    const estilo = document.createElement("style");
    estilo.textContent = `#efeito{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;padding:0;border:0;background:none;color:#fff;overflow:hidden;pointer-events:none}
#efeito canvas{position:absolute;inset:0;width:100%;height:100%}
#efeito .figura{position:absolute;inset:0;display:grid;place-content:center;justify-items:center;text-align:center;font:700 2.2rem/1.1 Alegreya,Georgia,serif;text-shadow:0 2px 10px #000,0 0 3px #000}
#efeito .figura small{display:flex;align-items:center;justify-content:center;gap:.6rem;font-size:1.25rem;color:#ffd98c}#efeito .figura small::before,#efeito .figura small::after{content:"";width:46px;aspect-ratio:168/62;background:url("visual/floreio.webp?v=29") center/contain no-repeat}#efeito .figura small::after{scale:-1 1}
#efeito .redonda{border-radius:50%;object-fit:cover;border:4px solid #c79446;box-shadow:0 0 0 2px #2b1a06,inset 0 0 0 1px #ffe9ac,0 0 0 4px #8a5f24,0 0 0 5px #1c1006,0 10px 30px #000c;background:#28453c}
#efeito .escudo img{width:min(58vw,40vh,300px);filter:drop-shadow(0 14px 22px #000c);animation:ef-escudo 1.7s both}
@keyframes ef-escudo{0%{transform:translateY(60%) scale(.5) rotate(-14deg);opacity:0}18%{transform:none;opacity:1}29%{transform:none}33%{transform:scale(.9) rotate(3deg);filter:brightness(1.9) drop-shadow(0 14px 22px #000c)}48%,76%{transform:none;opacity:1}100%{transform:scale(1.06);opacity:0}}
#efeito .corpo{position:relative;width:150px;height:150px}#efeito .corpo img{position:absolute;inset:0;width:150px;height:150px;animation:ef-esquiva 1.5s both cubic-bezier(.3,0,.2,1)}
#efeito .corpo img:nth-child(-n+2){filter:brightness(1.25) saturate(.5) sepia(.3) hue-rotate(160deg) blur(1.5px)}#efeito .corpo img:nth-child(1){opacity:.22;animation-delay:.12s}#efeito .corpo img:nth-child(2){opacity:.35;animation-delay:.06s}
#efeito .golpe{position:absolute;left:50%;top:50%;width:130vmax;height:26px;margin:-13px 0 0 -65vmax;background:linear-gradient(#0000,#9fc4e000 20%,#b9d6ea99 42%,#fff 50%,#ffe2a099 58%,#ffb54a00 80%,#0000);-webkit-mask:radial-gradient(50% 50%,#000 30%,#0000);mask:radial-gradient(50% 50%,#000 30%,#0000);transform:rotate(-62deg);animation:ef-golpe 1.5s both}
@keyframes ef-esquiva{0%,14%{transform:none}34%,66%{transform:translateX(-31vw) rotate(-22deg) scale(.9)}88%,100%{transform:none}}
@keyframes ef-golpe{0%,22%{clip-path:inset(0 100% 0 0);opacity:1}38%{clip-path:inset(0 0 0 0);opacity:1}58%,100%{clip-path:inset(0 0 0 60%);opacity:0}}
#efeito .vence{position:relative;width:min(74vw,44vh,340px);aspect-ratio:1;animation:ef-cresce .7s .25s both cubic-bezier(.2,1.6,.4,1)}#efeito .vence .louro{position:absolute;inset:0;width:100%;filter:drop-shadow(0 6px 10px #000c)}#efeito .vence .redonda{position:absolute;left:24%;top:23%;width:52%;aspect-ratio:1}
#efeito .varios{display:flex;flex-wrap:wrap;justify-content:center;gap:.8rem;max-width:88vw;margin-bottom:1rem;animation:ef-cresce .7s .25s both}#efeito .varios img{width:88px;height:88px}
#efeito .texto{max-width:92vw;overflow-wrap:anywhere;color:#ffeec4;animation:ef-sobe .6s .7s both}
@keyframes ef-cresce{from{transform:scale(0);opacity:0}}@keyframes ef-sobe{from{transform:translateY(24px);opacity:0}}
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
  function medir(x) {
    const escala = Math.min(1, (window.telaLenta ? 320 : 520) / Math.min(innerWidth, innerHeight));
    quadro.width = innerWidth * escala; quadro.height = innerHeight * escala;
    gl.viewport(0, 0, quadro.width, quadro.height); gl.uniform2f(x.u.tela, quadro.width, quadro.height);
  }
  const foto = (src, classe) => { const i = document.createElement("img"); i.className = classe; i.alt = ""; if (src) src(i); else i.src = "visual/jogador.webp?v=29"; return i; };
  const dizer = (texto, menor) => { const d = document.createElement("div"); d.className = "texto"; if (menor) { const s = document.createElement("small"); s.textContent = menor; d.append(s); } d.append(texto); return d; };
  function porFigura(nome, o) {
    figura.className = "figura " + nome; figura.replaceChildren();
    const bloco = (classe, ...f) => { const d = document.createElement("div"); d.className = classe; d.append(...f); return d; };
    const svg = s => { const d = document.createElement("template"); d.innerHTML = s; return d.content.firstElementChild; };
    if (nome === "escudo") figura.append(svg(ESCUDO));
    if (nome === "esquiva") figura.append(bloco("corpo", foto(o.foto, "redonda"), foto(o.foto, "redonda"), foto(o.foto, "redonda")), bloco("golpe"));
    if (nome === "vencedor") figura.append(o.fotos.length === 1 ? bloco("vence", svg(LOURO), foto(o.fotos[0], "redonda")) : bloco("varios", ...o.fotos.map(f => foto(f, "redonda"))), dizer(o.nome, o.fotos.length === 1 ? "Vencedor" : "Vencedores"));
  }
  // parado: de 0 a 1, desenha só aquele momento (para os testes).
  window.efeito = (nome, o = {}, parado) => new Promise(pronto => {
    if (document.hidden) return pronto();
    // Os elementos que já existem na lista de magias servem também de ataque.
    if (!CENAS[nome]) { animarElemento(nome); return setTimeout(pronto, 2200); }
    if (!caixa) montar();
    const minha = ++vez, dura = DURA[nome] || 1600, quieto = parado == null && matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Com "reduzir movimento", só o vencedor aparece, parado.
    if (quieto && nome !== "vencedor") return pronto();
    if (quieto) parado = .7;
    const x = programa(nome);
    document.body.append(caixa); caixa.style.setProperty("--dura", dura + "ms");
    porFigura(nome, o); caixa.showPopover();
    if (parado != null) for (const a of caixa.getAnimations({ subtree: true })) { a.pause(); a.currentTime = parado * dura; }
    if (parado == null) setTimeout(() => acabar(), dura + 1500); // se a aba for escondida no meio, o navegador para os quadros
    const acabar = () => { if (minha === vez) caixa.remove(); pronto(); };
    if (x) {
      gl.useProgram(x.x); medir(x); gl.uniform3f(x.u.cor, ...(CORES[o.foco] || CORES.arcano));
    }
    let inicio = null, quadros = 0;
    const passo = agora => {
      if (minha !== vez) return pronto();
      // Se o celular não acompanha, a imagem diminui e a animação segue lisa.
      if (x && inicio !== null && ++quadros === 7 && !window.telaLenta && agora - inicio > 7 * 27) { window.telaLenta = true; medir(x); }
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
