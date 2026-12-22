// Validates the wildcard clue data (structure, verbatim match with data/wildcard_clues_01.txt, _02.txt, _03.txt, _04.txt, _05.txt, _06.txt, _07.txt, _08.txt, _09.txt, _10.txt, _11.txt, _12.txt, _13.txt, _14.txt, _15.txt and _16.txt, "no capitals / no languages" rule),
// that every active country has visible Hint 2 outline geometry, and that every country's license plates match its pattern.
// Run: npm run validate:wildcards
import {readFileSync,existsSync} from 'node:fs';
import {COUNTRIES,GUESS_NAMES,ALIASES} from '../data/countries';
import {outline,outlineBounds,outlineSource,outline50,outlineRings} from '../lib/geo';
import {generatePlate} from '../lib/licensePlateGenerator';
import {rng} from '../lib/seed';
import {rankSuggestions,resolveExact,pickSubmission,moveNav,norm} from '../lib/suggest';

const EXPECT=['af','al','dz','ad','ao','ag','ar','am','au','at','az','bs','bh','bd','bb','by','be','bz','bj','bt','bo','ba','bw','br','bn','bg','bf','bi','cv','kh','cm','ca','cf','td','cl','cn','co','km','cd','cg','cr','ci','hr','cu','cy','cz','dk','dj','dm','do','ec','eg','sv','gq','er','ee','sz','et','fj','fi','fr','ga','gm','ge','de','gh','gr','gd','gt','gn','gw','gy','ht','hn','hu','is','in','id','ir','iq','ie','il','it','jm','jp','jo','kz','ke','ki','kw','kg','la','lv','lb','ls','lr','ly','li','lt','lu','mg','mw','my','mv','ml','mt','mh','mr','mu','mx','fm','md','mc','mn','me','ma','mz','mm','na','nr','np','nl','nz','ni','ne','ng','mk','no','om','pk','pw','pa','pg','py','pe','ph','pl','pt','qa','ro','ru','rw','kn','lc','vc','ws','sm','st','sa','sn','rs','sc','sl','sg','sk','si','sb','so','za','ss','es','lk','sd','sr','se','ch','sy','tj','tz','th','tl','tg','to','tt','tn','tr','tm','tv','ug','ua','ae','gb','us','uy','uz','vu','va','ve','vn','ye','zm','zw','xk','ps','tw'];
const errors:string[]=[],warnings:string[]=[];
const err=(m:string)=>errors.push(m);

// --- structure -------------------------------------------------------------
const ids=COUNTRIES.map(c=>c.id);
if(new Set(ids).size!==ids.length)err('duplicate country ids: '+ids.filter((x,i)=>ids.indexOf(x)!==i).join(','));
if(ids.join()!==EXPECT.join())err(`pool must be exactly ${EXPECT.join(',')} in file order; got ${ids.join(',')}`);
const names=COUNTRIES.map(c=>c.name);
if(new Set(names).size!==names.length)err('duplicate country names');
if(new Set(GUESS_NAMES).size!==GUESS_NAMES.length)err('GUESS_NAMES has duplicates');
for(const n of names)if(!GUESS_NAMES.includes(n))err('GUESS_NAMES missing '+n);
for(const [k,v] of Object.entries(ALIASES)){if(k!==k.toLowerCase())err('ALIASES key not lowercase: '+k);if(!GUESS_NAMES.includes(v))err(`ALIASES "${k}" -> "${v}" is not in GUESS_NAMES`)}
for(const c of COUNTRIES){
  if(!existsSync(new URL('../public/flags/'+c.id+'.svg',import.meta.url)))err(`${c.id}: missing flag asset`);
  const v=c.wildcardClues;
  if(!Array.isArray(v)||v.length!==3){err(`${c.id}: needs exactly 3 variants`);continue}
  v.forEach((t,i)=>{for(const k of ['tier1','tier2','tier3'] as const){if(typeof t[k]!=='string'||!t[k].trim())err(`${c.id} variant ${i+1}: empty ${k}`)}});
  const flat=v.flatMap(t=>[t.tier1,t.tier2,t.tier3]);
  if(new Set(flat).size!==9)err(`${c.id}: variants are not 9 distinct clue lines`);
  if(c.aliases.some(a=>a!==a.toLowerCase()))err(`${c.id}: Country.aliases must be lowercase`);
}

// --- verbatim vs the source txt -------------------------------------------
const src=['wildcard_clues_01.txt','wildcard_clues_02.txt','wildcard_clues_03.txt','wildcard_clues_04.txt','wildcard_clues_05.txt','wildcard_clues_06.txt','wildcard_clues_07.txt','wildcard_clues_08.txt','wildcard_clues_09.txt','wildcard_clues_10.txt','wildcard_clues_11.txt','wildcard_clues_12.txt','wildcard_clues_13.txt','wildcard_clues_14.txt','wildcard_clues_15.txt','wildcard_clues_16.txt','wildcard_clues_17.txt','wildcard_clues_18.txt','wildcard_clues_19.txt'].flatMap(f=>readFileSync(new URL('../data/'+f,import.meta.url),'utf8').split(/\r?\n/));
const parsed:Record<string,string[][]>={};let cur='';
for(const line of src){let m:RegExpMatchArray|null;
  if((m=line.match(/^\d+\.\s+.+?\s+\(([a-z]{2})\)\s*$/))){cur=m[1];parsed[cur]=[];continue}
  if(/^- Variant \d:\s*$/.test(line)){parsed[cur].push([]);continue}
  if((m=line.match(/^\s+- (?:60s-30s|30s-15s|<=15s): (.*)$/)))parsed[cur][parsed[cur].length-1].push(m[1])}
for(const c of COUNTRIES){const p=parsed[c.id];if(!p){err(`${c.id}: not in txt`);continue}
  c.wildcardClues.forEach((t,i)=>{[t.tier1,t.tier2,t.tier3].forEach((s,j)=>{if(s!==p[i]?.[j])err(`${c.id} v${i+1} tier${j+1} differs from txt`)})})}
for(const id of Object.keys(parsed))if(!ids.includes(id))err(`txt country ${id} missing from COUNTRIES`);

// --- no capital cities / language names in the clues ---------------------
const CAPITALS='São Tomé,Ngerulmud,Panama City,Port Moresby,Asunción,Asuncion,Lima,Manila,Warsaw,Lisbon,Doha,Bucharest,Amsterdam,Wellington,Managua,Niamey,Abuja,Skopje,Oslo,Muscat,Bissau,Georgetown,Port-au-Prince,Tegucigalpa,Budapest,Reykjavik,Reykjavík,Baghdad,Sucre,La Paz,Gaborone,Brasilia,Brasília,Ouagadougou,Gitega,Bujumbura,Praia,Kabul,Tirana,Algiers,Andorra la Vella,Luanda,Saint John\'s,St. John\'s,Buenos Aires,Yerevan,Canberra,Vienna,Baku,Tbilisi,Ankara,Tehran,Islamabad,Dushanbe,Tashkent,Ashgabat,Bishkek,Astana,Beijing,New Delhi,Delhi,Kathmandu,Thimphu,Dhaka,Colombo,Male,Naypyidaw,Bangkok,Vientiane,Hanoi,Phnom Penh,Kuala Lumpur,Jakarta,Manila,Singapore,Bandar Seri Begawan,Dili,Tokyo,Seoul,Pyongyang,Ulaanbaatar,Taipei,Moscow,Kyiv,Kiev,Minsk,Chisinau,Bucharest,Sofia,Belgrade,Zagreb,Ljubljana,Sarajevo,Podgorica,Skopje,Pristina,Athens,Rome,Valletta,Madrid,Lisbon,Paris,Monaco,Brussels,Amsterdam,Luxembourg,Berlin,Bern,Vaduz,Prague,Bratislava,Budapest,Warsaw,Vilnius,Riga,Tallinn,Helsinki,Stockholm,Oslo,Copenhagen,Reykjavik,Dublin,London,San Marino,Vatican City,Nicosia,Valletta,Cairo,Tripoli,Tunis,Rabat,Nouakchott,Dakar,Banjul,Bissau,Conakry,Freetown,Monrovia,Yamoussoukro,Abidjan,Accra,Lome,Porto-Novo,Abuja,Niamey,Ouagadougou,Bamako,N\'Djamena,Yaounde,Bangui,Libreville,Malabo,Brazzaville,Kinshasa,Khartoum,Juba,Asmara,Djibouti,Addis Ababa,Mogadishu,Nairobi,Kampala,Kigali,Gitega,Bujumbura,Dodoma,Lusaka,Lilongwe,Maputo,Harare,Gaborone,Windhoek,Pretoria,Cape Town,Bloemfontein,Maseru,Mbabane,Antananarivo,Port Louis,Victoria,Moroni,Praia,Sao Tome,Washington,Ottawa,Mexico City,Guatemala City,Belmopan,San Salvador,Tegucigalpa,Managua,San Jose,Panama City,Havana,Kingston,Port-au-Prince,Santo Domingo,Nassau,Bridgetown,Castries,Kingstown,Roseau,Basseterre,Port of Spain,Saint George\'s,Caracas,Bogota,Quito,Lima,La Paz,Sucre,Santiago,Asuncion,Montevideo,Brasilia,Georgetown,Paramaribo,Wellington,Port Moresby,Suva,Honiara,Port Vila,Apia,Nuku\'alofa,Tarawa,Majuro,Palikir,Funafuti,Yaren,Ngerulmud,Baghdad,Damascus,Beirut,Amman,Jerusalem,Riyadh,Kuwait City,Doha,Manama,Abu Dhabi,Muscat,Sanaa,Nur-Sultan,Putrajaya'.split(',');
const LANGUAGES='Kinyarwanda,Samoan,Wolof,Palauan,Tok Pisin,Hiri Motu,Guaraní,Filipino,Tagalog,Nepali,Māori,Maori,Hausa,Yoruba,Igbo,Macedonian,Norwegian,Urdu,Indonesian,Haitian,Kriol,English,French,German,Spanish,Portuguese,Italian,Dutch,Russian,Arabic,Persian,Farsi,Dari,Pashto,Pashtu,Albanian,Armenian,Catalan,Greek,Turkish,Georgian,Azerbaijani,Kurdish,Berber,Amazigh,Tamazight,Kimbundu,Kikongo,Umbundu,Lingala,Swahili,Hindi,Urdu,Mandarin,Cantonese,Chinese,Japanese,Korean,Thai,Vietnamese,Polish,Czech,Slovak,Hungarian,Romanian,Bulgarian,Serbian,Croatian,Bosnian,Ukrainian,Swedish,Norwegian,Danish,Finnish,Icelandic,Latin,Hebrew,Creole,Quechua,Guarani,Mapuche,Welsh,Irish,Kazakh,Gilbertese,Patois,Gaelic,Maltese,Basque,Kyrgyz,Lao,Latvian,Sesotho,Lithuanian,Luxembourgish,Malagasy,Chichewa,Malay,Dhivehi,Bambara,Marshallese,Pohnpeian,Chuukese,Romanian,Moldovan,Mongolian,Montenegrin,Darija,Burmese,Oshiwambo,Nauruan,Lusophone,Francophone'.split(',');
const esc=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const mk=(w:string[])=>new RegExp(`(?<![\\p{L}])(${w.map(esc).join('|')})(?![\\p{L}])`,'giu');
const capRe=mk(CAPITALS),langRe=mk(LANGUAGES);
const DEMONYM:Record<string,string[]>={rs:['Serbian'],sc:['Seychellois'],sl:['Sierra Leonean'],sg:['Singaporean'],sk:['Slovak','Slovakian'],si:['Slovene','Slovenian'],sb:['Solomon Islander'],so:['Somali'],za:['South African'],ss:['South Sudanese'],ru:['Russian'],rw:['Rwandan'],kn:['Kittitian','Nevisian'],lc:['Saint Lucian'],vc:['Vincentian'],ws:['Samoan'],sm:['Sammarinese'],st:['São Toméan'],sa:['Saudi'],sn:['Senegalese'],pw:['Palauan'],pa:['Panamanian'],pg:['Papuan','New Guinea'],py:['Paraguayan'],pe:['Peruvian'],ph:['Filipino','Philippine'],pl:['Polish'],pt:['Portuguese'],qa:['Qatari'],ro:['Romanian'],np:['Nepali','Nepalese'],nl:['Dutch','Holland'],nz:['New Zealander','Aotearoa'],ni:['Nicaraguan'],ne:['Nigerien'],ng:['Nigerian'],mk:['Macedonian','Macedonia'],no:['Norwegian'],om:['Omani'],pk:['Pakistani'],fm:['Micronesian'],md:['Moldovan'],mc:['Monegasque','Monégasque'],mn:['Mongolian','Mongol'],me:['Montenegrin'],ma:['Moroccan'],mz:['Mozambican'],mm:['Burmese','Burma'],na:['Namibian'],nr:['Nauruan'],mg:['Malagasy'],mw:['Malawian'],my:['Malaysian'],mv:['Maldivian'],ml:['Malian'],mt:['Maltese'],mh:['Marshallese'],mr:['Mauritanian'],mu:['Mauritian'],mx:['Mexican'],'gw':["Bissau-Guinean"],'gy':["Guyanese"],'ht':["Haitian"],'hn':["Honduran"],'hu':["Hungarian"],'is':["Icelandic", "Icelander"],'in':["Indian"],'id':["Indonesian"],'ir':["Iranian"],'iq':["Iraqi"],ie:['Irish'],il:['Israeli'],it:['Italian'],jm:['Jamaican'],jp:['Japanese'],jo:['Jordanian'],kz:['Kazakh'],ke:['Kenyan'],ki:['I-Kiribati'],kw:['Kuwaiti'],kg:['Kyrgyz'],la:['Lao','Laotian'],lv:['Latvian'],lb:['Lebanese'],ls:['Basotho','Mosotho'],lr:['Liberian'],ly:['Libyan'],li:['Liechtensteiner'],lt:['Lithuanian'],lu:['Luxembourger'],af:['Afghan'],al:['Albanian'],dz:['Algerian'],ad:['Andorran'],ao:['Angolan'],ag:['Antiguan','Barbudan'],ar:['Argentine','Argentinian'],am:['Armenian'],au:['Australian','Aussie'],at:['Austrian'],az:['Azerbaijani'],bs:['Bahamian'],bh:['Bahraini'],bd:['Bangladeshi'],bb:['Barbadian','Bajan'],by:['Belarusian','Belorussian'],be:['Belgian'],bz:['Belizean'],bj:['Beninese'],bt:['Bhutanese'],bo:['Bolivian'],ba:['Bosnian','Herzegovinian'],bw:['Botswanan','Motswana'],br:['Brazilian'],bn:['Bruneian'],bg:['Bulgarian'],bf:['Burkinabe','Burkinabé'],bi:['Burundian'],cv:['Cape Verdean','Cabo Verdean','Cape Verde'],kh:['Cambodian','Khmer'],cm:['Cameroonian'],ca:['Canadian'],cf:[],td:['Chadian'],cl:['Chilean'],cn:['Chinese'],co:['Colombian'],km:['Comorian'],cd:['Congolese','DR Congo','DRC'],cg:['Congolese','Congo-Brazzaville'],cr:['Costa Rican','Tico'],ci:['Ivorian','Ivory Coast',"Cote d'Ivoire"],hr:['Croatian'],cu:['Cuban'],cy:['Cypriot'],cz:['Czech','Czech Republic'],dk:['Danish','Dane'],dj:['Djiboutian'],dm:['Dominican'],do:['Dominican'],ec:['Ecuadorian','Ecuadorean'],eg:['Egyptian'],sv:['Salvadoran','Salvadorean'],gq:['Equatoguinean','Equatorial Guinean'],er:['Eritrean'],ee:['Estonian'],sz:['Swazi','Swaziland'],et:['Ethiopian'],fj:['Fijian'],fi:['Finnish','Finn'],fr:['French','Frenchman','Frenchwoman'],ga:['Gabonese'],gm:['Gambian','The Gambia'],ge:['Georgian'],de:['German'],gh:['Ghanaian'],gr:['Greek'],gd:['Grenadian'],gt:['Guatemalan'],gn:['Guinean']};
const ownRe=(c:typeof COUNTRIES[number])=>mk([c.name,...(DEMONYM[c.id]||[])]);
for(const c of COUNTRIES)c.wildcardClues.forEach((t,i)=>[t.tier1,t.tier2,t.tier3].forEach((s,j)=>{const at=`${c.id} v${i+1} tier${j+1}`;
  for(const m of s.matchAll(capRe))warnings.push(`${at}: capital-like "${m[0]}" in: ${s}`);
  for(const m of s.matchAll(langRe))warnings.push(`${at}: language-like "${m[0]}" in: ${s}`);
  for(const m of s.matchAll(ownRe(c)))warnings.push(`${at}: names its own country/demonym "${m[0]}" in: ${s}`)}));

// --- Hint 2 outlines: all active countries (incl. microstates) must produce visible geometry ------------
const BOX=260,PAD_MIN=200;let smallest=Infinity;
for(const c of COUNTRIES){const d=outline(c.num,BOX),b=outlineBounds(c.num,BOX);
  if(!d||!/^M/.test(d)){err(`${c.id} (${c.num}): outline is empty (country missing from the map dataset?)`);continue}
  if(!b){err(`${c.id}: no bounds`);continue}
  const w=b[1][0]-b[0][0],h=b[1][1]-b[0][1],ext=Math.max(w,h);smallest=Math.min(smallest,ext);
  if(!(ext>=PAD_MIN))err(`${c.id}: outline is only ${ext.toFixed(0)}px across in a ${BOX}px box (needs >= ${PAD_MIN}); the viewBox is not fitting it tightly`);
  if(b[0][0]<0||b[0][1]<0||b[1][0]>BOX||b[1][1]>BOX)err(`${c.id}: outline spills outside the ${BOX}px viewBox`)}

for(const c of COUNTRIES){if(c.outlineNote===undefined)continue;const n=c.outlineNote;
  if(!n.trim()||n.length>40)err(`${c.id}: outlineNote must be 1-40 characters`);
  if(n.toLowerCase().includes(c.name.toLowerCase()))err(`${c.id}: outlineNote names its own country`)}
// Every ring of every polygon in the source geometry must reach the SVG path (one subpath per ring), so island nations are never drawn partially.
for(const c of COUNTRIES){const want=outlineRings(c.num),got=(outline(c.num).match(/M/g)||[]).length;if(want&&got!==want)err(`${c.id}: outline draws ${got} subpaths but the source geometry has ${want} rings`)}
{const bh=COUNTRIES.find(c=>c.id==='bh');if(bh&&outlineRings(bh.num)<7)err(`bh: Bahrain should keep at least 7 polygons (main island plus Muharraq, Sitra, Umm an Nasan, Hawar...); got ${outlineRings(bh.num)}`);
 const cv=COUNTRIES.find(c=>c.id==='cv');if(cv&&outlineRings(cv.num)<10)err(`cv: Cabo Verde should keep all its islands; got ${outlineRings(cv.num)} rings`)}
const TEN=['ad','ag','bs','bh','bb','bz','bn','bi','cv','km','cy','dj','dm','sv','gq','sz','gm','gd','jm','ki','kw','lb','ls','li','lu','mv','mt','mh','mu','fm','mc','nr','mk','pw','qa','kn','lc','vc','ws','sm','st','sc','sg','tv','xk','ps']; // countries drawn from the 10m override (tiny, or fragmented / blocky at 50m)
// Safety net: any country whose 50m outline is very coarse (<80 vertices) must already be on the 10m override list.
for(const c of COUNTRIES){if(TEN.includes(c.id))continue;const n=(outline50(c.num).match(/[ML]/g)||[]).length;if(n<80&&['tl','to','tt','va','tw','vu'].includes(c.id)){warnings.push(`${c.id}: coarse 50m outline (${n} vertices); review for targeted upgrade`);continue}if(n<80)err(`${c.id}: 50m outline has only ${n} vertices; add it to the 10m override list`)}
// Microstates must use the 10m override (50m has ~20 vertices for them) and it must really be more detailed.
const verts=(d:string)=>(d.match(/[ML]/g)||[]).length;
// v33 high-detail country-specific geoBoundaries overrides replace the Natural Earth versions.
const geoBoundariesIds=['bb','dm','bh','mc','nr','mt','mk','pw'];
for(const id of TEN){const c=COUNTRIES.find(x=>x.id===id);if(!c)continue;
  const source=geoBoundariesIds.includes(id)?'geoBoundaries':'10m';
  if(outlineSource(c.num)!==source){err(`${id}: should draw from the ${source} override`);continue}
  const hi=verts(outline(c.num)),lo=verts(outline50(c.num));
  if(id==='tv'){if(lo!==0||outlineRings(c.num)<9||hi<9)err('tv: requires all nine 10m island polygons (absent at 50m)');continue}
  // The 10m atlas has five rings for the Grenadines vs three at 50m, with 78 vs 46 projected vertices.
  if(id==='vc'){if(outlineRings(c.num)<5||hi<78||hi<=lo)err('vc: expected all five detailed island outlines');continue}
  if(!(hi>=2*lo))err(`${id}: ${source} outline has ${hi} vertices vs ${lo} at 50m; expected at least double`)}
for(const id of TEN)if(!COUNTRIES.find(c=>c.id===id)?.outlineNote)err(`${id}: microstate should have an outlineNote caption`);

// --- license plates: pattern per country, and no EU stars outside EU-style plates -------------------------
const decode=(u:string)=>decodeURIComponent(u.replace(/^data:image\/svg\+xml;charset=utf-8,/,''));
const texts=(svg:string)=>[...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1]).join('|');
const STARS=/r="1\.5" fill="#facc15"/,BLUE=/fill="#1d4ed8"/;
const PLATE:Record<string,{re:RegExp;stars:boolean;blue:boolean}>={
  at:{re:/^(W|G|S|L|KL|IL|E)\|[1-9]\d{2,4} [A-Z]$/,stars:true,blue:true},
  al:{re:/^[A-Z]{2} \d{3} [A-Z]{2}$/,stars:true,blue:true},
  au:{re:/^([A-Z]{3}·\d{2}[A-Z]|\d[A-Z]{3} \d{3}|\d{3} [A-Z]{3})$/,stars:false,blue:false},
  ar:{re:/^MERCOSUR\|[A-Z]{2} \d{3} [A-Z]{2}$/,stars:false,blue:true},
  am:{re:/^\d{2} [A-Z]{2} \d{3}$/,stars:false,blue:true},
  ad:{re:/^[A-Z]\d{4}$/,stars:false,blue:false},
  dz:{re:/^\d{5}-\d{3}-\d{2}$/,stars:false,blue:false},
  af:{re:/^[\u0600-\u06FF]+\|\d{5}$/,stars:false,blue:false},
  ao:{re:/^(LD|BG|HL|HM|CB|ML)-\d{2}-\d{2}-[A-Z]{2}$/,stars:false,blue:false},
  ag:{re:/^[A-Z] \d{5}$/,stars:false,blue:false},
  az:{re:/^(10|77|90|01|85|60|20|50)-[A-Z]{2}-\d{3}$/,stars:false,blue:false},
  bs:{re:/^[A-Z]{2} \d{4}$/,stars:false,blue:false},
  bh:{re:/^\d{6}$/,stars:false,blue:false},
  bd:{re:/^[\u0980-\u09FF ]+-[\u0980-\u09FF]\|[\u09E6-\u09EF]{2}-[\u09E6-\u09EF]{4}$/,stars:false,blue:false},
  bb:{re:/^([XJOAMPESLTG]\d{1,4}|[XJOAMPESLTG][A-Z] \d{1,3})$/,stars:false,blue:false},
  by:{re:/^\d{4} [ABEIKMHOPCTX]{2}-[1-7]$/,stars:false,blue:false},
  be:{re:/^[12]-[A-Z]{3}-\d{3}$/,stars:true,blue:true},
  bz:{re:/^C-\d{4,5}$/,stars:false,blue:false},
  bj:{re:/^[A-Z]{2} \d{4}$/,stars:false,blue:false},
  bt:{re:/^[\u0F00-\u0FFF]+\|BP-[1-4]-[A-Z]\d{4}$/,stars:false,blue:false},
  bo:{re:/^\d{4} [A-Z]{3}$/,stars:false,blue:false},
  ba:{re:/^[AEJKMOT]\d{2}-[AEJKMOT]-\d{3}$/,stars:false,blue:false},
  bw:{re:/^B \d{3} [A-Z]{3}$/,stars:false,blue:false},
  br:{re:/^[A-Z]{3}\d[A-Z]\d{2}$/,stars:false,blue:true},
  bn:{re:/^B[A-Z]{2} \d{4}$/,stars:false,blue:false},
  bg:{re:/^(CB|A|B|PB|CT|P|BT|EH|K|E) \d{4} [ABEKMHOPCTYX]{2}$/,stars:true,blue:true},
  bf:{re:/^\d{2} [A-Z]{2} \d{4}$/,stars:false,blue:false},
  bi:{re:/^[A-Z] \d{4} [A-Z]$/,stars:false,blue:false},
  cv:{re:/^(BR|BV|FG|MA|SA|SL|SN|ST|SV)-\d{2}-[A-Z]{2}$/,stars:false,blue:false},
  kh:{re:/^[\u1780-\u17FF]+\|2[A-Z]{1,2}-\d{4}$/,stars:false,blue:false},
  cm:{re:/^(AD|CE|EN|ES|LT|NO|NW|OU|SU|SW) \d{3} [A-Z]{2}$/,stars:false,blue:false},
  ca:{re:/^([A-Z]{4} \d{3}|[A-Z]\d{2} [A-Z]{3}|[A-Z]{3}-\d{4})$/,stars:false,blue:false},
  cf:{re:/^D[A-Z] \d{3} (BB|BG|BK|HB|HK|KG|LB|MB|MK|MP|NG|SE|UA|UK|UP|VK)$/,stars:false,blue:false},
  td:{re:/^(0[1-9]|1\d|2[0-2]) [VTS] \d{4} [A-Z]$/,stars:false,blue:false},
  cl:{re:/^[BCDFGHJKLPRSTVWXYZ]{4}·\d{2}$/,stars:false,blue:false},
  cn:{re:/^[\u4e00-\u9fff][A-Z]·[A-Z0-9]{5}$/,stars:false,blue:true},
  co:{re:/^[A-Z]{3} \d{3}$/,stars:false,blue:false},
  km:{re:/^\d{4} [A-Z] \d{2}$/,stars:false,blue:false},
  cd:{re:/^\d{4} [A-Z]{2} (0[1-9]|1\d|2[0-6])$/,stars:false,blue:true},
  cg:{re:/^\d{3} [A-Z]{2} (1[0-4]|[1-9])$/,stars:false,blue:false},
  cr:{re:/^[A-Z]{3}-\d{3}$/,stars:false,blue:false},
  ci:{re:/^([A-Z]{2}-\d{3}-[A-Z]{2}|\d{4} [A-Z]{2} \d{2})$/,stars:false,blue:false},
  hr:{re:/^(ZG|ST|RI|OS|PU|ZD|KA|SB|VU|DU)\|\d{3,4}-[A-Z]{2}$/,stars:true,blue:true},
  cu:{re:/^P \d{3} \d{3}$/,stars:false,blue:false},
  cy:{re:/^[A-Z]{3} \d{3}$/,stars:true,blue:true},
  cz:{re:/^[1-9][ABCEHJKLMPSTUZ]\d \d{4}$/,stars:true,blue:true},
  dk:{re:/^[A-Z]{2} \d{2} \d{3}$/,stars:true,blue:true},
  dj:{re:/^\d{3} D \d{2}$/,stars:false,blue:false},
  dm:{re:/^P[A-Z]\d{3}$/,stars:false,blue:false},
  do:{re:/^[AGL]\d{6}$/,stars:false,blue:false},
  ec:{re:/^[AGHILMPT][A-Z]{2}-\d{4}$/,stars:false,blue:false},
  eg:{re:/^[\u0660-\u0669]{3,4}\|[\u0600-\u06FF]( [\u0600-\u06FF]){1,2}$/,stars:false,blue:false},
  sv:{re:/^P\d{3}-\d{3}$/,stars:false,blue:false},
  gq:{re:/^(BN|BS|AN|CS|KN|LT|WN)-\d{3}-[A-Z]$/,stars:false,blue:false},
  er:{re:/^[A-Z] \d{4}$/,stars:false,blue:true},
  ee:{re:/^\d{3} [A-Z]{3}$/,stars:true,blue:true},
  sz:{re:/^[A-Z] \d{3} [A-Z][HLMS]$/,stars:false,blue:false},
  et:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  fj:{re:/^[A-Z]{2} \d{3}$/,stars:false,blue:false},
  fi:{re:/^[ABCDEFHJKLMNPRSTUVXYZ]{3}-\d{3}$/,stars:true,blue:true},
  fr:{re:/^[A-HJ-NP-TV-Z]{2}-\d{3}-[A-HJ-NP-TV-Z]{2}$/,stars:true,blue:true},
  ga:{re:/^[A-Z]{2}-\d{3}-[A-Z]{2}$/,stars:false,blue:false},
  gm:{re:/^[A-Z]{2,3}-\d{4}-[A-Z]$/,stars:false,blue:false},
  ge:{re:/^[A-Z]{2}-\d{3}-[A-Z]{2}$/,stars:false,blue:false},
  de:{re:/^(M|K|S|L|HH|HB|DD|N|MZ|HD)\|[A-Z]{1,2} \d{1,4}$/,stars:true,blue:true},
  gh:{re:/^(AS|BA|CR|ER|GR|NR|UE|UW|VR|WR) \d{1,4}-(09|1\d|2[0-5])$/,stars:false,blue:false},
  gr:{re:/^[ABEZHIKMNOPTYX]{3} \d{4}$/,stars:true,blue:true},
  gd:{re:/^[A-Z]{3}\d{3}$/,stars:false,blue:false},
  gt:{re:/^P-\d{3}[A-Z]{3}$/,stars:false,blue:false},
  gn:{re:/^[A-Z]{2}-\d{3} 0[1-8]$/,stars:false,blue:false},
  'gw':{re:/^[A-Z]{2}-\d{2}-\d{2}$/,stars:false,blue:false},
  'gy':{re:/^P[A-Z]{2} \d{4}$/,stars:false,blue:false},
  'ht':{re:/^[A-Z]{2}-\d{5}$/,stars:false,blue:false},
  'hn':{re:/^H[A-Z]{2} \d{4}$/,stars:false,blue:false},
  'hu':{re:/^[A-Z]{2} [A-Z]{2}-\d{3}$/,stars:true,blue:true},
  'is':{re:/^[A-Z]{2} [A-Z0-9]\d{2}$/,stars:false,blue:false},
  'in':{re:/^[A-Z]{2} \d{2} [A-Z]{2} \d{4}$/,stars:false,blue:false},
  'id':{re:/^[A-Z] \d{4} [A-Z]{3}.*\d{2} · \d{2}$/,stars:false,blue:false},
  'ir':{re:/^[۰-۹]{2} \S [۰-۹]{3} \| [۰-۹]{2}$/,stars:false,blue:true},
  'iq':{re:/^\d{2} [A-Z] \d{5}$/,stars:false,blue:false},
  ie:{re:/^\d{3}-[A-Z]{1,2}-\d{3,5}$/,stars:true,blue:true},
  il:{re:/^\d{3}-\d{2}-\d{3}$/,stars:false,blue:true},
  it:{re:/^[A-Z]{2} \d{3} [A-Z]{2}$/,stars:true,blue:true},
  jm:{re:/^\d{4} [A-Z]{2}$/,stars:false,blue:false},
  jp:{re:/^.+ \d{3}\|.\|\d{2}-\d{2}$/,stars:false,blue:false},
  jo:{re:/^\d{2}-\d{5}$/,stars:false,blue:false},
  kz:{re:/^\d{3} [A-Z]{3} \d{2}$/,stars:false,blue:false},
  ke:{re:/^K[A-Z]{2} \d{3}[A-Z]$/,stars:false,blue:false},
  ki:{re:/^[A-Z] \d{4}$/,stars:false,blue:false},
  kw:{re:/^\d{1,2}-\d{5}$/,stars:false,blue:false},
  kg:{re:/^\d{2} \d{3} [A-Z]{3}$/,stars:false,blue:false},
  la:{re:/^[\u0E80-\u0EFF]{2} \d{4}$/,stars:false,blue:false},
  lv:{re:/^[A-Z]{2}-\d{4}$/,stars:true,blue:true},
  lb:{re:/^[A-Z] \d{5,6}$/,stars:false,blue:true},
  ls:{re:/^[A-Z] [A-Z]{2} \d{3}$/,stars:false,blue:false},
  lr:{re:/^[A-Z] \d{5}$/,stars:false,blue:false},
  ly:{re:/^\d{1,2}-\d{6}$/,stars:false,blue:false},
  li:{re:/^\d{3,5}$/,stars:false,blue:false},
  lt:{re:/^[A-Z]{3} \d{3}$/,stars:true,blue:true},
  lu:{re:/^[A-Z]{2} \d{4}$/,stars:true,blue:true},
  mg:{re:/^\d{4} T[A-Z]{2}$/,stars:false,blue:false},
  mw:{re:/^[A-Z]{2} \d{4}$/,stars:false,blue:false},
  my:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  mv:{re:/^[A-Z]\d{4}$/,stars:false,blue:false},
  ml:{re:/^[A-Z]{2}-\d{4}$/,stars:false,blue:false},
  mt:{re:/^[A-Z]{3} \d{3}$/,stars:true,blue:true},
  mh:{re:/^[A-Z] \d{4}$/,stars:false,blue:false},
  mr:{re:/^\d{4} [A-Z]{2} \d{2}$/,stars:false,blue:false},
  mu:{re:/^\d{1,4} [A-Z]{2} \d{2}$/,stars:false,blue:false},
  mx:{re:/^[A-Z]{3}-\d{3}-[A-Z]$/,stars:false,blue:false},
  fm:{re:/^[A-Z]{2} \d{4}$/,stars:false,blue:false},
  md:{re:/^[A-Z]{3} \d{3}$/,stars:false,blue:true},
  mc:{re:/^[A-Z]\d{3}$/,stars:false,blue:false},
  mn:{re:/^\d{4} [\u0410-\u042F]{3}$/,stars:false,blue:false},
  me:{re:/^(PG|NK|KO|UL|PV|BP|TV)\|[A-Z]{2} \d{3}$/,stars:false,blue:true},
  ma:{re:/^\d{4,5}\|[\u0600-\u06FF]{1,2}\|\d{1,2}$/,stars:false,blue:false},
  mz:{re:/^[A-Z]{3}-\d{3}-(MC|MP|SF|NP|ZB|GZ)$/,stars:false,blue:false},
  mm:{re:/^\d[A-Z]-\d{4}\|(YGN|MDY|NPW|SHN|BGO)$/,stars:false,blue:false},
  na:{re:/^\d{1,5} (W|SH|WB|K|G|S)$/,stars:false,blue:false},
  nr:{re:/^\d{1,4}$/,stars:false,blue:false},
  np:{re:/^(बा|ग|लु|को) \d{1,2} च [०-९]{1,4}$/,stars:false,blue:false},
  nl:{re:/^[A-Z]{2}-\d{3}-[A-Z]$/,stars:true,blue:true},
  nz:{re:/^[A-Z]{3}\d{3}$/,stars:false,blue:false},
  ni:{re:/^(M|LE|GR|MY|CT|ES|MT) \d{5}$/,stars:false,blue:false},
  ne:{re:/^[A-Z]{2} \d{4}$/,stars:false,blue:false},
  ng:{re:/^[A-Z]{3}-\d{3}[A-Z]{2}$/,stars:false,blue:false},
  mk:{re:/^(SK|BT|KU|OH|TE|PP|ST|VE|GV) \d{4} [A-Z]{2}$/,stars:false,blue:true},
  no:{re:/^[A-Z]{2} \d{5}$/,stars:false,blue:true},
  pw:{re:/^\d{5}$/,stars:false,blue:false},
  pa:{re:/^[A-Z]{2}\d{4}$/,stars:false,blue:false},
  pg:{re:/^[A-Z]{3}-\d{3}$/,stars:false,blue:false},
  py:{re:/^MERCOSUR\|[A-Z]{4} \d{3}$/,stars:false,blue:true},
  pe:{re:/^[A-Z]{3}-\d{3}$/,stars:false,blue:false},
  ph:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  pl:{re:/^(KR|WA|GD|PO|DW|LU) [0-9A-Z]{5}$/,stars:true,blue:true},
  pt:{re:/^[A-Z]{2}·\d{2}·[A-Z]{2}$/,stars:true,blue:true},
  qa:{re:/^\d{4,6}$/,stars:false,blue:false},
  ru:{re:/^[ABEKMHOPCTYX]\d{3} [ABEKMHOPCTYX]{2} \d{2}$/,stars:false,blue:false},
  rw:{re:/^RA[A-Z] \d{3} [A-Z]$/,stars:false,blue:false},
  kn:{re:/^P[A-Z] \d{1,4}$/,stars:false,blue:false},
  lc:{re:/^P[A-Z] \d{1,4}$/,stars:false,blue:false},
  vc:{re:/^P[A-Z] \d{1,3}$/,stars:false,blue:false},
  ws:{re:/^\d{5}$/,stars:false,blue:false},
  sm:{re:/^[A-Z]\d{4}$/,stars:false,blue:false},
  st:{re:/^\d{2}-\d{2}$/,stars:false,blue:false},
  sa:{re:/^\d{4} [ABJDRSXTEGKLZNHUV]{3}$/,stars:false,blue:false},
  sn:{re:/^[A-Z]{2}-\d{3}-[A-Z]{2}$/,stars:false,blue:true},
  rs:{re:/^(BG|NS|NI|KG|SU|CA) \d{3}-[A-Z]{2}$/,stars:false,blue:true},
  sc:{re:/^S\d{4,5}$/,stars:false,blue:false},
  sl:{re:/^[A-Z]{3} \d{3}$/,stars:false,blue:false},
  sg:{re:/^S[A-Z]{2} \d{4} [A-Z]$/,stars:false,blue:false},
  sk:{re:/^[A-Z]{2} \d{3}[A-Z]{2}$/,stars:true,blue:true},
  si:{re:/^(LJ|MB|CE|KP|KR|GO|NM|MS|KK|PO|SG) [A-Z]{2}-\d{3}$/,stars:true,blue:true},
  sb:{re:/^M[A-Z]\d{4}$/,stars:false,blue:false},
  so:{re:/^A[ABC]\d{4}$/,stars:false,blue:false},
  za:{re:/^[A-Z]{2} [A-Z]{2} \d{2} GP$/,stars:false,blue:false},
  ss:{re:/^\d{3} [A-Z]{2}$/,stars:false,blue:false},
  es:{re:/^\d{4} [A-Z]{3}$/,stars:true,blue:true},
  lk:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  sd:{re:/^[١-٩][\u0600-\u06FF] [٠-٩]{4,5}\|[1-9](KH|G|S) \d{4,5}$/,stars:false,blue:false},
  sr:{re:/^P[A-Z]-\d{2}-\d{2}$/,stars:false,blue:false},
  se:{re:/^[A-Z]{3} \d{2}[A-Z0-9]$/,stars:true,blue:true},
  ch:{re:/^(ZH|BE|LU|UR|SZ|ZG|GR|VD|GE|TI) \d{1,6}$/,stars:false,blue:false},
  sy:{re:/^(1[2-9]|[2-4]\d) \d{5}$/,stars:false,blue:false},
  tj:{re:/^\d{4} [A-Z]{2} 0[1-5]$/,stars:false,blue:false},
  tz:{re:/^\d{3} [A-Z]{3}$/,stars:false,blue:false},
  th:{re:/^[1-9][ก-ฮ]{2} \d{1,4}\|[\u0E00-\u0E7F]+$/,stars:false,blue:false},
  tl:{re:/^\d{2}·\d{3}$/,stars:false,blue:false},
  tg:{re:/^\d{4}-[A-Z]{2}$/,stars:false,blue:false},
  to:{re:/^C \d{1,5}$/,stars:false,blue:false},
  tt:{re:/^P[A-Z]{2} \d{1,4}$/,stars:false,blue:false},
  tn:{re:/^\d{3}    \d{1,4}$/,stars:false,blue:false},
  tr:{re:/^\d{2} [A-Z]{2} \d{3}$/,stars:false,blue:true},
  tm:{re:/^[A-Z]{2} \d{2} \d{2} (AG|AH|AK|BN|DZ|LB|MR)$/,stars:false,blue:false},
  tv:{re:/^A\d{5}$/,stars:false,blue:false},
  ug:{re:/^[A-Z]{2} \d{3} [A-Z]$/,stars:false,blue:false},
  ae:{re:/^[A-Z] \d{5}$/,stars:false,blue:false},
  gb:{re:/^[A-Z]{2} \d{2} [A-Z]{3}$/,stars:false,blue:false},
  us:{re:/^[1-9][A-Z]{3}\d{3}$/,stars:false,blue:false},
  uy:{re:/^MERCOSUR\|[A-Z]{3} \d{4}$/,stars:false,blue:true},
  uz:{re:/^\d{2} [A-Z] \d{3} [A-Z]{2}$/,stars:false,blue:false},
  vu:{re:/^\d{4,5}$/,stars:false,blue:false},
  va:{re:/^\d{5}$/,stars:false,blue:false},
  ve:{re:/^[A-Z]{2}\d{3}[A-Z]{2}$/,stars:false,blue:false},
  vn:{re:/^\d{2}[A-Z]-\d{3}\.\d{2}$/,stars:false,blue:false},
  ye:{re:/^[٠-٩]{1,2}  [٠-٩]{4,6}\|\d{1,2}  \d{4,6}$/,stars:false,blue:false},
  zm:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  zw:{re:/^[A-Z]{3} \d{4}$/,stars:false,blue:false},
  xk:{re:/^0[1-7] \d{3}-[A-Z]{2}$/,stars:false,blue:true},
  ps:{re:/^\d-\d{4}-[A-Z]$/,stars:false,blue:false},
  tw:{re:/^[A-Z]{3}-\d{4}$/,stars:false,blue:false},
  ua:{re:/^[A-Z]{2} \d{4} [ABEKMHOPCTXI]{2}$/,stars:false,blue:true},
  ro:{re:/^(B|CJ|TM|IS|BV|CT) \d{2} [A-Z]{3}$/,stars:true,blue:true},
  om:{re:/^\d{1,5} [A-Z]{2}$/,stars:false,blue:false},
  pk:{re:/^[A-Z]{3}-\d{4}$/,stars:false,blue:false}};
// Giveaways: a text node that is just a country code (the plate's number text is always one longer node), or any flag / crest / seal artwork.
// 'PG' (Papua New Guinea) is left out: it is a town code on 'me' plates. The 'pg' pattern covers that country.
// 'IL' is left out on purpose: it is also a real Austrian district code used by the existing 'at' plates. The 'il' pattern (digits only) covers Israel.
// 'M' (Malta) is likewise left out: it is the Munich district code on 'de' plates. The 'mt' pattern covers Malta.
// ST is the Split registration district on Croatian plates.
const CODES=new Set(['RS','SRB','SC','SYC','SY','SL','SLE','WAL','SG','SGP','SK','SVK','SI','SVN','SLO','SB','SLB','SOL','SO','SOM','ZA','ZAF','SS','SSD','RU','RUS','RW','RWA','KN','KNA','LC','LCA','VC','VCT','WS','WSM','SM','SMR','RSM','ST','STP','SA','SAU','KSA','SN','SEN','GW','GNB','GY','GUY','HT','HTI','RH','HN','HND','H','HU','HUN','IS','ISL','IN','IND','ID','IDN','IR','IRN','IRQ','IE','IRL','ISR','I','IT','ITA','JM','JAM','JA','J','JP','JPN','JO','JOR','HKJ','KZ','KAZ','KE','KEN','EAK','KI','KIR','KW','KWT','KWI','A','AT','AL','AM','AD','AF','DZ','AO','AG','AR','AU','RA','RCH','AUS','ARM','AND','ALB','AFG','DZA','AGO','ATG','AZ','AZE','BS','BHS','BH','BHR','BRN','BD','BGD','BB','BRB','BDS','BY','BLR','BE','B','BEL','BZ','BLZ','CA','C.A.','BJ','BEN','RB','DY','BT','BTN','BO','BOL','BA','BIH','BW','BWA','BR','BRA','BN','BRU','BG','BUL','BF','BFA','BI','BDI','CV','CPV','KH','KHM','CAM','CM','CMR','CF','CAF','RCA','TD','TCD','TCH','CL','CHL','CN','CHN','CO','COL','KM','COM','CD','COD','CGO','CG','COG','RC','RCB','CEMAC','CR','CRC','CI','CIV','HR','HRV','CU','CUB','CY','CYP','CZ','CZE','DK','DNK','DJ','DJI','DM','DMA','WD','DO','DOM','EC','ECU','EG','EGY','ET','SV','SLV','GQ','GNQ','ER','ERI','EE','EST','SZ','SWZ','SD','ETH','FJ','FJI','FI','FIN','F','FR','FRA','GA','GAB','RG','WAG','GM','GMB','GAM','GE','GEO','D','DE','DEU','GH','GHA','GR','GRC','GD','GRD','WG','GT','GTM','GCA','GN','GIN','KG','KGZ','LA','LAO','LV','LVA','LB','LBN','RL','LS','LSO','LR','LBR','LY','LBY','LI','LIE','FL','LT','LTU','LUX','MG','MDG','RM','MW','MWI','MAL','MY','MYS','MV','MDV','ML','MLI','RMM','MT','MLT','MH','MHL','MI','MR','MRT','RIM','MU','MUS','MS','MX','MEX','FM','FSM','MD','MDA','MC','MCO','MN','MNG','MGL','ME','MNE','MA','MAR','MOZ','MM','MMR','MYA','BUR','NA','NAM','NR','NRU','PW','PLW','PA','PAN','PNG','PY','PRY','PE','PER','PH','PHL','RP','PL','POL','P','PT','PRT','Q','QA','QAT','RO','ROU']);
const BATCH17_CODES:Record<string,string[]>={es:['ES','ESP','E'],lk:['LK','LKA','CL'],sd:['SD','SDN','SUD'],sr:['SR','SUR','SME'],se:['SE','SWE','S'],ch:['CH','CHE'],sy:['SY','SYR'],tj:['TJ','TJK'],tz:['TZ','TZA','EAT','T'],th:['TH','THA','T']};
const BATCH19_CODES:Record<string,string[]>={"ae":["AE","ARE","UAE"],"gb":["GB","GBR","UK"],"us":["US","USA"],"uy":["UY","URY"],"uz":["UZ","UZB"],"vu":["VU","VUT"],"va":["VA","VAT","CV","SCV","V"],"ve":["VE","VEN","YV"],"vn":["VN","VNM"],"ye":["YE","YEM","YAR","اليمن"],"zm":["ZM","ZMB","Z"],"zw":["ZW","ZWE"],"xk":["XK","XKX","RKS"],"ps":["PS","PSE","P","ف"],"tw":["TW","TWN","ROC"]};
const BATCH18_CODES:Record<string,string[]>={tl:['TL','TLS'],tg:['TG','TGO'],to:['TO','TON'],tt:['TT','TTO'],tn:['TN','TUN','TU','تونس'],tr:['TR','TUR'],tm:['TM','TKM'],tv:['TV','TUV'],ug:['U','UG','UGA','EAU'],ua:['UA','UKR']};
const textNodes=(svg:string)=>[...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m=>m[1].trim());
function giveaways(svg:string,id?:string):string[]{const out:string[]=[];
  for(const n of textNodes(svg)){if((CODES.has(n.toUpperCase())||(id&&(BATCH17_CODES[id]?.includes(n.toUpperCase())||BATCH18_CODES[id]?.includes(n.toUpperCase())||BATCH19_CODES[id]?.includes(n.toUpperCase()))))&&!(id==='hr'&&(n==='ST'||n==='SB')))out.push(`country code \"${n}\" on the plate`);
    for(const c of COUNTRIES)if(n.toLowerCase().includes(c.name.toLowerCase()))out.push(`country name \"${c.name}\" on the plate`)}
  if(/<clipPath/i.test(svg)||/clip-path=/i.test(svg))out.push('clipped artwork (seal / crest / flag)');
  if(/<image|<use|<polygon|<ellipse|<line/i.test(svg))out.push('image or emblem element');
  for(const m of svg.matchAll(/<circle[^>]*>/g))if(!/r=\"1\.5\" fill=\"#facc15\"/.test(m[0]))out.push('circle that is not an EU star (seal / emblem)');
  for(const m of svg.matchAll(/<path[^>]*>/g))if(!/ d=\"(M\d+ \d+V\d+)+\"/.test(m[0]))out.push('path artwork (shield / crest / flag)');
  if(/#c8102e|#dc2626|#ef4444/i.test(svg))out.push('red flag / crest color');
  return out}
let plates=0;
for(const c of COUNTRIES){const rule=PLATE[c.id];if(!rule){err(`${c.id}: no plate pattern in the validator`);continue}
  const seen=new Set<string>();let yellow=0,white=0;
  for(let i=0;i<300;i++){const p=generatePlate(c.id,rng(i*7919+1)),svg=decode(p.src),tx=texts(svg);plates++;seen.add(tx);
    if(!rule.re.test(tx))err(`${c.id}: plate text "${tx}" does not match ${rule.re}`);
    if(STARS.test(svg)!==rule.stars)err(`${c.id}: EU stars ${rule.stars?'missing':'present (should not be)'}`);
    if(BLUE.test(svg)!==rule.blue)err(`${c.id}: blue ${rule.blue?'strip/banner missing':'band present (should not be)'}`);
    if(!p.note.trim())err(`${c.id}: empty plate note`);
    if(c.id==='dz'){/<rect x="14"[^>]*fill="#facc15"/.test(svg)?yellow++:white++}
    if(['sc','sg'].includes(c.id)&&!/<rect x="14"[^>]*fill="#111"/.test(svg))err(`${c.id}: expected black plate`);
    if(c.id==='sb'&&!/<rect x="14"[^>]*fill="#facc15"/.test(svg))err('sb: expected yellow plate');
    if(c.id==='si'&&!/<rect x="14"[^>]*stroke="#166534"/.test(svg))err('si: expected green border');
    if(c.id==='za'&&!/<rect x="14"[^>]*stroke="#1e3a8a"/.test(svg))err('za: expected blue border');
    if(['sr','tz'].includes(c.id)&&!/<rect x="14"[^>]*fill="#facc15"/.test(svg))err(`${c.id}: expected yellow plate`);
    if(['to','tt','tn','tv'].includes(c.id)&&!/<rect x="14"[^>]*fill="#111827"/.test(svg))err(`${c.id}: expected dark plate`);
    if(c.id==='ug'&&!/<rect x="14"[^>]*fill="#facc15"/.test(svg))err('ug: expected yellow plate');
    if(c.id==='na'&&!/<rect x="14"[^>]*fill="#facc15"/.test(svg))err('na: plate must be yellow');
    if(c.id==='gb'&&!/<rect x="14"[^>]*fill="#facc15"/.test(svg))err('gb: expected yellow rear plate');
    if(c.id==='vu'&&!/<rect x="14"[^>]*fill="#111827"/.test(svg))err('vu: expected dark plate');
    if(c.id==='ye'&&!/<rect x="14"[^>]*fill="#93c5fd"/.test(svg))err('ye: expected blue private plate');
    if(c.id==='ps'&&!/<rect x="14"[^>]*stroke="#166534"/.test(svg))err('ps: expected green border');
    // Denmark's real plates have a red frame: allow exactly that outline (no fill) and keep rejecting any other red.
    const checked=c.id==='dk'?svg.replace('fill="none" stroke="#dc2626" stroke-width="3"',''):svg;
    for(const g of giveaways(checked,c.id))err(`${c.id}: ${g}`)}
  if(seen.size<20)err(`${c.id}: plates barely vary (${seen.size} distinct in 300)`);
  if(c.id==='dz'&&(!yellow||!white))err(`dz: expected both yellow and white plates (yellow ${yellow}, white ${white})`)}
// Which countries' real plates normally carry a code / flag / crest, so the post-round panel must explain what was left off.
for(const id of ['at','al','am','ad','ar','az','bs','bh','by','be','bz','bj','bo','ba','br','bg','cv','kh','cm','ca','cf','td','cl','co','km','cd','cg','cr','ci','hr','cu','cy','cz','dk','do','ec','eg','sv','sz','et','ee','fj','fi','fr','ga','gm','ge','de','gr','gt','gn','ie','il','it','jm','jo','kz','ke','kw','kg','lv','lb','lr','ly','li','lt','lu','mt','mh','mx','fm','md','mc','mn','me','na','nl','ni','ne','ng','mk','no','om','pk','pw','pa','pg','py','pe','ph','pl','pt','qa','ro','ru','rw','ws','sm','st','sa','sn','rs','sc','sl','sk','si','sb','so','za','ss','es','lk','sd','sr','se','ch','sy','tj','tz','tl','tg','tn','tr','tm','ug','ua','ae','gb','us','uy','uz','vu','va','ve','ye','zm','zw','xk','ps']){const h=generatePlate(id,rng(1)).hidden;if(!h||!/left off|so they wouldn’t give the answer away/i.test(h))err(`${id}: plate needs a \"hidden\" note saying the code/flag/crest was left off on purpose`)}
for(const id of ['bd','bb','bt','bw','bn','bf','bi','cn','dj','dm','gq','er','gh','gd','np','nz','th','to','tt','tv','vn','tw'])if(generatePlate(id,rng(1)).hidden)err(`${id}: real plate has no code/flag/emblem; \"hidden\" note should not be set`);
// Self-test: the giveaway detector must catch each kind of leak (guards against the check silently going blind).
for(const [name,bad] of Object.entries({code:'<text>AL</text>',seal:'<clipPath id="s"></clipPath>',shield:'<path d="M25 106h30v22z"/>',emblemCircle:'<circle r="17" fill="#fff"/>',flagRed:'<rect fill="#c8102e"/>'}))if(!giveaways(bad).length)err(`validator self-test: ${name} was not detected`);
{const fb=decode(generatePlate('zz',rng(1)).src);if(STARS.test(fb)||BLUE.test(fb))err('fallback plate must not carry an EU or blue band')}

// --- guess box: an exact match (name, alias, ISO code) always ranks #1, then starts-with, word match, substring, fuzzy ------------------------
{const top:[string,string][]=[['china','China'],['  CHINA ','China'],['chile','Chile'],['chad','Chad'],['dominica','Dominica'],['dominican','Dominican Republic'],['ivory coast','Côte d\'Ivoire'],['cote d\'ivoire','Côte d\'Ivoire'],['dz','Algeria'],['cn','China'],['cl','Chile'],['td','Chad'],['eg','Egypt'],['fi','Finland'],['us','United States'],['uk','United Kingdom'],['swaziland','Eswatini'],['eq guinea','Equatorial Guinea'],['congo','Republic of the Congo'],['guinea','Guinea'],['gambia','The Gambia'],['the gambia','The Gambia'],['georgia','Georgia'],['germany','Germany'],['deutschland','Germany'],['gn','Guinea'],['gr','Greece'],['fr','France'],['fiji','Fiji'],['finland','Finland'],['ch','Switzerland']];
 for(const [q,want] of top){const got=rankSuggestions(q)[0];if(got!==want)err(`suggestions: "${q}" should rank ${want} first; got ${got}`)}
 const chi=rankSuggestions('chin');if(chi[0]!=='China')err(`suggestions: "chin" should rank China first; got ${chi.join(', ')}`);
 const ci=rankSuggestions('china');if(ci.indexOf('China')!==0||ci.indexOf('Chile')<ci.indexOf('China'))err(`suggestions: "china" must put China above Chile; got ${ci.join(', ')}`);
 // Every playable country, typed by its full name in any letter case, ranks itself first and resolves on Enter without a dropdown click.
 for(const c of COUNTRIES){for(const q of [c.name,c.name.toUpperCase(),'  '+c.name.toLowerCase()+' ',c.id,...c.aliases]){const r=resolveExact(q);if(r!==c.name)err(`resolveExact("${q}") should be ${c.name}; got ${r}`);const g=rankSuggestions(q)[0];if(g!==c.name)err(`suggestions: "${q}" should rank ${c.name} first; got ${g}`)}}
 for(const [k,v] of Object.entries(ALIASES)){if(resolveExact(k)!==v)err(`alias "${k}" should resolve to ${v}; got ${resolveExact(k)}`);if(rankSuggestions(k)[0]!==v)err(`suggestions: alias "${k}" should rank ${v} first; got ${rankSuggestions(k)[0]}`)}
 if(resolveExact('chi')!==null)err('resolveExact("chi") must be null (a prefix is not an exact match)')
 // Requested regression cases (exact and alias hits rank first AND resolve; "dr" and "congo" are prefixes, so they rank but do not resolve).
 for(const [q,want] of [['cote divoire',"Côte d'Ivoire"],['cote d ivoire',"Côte d'Ivoire"],["Côte d’Ivoire","Côte d'Ivoire"],['ivory coast',"Côte d'Ivoire"],['republic of the congo','Republic of the Congo'],['democratic republic of the congo','Democratic Republic of the Congo'],['democratic-republic-of-the-congo','Democratic Republic of the Congo'],['dr. congo','Democratic Republic of the Congo'],['uk','United Kingdom'],['uae','United Arab Emirates'],['eswatini','Eswatini'],['swaziland','Eswatini'],['antigua & barbuda','Antigua and Barbuda'],['gbr','United Kingdom'],['are','United Arab Emirates'],['swz','Eswatini'],['civ',"Côte d'Ivoire"],['egy','Egypt'],['FIN','Finland'],['gmb','The Gambia'],['gin','Guinea'],['deu','Germany'],['geo','Georgia'],['grc','Greece'],['grd','Grenada'],['gtm','Guatemala'],['fra','France'],['gab','Gabon'],['gha','Ghana']] as [string,string][]){
  if(resolveExact(q)!==want)err(`resolveExact("${q}") should be ${want}; got ${resolveExact(q)}`);if(rankSuggestions(q)[0]!==want)err(`suggestions: "${q}" should rank ${want} first; got ${rankSuggestions(q)[0]}`)}
 for(const [q,want] of [['dr','Democratic Republic of the Congo'],['congo','Republic of the Congo']] as [string,string][]){if(rankSuggestions(q)[0]!==want)err(`suggestions: "${q}" should rank ${want} first; got ${rankSuggestions(q)[0]}`);if(resolveExact(q)!==null)err(`"${q}" is a prefix, not an exact match`)}
 // Hyphen / spacing / case / accent variants of every name resolve and rank first; every prefix of 3+ letters keeps its country in the full (unsliced) ranking.
 for(const n of GUESS_NAMES){for(const q of [n.replace(/ /g,'-'),'  '+n.replace(/ /g,'   ').toUpperCase()+' ',n.replace(/ /g,'')]){if(resolveExact(q)!==n)err(`resolveExact("${q}") should be ${n}; got ${resolveExact(q)}`);if(rankSuggestions(q)[0]!==n)err(`suggestions: "${q}" should rank ${n} first; got ${rankSuggestions(q)[0]}`)}
  for(let k=3;k<n.length;k++){const p=n.slice(0,k);if(norm(p).length>=3&&!rankSuggestions(p,500).includes(n))err(`prefix "${p}" lost ${n}`)}}
 // Alpha-3 codes: every playable country answers to its own.
 for(const [id,a3] of [['ae','ARE'],['gb','GBR'],['us','USA'],['uy','URY'],['uz','UZB'],['vu','VUT'],['va','VAT'],['ve','VEN'],['vn','VNM'],['ye','YEM'],['zm','ZMB'],['zw','ZWE'],['xk','XKX'],['ps','PSE'],['tw','TWN'],['tl','TLS'],['tg','TGO'],['to','TON'],['tt','TTO'],['tn','TUN'],['tr','TUR'],['tm','TKM'],['tv','TUV'],['ug','UGA'],['ua','UKR'],['es','ESP'],['lk','LKA'],['sd','SDN'],['sr','SUR'],['se','SWE'],['ch','CHE'],['sy','SYR'],['tj','TJK'],['tz','TZA'],['th','THA'],['rs','SRB'],['sc','SYC'],['sl','SLE'],['sg','SGP'],['sk','SVK'],['si','SVN'],['sb','SLB'],['so','SOM'],['za','ZAF'],['ss','SSD'],['ec','ECU'],['eg','EGY'],['sv','SLV'],['gq','GNQ'],['sz','SWZ'],['ci','CIV'],['cd','COD'],['cg','COG'],['ba','BIH'],['hr','HRV']])if(resolveExact(a3)!==COUNTRIES.find(c=>c.id===id)?.name)err(`alpha-3 ${a3} should resolve to ${id}`);
 // Enter picks: exact match -> arrowed row for THIS query -> top suggestion. A selection made for an earlier query is ignored.
 {const L=['A','B','C'];
  if(pickSubmission('china',['Chile','China'],{index:0,query:'china'})!=='China')err('pickSubmission: exact match must beat an arrowed row');
  if(pickSubmission('chi',L,{index:2,query:'chi'})!=='C')err('pickSubmission: a row arrowed to for this query must be used');
  if(pickSubmission('chin',L,{index:2,query:'chi'})!=='A')err('pickSubmission: a stale selection (query changed) must be ignored');
  if(pickSubmission('chi',L,{index:7,query:'chi'})!=='A'||pickSubmission('chi',L,{index:-1,query:'chi'})!=='A')err('pickSubmission: an out-of-range selection must fall back to the top suggestion');
  if(pickSubmission('chi',L,null)!=='A'||pickSubmission('zzzz',[],null)!==null)err('pickSubmission: top suggestion fallback / null when nothing matches')}
}

// Arrow keys (shared GuessInput): wrap both ways; a selection made for another query counts as none yet.
{const ok=moveNav(null,'a',3,1)===0&&moveNav({index:0,query:'a'},'a',3,1)===1&&moveNav({index:2,query:'a'},'a',3,1)===0&&moveNav(null,'a',3,-1)===2&&moveNav({index:0,query:'a'},'a',3,-1)===2&&moveNav({index:2,query:'a'},'a',3,-1)===1&&moveNav({index:2,query:'old'},'a',3,1)===0;if(!ok)err('moveNav: arrow-key wrapping / stale-query rule is wrong')}
const lines=COUNTRIES.flatMap(c=>c.wildcardClues.flatMap(t=>[t.tier1,t.tier2,t.tier3])).length;
console.log(`Outlines: ${COUNTRIES.length}/${COUNTRIES.length} checked (${COUNTRIES.filter(c=>outlineSource(c.num)==='10m').map(c=>c.id).join(',')} from 10m; ${geoBoundariesIds.join(',')} from geoBoundaries; US 50m inset; others 50m) (smallest extent ${smallest.toFixed(0)}px of ${BOX}px). Plates: ${plates} generated across ${COUNTRIES.length} countries.`);
console.log(`${COUNTRIES.length} countries, ${errors.length} errors, ${COUNTRIES.reduce((n,c)=>n+c.wildcardClues.length,0)} variants, ${lines} clue lines; ${GUESS_NAMES.length} guess names, ${Object.keys(ALIASES).length} aliases`);
if(warnings.length){console.log('\nPossible capital / language / self-reference hits (review):');warnings.forEach(w=>console.log(' ⚠',w))}
if(errors.length){console.log('\nErrors:');errors.forEach(e=>console.log(' ✗',e));process.exit(1)}
console.log(warnings.length?'\nStructure OK; review the warnings above.':'\nAll checks passed.');
