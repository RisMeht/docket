import {writeFileSync} from 'node:fs';
// Original vector artwork: deliberate horizon, open working area, restrained
// grain and distinct foreground silhouettes. No runtime drawing or animation.
const sets={
 paper:{light:['#e8e4db','#f8f5ee','#cec8bb','#a7a899'],dark:['#151b22','#323b43','#252f36','#616f74']},
 dunes:{light:['#e4d4bd','#f6e6c8','#ba9677','#826e57'],dark:['#23212b','#65505b','#55434c','#302f3b']},
 lagoon:{light:['#c8dbd6','#edf1df','#77ada6','#367e7d'],dark:['#101e29','#34565d','#21444e','#122e3b']},
 moonrise:{light:['#ccd8e2','#edf0e5','#95acbb','#596f8c'],dark:['#10182c','#343f62','#23334f','#142339']},
};
for(const [id,palettes]of Object.entries(sets))for(const [mode,p]of Object.entries(palettes)){
const dark=mode==='dark';let art='';
if(id==='paper')art=`<path d="M-200 1200 1240-200 1720-200 280 1600H-200Z" fill="${p[1]}" opacity=".55"/><path d="M850 1600 2560-110V700L1660 1600Z" fill="${p[2]}" opacity=".28"/><path d="M1240-100 250 1600" stroke="${p[3]}" opacity=".18" stroke-width="2"/><path d="M1760-100 540 1600" stroke="${p[1]}" opacity=".85" stroke-width="2"/><ellipse cx="1900" cy="300" rx="600" ry="550" fill="url(#light)"/>`;
if(id==='dunes')art=`<circle cx="2000" cy="480" r="245" fill="${p[1]}" opacity=".55"/><path d="M-100 1130C500 520 930 690 1530 940S2300 1000 2670 700V1700H-100Z" fill="${p[2]}" opacity=".5"/><path d="M-100 1330C550 790 1000 830 1570 1100S2200 1310 2690 920V1700H-100Z" fill="${p[2]}"/><path d="M-100 1490C650 1170 1020 1330 1600 1210S2250 960 2660 1320V1700H-100Z" fill="${p[3]}"/><path d="M200 1270C650 1030 990 1050 1420 1210" fill="none" stroke="${p[1]}" stroke-width="3" opacity=".3"/>`;
if(id==='lagoon')art=`<ellipse cx="1910" cy="470" rx="650" ry="500" fill="url(#light)"/><path d="M-100 830C400 640 550 1080 1160 970S1920 550 2660 820V1700H-100Z" fill="${p[2]}" opacity=".3"/><path d="M-100 1110C550 880 740 1280 1350 1100S1980 940 2660 1110V1700H-100Z" fill="${p[2]}" opacity=".5"/><path d="M-100 1380C460 1100 810 1440 1410 1260S2080 1180 2660 1380V1700H-100Z" fill="${p[3]}" opacity=".8"/>${[0,1,2,3,4].map(i=>`<path d="M-100 ${1050+i*95}C500 ${850+i*90} 780 ${1230+i*52} 1400 ${1060+i*63}S2150 ${900+i*73} 2660 ${1040+i*87}" fill="none" stroke="${p[1]}" opacity="${.17-i*.02}" stroke-width="2"/>`).join('')}`;
if(id==='moonrise')art=`<circle cx="1930" cy="470" r="170" fill="${dark?'#e0dfd3':p[1]}" opacity=".85"/><circle cx="1870" cy="420" r="40" fill="${p[0]}" opacity=".08"/><path d="M-100 1230 460 790 840 1050 1390 660 1970 1050 2390 790 2660 1180V1700H-100Z" fill="${p[2]}" opacity=".55"/><path d="M-100 1370 530 1120 1030 1300 1600 1000 2170 1240 2660 1120V1700H-100Z" fill="${p[3]}"/><path d="M-100 1520C700 1300 1150 1510 1720 1390S2320 1300 2660 1500V1700H-100Z" fill="${p[0]}" opacity=".6"/>${dark?[120,370,780,1150,1560,2210,2430].map((x,i)=>`<circle cx="${x}" cy="${120+i*57%430}" r="${i%2?2:3}" fill="#fff" opacity=".5"/>`).join(''):''}`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1600" viewBox="0 0 2560 1600"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${p[0]}"/><stop offset="1" stop-color="${p[1]}"/></linearGradient><radialGradient id="light"><stop stop-color="${p[1]}" stop-opacity=".7"/><stop offset="1" stop-color="${p[1]}" stop-opacity="0"/></radialGradient><filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs><path fill="url(#sky)" d="M0 0H2560V1600H0Z"/>${art}<path fill="#fff" opacity="${dark?.025:.045}" filter="url(#grain)" d="M0 0H2560V1600H0Z"/></svg>`;
writeFileSync(`public/scenes/${id}-${mode}.svg`,svg);
}
console.log('Rendered four original Atelier scenes in light and dark.');
