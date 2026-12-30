// Phoenix Contact: fuentes, respaldo, bornes, relés, seguridad, switches y accesorios de riel DIN.
// Códigos y medidas (mm, ancho x alto x fondo) de los catálogos y fichas del fabricante. Sin conf = la ficha no confirma las tres medidas.
const idDe = s => 'k' + s.toLowerCase().replace(/[^a-z0-9]/g, ''), nn = v => String(v).replace('.', ','), T = t => t.trim().split(/\s*\n\s*/).map(l => l.split(/\s*\|\s*/)), med = s => { const [w, h, d] = s.split('x').map(Number); return { w, h, d }; };
const PUENTE = { 3.5: '3213014', 5.2: '3030161', 6.2: '3030336', 8.2: '3030284', 10.2: '3005947', 12.2: '3005950' }; // FBS de 2 polos según el ancho del borne

/* serie | V | código:amperes ... | medidas | t = trifásica, c = barnizada, + = PLUS, sc = tornillo */
const FUENTES = `
QUINT4 | 24 | 2904600:5 | 36x130x125
QUINT4 | 24 | 2904602:20 | 70x130x125
QUINT4 | 24 | 2904603:40 | 120x130x140
QUINT4 | 48 | 2904610:5 | 50x130x125
QUINT4 | 48 | 2904611:10 | 70x130x125
QUINT4 | 48 | 2904612:20 | 120x130x140
QUINT4 | 12 | 2904608:15 | 50x130x125
QUINT4 | 110 | 2904613:4 | 70x130x125
QUINT4 | 24 | 2904625:10 | 50x130x125 | c
QUINT4 | 48 | 2904626:10 | 70x130x125 | c
QUINT4 | 24 | 2904620:5 | 36x130x125 | t
QUINT4 | 24 | 2904621:10 | 50x130x125 | t
QUINT4 | 24 | 2904622:20 | 70x130x125 | t
QUINT4 | 24 | 2904623:40 | 120x130x125 | t
QUINT4 | 48 | 2904627:20 | 120x130x125 | t
QUINT4 | 24 | 1343940:20 | 70x130x125 | tc
QUINT4 | 24 | 1783052:40 | 120x130x125 | tc
QUINT4 IO-Link | 24 | 1151048:20 | 70x130x125 | t
QUINT4 IO-Link | 24 | 1151047:40 | 120x130x125 | t
QUINT4 Plus | 24 | 2904616:10 | 50x130x125
QUINT4 Plus | 24 | 2904617:20 | 70x130x125
QUINT4 Plus | 24 | 2904618:40 | 120x130x140
QUINT4 compacta | 24 | 2909575:1.3 2904597:1.3s | 22.5x106x90
QUINT4 compacta | 24 | 2909576:2.5 2904598:2.5s | 32x106x90
QUINT4 compacta | 24 | 2909577:3.8 2904599:3.8s | 45x106x90
QUINT4 compacta | 12 | 2904605:2.5 | 22.5x106x90
QUINT4 compacta | 12 | 2904607:7.5 | 45x106x90
QUINT4 compacta | 5 | 2904595:5 | 22.5x106x90
TRIO3 | 24 | 1362785:3 | 30x135x120
TRIO3 | 24 | 1159038:10 | 40x135x132
TRIO3 | 24 | 1159039:20 | 55x135x132
TRIO3 | 48 | 1362786:10 | 55x135x132
TRIO3 | 12 | 1362789:5 | 30x135x120
TRIO3 | 72 | 1362788:6.7 | 55x135x132
TRIO3 | 24 | 1362783:5 | 35x135x120 | t
TRIO3 | 24 | 1159042:10 | 40x135x132 | t
TRIO3 | 24 | 1159044:20 | 60x135x132 | t
TRIO3 | 48 | 1362784:20 | 90x135x167 | t
TRIO3 | 24 | 1523018:5 | 35x135x120 | c
TRIO3 | 24 | 1523019:10 | 40x135x132 | c
TRIO3 | 24 | 1523020:20 | 55x135x132 | c
TRIO POWER | 24 | 2903144:5 | 35x130x115
TRIO POWER | 24 | 2903145:10 | 42x130x160
TRIO POWER | 48 | 2903159:5 | 42x130x160
TRIO POWER | 12 | 2903158:10 | 35x130x115
TRIO POWER | 72 | 1076188:14 | 110x130x160 | t
UNO2 | 24 | 1399932:1.25 | 21x90x90
UNO2 | 24 | 1399933:2.5 | 30x90x90
UNO2 | 24 | 1399934:3.75 | 35x90x90
UNO2 | 24 | 1110466:5 | 35x130x129
UNO2 | 24 | 1096432:10 | 45x130x129
UNO2 | 24 | 2910105:20 | 59x130x129
UNO2 | 24 | 1110043:40 | 126x130x129
UNO2 | 48 | 1399939:1.25 | 30x90x90
UNO2 | 48 | 1110155:5 | 45x130x129
UNO2 | 12 | 1399935:2.5 | 21x90x90
UNO2 | 12 | 1399936:5 | 30x90x90
UNO2 | 12 | 1399940:10 | 35x130x129
UNO2 | 5 | 1399938:5 | 21x90x90
UNO POWER | 24 | 1088851:4.2 | 55x90x84
UNO POWER | 24 | 2904376:6.25 | 37x130x125
UNO POWER | 48 | 2902996:2.1 | 55x90x84
UNO POWER | 15 | 2903002:6.7 | 55x90x84
UNO POWER | 12 | 1088850:4.6 | 35x90x84
UNO POWER | 12 | 2902997:8.3 | 55x90x84
UNO POWER | 5 | 2904375:8 | 35x90x84
STEP3 | 24 | 1088495:0.63 | 18x90x61
STEP3 | 24 | 1088494:1.3 | 36x90x61
STEP3 | 24 | 1088491:2.5 | 54x90x61
STEP3 | 24 | 1140066:4 1088478:5 | 72x90x61
STEP3 | 24 | 1088486:3.75 | 72x90x43
STEP3 | 48 | 1285035:2.5 | 72x90x61
STEP3 | 15 | 1170956:4 | 54x90x61
STEP3 | 12 | 1170952:1.3 | 18x90x61
STEP3 | 12 | 1170953:2.5 | 36x90x61
STEP3 | 12 | 1170955:5 | 54x90x61
STEP3 | 5 | 1170954:3 | 18x90x61`;
/* serie | entrada V | salida V | amperes | código | medidas */
const DCDC = `
QUINT4 | 24 | 24 | 5 | 2910119 | 36x130x125
QUINT4 | 24 | 24 | 10 | 2910120 | 50x130x125
QUINT4 | 24 | 24 | 20 | 2910121 | 70x130x125
QUINT4 | 24 | 12 | 8 | 2910122 | 36x130x125
QUINT4 | 24 | 48 | 5 | 2910123 | 50x130x125
QUINT4 | 12 | 24 | 5 | 2910124 | 36x130x125
QUINT4 | 48 | 24 | 5 | 2910125 | 36x130x125
QUINT4 | 48 | 48 | 5 | 2910128 | 50x130x125
QUINT4 Plus | 24 | 24 | 20 | 2910134 | 70x130x125
QUINT4 a tornillo | 24 | 24 | 5 | 1046800 | 36x130x125
QUINT4 a tornillo | 24 | 24 | 10 | 1046803 | 50x130x125
QUINT4 a tornillo | 24 | 24 | 20 | 1046805 | 70x130x125
QUINT4 barnizado | 24 | 24 | 5 | 2910132 | 36x130x125
QUINT4 barnizado | 24 | 24 | 10 | 2910133 | 50x130x125
QUINT | 60-72 | 24 | 10 | 2905009 | 48x130x125
QUINT | 96-110 | 24 | 10 | 2905010 | 48x130x125
QUINT4 compacto | 12-24 | 24 | 1.3 | 1066716 | 22.5x106x90
QUINT4 compacto | 12-24 | 24 | 2.5 | 1066714 | 32x106x90
QUINT4 compacto | 24-48 | 48 | 2 | 1098676 | 45x106x90
QUINT4 compacto | 48-110 | 24 | 2.5 | 1066708 | 32x106x90`;
/* borne de paso: tipo | gris azul tierra | conductores | mm² | A | medidas */
const PASO = `
PT 1,5/S | 3208100 3208126 3208139 | 2 | 1.5 | 17.5 | 3.5x45x32
PT 2,5 | 3209510 3209523 3209536 | 2 | 2.5 | 24 | 5.2x48.5x36.5
PT 4 | 3211757 3211760 3211766 | 2 | 4 | 32 | 6.2x56x36.5
PT 6 | 3211813 3211819 3211822 | 2 | 6 | 41 | 8.2x57.7x43.5
PT 10 | 3212120 3212123 3212131 | 2 | 10 | 57 | 10.2x67.7x50.5
PT 16 N | 3212138 3212142 3212147 | 2 | 16 | 76 | 12.2x75.4x52.6
PT 1,5/S-TWIN | 3208155 3208168 3208171 | 3 | 1.5 | 17.5 | 3.5x54x32
PT 2,5-TWIN | 3209549 3209552 3209565 | 3 | 2.5 | 24 | 5.2x60.5x36.5
PT 4-TWIN | 3211771 3211775 3211780 | 3 | 4 | 32 | 6.2x66.5x36.5
PT 6-TWIN | 3211929 3211485 3211498 | 3 | 6 | 41 | 8.2x74.2x43.5
PT 10-TWIN | 3208746 3208747 3208745 | 3 | 10 | 57 | 10.2x88.9x50.5
PT 16-TWIN N | 3208760 3208773 3208786 | 3 | 16 | 76 | 12.2x100.2x52.6
PT 1,5/S-QUATTRO | 3208197 3208208 3208333 | 4 | 1.5 | 17.5 | 3.5x63.2x32
PT 2,5-QUATTRO | 3209578 3209581 3209594 | 4 | 2.5 | 24 | 5.2x72.2x36.8
PT 4-QUATTRO | 3211797 3211802 3211809 | 4 | 4 | 32 | 6.2x77x36.5
PT 6-QUATTRO | 3212934 3212947 3212950 | 4 | 6 | 41 | 8.2x90.5x43.5
PTU 2,5 | 3209519 3209521 3209520 | 2 | 2.5 | 0 | 5.2x65.3x42.8
PTU 4 | 3211855 3211856 3211857 | 2 | 4 | 0 | 6.2x69.3x42.8
PTPOWER 35 | 3212064 3212065 3212066 | 2 | 35 | 0 | 16x90.6x62.3
PTPOWER 50 | 3260050 3260051 3260052 | 2 | 50 | 0 | 20x101x105
PTPOWER 95 | 3260100 3260103 3260106 | 2 | 95 | 0 | 25x105.5x108.7
PTPOWER 150 | 3215000 3215001 - | 2 | 150 | 0 | 31x116.4x116.5
UT 2,5 | 3044076 3044089 3044092 | 2 | 2.5 | 24 | 5.2x47.7x47.5
UT 4 | 3044102 3044115 3044128 | 2 | 4 | 32 | 6.2x47.7x47.5
UT 6 | 3044131 3044144 3044157 | 2 | 6 | 41 | 8.2x47.7x47.5
UT 10 | 3044160 3044188 3044173 | 2 | 10 | 57 | 10.2x47.7x47.5
UT 16 | 3044199 3044209 3044212 | 2 | 16 | 76 | 12.2x55.5x55
UT 35 | 3044225 3044238 3044241 | 2 | 35 | 0 | 16x60.2x65.7
UT 2,5-TWIN | 3044513 3044526 3044539 | 3 | 2.5 | 24 | 5.2x57.8x47.5
UT 4-TWIN | 3044364 3044500 3044380 | 3 | 4 | 32 | 6.2x57.8x47.5
UT 2,5-QUATTRO | 3044542 3044555 3044568 | 4 | 2.5 | 24 | 5.2x65.4x47.5
UT 4-QUATTRO | 3044571 3044584 3044597 | 4 | 4 | 32 | 6.2x65.4x47.5
UKH 50 | 3009118 3009105 0443049 | 2 | 50 | 0 | 20x75.5x83.5
UKH 70 | 3213140 3244601 - | 2 | 70 | 0 | 20.3x70.5x87.5
UKH 95 | 3010013 3010136 - | 2 | 95 | 0 | 25x83x97.5
UKH 150 | 3010110 3010123 - | 2 | 150 | 0 | 31x100x118.5
UKH 240 | 3010217 0711852 - | 2 | 240 | 0 | 36x100x131.5`;
const SECC = `
PT 2,5-TG | 3210185 | para enchufe | 2.5 | 5.2x62x36.5
PT 4-TG | 3211922 | para enchufe | 4 | 6.2x56x36.5
PTC 2,5-MTD | 3270106 | de paso con zona de corte | 2.5 | 5.2x56x36.5
PTU 4-MT | 3209538 | de cuchilla | 4 | 6.2x71x42.8
PTU 6-T | 3209535 | de medida | 6 | 8.2x73.9x48
UT 2,5-TG | 3046388 | para enchufe | 2.5 | 5.2x57.8x47.5
UT 4-TG | 3046142 | para enchufe | 4 | 6.2x57.8x47.5
UT 6-TG | 3046485 | para enchufe | 6 | 8.2x57.8x47.5
UT 2,5-MT | 3046362 | de cuchilla | 2.5 | 5.2x57.8x49.1
UT 4-MT | 3046139 | de cuchilla | 4 | 6.2x57.8x49.1
UT 6-MT | 3064069 | de cuchilla | 6 | 8.2x57.8x49.1
UTME 6 | 3047400 | de medida | 6 | 8.2x100.8x49.6`;
/* varios pisos: tipo | código | pisos ("2" = dos circuitos, "PE L N" = un circuito por piso, "*4" = cuatro puntos unidos) | mm² | medidas */
const PISOS = `
PTTB 1,5/S | 3208511 | 1 2 | 1.5 | 3.5x65.4x42.6
PTTB 2,5 | 3210567 | 1 2 | 2.5 | 5.2x68x47.5
PTTB 2,5 azul | 3210570 | 1 2 | 2.5 | 5.2x68x47.5
PTTB 2,5-PE | 3210596 | *4 PE | 2.5 | 5.2x68x47.5
PTTB 2,5-PV | 3210583 | *4 | 2.5 | 5.2x68x47.5
PTTB 2,5-L/N | 3210994 | L N | 2.5 | 5.2x68x47.5
PTTB 2,5-PE/L | 3210978 | PE L | 2.5 | 5.2x68x47.5
PTTB 2,5-PE/N | 3210981 | PE N | 2.5 | 5.2x68x47.5
PTTB 4 | 3211786 | 1 2 | 4 | 6.2x83.5x47.5
PTTB 4-PE | 3211854 | *4 PE | 4 | 6.2x83.5x47.5
PTTB 4-PV | 3211825 | *4 | 4 | 6.2x83.5x47.5
PT 1,5/S-3L | 3213713 | 1 2 3 | 1.5 | 3.5x97.2x53.2
PT 2,5-3L | 3210499 | 1 2 3 | 2.5 | 5.2x102x58
PT 2,5-3PE | 3210525 | *6 PE | 2.5 | 5.2x102x58
PT 2,5-3PV | 3210512 | *6 | 2.5 | 5.2x102x58
PT 2,5-PE/L/N | 3210538 | PE L N | 2.5 | 5.2x102x58
PT 2,5-PE/L/L | 3210541 | PE L1 L2 | 2.5 | 5.2x102x58
PTI 2,5-PE/L/N | 3213950 | PE L N | 2.5 | 5.2x101x50.5
PTI 2,5-PE/L/L | 3213949 | PE L1 L2 | 2.5 | 5.2x101x50.5
PTI 2,5-L/N | 3213954 | L N | 2.5 | 5.2x101x50.5
PTI 4-PE/L/N | 3214049 | PE L N | 4 | 6.2x114x50.5
PTI 4-PE/L/L | 3214050 | PE L1 L2 | 4 | 6.2x114x50.5
PTI 4-L/N | 3214051 | L N | 4 | 6.2x114x50.5
PT 2,5-PE/3L | 3210542 | PE U V W | 2.5 | 5.2x99.5x85.4
PT 4-PE/3L | 3210442 | PE U V W | 4 | 6.2x104.5x96.9
UTTB 2,5 | 3044636 | 1 2 | 2.5 | 5.2x69.9x65
UTTB 2,5-PE | 3044665 | *4 PE | 2.5 | 5.2x69.9x65
UTTB 2,5-PV | 3044652 | *4 | 2.5 | 5.2x69.9x65
UTTB 2,5-L/N | 3044681 | L N | 2.5 | 5.2x69.9x65
UTTB 2,5-PE/L | 3044678 | PE L | 2.5 | 5.2x69.9x65
UTTB 4 | 3044814 | 1 2 | 4 | 6.2x69.9x65
UTTB 4-PE | 3044759 | *4 PE | 4 | 6.2x69.9x65
UT 2,5-3L | 3214259 | 1 2 3 | 2.5 | 5.2x90x77.5
UT 2,5-3PE | 3214275 | *6 PE | 2.5 | 5.2x90x77.5
UT 2,5-PE/L/N | 3214291 | PE L N | 2.5 | 5.2x90x77.5
UT 2,5-PE/L/L | 3214301 | PE L1 L2 | 2.5 | 5.2x90x77.5
PTIO 1,5/S/3 | 3244410 | S + - | 1.5 | 3.5x74.4x41.5
PTIO 1,5/S/4 | 3244452 | S + - PE | 1.5 | 3.5x90.8x41.5`;
const FUSIBLE = `
PT 4-HESI | 3211861 | 5x20 | | 6.2x56x63.4
PT 4-HESILED 24 | 3211903 | 5x20 | con LED 24 V | 6.2x56x63.4
PT 4-HESILED 60 | 3207908 | 5x20 | con LED 60 V | 6.2x56x63.4
PT 4-HESILA 250 | 3211907 | 5x20 | con piloto 250 V | 6.2x56x63.4
PTC 4-HESI | 3270200 | 5x20 | | 8.2x67.8x39.9
PTC 4-HESILED 24 | 3270203 | 5x20 | con LED 24 V | 8.2x67.8x39.9
UT 4-HESI | 3046032 | 5x20 | | 6.2x57.8x73
UT 4-HESILED 24 | 3046090 | 5x20 | con LED 24 V | 6.2x57.8x73
UT 4-HESILED 60 | 3046126 | 5x20 | con LED 60 V | 6.2x57.8x73
UT 4-HESILA 250 | 3046100 | 5x20 | con piloto 250 V | 6.2x57.8x73
UT 6-HESI | 3046401 | 6,3x32 | | 8.2x57.8x73
UT 6-HESILED 24 | 3046414 | 6,3x32 | con LED 24 V | 8.2x57.8x73
UT 6-HESILA 250 | 3046430 | 6,3x32 | con piloto 250 V | 8.2x57.8x73
PT 4-FSI/F | 3208943 | de cuchilla | | 6.2x56x35.3
PT 4-FSI/F-LED 24 | 3208964 | de cuchilla | con LED 24 V | 6.2x56x35.3`;
const COLOR = ['gris', 'azul', 'rojo', 'café', 'verde', 'amarillo', 'negro', 'blanco', 'violeta', 'naranjo', 'rosado'];
/* relé PLC-INTERFACE: tornillo push-in | bobina | contactos | nota */
const PLC = `
2966906 2900316 | 12 VDC | 1 | 6
- 2900299 | 24 VDC | 1 | 6
2966184 2900300 | 24 VAC/VDC | 1 | 6
2966207 2900305 | 230 VAC | 1 | 6
2966265 2900306 | 24 VDC | 1 | 0.05
2967235 2900329 | 12 VDC | 2 | 6
2967060 2900330 | 24 VDC | 2 | 6
2967073 2900332 | 24 VAC/VDC | 2 | 6
2967099 - | 230 VAC | 2 | 6
2967620 2900291 | 24 VDC | 1 | 10
2910535 2910537 | 24 VDC | 2g | 6
2966728 2900352 | 24 VDC | s48 | 0.1
2966634 2900364 | 24 VDC | s24 | 3
2966650 2900355 | 120 VAC | s24 | 3
- 2900369 | 24 VDC | s230 VAC | 0.75`;
const RIF = `
RIF-0-RPT-24DC/1 | 2903361 | 24 VDC | 1a | 6 | 6.2x93x78
RIF-0-RPT-12DC/1 | 2903362 | 12 VDC | 1a | 6 | 6.2x93x78
RIF-0-RPT-24DC/21 | 2903370 | 24 VDC | 1 | 6 | 6.2x93x78 | ok
RIF-1-RPT-LDP-24DC/1X21 | 2903342 | 24 VDC | 1 | 11 | 16x96x75 | ok
RIF-1-RPT-LDP-24DC/2X21 | 2903334 | 24 VDC | 2 | 8 | 16x96x75 | ok
RIF-1-RPT-LDP-12DC/2X21 | 2906223 | 12 VDC | 2 | 8 | 16x96x75 | ok
RIF-1-RPT-LV-230AC/1X21 | 2903339 | 230 VAC | 1 | 10 | 16x96x75 | ok
RIF-1-RPT-LV-230AC/2X21 | 2903331 | 230 VAC | 2 | 8 | 16x96x75 | ok
RIF-1-RPT-LDP-24DC/2X21/FG | 2908215 | 24 VDC | 2g | 6 | 16x96x75
RIF-2-RPT-LDP-24DC/2X21 | 2903315 | 24 VDC | 2 | 10 | 31x96x67.5
RIF-2-RPT-LDP-24DC/4X21 | 2903308 | 24 VDC | 4 | 6 | 31x96x67.5 | ok
RIF-2-RPT-LV-230AC/4X21 | 2903304 | 230 VAC | 4 | 5 | 31x96x67.5
RIF-3-RPT-LDP-24DC/3X21 | 2903294 | 24 VDC | 3 | 8.5 | 40x103x90 | ok
RIF-3-RPT-LV-230AC/3X21 | 2903292 | 230 VAC | 3 | 6 | 40x103x90
RIF-4-RPT-LDP-24DC/3X21 | 2903278 | 24 VDC | 3 | 10 | 43x111x90
RIF-4-RPT-LV-230AC/3X21 | 2903276 | 230 VAC | 3 | 8 | 43x111x90`;
/* relé de seguridad: nombre | códigos (tornillo push-in o al revés, según la familia) | NA | NC | qué hace | entradas | medidas | conf */
const SEG = `
PSR-MS20 | 2904950 | 1 | 0+1 | Relé de seguridad PL c, arranque automático | u | 6.8x93.1x102.5 | ok
PSR-MS25 | 2904951 | 1 | 0+1 | Relé de seguridad PL c, arranque manual | u | 6.8x93.1x102.5 | ok
PSR-MS40 | 2904954 | 1 | 0+1 | Relé de seguridad PL e, arranque automático | u | 6.8x93.1x102.5 | ok
PSR-MS60 | 2904958 | 2 | 0 | Relé de seguridad PL e para barrera, arranque automático | u | 6.8x93.1x102.5 | ok
PSR-MC32 | 2700524 | 3 | 1 | Relé de seguridad PL e, 24 a 230 V | d | 22.5x112.2x114.5 | ok
PSR-UNI 1x4NA | 1487648 | 4 | 0 | Relé de seguridad universal PL e, push-in | d | 22.5x112x114.5
PSR-UNI 2x2NA | 1487647 1487644 | 4 | 0 | Relé de seguridad universal PL e con 2 funciones de 2 NA | d | 22.5x112x114.5
PSRclassic ESA2 | 2963802 2963954 | 4 | 1 | Relé de seguridad PL c de 1 canal, arranque automático | d | 22.5x99x114.5 | ok
PSRclassic ESL4 | 2981059 2981062 | 3 | 1 | Relé de seguridad PL e para barrera óptica | d | 22.5x99x114.5 | ok
PSRclassic THC4 | 2963721 2963983 | 2 | 1 | Mando a dos manos PL e | m | 22.5x99x114.5
PSRclassic URM4 42-230 V | 2702924 2702925 | 4 | 2 | Ampliación de contactos PL e, 42 a 230 V | x230 | 22.5x99x114.5
PSRclassic URM4 24 VDC | 1442021 1442026 | 5 | 2 | Ampliación de contactos PL e | x | 22.5x99x114.5
PSR-PS20 | 2700356 | 1 | 1 | Acoplamiento seguro SIL 3 para desconexión, con autodiagnóstico | x | 6.8x93.1x102.5
PSR-PS21 | 2700357 | 1 | 1 | Acoplamiento seguro SIL 2 para desconexión, con autodiagnóstico | x | 6.8x93.1x102.5
PSR-PS23 | 2702663 | 1 | 1 | Acoplamiento seguro SIL 3 para desconexión | x | 6.8x93.1x102.5
PSR-FSP | 2981978 | 1 | 1 | Acoplamiento seguro SIL 3 para desconexión | x | 17.5x99x114.5
PSR-FSP/2x1 | 2986960 | 2 | 1 | Acoplamiento seguro SIL 3 de 2 contactos | x | 17.5x99x114.5
PSR-MM20 | 2702374 2702375 | 2 | 0+1 | Control seguro de parada de motor PL e | v | 22.5x112.2x114.5
PSR-MM25 | 2702355 2702356 | 1 | 0+2 | Control seguro de parada y velocidad PL e | v | 12.5x112.2x114.5
PSR-MM30 | 2702357 2702358 | 2 | 0+2 | Control seguro de parada y velocidad PL e | v | 22.5x112.2x114.5
PSR-MM35 | 1249515 1249516 | 1 | 0+1 | Control seguro de velocidad PL e | v | 12.5x112.2x114.5
PSR-MC42 a tornillo | 2702902 | 2 | 0 | Evaluador de interruptores PSR-CT con IO-Link | c | 17.5x112.2x114.5`;
/* PSRmodular: nombre | tornillo push-in | qué es | entradas salidas */
const MODU = `
PSR-M-B1 | 1104981 1104972 | Módulo base con 8 entradas y 2 pares de salidas seguras | 8 4 | 22.5x112.2x114.5 | ok
PSR-M-B2 | 1104974 1104975 | Módulo base con 8 entradas y 4 salidas seguras | 8 4 | 22.6x107.7x113.6 | ok
PSR-M-B3 | 1300899 1300897 | Módulo base ampliado con más E/S | 8 4 | 22.6x107.7x113.6
PSR-M-B4 | 1738576 1738572 | Módulo base ampliado con 16 entradas seguras | 16 4 | 45x107.7x113.6
PSR-M-EF1 | 1104890 1104889 | Ampliación con 8 entradas y 4 salidas seguras | 8 4 | 22.6x107.7x113.6
PSR-M-EF2 | 1104888 1104887 | Ampliación con 16 entradas seguras | 16 0 | 22.6x107.7x113.6
PSR-M-EF3 | 1104885 1104884 | Ampliación con 12 entradas para tapetes de seguridad | 12 0 | 22.6x107.7x113.6
PSR-M-EF4 | 1104856 1104868 | Ampliación con 4 pares de salidas seguras | 0 8 | 22.6x107.7x113.6
PSR-M-EF5 | 1104976 1104977 | Ampliación con 4 salidas seguras de 2 A | 0 4 | 22.6x107.7x113.6
PSR-M-EF6 | 1104982 1104983 | Ampliación con 4 relés de seguridad | 0 4 | 22.6x107.7x113.6
PSR-M-EF8 | 1105522 1105523 | Ampliación con 8 entradas y 2 pares de salidas seguras | 8 4 | 22.6x107.7x113.6
PSR-M-E1 | 1105132 1105133 | Ampliación de señalización con 8 salidas | 0 8 | 22.6x107.7x113.6
PSR-M-E2 | 1105134 1105136 | Ampliación de señalización con 16 salidas | 0 16 | 22.6x107.7x113.6
PSR-M-TBUS1 | 1105095 1105096 | Ampliación de bus para estaciones remotas | 0 0 | 22.6x107.7x113.6`;
/* switch: modelo | código | RJ45 | fibra/SFP | f = fibra, p = SFP, g = gigabit, a = administrable, e = PoE | medidas */
const SWITCH = `
1105N | 1085254 | 5 | 0 | g | 22.5x117x84 | ok
1108N | 1085243 | 8 | 0 | g | 22.5x140.4x92 | ok
1005NT | 1085170 | 5 | 0 | | 22.5x117x84
1105NT | 1085163 | 5 | 0 | g | 22.5x117x84
1008NT | 1085165 | 8 | 0 | | 22.5x140.4x92
1116N | 1085219 | 16 | 0 | g | 40x140.4x92
1116T | 1085115 | 16 | 0 | g | 40x140.4x92
1004N-FX SM | 1085214 | 4 | 1 | f | 22.5x117x84 | ok
1004N-FX ST | 1085179 | 4 | 1 | f | 22.5x117x84 | ok
1005N-2SFX | 1085176 | 5 | 2 | p | 22.5x140.4x92 | ok
1104N-SFP | 1085173 | 4 | 1 | pg | 22.5x117x84 | ok
1105N-2SFP | 1085171 | 5 | 2 | pg | 22.5x140.4x92 | ok
1104NT-SFP | 1343023 | 4 | 1 | pg | 22.5x117x84
1105NT-2SFP | 1343025 | 5 | 2 | pg | 22.5x140.4x92
2207-FX | 2702328 | 7 | 1 | fa | 45x130x119 | ok
2207-FX SM | 2702329 | 7 | 1 | fa | 45x130x119 | ok
2206-2FX ST | 2702332 | 6 | 2 | fa | 45x130x119 | ok
2206-2FX SM | 2702331 | 6 | 2 | fa | 45x130x119 | ok
2206-2FX SM ST | 2702333 | 6 | 2 | fa | 45x130x119 | ok
2204-2TC-2SFX | 2702334 | 6 | 2 | pa | 45x130x119 | ok
2304-2GC-2SFP | 2702653 | 6 | 2 | pga | 45x130x119 | ok
2208 PN | 1044024 | 8 | 0 | a | 45x130x119 | ok
2208C | 1095627 | 8 | 0 | a | 45x130x119 | ok
2206-2SFX PN | 1044028 | 6 | 2 | pa | 45x130x119 | ok
2306-2SFP PN | 1009222 | 6 | 2 | pga | 45x130x119 | ok
2214-2FX | 2702905 | 14 | 2 | fa | 85x130x119 | ok
2214-2FX SM | 2702906 | 14 | 2 | fa | 85x130x119 | ok
2214-2SFX | 1006188 | 14 | 2 | pa | 85x130x119 | ok
2212-2TC-2SFX | 2702907 | 14 | 2 | pa | 85x130x119 | ok
2312-2GC-2SFP | 2702910 | 14 | 2 | pga | 85x130x119 | ok
2216 PN | 1044029 | 16 | 0 | a | 85x130x119 | ok
2214-2SFX PN | 1044030 | 14 | 2 | pa | 85x130x119 | ok
2314-2SFP PN | 1031683 | 14 | 2 | pga | 85x130x119 | ok
2406-2SFX | 1043414 | 6 | 2 | pa | 128x113x67 | ok
2404-2TC-2SFX | 1088853 | 6 | 2 | pa | 128x113x67 | ok
2506-2SFP | 1043491 | 6 | 2 | pga | 128x113x67 | ok
2504-2GC-2SFP | 1088872 | 6 | 2 | pga | 128x113x67 | ok
2416 | 1043416 | 16 | 0 | a | 214x113x67 | ok
2414-2SFX | 1043423 | 14 | 2 | pa | 214x113x67 | ok
2412-2TC-2SFX | 1088875 | 14 | 2 | pa | 214x113x67 | ok
2516 | 1043496 | 16 | 0 | ga | 214x113x67 | ok
2514-2SFP | 1043499 | 14 | 2 | pga | 214x113x67 | ok
2512-2GC-2SFP | 1088856 | 14 | 2 | pga | 214x113x67 | ok
TSN 2316 | 1232304 | 16 | 0 | ga | 85x130x115 | ok
TSN 2314-2SFP | 1232302 | 14 | 2 | pga | 85x130x115 | ok
TSN 2312-2GC-2SFP | 1232305 | 14 | 2 | pga | 85x130x115 | ok
1001T-4POE | 2891064 | 5 | 0 | e | 55x117x78 | ok
1000-8POE | 1342622 | 8 | 0 | e | 65x141x107 | ok
4000T-4POE-SFP | 1026924 | 4 | 1 | pgae | 75x170x152 | ok
4000T-8POE-2SFP | 1026923 | 8 | 2 | pgae | 75x170x152 | ok
4004T-8POE-4SFP | 1026922 | 12 | 4 | pgae | 68x170x152 | ok`;
/* acondicionadores MINI MCR-2 de 6,2 mm: modelo | código | convierte | entrada | salida */
const MCR = `
U-U | 2902042 | 0-10 V a 0-10 V | U+ U- | OUT+ OUT-
U-I4 | 2902029 | 0-10 V a 4-20 mA | U+ U- | OUT+ OUT-
I4-U | 2902002 | 4-20 mA a 0-10 V | I+ I- | OUT+ OUT-
I-I | 2901998 | 4-20 mA a 4-20 mA | I+ I- | OUT+ OUT-
RPSS-I-I | 2902014 | 4-20 mA con alimentación de lazo, HART | I+ I- | OUT+ OUT-
RPSS-I-2I | 2905628 | 4-20 mA HART a dos salidas | I+ I- | O1+ O1- O2+ O2-
U-UI | 2902019 | tensión a tensión o corriente | U+ U- | OUT+ OUT- | ok
UI-UI | 2902037 | tensión o corriente configurable | IN+ IN- | OUT+ OUT-
UI-UI-UIRO | 2902026 | universal con salida de transistor | IN+ IN- | OUT+ OUT- DO
RTD-UI | 2902049 | Pt100 a tensión o corriente | R1 R2 R3 | OUT+ OUT-
TC-UI | 2902055 | termocupla a tensión o corriente | TC+ TC- | OUT+ OUT-
T-REL | 2905632 | temperatura con relé de umbral | T1 T2 T3 | 11 14
POT-UI | 2902016 | potenciómetro a tensión o corriente | P1 P2 P3 | OUT+ OUT-
UI-REL | 2902033 | tensión o corriente con relé de umbral | IN+ IN- | 11 14 | ok
UI-REL-PT | 2902035 | tensión o corriente con relé de umbral, push-in | IN+ IN- | 11 14 | ok
UI-FRO | 2902031 | analógica a frecuencia | IN+ IN- | F+ F-
F-UI | 2902056 | frecuencia a tensión o corriente | F+ F- | OUT+ OUT-`;

export function phoenix(poner, { seq, pares }) {
  const PX = 'Phoenix Contact', PG = '#a7acaa', V24 = { '24V': '+24', '0V': '0V' }, MONO = { L: 'L', N: 'NL' }, TRI = { L1: 'L', L2: 'L', L3: 'L' };
  const add = o => poner({ brand: PX, auto: true, id: idDe(o.code || o.name), ...o });
  const cod2 = s => s.split(' ').map((c, i) => [c, i]).filter(x => x[0] !== '-');

  /* ---------- Fuentes ---------- */
  const F = 'Fuentes', FG = '#d6dbd9';
  for (const [s, V, l, m, f = ''] of T(FUENTES)) for (const u of l.split(' ')) {
    const [code, a] = u.split(':'), sc = a.endsWith('s'), A = parseFloat(a), tri = f.includes('t'), q = med(m), dob = q.w >= 30; if (sc) q.h = 99;
    add({ cat: F, kind: 'psu', gen: true, sym: 'fuente', prefix: 'PS', cuerpo: FG, code, amp: A, volt: +V === 24 ? undefined : +V, ...q, conf: true, power: true, name: `Fuente ${s} ${V} VDC ${nn(A)} A${tri ? ' trifásica' : ''}${f.includes('c') ? ' barnizada' : ''}${sc ? ', tornillo' : ''}`, desc: `Fuente ${V} VDC ${nn(A)} A, entrada ${tri ? 'trifásica' : 'monofásica'}${f.includes('c') ? ', con barniz de protección' : ''}`,
      top: dob ? ['+', '+ ', '-', '- '] : ['+', '-'], bridge: dob ? [['+', '+ '], ['-', '- ']] : [], bot: tri ? ['L1', 'L2', 'L3', 'PE'] : ['L', 'N', 'PE'], links: [], emit: +V === 24 ? { '+': '+24', '-': '0V' } : {}, sup: tri ? TRI : MONO, pe: ['PE'] });
  }
  for (const [code, A, n, tri, m] of [['1252696', 10, 4, 0, '68x135x132'], ['1252697', 20, 8, 0, '88x135x132'], ['1730827', 10, 4, 1, '68x135x132'], ['1362791', 20, 8, 1, '88x135x132'], ['1362792', 40, 8, 1, '128x135x167']])
    add({ cat: F, kind: 'psu', gen: true, sym: 'fuente', prefix: 'PS', cuerpo: FG, code, amp: A, ...med(m), conf: true, power: true, name: `Fuente TRIO3 24 VDC ${A} A con ${n} salidas protegidas${tri ? ', trifásica' : ''}`, desc: `Fuente 24 VDC ${A} A con ${n} canales electrónicos e IO-Link, entrada ${tri ? 'trifásica' : 'monofásica'}`, top: [...seq(n, i => `+${i + 1}`), '-', '- '], bridge: [['-', '- ']], bot: tri ? ['L1', 'L2', 'L3', 'PE'] : ['L', 'N', 'PE'], links: [], emit: { ...Object.fromEntries(seq(n, i => [`+${i + 1}`, '+24'])), '-': '0V' }, sup: tri ? TRI : MONO, pe: ['PE'] });
  const mod = o => add({ kind: 'modulo', gen: true, sym: 'caja', cuerpo: PG, top: [], bot: [], ...o });
  for (const [s, E, S, A, code, m] of T(DCDC)) mod({ cat: F, prefix: 'PS', cuerpo: FG, code, ...med(m), conf: true, name: `Conversor ${s} ${E}/${S} VDC ${nn(A)} A`, desc: `Conversor DC/DC aislado, entrada ${E.replace('-', ' a ')} VDC, salida ${S} VDC ${nn(A)} A`, top: ['+', '-'], bot: ['IN+', 'IN-', 'PE'], emit: S === '24' ? { '+': '+24', '-': '0V' } : {}, sup: E === '24' ? { 'IN+': '+24', 'IN-': '0V' } : {}, pe: ['PE'] });
  for (const [code, s, A, m, V = '24 VDC', act] of [['2907719', 'QUINT4-DIODE', '2x20', '50x130x125'], ['2907720', 'QUINT4-DIODE 48 V', '2x20', '50x130x125', '48 VDC'], ['2907380', 'TRIO2-DIODE', '2x10', '35x130x115'], ['2907379', 'TRIO2-DIODE', '2x20', '41x130x115'], ['2905489', 'UNO-DIODE', '2x10', '22.5x90x84'], ['1283937', 'STEP3-DIODE', '2x5', '18x90x61'], ['1803371', 'RED-DIODE', '2x5', '18x90x90'], ['1803372', 'RED-DIODE', '2x10', '35x130x125'], ['1803373', 'RED-DIODE', '2x20', '50x130x125'], ['1088206', 'QUINT4-ORING', '2x10', '39x130x132', '24 VDC', 1], ['1088207', 'QUINT4-ORING', '2x20', '46x130x132', '24 VDC', 1], ['2902879', 'QUINT-ORING', '2x40', '66x130x125', '24 VDC', 1]])
    mod({ cat: F, prefix: 'RD', cuerpo: FG, code, ...med(m), conf: true, name: `Módulo de redundancia ${s} ${A} A`, desc: `Une dos fuentes de ${V} en paralelo, ${A} A, ${act ? 'con MOSFET y supervisión' : 'con diodos'}`, top: ['IN1+', 'IN2+'], bot: ['OUT+', 'OUT+ ', '0V'], bridge: [['OUT+', 'OUT+ ']], emit: V[0] === '2' ? { 'OUT+': '+24' } : {}, sup: V[0] === '2' ? { 'IN1+': '+24', 'IN2+': '+24', '0V': '0V' } : {} });
  // respaldo: UPS 24/24 VDC por corriente y puerto
  for (const [A, w, l] of [[5, 35, { '': '2906990', USB: '2906991', PROFINET: '2906993', 'EtherNet/IP': '2906994', EtherCAT: '2906996' }], [10, 35, { '': '2907066', USB: '2907067', PROFINET: '2907068', 'EtherNet/IP': '2907069', EtherCAT: '2907070' }], [20, 40, { '': '2907071', USB: '2907072', PROFINET: '2907073', 'EtherNet/IP': '2907074', EtherCAT: '2907076' }], [40, 47, { '': '2907077', USB: '2907078', PROFINET: '2907079', 'EtherNet/IP': '2907080', EtherCAT: '2907081' }]])
    for (const [p, code] of Object.entries(l)) mod({ cat: F, prefix: 'UPS', cuerpo: FG, code, w, h: 130, d: 125, conf: true, rj: /P|C/.test(p) && p !== 'USB' ? 2 : 0, name: `UPS QUINT4 24 VDC ${A} A${p ? ' ' + p : ''}`, desc: `Respaldo 24 VDC ${A} A para batería externa${p ? ', con ' + p : ''}`, top: ['OUT+', 'OUT-', 'BAT+', 'BAT-'], bot: ['IN+', 'IN-', 'PE'], emit: { 'OUT+': '+24', 'OUT-': '0V' }, sup: { 'IN+': '+24', 'IN-': '0V' }, pe: ['PE'] });
  for (const [code, s, A, m, tri] of [['1359613', 'TRIO3-UPS', 5, '68x135x132'], ['1359610', 'TRIO3-UPS', 10, '88x135x132'], ['1359612', 'TRIO3-UPS RS485/USB', 5, '68x135x132'], ['1359604', 'TRIO3-UPS RS485/USB', 10, '88x135x132'], ['1105556', 'TRIO-UPS-2G', 20, '88x130x160'], ['2906367', 'TRIO-UPS-2G', 20, '88x130x160', 1]])
    add({ cat: F, kind: 'psu', gen: true, sym: 'fuente', prefix: 'PS', cuerpo: FG, code, amp: A, ...med(m), conf: true, power: true, name: `Fuente con UPS ${s} 24 VDC ${A} A${tri ? ' trifásica' : ''}`, desc: `Fuente 24 VDC ${A} A con respaldo, entrada ${tri ? 'trifásica' : 'monofásica'} y batería externa`, top: ['+', '-', 'B+', 'B-'], bot: tri ? ['L1', 'L2', 'L3', 'PE'] : ['L', 'N', 'PE'], bridge: [], links: [], emit: { '+': '+24', '-': '0V' }, sup: tri ? TRI : MONO, pe: ['PE'] });
  for (const [code, s, c, m] of [['1274520', 'UPS-BAT/PB', '1,2 Ah', '54x157x113'], ['1274117', 'UPS-BAT/PB', '4 Ah', '85x191x110'], ['1274118', 'UPS-BAT/PB', '7 Ah', '135x202x110'], ['1274119', 'UPS-BAT/PB', '12 Ah', '202x202x110'], ['1348516', 'UPS-BAT/PB', '20 Ah', '155x168x183'], ['1354641', 'UPS-BAT/PB', '40 Ah', '333x173x199'], ['1460921', 'UPS-BAT/LI', '64 Wh', '87x197x119'], ['1396415', 'UPS-BAT/LI', '128 Wh', '135x202x110'], ['1460922', 'UPS-BAT/LI', '189 Wh', '133x197x119'], ['1460923', 'UPS-BAT/LI', '284 Wh', '199x197x119'], ['1394729', 'TRIO-BAT', '1,2 Ah', '52x141x108'], ['1394730', 'TRIO-BAT', '4 Ah', '115x154x113'], ['1384031', 'TRIO-BAT', '7 Ah', '164x159x114'], ['1394727', 'TRIO-BAT', '12 Ah', '233x159x114']])
    mod({ cat: F, prefix: 'BAT', cuerpo: '#3b4046', code, ...med(m), conf: true, name: `Batería ${s} 24 VDC ${c}`, desc: `Módulo de batería de ${s.endsWith('LI') ? 'litio' : 'plomo-ácido'} 24 VDC ${c}`, top: ['B+', 'B-'] });
  for (const [code, s, n, m] of [['2320539', 'QUINT4-CAP', '5 A, 4 kJ', '94x130x125'], ['2320571', 'QUINT4-CAP', '10 A, 8 kJ', '118x130x125'], ['2907913', 'QUINT4-BUFFER', '20 A', '56x130x125'], ['2908283', 'QUINT4-BUFFER', '40 A', '72x130x125']])
    mod({ cat: F, prefix: 'UPS', cuerpo: FG, code, ...med(m), conf: true, name: `Respaldo por condensador ${s} ${n}`, desc: `Módulo de respaldo 24 VDC por condensadores, ${n}, sin batería`, top: ['OUT+', 'OUT-'], bot: ['IN+', 'IN-'], emit: { 'OUT+': '+24', 'OUT-': '0V' }, sup: { 'IN+': '+24', 'IN-': '0V' } });

  /* ---------- Bornes ---------- */
  const B = 'Bornes y distribución', tor = s => /^U/.test(s), con = s => /^PTPOWER/.test(s) ? 'Power-Turn' : tor(s) ? 'a tornillo' : 'push-in';
  const borne = o => add({ cat: B, kind: 'borne', sym: 'borne', prefix: 'X', block: true, conf: true, top: ['a'], bot: ['b'], bridge: [['a', 'b']], puente: PUENTE[o.w], tornillo: tor(o.serie) || undefined, ...o });
  for (const [s, l, n, mm, A, m] of T(PASO)) for (const [code, i] of cod2(l)) {
    const N = +n, c = [['gris', undefined, 'de paso'], ['azul', 'azul', 'neutro'], ['verde-amarillo', 'pe', 'de tierra']][i], tip = code === '0443049' ? 'USLKG 50' : s + ['', ' BU', '-PE'][i];
    borne({ serie: s, code, col: c[1], ...med(m), conf: code === '0443049' ? undefined : true, maxmm: +mm, name: `Borne ${c[2]} ${tip}`, desc: `Borne ${con(s)} de ${nn(mm)} mm², ${N} conductores${+A && i < 2 ? `, ${nn(A)} A` : ''}, ${c[0]}`, ...(N > 2 ? { dosfilas: true, top: N > 3 ? ['a', 'd'] : ['a'], bot: ['b', 'c'], bridge: [N > 3 ? ['a', 'b', 'c', 'd'] : ['a', 'b', 'c']] } : {}) });
  }
  for (const [s, code, t, mm, m] of T(SECC)) borne({ serie: s, code, ...med(m), maxmm: +mm, name: `Borne seccionable ${s}`, desc: `Borne ${con(s)} seccionable ${t}, ${nn(mm)} mm²` });
  for (const [s, code, p, mm, m] of T(PISOS)) {
    const l = p.split(' '), un = l[0][0] === '*', n = un ? +l[0].slice(1) / 2 : l.length, t = un ? seq(n, i => (l[1] || '') + (i + 1)) : l, b = un ? seq(n, i => (l[1] || '') + (i + 1 + n)) : l.map(x => x + "'"), q = un ? l[1] ? ', todo a tierra' : ', pisos unidos' : /[A-Z]/.test(p) ? `, un piso por conductor (${l.join(', ')})` : '';
    add({ cat: B, kind: 'bpiso', gen: true, sym: 'caja', prefix: 'X', cuerpo: l[1] === 'PE' && un ? '#4f9d3a' : / azul/.test(s) ? '#2f6fc4' : '#8f959b', dosfilas: true, code, ...med(m), conf: true, maxmm: +mm, name: `Borne de ${n} pisos ${s}`, desc: `Borne ${con(s)} de ${n} pisos, ${nn(mm)} mm²${q}`, top: t, bot: b, bridge: un ? [[...t, ...b]] : t.map((x, i) => [x, b[i]]) });
  }
  for (const [s, code, f, l, m] of T(FUSIBLE)) { const In = f === '5x20' ? [.2, .5, 1, 2, 3, 4, 5, 6.3] : f === '6,3x32' ? [1, 2, 4, 6, 8, 10] : [2, 3, 5, 7.5, 10, 15, 20, 25, 30]; add({ cat: B, kind: 'fusb', sym: 'polos', pol: 'fus', prefix: 'F', code, ...med(m), conf: true, tornillo: tor(s) || undefined, name: `Borne portafusible ${s}`, desc: `Borne portafusible ${con(s)} ${f}${f[0] === 'd' ? '' : ' mm'}${l ? ', ' + l : ''}`, pte: ['1', '2'], top: ['1'], bot: ['2'], links: [['1', '2']], prot: true, maxmm: s.startsWith('UT 6') ? 6 : 4, opts: { In }, def: { In: 2 } }); }
  // PTFIX: el código depende del color
  const pf = (tip, l, mm, sal, m, conf) => { const cs = l.split(' '), cods = Object.fromEntries(cs.map((c, i) => [COLOR[i], c])); add({ id: idDe(tip), cat: B, kind: 'ptfix', sym: 'dist', prefix: 'PTFX', impre: tip.replace('-NS35', ''), name: `Distribuidor ${tip.replace('-NS35', '')}, 18 vías`, desc: `Distribuidor push-in 1x${mm} + 18x${nn(sal)} mm² para riel DIN`, por: ['color'], cods, ...med(m), conf, top: ['a', ...seq(9)], bot: seq(9, i => String(i + 10)), bridge: [['a', ...seq(18)]], maxmm: mm, opts: { color: COLOR.slice(0, cs.length) }, def: { color: 'gris' } }); };
  pf('PTFIX 4/18X1,5-NS35', '1047454 1047455 1047456 1047457 1047458 1047459 1047460 1047461 1047462 1047463 1047464', 4, 1.5, '21.6x58.1x28.4');
  pf('PTFIX 10/18X4-NS35', '3273636 3273638 3273640 3273646 3273644 3273642 3273650 3273648 3273652 3273654 3273653', 10, 4, '28.6x58.1x32.4', true);

  /* ---------- Relés, seguridad y arranque ---------- */
  const R = 'Relés y contactores', bob = v => ({ coil: ['A1', 'A2'], sup: /VAC$/.test(v) && !/VDC/.test(v) ? { A1: 'L', A2: 'NL' } : /24/.test(v) ? { A1: '+24', A2: '0V' } : {} });
  const rele = ({ v, k, ...o }) => { const s = k[0] === 's', n = s ? 1 : parseInt(k), a = /a$/.test(k); add({ cat: R, kind: 'rele', gen: true, cuerpo: '#d9dbd9', sym: 'polos', pol: 'na', prefix: 'RL', dosfilas: true, top: ['A1', ...(s ? ['13+'] : seq(n, i => `${i + 1}1`))], bot: ['A2', ...(s ? ['14'] : seq(n, i => `${i + 1}4`)), ...(s || a ? [] : seq(n, i => `${i + 1}2`))], links: s ? [['13+', '14']] : seq(n, i => [`${i + 1}1`, `${i + 1}4`]), ...bob(v), ...o }); };
  for (const [l, v, k, A] of T(PLC)) for (const [code, i] of cod2(l)) { const s = k[0] === 's', w = /^2/.test(k) || +A === 10 ? 14 : 6.2; rele({ v, k, code, w, h: 80, d: 94, conf: i === 0 && ['2967060', '2966184', '2966207'].includes(code) ? true : undefined, ...(s ? {} : { pte: ['A1', 'A2', '11', '14'] }), puenteM: '2966838', name: `Relé PLC-INTERFACE ${v} ${s ? 'estado sólido' : `${parseInt(k)} contacto${k[0] === '2' ? 's' : ''}`}${i ? ', push-in' : ', tornillo'}`, desc: s ? `Relé de estado sólido, entrada ${v}, salida ${k.slice(1)}${/V/.test(k) ? '' : ' VDC'} ${nn(A)} A` : `Relé ${v}, ${parseInt(k)} contacto${k[0] === '2' ? 's' : ''} conmutado${k[0] === '2' ? 's' : ''} ${+A < 1 ? '50 mA, contacto de oro para señal' : A + ' A'}${/g/.test(k) ? ', guiado forzado' : ''}` }); }
  for (const [s, code, v, k, A, m, ok] of T(RIF)) { const n = parseInt(k); rele({ v, k, code, ...med(m), conf: !!ok || undefined, name: `Relé ${s}`, desc: `Relé enchufable ${v}, ${n} contacto${n > 1 ? 's' : ''} ${/a/.test(k) ? 'NA' : n > 1 ? 'conmutados' : 'conmutado'} ${nn(A)} A${/g/.test(k) ? ', guiado forzado' : ''}, con zócalo push-in` }); }
  mod({ cat: R, prefix: 'GW', code: '1279135', name: 'Pasarela Ethernet PLC-V8R para 8 relés', desc: 'Pasarela PROFINET, EtherNet/IP y Modbus TCP que se enchufa sobre 8 relés PLC-INTERFACE', w: 50, h: 80, d: 94, rj: 2, top: ['24V', '0V'], sup: V24 });
  for (const [s, l, a, c, q, e, m, ok] of T(SEG)) for (const [code, i] of cod2(l)) {
    const na = +a, [nc, sd = 0] = c.split('+').map(Number), un = l.split(' ').length === 1, pt = i && /classic/.test(s), g = med(m); if (pt) g.h = 112; const alt = i && !pt && /MM/.test(s); if (alt) g.h = 116.6;
    const E = { u: [['A1', 'S12'], ['A2', 'S11']], d: [['A1', 'S12', 'S22', 'S34'], ['A2', 'S11', 'S21']], m: [['A1', 'S12', 'S14', 'S22', 'S24'], ['A2', 'S11', 'S21']], x: [['A1'], ['A2']], x230: [['A1'], ['A2']], v: [['A1', 'L1', 'L2', 'L3'], ['A2', 'S33', 'S34']], c: [['A1', 'S12', 'S22', 'CQ'], ['A2', 'S11', 'S21']] }[e], C = seq(na + nc, i => String(i + 1));
    add({ cat: R, kind: 'rseg', gen: true, cuerpo: '#f4c800', sym: 'polos', pol: 'na', seg: true, prefix: 'RS', code, ...g, conf: ok ? true : code === '2702356' ? true : undefined, dosfilas: g.w < 14 || undefined, name: `Relé de seguridad ${s}${un ? '' : i ? ', push-in' : ', tornillo'}`, desc: `${q}, ${na} NA${nc ? ` y ${nc} NC` : ''}${sd ? ` y ${sd} salida${sd > 1 ? 's' : ''} de señal` : ''}`, top: [...E[0], ...C.map((x, i) => x + (i < na ? 3 : 1))], bot: [...E[1], ...C.map((x, i) => x + (i < na ? 4 : 2)), ...seq(sd, i => `M${i + 1}`)], links: C.map((x, i) => i < na ? [x + 3, x + 4] : [x + 1, x + 2]), nc: C.slice(na).map(x => x + 1), coil: ['A1', 'A2'], sup: e === 'x230' ? { A1: 'L', A2: 'NL' } : { A1: '+24', A2: '0V' } });
  }
  for (const [s, l, q, es, m, ok] of T(MODU)) for (const [code, i] of cod2(l)) { const [n, o] = es.split(' ').map(Number); mod({ cat: R, kind: 'rseg', cuerpo: '#f4c800', seg: true, prefix: 'RS', code, ...med(m), conf: ok && (code === '1104981' || code === '1104975') ? true : undefined, name: `Seguridad configurable ${s}${i ? ', push-in' : ', tornillo'}`, desc: `${q}, sistema PSRmodular`, top: ['24V', '0V', ...seq(n, i => `I${i + 1}`)], bot: o ? seq(o, i => `Q${i + 1}`) : n ? [] : ['A', 'B'], sup: V24 }); }
  const ELR = { '0,6': ['2900566 2903914', '2900582 2903902', '2900542 2903920', '2900573 2903908'], '2,4': ['2900567 2903916', '2900414 2903904', '2900543 2903922', '2900574 2903910'], 9: ['2900569 -', '2900421 2903906', '2900545 2903924', '2900576 2903912'] };
  for (const [A, l] of Object.entries(ELR)) l.forEach((p, j) => cod2(p).forEach(([code, i]) => { const inv = j % 2, ie = j < 2; add({ cat: R, kind: 'cont', gen: true, cuerpo: PG, sym: 'polos', pol: 'na', prefix: 'K', code, w: 22.5, h: i ? 107.5 : 99, d: i ? 113.7 : 114.5, conf: code === '2900421' || undefined, power: true, poles: 3, name: `Arrancador CONTACTRON ${inv ? 'inversor' : 'directo'} ${A} A${ie ? ' con parada segura' : ''}, ${i ? 'push-in' : 'tornillo'}`, desc: `Arrancador híbrido de motor 24 VDC ${A} A, ${inv ? 'con inversión de giro' : 'directo'}, protección de motor${ie ? ' y parada de emergencia integrada' : ''}`, top: ['24V', '0V', ...(inv ? ['R', 'L'] : ['ON']), 'L1', 'L2', 'L3'], bot: ['95', '96', 'T1', 'T2', 'T3'], links: [['L1', 'T1'], ['L2', 'T2'], ['L3', 'T3']], sup: V24 }); }));
  add({ cat: R, kind: 'cont', gen: true, cuerpo: PG, sym: 'polos', pol: 'na', prefix: 'K', code: '1032919', w: 18, h: 110, d: 103, conf: true, power: true, poles: 1, name: 'Contactor de estado sólido ELR 1, 20 A', desc: 'Contactor de estado sólido monofásico 20 A hasta 600 VAC, mando 24 VDC', top: ['A1', 'L1'], bot: ['A2', 'T1'], links: [['L1', 'T1']], ...bob('24') });

  /* ---------- Switches, PoE y pasarelas ---------- */
  const S = 'Switches y red';
  for (const [s, code, r, x, f, m, ok] of T(SWITCH)) { const rj = +r, fo = +x, p = f.includes('p') ? 'SFP' : 'fibra', a = f.includes('a'); mod({ cat: S, red: true, prefix: 'SW', cuerpo: /^2[45]\d\d/.test(s) ? '#c9cdd0' : '#bfc4c8', code, ...med(m), conf: !!ok || undefined, rj: Math.min(rj, 16), name: `Switch FL SWITCH ${s}, ${rj} RJ45${fo ? ` + ${fo} ${p}` : ''}`, desc: `Switch industrial ${a ? 'administrable' : 'no administrable'}${f.includes('g') ? ' gigabit' : ''} de ${rj} puertos RJ45${fo ? ` y ${fo} de ${p}` : ''}${f.includes('e') ? ' con PoE' : ''}${/^2[45]\d\d/.test(s) ? ', caja de acero inoxidable' : ''}`, top: ['24V', '0V', 'PE'], sup: V24, pe: ['PE'] }); }
  for (const [code, s, W] of [['2703005', '1000', 30], ['2703007', '1010', 60], ['2703006', '1000-T', 30], ['2703008', '1010-T', 60], ['2703009', '1100-T', 30], ['2703010', '1110-T', 60]]) mod({ cat: S, red: true, prefix: 'INJ', cuerpo: '#bfc4c8', code, w: 30.2, h: 130, d: 120, conf: code === '2703005' || undefined, rj: 2, name: `Inyector PoE INJ ${s}, ${W} W`, desc: `Inyector PoE de ${W} W, 1 entrada y 1 salida RJ45${/T/.test(s) ? ', -40 a 75 °C' : ''}`, top: ['24V', '0V', 'PE'], sup: V24, pe: ['PE'] });
  for (const [n, l] of [['servidor de puertos serie', '2702758 2702760 2702761 2702763'], ['Modbus TCP/RTU', '2702764 2702765 2702766 2702767'], ['EtherNet/IP a Modbus', '1062540 1062423 1062380 1062388'], ['PROFINET a Modbus', '1105707 1105708 1105709 1105710'], ['MQTT a Modbus', '1380010 1380012 1380014 1380015']]) l.split(' ').forEach((code, i) => { const e = i < 2 ? 1 : 2, q = [1, 2, 2, 4][i]; mod({ cat: S, red: true, prefix: 'GW', code, w: i < 1 ? 22.5 : 45, h: 99, d: 115, conf: ['2702764', '2702766'].includes(code) || undefined, rj: e, name: `Pasarela ${n}, ${e} RJ45 + ${q} serie`, desc: `Pasarela industrial ${n}, ${e} puerto${e > 1 ? 's' : ''} Ethernet y ${q} RS-232/422/485 DB9`, top: ['24V', '0V', 'PE'], sup: V24, pe: ['PE'] }); });

  /* ---------- Señales y sobretensión ---------- */
  for (const [s, code, q, e, o, ok] of T(MCR)) mod({ cat: 'Control y red', prefix: 'TR', cuerpo: '#c9cdcf', dosfilas: true, code, w: 6.2, h: 109.8, d: 119.2, conf: !!ok || undefined, name: `Convertidor de señal MINI MCR-2-${s}`, desc: `Separador y convertidor de señal, ${q}`, top: ['24V', ...e.split(' ')], bot: ['0V', ...o.split(' ')], sup: V24 });
  const P = 'Protección', dps = (code, s, q, fs, m, conf) => add({ cat: P, kind: 'modulo', gen: true, cuerpo: '#8f959b', sym: 'caja', prefix: 'DPS', code, ...med(m), conf, name: `Descargador ${s}`, desc: q, power: fs[0] !== '+', dosfilas: med(m).w < 14 || undefined, top: fs, bot: ['PE'], pe: ['PE'], sup: fs[0] === '+' ? {} : Object.fromEntries(fs.map(f => [f, f === 'N' ? 'NL' : 'L'])) });
  const F4 = ['L1', 'L2', 'L3', 'N'], F3 = ['L1', 'L2', 'L3'];
  for (const [c, s, q, f, m] of [['2905341', 'VAL-SEC-T2-1S-350-FM', 'Tipo 2 monofásico 40 kA, con contacto de aviso', ['L', 'N'], '24.6x97.9x74.5'], ['2905339', 'VAL-SEC-T2-3C-350-FM', 'Tipo 2 trifásico sin neutro 40 kA, con contacto de aviso', F3, '36.9x97.9x74.5'], ['1105734', 'VAL-MS-3+1-50-275-A', 'Tipo 2 trifásico con neutro 50 kA', F4, '71x90x65.7'], ['1105739', 'VAL-MS-3-50-275-A', 'Tipo 2 trifásico sin neutro 50 kA', F3, '53.4x90x65.7'], ['1105737', 'VAL-MS-1+1-50-275-A', 'Tipo 2 monofásico 50 kA', ['L', 'N'], '35.6x90x65.7'], ['1466214', 'VAL-SPP-T2-275-3+1-UT-R', 'Tipo 2 trifásico con neutro 40 kA', F4, '71x90x65.7'], ['1466212', 'VAL-SPP-T2-275-1+1-UT-R', 'Tipo 2 monofásico 40 kA', ['L', 'N'], '35.6x90x65.7'], ['2905470', 'FLT-SEC-T1+T2-3S-350/25-FM', 'Tipo 1+2 trifásico con neutro 25 kA', F4, '142x100x75'], ['2905466', 'FLT-SEC-T1+T2-1S-350/25-FM', 'Tipo 1+2 monofásico 25 kA', ['L', 'N'], '71x100x75'], ['2907919', 'PLT-SEC-T3-230-FM-UT', 'Tipo 3 monofásico 230 V para equipos, a tornillo', ['L', 'N'], '17.7x93.4x74.5'], ['2907928', 'PLT-SEC-T3-230-FM-PT', 'Tipo 3 monofásico 230 V para equipos, push-in', ['L', 'N'], '17.7x93.4x74.5'], ['2907916', 'PLT-SEC-T3-24-FM-UT', 'Tipo 3 para 24 VDC 26 A, a tornillo', ['+', '-'], '17.7x93.4x74.5'], ['2907925', 'PLT-SEC-T3-24-FM-PT', 'Tipo 3 para 24 VDC 26 A, push-in', ['+', '-'], '17.7x93.4x74.5'], ['1027584', 'TTC-6P-T3-24DC-UT-I', 'Tipo 3 para 24 VDC 6 A, a tornillo', ['+', '-'], '6.2x105.8x100']])
    dps(c, s, 'Protección contra sobretensión ' + q[0].toLowerCase() + q.slice(1), f, m, c === '2907919' || undefined);
  for (const [c, s, q, n, ok] of [['2906809', 'TTC-6P-1X2-24DC-UT-I', 'un par de señal aislada 24 VDC (4-20 mA, 0-10 V)', 2, 1], ['2906810', 'TTC-6P-2X1-24DC-UT-I', 'dos señales digitales 24 VDC', 2], ['1334595', 'TTC-6P-2X2-24-PT-I', 'dos pares de señal 24 VDC, push-in', 4], ['1334594', 'TTC-6P-4X1-24-PT-I', 'cuatro señales digitales 24 VDC, push-in', 4], ['2906756', 'TTC-6P-3-HF-M-24DC-PT-I', 'bus de datos de hasta 1 Mbps, push-in', 3]])
    add({ cat: P, kind: 'modulo', gen: true, cuerpo: '#8f959b', sym: 'caja', prefix: 'DPS', dosfilas: true, code: c, w: 6.2, h: 105.8, d: 100, conf: !!ok || undefined, name: `Descargador de señal ${s}`, desc: `Protección contra sobretensión para ${q}`, top: seq(n, i => `${i + 1}`), bot: seq(n, i => `${i + 1}'`), links: [], bridge: seq(n, i => [`${i + 1}`, `${i + 1}'`]) });
}
