import { writeFileSync } from 'node:fs';
// Eight original scene compositions. Detail lives around the edges and below
// the working area; images are static, deterministic, and self-contained.
const palettes = {
 linen: [['#ece6db','#faf7ee','#d6cbbb','#ac9e88'],['#24252a','#38373a','#494441','#817465']],
 porcelain: [['#dce5e5','#f5f6f0','#b9cace','#71949b'],['#172329','#2c3c43','#405560','#859da6']],
 ridgeline: [['#d7dce3','#f3e8da','#a8b1bd','#65778b'],['#141e31','#3c4359','#4c566e','#26354d']],
 tidal: [['#d8e8e3','#f4efdf','#a4c7bd','#548f8b'],['#14292f','#304f54','#477679','#1c3f49']],
 cedar: [['#d4dfd2','#eef0d9','#90a595','#3d6459'],['#122a2a','#314b43','#416558','#183e3a']],
 cove: [['#d2e3e6','#f6e8d3','#8cbbb7','#427e82'],['#132b3c','#42556b','#52817e','#223f52']],
 observatory: [['#bdcbda','#f3d7bd','#7e8fa6','#455c78'],['#0d182b','#343253','#444361','#1e2e47']],
 terrace: [['#dfdfca','#f3e8d5','#b5bb8e','#75875e'],['#222c2b','#465346','#637253','#304b42']],
};
const rand = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function pine(x,y,s,c){return `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M0-150-48-55H-31L-65-10H-42L-84 50H84L42-10H65L31-55H48Z"/><path d="M-5 40H5V85H-5Z"/></g>`;}
for (const [id,modes] of Object.entries(palettes)) for (const [index,p] of modes.entries()) {
 const dark=index===1, mode=dark?'dark':'light'; let art='';
 if(id==='linen') {
  art=`<path d="M0 1200 2560 600V1600H0Z" fill="${p[2]}" opacity=".17"/><path d="M0 1198 2560 598" stroke="${p[1]}" stroke-width="3" opacity=".7"/>`;
  for(let i=0;i<68;i++)art+=`<path d="M${i*42} 0V1600" stroke="${p[3]}" stroke-width="1" opacity=".055"/>`;
  for(let i=0;i<44;i++)art+=`<path d="M0 ${i*38}H2560" stroke="${p[3]}" stroke-width="1" opacity=".045"/>`;
 }
 if(id==='porcelain') art=`<ellipse cx="2120" cy="360" rx="720" ry="550" fill="url(#light)"/><path d="M-400 1750C-500 650 620 500 1420 1180S2580 2100 2860 750" fill="none" stroke="${p[2]}" stroke-width="170" opacity=".24"/><path d="M-400 1738C-500 638 620 488 1420 1168S2580 2088 2860 738" fill="none" stroke="${p[1]}" stroke-width="3" opacity=".8"/>`;
 if(id==='ridgeline') {
  art=`<circle cx="2030" cy="440" r="190" fill="${p[1]}" opacity=".6"/>`;
  for(let i=0;i<5;i++)art+=`<path d="M-100 ${1120+i*120} Q300 ${650+i*120} 770 ${1050+i*100}T1650 ${970+i*100}T2670 ${1120+i*90}V1700H-100Z" fill="${i<2?p[2]:p[3]}" opacity="${.2+i*.15}"/>`;
 }
 if(id==='tidal') {
  art=`<path d="M-100 1000C650 790 980 1060 1510 850S2100 670 2660 800V1700H-100Z" fill="${p[2]}" opacity=".5"/>`;
  for(let i=0;i<12;i++)art+=`<path d="M-100 ${1100+i*38}C600 ${900+i*45} 970 ${1200+i*27} 1520 ${980+i*34}S2240 ${900+i*28} 2660 ${1050+i*37}" fill="none" stroke="${i%3?p[3]:p[1]}" stroke-width="${i%3?1.5:3}" opacity="${.12+i*.025}"/>`;
  art+=`<path d="M-100 1410C540 1100 700 1550 1340 1490S2250 1220 2660 1530V1700H-100Z" fill="${p[3]}" opacity=".5"/>`;
 }
 if(id==='cedar') {
  art=`<circle cx="1920" cy="390" r="180" fill="${p[1]}" opacity=".65"/><path d="M-100 1000Q550 710 1150 1090T2700 810V1700H-100Z" fill="${p[2]}" opacity=".5"/><path d="M-100 1300Q600 910 1240 1310T2670 1160V1700H-100Z" fill="${p[3]}" opacity=".5"/>`;
  for(let row=0;row<3;row++)for(let i=0;i<43;i++){const x=i*66+rand(i+row*100)*50,y=1120+row*180+rand(i+row*210)*110;art+=pine(x,y,.22+row*.19+rand(i+row*17)*.23,row===0?p[2]:p[3]);}
  art+=`<path d="M1650 1600Q1860 1420 1780 1270T2020 1100" fill="none" stroke="${p[1]}" stroke-width="${dark?12:22}" opacity=".25"/>`;
 }
 if(id==='cove') {
  art=`<circle cx="1970" cy="410" r="160" fill="${p[1]}" opacity=".75"/><path d="M0 900Q700 840 2560 920V1600H0Z" fill="${p[2]}" opacity=".6"/><path d="M0 820 250 690 460 860 650 910 520 1150 0 1310Z" fill="${p[3]}" opacity=".75"/><path d="M2560 900 2260 760 2140 870 2050 1060 2260 1180 2560 1110Z" fill="${p[3]}" opacity=".55"/><path d="M-100 1600C500 1230 1100 1580 1530 1380S2070 1220 2660 1450V1700Z" fill="${p[1]}" opacity=".8"/><path d="M-100 1575C500 1205 1100 1555 1530 1355S2070 1195 2660 1425" fill="none" stroke="${p[1]}" stroke-width="9" opacity=".6"/>`;
  for(let i=0;i<35;i++){const x=650+rand(i+41)*1300,y=980+rand(i+53)*240;art+=`<path d="M${x} ${y}h${25+rand(i)*90}" stroke="${p[1]}" opacity=".26" stroke-width="2"/>`;}
 }
 if(id==='observatory') {
  for(let i=0;i<100;i++)art+=`<circle cx="${rand(i)*2560}" cy="${rand(i+10)*980}" r="${i%8===0?2.5:1.2}" fill="${dark?'#f7e6c9':p[1]}" opacity="${dark?.25+rand(i+20)*.5:.3}"/>`;
  art+=`<circle cx="1840" cy="380" r="110" fill="${p[1]}" opacity=".85"/><path d="M-100 1330 400 960 890 1130 1500 840 2050 1120 2660 940V1700H-100Z" fill="${p[2]}" opacity=".5"/><path d="M-100 1570Q700 1070 1620 1240T2660 1270V1700H-100Z" fill="${p[3]}"/><g transform="translate(1990 1100)"><path d="M-100 0A100 100 0 0 1 100 0V95H-100Z" fill="${p[2]}"/><path d="M0-100C45-70 55-30 55 0H-55C-55-30-45-70 0-100" fill="${p[1]}" opacity=".45"/><path d="M-110 5H110M-115 95H115" stroke="${p[1]}" opacity=".6" stroke-width="5"/><path d="M-18 95V40A18 18 0 0 1 18 40V95Z" fill="${dark?'#b8ab88':p[3]}"/></g>`;
 }
 if(id==='terrace') {
  art=`<circle cx="2030" cy="390" r="170" fill="${p[1]}" opacity=".6"/>`;
  for(let i=0;i<9;i++)art+=`<path d="M-100 ${900+i*93}C500 ${600+i*113} 900 ${1100+i*55} 1480 ${950+i*70}S2150 ${650+i*93} 2660 ${960+i*80}V1700H-100Z" fill="${i%2?p[2]:p[3]}" opacity="${.18+i*.07}"/><path d="M-100 ${900+i*93}C500 ${600+i*113} 900 ${1100+i*55} 1480 ${950+i*70}S2150 ${650+i*93} 2660 ${960+i*80}" fill="none" stroke="${p[1]}" opacity=".35" stroke-width="3"/>`;
  for(let i=0;i<14;i++)art+=pine(90+i*23,1110+rand(i)*90,.3+rand(i+18)*.2,p[3]);
 }
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1600" viewBox="0 0 2560 1600"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient><radialGradient id="light"><stop stop-color="${p[1]}"/><stop offset="1" stop-color="${p[1]}" stop-opacity="0"/></radialGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><path fill="url(#sky)" d="M0 0H2560V1600H0Z"/>${art}<path fill="#fff" opacity="${dark?.02:.035}" filter="url(#grain)" d="M0 0H2560V1600H0Z"/></svg>`;
 writeFileSync(`public/scenes/${id}-${mode}.svg`,svg);
}
console.log('Rendered eight collection themes in light and dark.');
