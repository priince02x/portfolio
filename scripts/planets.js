// Orthographic ray/sphere intersections. Cache geometry, sample rotating maps
// independently of the local clock and shade only the pixels inside each disc.
const Planets = (() => {
  const TAU = 2 * Math.PI;
  const saturate = v => Math.min(1, Math.max(0,v));
  function surface(size) {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    return c;
  }
  async function texture(key, width) {
    const image = new Image();
    image.src = 'assets/textures/' + key + '.webp';
    await image.decode();
    const c = surface(width);
    c.height = width / 2;
    const ctx = c.getContext('2d', {willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image, 0, 0, width, width/2);
    return ctx.getImageData(0, 0, width, width/2).data;
  }
  async function maps() {
    const width = navigator.deviceMemory <= 2 || navigator.connection?.saveData ? 1024 : 2048;
    const [base, sea, night, clouds, moon] = await Promise.all([
      texture('earth',width), texture('sea',width), texture('night',width),
      texture('clouds',width), texture('moon',256)
    ]);
    const gray = new Uint8Array(width * width);
    for (let k=0,j=0;k<base.length;k+=4,j+=2) {
      const water = sea[k] / 255;
      base[k] = base[k] * (1-.72*water);
      base[k+1] = base[k+1] * 1.11 + 7 * water;
      base[k+2] = base[k+2] * 1.13 + 32 * water;
      base[k+3] = sea[k];
      gray[j] = Math.min(255,Math.max(0,night[k]-26) * 2.4);
      gray[j+1] = Math.min(235,clouds[k] * 1.48);
    }
    return {width,base,gray,moon};
  }

  class Sphere {
    constructor(size, maps, lunar=false) {
      this.maps = maps;
      this.lunar = lunar;
      this.canvas = surface(size);
      this.ctx = this.canvas.getContext('2d');
      this.pixels = this.ctx.createImageData(size,size);
      const width = lunar ? 256 : maps.width;
      const sin = Math.sin(lunar ? -.07 : .31), cos = Math.sqrt(1-sin*sin);
      const count = size*size;
      const lut = this.g = new Float32Array(count*7);
      if(lunar)this.blend=new Float32Array(count);
      const dest = this.dest = new Uint32Array(count);
      const alpha = this.pixels.data;
      let valid=0;
      for (let j=0;j<size;j++) for (let i=0;i<size;i++) {
        const x=(i+.5)*2/size-1, y=(j+.5)*2/size-1;
        const rr=x*x+y*y;
        if (rr>1) continue;
        const z=Math.sqrt(1-rr);
        const py=y*cos-z*sin, pz=z*cos+y*sin;
        const u=Math.atan2(x,pz)/TAU+.5;
        const v=.5+Math.asin(Math.min(1,Math.max(-1,py)))/Math.PI;
        const a=7*valid;
        lut[a]=x; lut[a+1]=y; lut[a+2]=z;
        lut[a+3]=u*width;
        const row=Math.min(width/2-1.001,v*width/2);
        lut[a+4]=Math.floor(row)*width;
        if(lunar)this.blend[valid]=row-Math.floor(row);
        lut[a+5]=(1-z)**4;
        lut[a+6]=(1-z)**12;
        const k=(j*size+i)*4;
        dest[valid++]=k;
        alpha[k+3]=255*saturate((1-rr)*size*.32);
      }
      this.count=valid;
    }
    render(turns, cloudTurns, light) {
      const {base,gray,moon}=this.maps;
      const lunar=this.lunar, w=lunar?256:this.maps.width, mask=w-1;
      const spin=(turns%1+2)*w, offset=(cloudTurns%1+2)*w;
      const g=this.g, dest=this.dest, image=this.pixels.data;
      const [lx,ly,lz,red,green,blue,day]=light;
      const half=1/Math.sqrt(2+2*lz);
      for(let j=0;j<this.count;j++){
        const k=dest[j], p=j*7, z=g[p+2], u=g[p+3]+spin, row=g[p+4];
        const i=row+(u&mask), n=row+((u+1)&mask), frac=u-(u|0), inv=1-frac;
        const a=i*4, b=n*4;
        const d=g[p]*lx+g[p+1]*ly+z*lz;
        const edge=g[p+5], rim=g[p+6];
        if(lunar){
          const blend=this.blend[j];
          const sample=(moon[a]*inv+moon[b]*frac)*(1-blend)+(moon[a+4*w]*inv+moon[b+4*w]*frac)*blend;
          const albedo=Math.max(22,sample*1.87-106);
          const lit=albedo*Math.sqrt(Math.max(0,d));
          image[k]=lit*red+albedo*.075+rim*46;
          image[k+1]=lit*green+albedo*.13+rim*66;
          image[k+2]=lit*blue+albedo*.215+rim*96;
          continue;
        }
        const s=g[p+3]+offset, t=s-(s|0);
        const cloud=(gray[(row+(s&mask))*2+1]*(1-t)+gray[(row+((s+1)&mask))*2+1]*t)/255;
        const sun=Math.max(0,Math.min(1,(d+.15)*3.5));
        const intensity=Math.sqrt(Math.max(0,d))*.89+.135*sun;
        const reflection=Math.max(0,(d+z)*half);
        let spec=reflection*reflection;
        spec*=spec; spec*=spec; spec*=spec;
        const glint=(base[a+3]*inv+base[b+3]*frac)*(.12*spec+.53*spec*spec*spec*spec)*(.32+.68*day);
        const lights=(gray[i*2]*inv+gray[n*2]*frac)*Math.min(1,Math.max(0,(-d+.07)*3.7))*(1-.48*cloud);
        const land=1-cloud, scatter=cloud*(intensity*203+26*sun+10);
        const shine=scatter+land*glint;
        const air=(.48+sun*.64)*edge+.47*rim;
        const haze=(1-z)*(.08+.26*sun);
        image[k]   = 1+((base[a]*inv+base[b]*frac)*land*(.061+intensity*red))+shine*red+lights+air*68+rim*84+haze*42;
        image[k+1] = 3+((base[a+1]*inv+base[b+1]*frac)*land*(.096+intensity*green))+shine*green+lights*.64+air*159+rim*65+haze*100;
        image[k+2] = 8+((base[a+2]*inv+base[b+2]*frac)*land*(.147+intensity*blue))+shine*blue+lights*.29+air*280+rim*44+haze*173+cloud*16;
      }
      this.ctx.putImageData(this.pixels,0,0);
    }
    draw(ctx,x,y,r,tilt) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(tilt);
      ctx.drawImage(this.canvas,-r,-r,2*r,2*r);
      ctx.restore();
    }
  }
  return {maps, Sphere};
})();
