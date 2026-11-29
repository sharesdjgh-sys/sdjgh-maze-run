const urls = import.meta.glob('../assets/map-objects/*.webp', {eager:true, query:'?url', import:'default'});
const images = new Map();

export function mapObjectUrl(name) {
  return urls[`../assets/map-objects/${name}.webp`];
}

export function preloadMapObjects() {
  if (images.size) return;
  for (const [path,url] of Object.entries(urls)) {
    const name = path.split('/').pop().replace('.webp','');
    const image = new Image();
    image.src = url;
    images.set(name,image);
  }
}

// 위치는 그림 중심입니다. 지면에 눕혀 그리는 경우에만 높이를 별도로 지정합니다.
export function drawMapObject(ctx,name,x,y,width,height) {
  const img = images.get(name);
  if (!img?.complete || !img.naturalWidth) return;
  const h = height ?? width*img.naturalHeight/img.naturalWidth;
  ctx.drawImage(img,x-width/2,y-h/2,width,h);
}
