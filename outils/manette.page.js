// Manette simulée pour les essais : btn(i, v) enfonce, tape(i) appuie et relâche, sticks(gx, gz, dx, dy), pm(n) = n images avec la manette, tourner(n, vitesse) = mouliner au stick droit.
window.vibs=[];window.PAD={id:'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',index:0,connected:true,mapping:'standard',buttons:Array.from({length:18},()=>({pressed:false,value:0})),axes:[0,0,0,0],vibrationActuator:{playEffect:(n,o)=>{vibs.push(o);return Promise.resolve('complete')}}};
Object.defineProperty(navigator,'getGamepads',{value:()=>[PAD],configurable:true});
window.btn=(i,v=1)=>{PAD.buttons[i]={pressed:v>.1,value:v}};window.sticks=(a=0,b=0,c=0,d=0)=>{PAD.axes=[a,b,c,d]};
window.pm=(n,dt=1/30)=>{for(let i=0;i<n;i++){jeu.manette.lit(dt);jeu.tick(dt);jeu.input.endFrame()}};
window.tape=(i,n=2)=>{btn(i,1);pm(n);btn(i,0);pm(1)};
window.tourner=(n,v=2,fin)=>{let a=window.ANG||0,i=0;for(;i<n&&!fin?.();i++){a+=v*6.2832/30;sticks(PAD.axes[0],PAD.axes[1],Math.cos(a)*.95,Math.sin(a)*.95);pm(1)}window.ANG=a;return i};
window.aide=()=>[...document.querySelectorAll('.keys span')].map(s=>{const k=[...s.children].map(c=>c.querySelector('svg')?.getAttribute('aria-label')??c.textContent).join('+');return k+':'+[...s.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('')});
// Vise un point du monde seulement avec le stick droit ; renvoie l'écart final (radians) et le temps passé.
window.stickVise=(q,max=150)=>{const c=jeu.view.camera,e=()=>{const d=q.clone().sub(c.position),y=Math.atan2(-d.x,-d.z)-c.rotation.reorder('YXZ').y;return [Math.atan2(Math.sin(y),Math.cos(y)),Math.atan2(d.y,Math.hypot(d.x,d.z))-c.rotation.x]};let i=0,E=e();for(;i<max&&Math.hypot(...E)>.006;i++){const k=Math.hypot(...E),m=Math.min(1,.16+k*1.6);sticks(PAD.axes[0],PAD.axes[1],-E[0]/k*m,-E[1]/k*m);pm(1);E=e()}sticks(PAD.axes[0],PAD.axes[1]);pm(1);return [+Math.hypot(...e()).toFixed(3),+(i/30).toFixed(1)]};
