// Navigateur gardé ouvert pour les essais (port 9333).
const {chromium}=require('playwright');(async()=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--remote-debugging-port=9333']});setInterval(()=>{},1e6)})();
