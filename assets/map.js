/* © 2026 Shirah M. Brown. All rights reserved. Philadelphia Ward Maps. PWM-SMB-26-AB02DD */
(function(){
const TILE='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', ATTR='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Boundaries, addresses &amp; polling places: City of Philadelphia';
const NAVY='#17324d', GOLD='#f2b84b', RED='#c8102e';
const AIS='https://api.phila.gov/ais/v1/search/';
const POLLS='https://services.arcgis.com/fLeGjb7u4uXqeF9q/arcgis/rest/services/POLLING_PLACES/FeatureServer/0/query';
const NOMINATIM='https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&bounded=1&viewbox=-75.2803,40.1379,-74.9558,39.8670&q=';
const pad=n=>String(n).padStart(2,'0');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const title=s=>String(s||'').toLowerCase().replace(/\b([a-z])/g,c=>c.toUpperCase()).replace(/\b(\d+)(St|Nd|Rd|Th)\b/g,(m,n,x)=>n+x.toLowerCase());
const place=s=>title(s).replace(/\bY\s?M\s?C\s?A\b/g,'YMCA').replace(/\bY\s?W\s?C\s?A\b/g,'YWCA').replace(/\bPha\b/g,'PHA').replace(/\s*@\s*/g,' at ').replace(/\[/g,'(').replace(/\]/g,')').replace(/\s{2,}/g,' ').trim();
function base(){const m=L.map('map',{scrollWheelZoom:false}).setView([39.99,-75.13],11);L.tileLayer(TILE,{maxZoom:18,attribution:ATTR}).addTo(m);return m}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()});
function wardsLayer(m,onclick){return get('/data/wards.json').then(g=>{const l=L.geoJSON(g,{style:{color:NAVY,weight:1.5,fillColor:NAVY,fillOpacity:.08},onEachFeature:(f,ly)=>{ly.bindTooltip('Ward '+f.properties.w,{sticky:true});ly.on('mouseover',()=>ly.setStyle({fillOpacity:.25}));ly.on('mouseout',()=>ly.setStyle({fillOpacity:.08}));ly.on('click',()=>onclick(f.properties.w))}}).addTo(m);m.fitBounds(l.getBounds());return l})}
function inRing(p,r){let x=p[0],y=p[1],ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>y)!=(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins}
function inPoly(p,c){if(!inRing(p,c[0]))return false;for(let k=1;k<c.length;k++)if(inRing(p,c[k]))return false;return true}
function contains(g,p){return g.type==='Polygon'?inPoly(p,g.coordinates):g.coordinates.some(c=>inPoly(p,c))}
let DIVS=null;const divs=()=>DIVS||(DIVS=get('/data/divisions.json'));
function findDivision(lat,lng){return divs().then(g=>g.features.find(f=>contains(f.geometry,[lng,lat])))}
function divisionFeature(w,d){return divs().then(g=>g.features.find(f=>f.properties.w===w&&f.properties.d===d))}

/* ---------- Friendlier search: tidy what people type ---------- */
function clean(q){
  let s=' '+String(q).replace(/\s+/g,' ').trim()+' ';
  s=s.replace(/^\s*(?:hi|hey|hello|please)[,!. ]+/i,' ');
  s=s.replace(/^\s*(?:what|which|where)(?:'s| is| are)?\s+(?:my |the )?(?:ward|division|polling place|district)s?(?:\s+and\s+(?:ward|division|polling place|district)s?)?\s+(?:for|at|of|near)\s+/i,' ');
  s=s.replace(/^\s*(?:(?:my|our)\s+(?:home\s+|house\s+|street\s+)?address\s+is|i\s+live\s+(?:at|on|near|by)|we\s+live\s+(?:at|on|near|by)|i'?m\s+(?:at|on|near)|live\s+(?:at|on)|near|around|close\s+to|by|at)\s+/i,' ');
  s=s.replace(/^\s*(?:the\s+)?corner\s+of\s+/i,' ');
  s=s.replace(/\s*(?:&|\+|\/|@)\s*/g,' and ').replace(/\s+at\s+(?=[a-z])/i,' and ');
  s=s.replace(/(?:,\s*|\s+)(?:philadelphia|philly|phila)\.?(?:,?\s*(?:pa|penna|pennsylvania)\.?)?(?:\s*\d{5}(?:-\d{4})?)?\s*$/i,'');
  s=s.replace(/,?\s*(?:pa|pennsylvania)\.?\s*\d{5}(?:-\d{4})?\s*$/i,'').replace(/,?\s+\d{5}(?:-\d{4})?\s*$/,'');
  s=s.replace(/[?!.,;]+\s*$/,'').replace(/^\s*,|,\s*$/g,'');
  return s.trim();
}
const ais=q=>fetch(AIS+encodeURIComponent(q)).then(r=>r.json()).catch(()=>({}));
const aisAt=(lat,lng)=>ais(lng.toFixed(6)+','+lat.toFixed(6)).then(d=>(d.features||[])[0]||null);
function wdFrom(p){const pd=p&&p.political_division;if(!pd||pd.length<4)return null;return{w:parseInt(pd.slice(0,2),10),d:parseInt(pd.slice(2),10)}}

/* ---------- Polling places ---------- */
const ACCESS={F:'Fully accessible building',B:'Substantially accessible building',A:'Accessible through an alternate entrance',R:'Accessible with a ramp',M:'Building accessibility modified',N:'Building not accessible'};
const PARK={H:'Accessible parking',L:'Loading zone',G:'General parking',N:'No parking'};
function polls(where){return get(POLLS+'?where='+encodeURIComponent(where)+'&outFields=ward,division,precinct,placename,street_address,zip_code,accessibility_code,parking_code&outSR=4326&f=json').then(d=>(d.features||[]).map(f=>Object.assign({},f.attributes,{lat:f.geometry&&f.geometry.y,lng:f.geometry&&f.geometry.x})))}
const dirUrl=p=>'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(p.street_address+', Philadelphia, PA '+(p.zip_code||''));
function pollIcon(){return L.divIcon({className:'poll-pin',html:'<span aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 12 2 2 4-4"/><path d="M5 7c0-1.1.9-2 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/></svg></span>',iconSize:[30,30],iconAnchor:[15,15],popupAnchor:[0,-14]})}
function pollHtml(p){return '<b>'+esc(place(p.placename))+'</b><br>'+esc(title(p.street_address))+'<br><span class="pp-meta">'+esc(ACCESS[p.accessibility_code]||'Accessibility not listed')+' · '+esc(PARK[p.parking_code]||'Parking not listed')+'</span>'}

/* ---------- Who represents me ---------- */
/* Officeholder pages, checked Dec 10 2026 against phlcouncil.com, palegis.us (2027-28 session) and house.gov */
const COUNCIL={1:['Mark Squilla','marksquilla'],2:['Kenyatta Johnson (Council President)','kenyattajohnson'],3:['Jamie Gauthier','jamiegauthier'],4:['Curtis Jones, Jr.','curtisjonesjr'],5:['Jeffery Young, Jr.','jefferyyoungjr'],6:['Michael Driscoll','michaeldriscoll'],7:['Quetcy Lozada','quetcylozada'],8:['Cindy Bass','cindybass'],9:['Anthony Phillips','anthonyphillips'],10:['Brian J. O’Neill','brianoneill']};
const AT_LARGE=[['Katherine Gilmore Richardson','katherinegilmorerichardson'],['Isaiah Thomas','isaiahthomas'],['Jim Harrity','jimharrity'],['Nina Ahmad','ninaahmad'],['Rue Landau','ruelandau'],['Kendra Brooks','kendrabrooks'],['Nicolas O’Rourke','nicolasorourke']];
const PA_HOUSE={10:'1919/rep-a-brown',170:'1732/rep-white',172:'2035/rep-dougherty',173:'1978/rep-gallagher',174:'1615/rep-neilson',175:'1857/rep-isaacson',177:'1858/rep-hohenstein',179:'1685/rep-dawkins',180:'1980/rep-giral',181:'1860/rep-kenyatta',182:'1981/rep-waxman',184:'1861/rep-fiedler',185:'1917/rep-young',186:'1633/rep-j-harris',188:'1918/rep-krajewski',190:'1874/rep-green',191:'1734/rep-mcclinton',192:'1759/rep-cephas',194:'1983/rep-khan',195:'2073/rep-s-mcneil',197:'1863/rep-burgos',198:'1920/rep-parker',200:'2088/rep-johnson',201:'2019/rep-carroll',202:'1761/rep-solomon',203:'1984/rep-bellmon'};
const PA_SENATE={1:'1921/sen-saval',2:'277/sen-tartaglione',3:'1767/sen-street',4:'1689/sen-haywood',5:'2036/sen-picozzi',7:'152/sen-hughes',8:'153/sen-a-williams'};
const HOUSE_FINDER='https://www.house.gov/representatives/find-your-representative';
function usHouse(n){if(n==2)return 'https://boyle.house.gov/';if(n==5)return 'https://scanlon.house.gov/';if(n==3)return Date.now()<Date.UTC(2027,0,3,17)?'https://evans.house.gov/':HOUSE_FINDER;return HOUSE_FINDER}
const LEGIS='https://www.palegis.us/';
const SPLIT_DEM={39:1,40:1,66:1};
function partyLinks(w){
  const dem=SPLIT_DEM[w]?['a','b'].map(x=>'<a href="https://phldems.org/ward/ward-'+pad(w)+x+'/">Democratic, '+w+x.toUpperCase()+'</a>').join(' · '):'<a href="https://phldems.org/ward/ward-'+pad(w)+'/">Democratic</a>';
  return dem+' · <a href="https://ward'+w+'.phillygop.org/">Republican</a>';
}
const HELP={
  wd:'Philadelphia has 66 wards, each split into divisions of a few blocks. Your division sets your polling place.',
  cp:'Neighborhood volunteers elected in each party’s primary every four years, two per party in every division. They help neighbors vote and choose their party’s ward leader.',
  wl:'Each party’s committeepeople in the ward elect a ward leader, who runs that party’s organization in the ward. Democrats split Wards 39, 40 and 66 into A and B.',
  cd:'City Council has 17 members. Ten each represent one district, like yours.',
  al:'“At-large” means elected by the whole city instead of one district. All seven represent you. No party may hold more than five of these seats.',
  sh:'Pennsylvania’s House of Representatives in Harrisburg writes state laws. Members serve two-year terms.',
  ss:'Pennsylvania’s Senate in Harrisburg also writes state laws. Senators serve four-year terms.',
  us:'Your member of Congress in Washington. Members serve two-year terms. Your two U.S. Senators represent all of Pennsylvania.'
};
function repsHtml(p,w,d){
  const cd=p&&p.council_district_2024,sh=p&&p.state_house_rep_2022,ss=p&&p.state_senate_2022,us=p&&p.us_congressional_2022;
  const row=(k,lbl,val)=>'<li><span class="rep-l">'+lbl+'<button type="button" class="hlp" aria-expanded="false" aria-label="What does '+lbl.replace(/<[^>]+>/g,'').replace(/&amp;/g,'and')+' mean?">?</button></span><span class="rep-v">'+val+'</span><span class="rep-h" hidden>'+HELP[k]+'</span></li>';
  const a=(u,t)=>' <a href="'+u+'">'+t+'</a>';
  const c=COUNCIL[cd],h=PA_HOUSE[+sh],s=PA_SENATE[+ss];
  let o='<ul class="reps">';
  o+=row('wd','Ward &amp; division','Ward '+w+', Division '+d+a('/wards/'+w+'/#d'+pad(d),'Ward page'));
  o+=row('cp','Committeepeople','Two per party in your division'+a('https://seventy.org/philadelphia-ward-leaders-committeepeople','Who holds them'));
  o+=row('wl','Ward leaders','Each party’s Ward '+w+' page: '+partyLinks(w));
  if(cd)o+=row('cd','City Council','District '+esc(cd)+(c?': '+esc(c[0])+a('https://phlcouncil.com/'+c[1]+'/','Their page'):a('https://phlcouncil.com/','Council')));
  o+=row('al','At-large Council','Seven members: '+AT_LARGE.map(x=>'<a href="https://phlcouncil.com/'+x[1]+'/">'+esc(x[0])+'</a>').join(', '));
  if(sh)o+=row('sh','PA House','District '+esc(sh)+a(h?LEGIS+'house/members/bio/'+h:LEGIS+'house/members',h?'Your rep’s page':'All members'));
  if(ss)o+=row('ss','PA Senate','District '+esc(ss)+a(s?LEGIS+'senate/members/bio/'+s:LEGIS+'senate/members',s?'Your senator’s page':'All senators'));
  if(us){const u=usHouse(+us);o+=row('us','U.S. House','Pennsylvania’s '+ordinal(+us)+' District'+a(u,u===HOUSE_FINDER?'Find your rep':'Your rep’s page'))}
  return o+'</ul><p class="glo-link"><a href="#glossary">What do these terms mean?</a></p>';
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('.hlp');if(!b)return;const h=b.closest('li').querySelector('.rep-h');const open=h.hidden;h.hidden=!open;b.setAttribute('aria-expanded',String(open));b.classList.toggle('on',open)});
function ordinal(n){const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0])}
function show(res,html){res.innerHTML=html;res.hidden=false}

function home(){
  const m=base(),res=document.getElementById('result'),input=document.getElementById('q');let pin=null,hl=null,pp=null,seq=0;
  wardsLayer(m,()=>{});
  function clear(){[pin,hl,pp].forEach(l=>l&&m.removeLayer(l));pin=hl=pp=null}
  // lat/lng: point to show; label: what we tell them; props: AIS properties if we already have them; wd: authoritative ward/division
  function render(lat,lng,label,props,wd,nearest){
    const my=++seq;clear();
    pin=L.circleMarker([lat,lng],{radius:8,color:'#fff',weight:2,fillColor:RED,fillOpacity:1}).addTo(m);
    const divP=wd?divisionFeature(wd.w,wd.d).then(f=>f||findDivision(lat,lng)):findDivision(lat,lng);
    const propP=props?Promise.resolve(props):aisAt(lat,lng).then(f=>{if(f){nearest=nearest||f.properties.street_address;return f.properties}return null});
    Promise.all([divP,propP]).then(([f,p])=>{
      if(my!==seq)return;
      if(!f){show(res,'<h2>Outside Philadelphia</h2><p>That spot isn\'t inside a Philadelphia division. Check the address and try again.</p>');return}
      const w=f.properties.w,d=f.properties.d,code=pad(w)+pad(d);
      hl=L.geoJSON(f,{style:{color:'#c98a12',weight:3,fillColor:GOLD,fillOpacity:.35}}).addTo(m);
      show(res,'<p class="eyebrow" style="color:#c98a12">'+esc(label||'Your location')+'</p><h2>Ward '+w+', Division '+d+'</h2><p>Your division code is <b>'+pad(w)+'-'+pad(d)+'</b>.'+(nearest&&!props?' <span class="muted">Nearest address: '+esc(title(nearest))+'. Cross streets and landmarks can sit on a boundary, so use a house number for an exact answer.</span>':'')+'</p>'
        +'<div class="r-grid"><section class="r-box"><h3>Your polling place</h3><div id="pp-body"><p class="muted">Looking it up…</p></div></section>'
        +'<section class="r-box"><h3>Who represents you</h3>'+repsHtml(p,w,d)+'</section></div>'
        +'<div class="links"><a href="/wards/'+w+'/#d'+pad(d)+'">See Ward '+w+' →</a><a href="https://phillycommitteeperson.com/">Represent this division</a></div>'
        +'<p class="note" style="color:#566476">Polling places and districts come from the City of Philadelphia and can change. Confirm with <a href="https://vote.phila.gov/voting/voting-at-the-polls/">vote.phila.gov</a> before Election Day.</p>');
      const b=L.featureGroup([hl]);
      polls("precinct='"+code+"'").then(list=>{
        if(my!==seq)return;const el=document.getElementById('pp-body');const x=list[0];
        if(!x){el.innerHTML='<p>Not listed right now. <a href="https://www.pavoterservices.pa.gov/Pages/PollingPlaceInfo.aspx">Look it up with the state</a>.</p>';m.fitBounds(b.getBounds(),{maxZoom:16});return}
        el.innerHTML='<p class="pp-name">'+esc(place(x.placename))+'</p><p>'+esc(title(x.street_address))+', '+esc(x.zip_code||'')+'</p><p class="pp-meta">'+esc(ACCESS[x.accessibility_code]||'Accessibility not listed')+'<br>'+esc(PARK[x.parking_code]||'Parking not listed')+'</p><p><a href="'+dirUrl(x)+'">Directions</a></p>';
        if(x.lat&&x.lng){pp=L.marker([x.lat,x.lng],{icon:pollIcon(),title:'Polling place'}).bindPopup(pollHtml(x)).addTo(m);b.addLayer(pp)}
        b.addLayer(pin);m.fitBounds(b.getBounds(),{maxZoom:16,padding:[30,30]});
      }).catch(()=>{const el=document.getElementById('pp-body');if(el)el.innerHTML='<p>Couldn\'t load it. <a href="https://www.pavoterservices.pa.gov/Pages/PollingPlaceInfo.aspx">Look it up with the state</a>.</p>';m.fitBounds(b.getBounds(),{maxZoom:16})});
    }).catch(()=>show(res,'<p>Something went wrong loading the map data. Please try again.</p>'));
  }
  function choose(feats,q){
    const seen={},opts=[];feats.forEach(f=>{const k=f.properties.political_division+'|'+String(f.properties.street_address||'').replace(/\s+[A-Z0-9]{1,4}$/,'');if(!seen[k]){seen[k]=1;opts.push(f)}});
    const byDiv={};opts.forEach(f=>byDiv[f.properties.political_division]=1);
    if(Object.keys(byDiv).length<=1)return pick(feats[0]);
    show(res,'<h2>Which one did you mean?</h2><p>A few places match “'+esc(q)+'”.</p><div class="chips">'+opts.slice(0,6).map((f,i)=>'<button type="button" class="chip" data-i="'+i+'">'+esc(title(f.properties.street_address))+'</button>').join('')+'</div>');
    res.querySelectorAll('.chip').forEach(b=>b.addEventListener('click',()=>pick(opts[+b.dataset.i],title(opts[+b.dataset.i].properties.street_address))));
  }
  function pick(f,label){
    const p=f.properties,[lng,lat]=f.geometry.coordinates;
    if(p.political_division)render(lat,lng,label||title(p.street_address),p,wdFrom(p));
    else render(lat,lng,label,null,null); // intersections: districts come from the nearest address
  }
  function landmark(q,orig){
    return fetch(NOMINATIM+encodeURIComponent(q+', Philadelphia, PA')).then(r=>r.json()).then(a=>{
      if(!a.length){notFound(orig);return}
      const name=(a[0].display_name||'').split(',')[0];render(+a[0].lat,+a[0].lon,name&&name.toLowerCase()!==q.toLowerCase()?name+' ('+orig+')':orig,null,null);
    }).catch(()=>notFound(orig));
  }
  function notFound(q){show(res,'<h2>We couldn’t place “'+esc(q)+'”</h2><p>Try one of these:</p><ul class="tips"><li>A house number and street: <i>1500 Carpenter</i></li><li>Two cross streets: <i>Broad and Spruce</i></li><li>A landmark or park: <i>Rittenhouse Square</i></li></ul><p>Or tap the map, or use your location.</p>')}
  function lookup(raw){
    const q=clean(raw);if(!q)return;
    if(/^\d{5}$/.test(raw.trim())){show(res,'<h2>Add a street</h2><p>A ZIP code covers many divisions. Try a house number and street, two cross streets or a landmark.</p>');return}
    show(res,'<p>Looking that up…</p>');
    ais(q).then(d=>{
      const f=(d.features||[]).filter(x=>x.geometry&&x.geometry.coordinates);
      if(f.length)return d.search_type==='intersection'||!f[0].properties.street_address?pick(f[0],title(q)):choose(f,raw.trim());
      if(/^\d+\s+\S+/.test(q)&&!/\band\b/i.test(q)){ // looks like an address AIS didn't recognize: try without unit/suffix noise
        const q2=q.replace(/\s+(?:apt|apartment|unit|ste|suite|fl|floor|rm|room|#)\s*\S+$/i,'');
        if(q2!==q)return ais(q2).then(d2=>(d2.features||[]).length?choose(d2.features.filter(x=>x.geometry),raw.trim()):landmark(q,raw.trim()));
      }
      return landmark(q,raw.trim());
    }).catch(()=>landmark(q,raw.trim()));
  }
  document.getElementById('search').addEventListener('submit',e=>{e.preventDefault();lookup(input.value)});
  document.getElementById('locate').addEventListener('click',()=>{if(!navigator.geolocation){show(res,'<p>Your browser can\'t share a location. Search an address instead.</p>');return}
    show(res,'<p>Finding your location…</p>');navigator.geolocation.getCurrentPosition(p=>render(p.coords.latitude,p.coords.longitude,'Your location'),()=>show(res,'<p>Location was not shared. Search an address instead.</p>'),{enableHighAccuracy:true,timeout:10000})});
  m.on('click',e=>render(e.latlng.lat,e.latlng.lng,'Spot you tapped'));
  const qs=new URLSearchParams(location.search).get('q');if(qs){input.value=qs;lookup(qs)}
}
function allWards(){const m=base();wardsLayer(m,w=>location.href='/wards/'+w+'/').then(l=>l.eachLayer(ly=>ly.bindTooltip(String(ly.feature.properties.w),{permanent:true,direction:'center',className:'div-label'})))}
function ward(w){
  const m=base();const items={};let on=null;
  function pick(d,fly){const it=items[d];if(!it)return;if(on){on.layer.setStyle({fillOpacity:.12,color:NAVY,weight:1});on.li&&on.li.classList.remove('on')}
    it.layer.setStyle({fillOpacity:.45,color:'#c98a12',weight:3});it.layer.bringToFront();it.li&&it.li.classList.add('on');on=it;if(fly)m.fitBounds(it.layer.getBounds(),{maxZoom:17});if(it.poll)it.poll.openPopup()}
  get('/data/wards/'+pad(w)+'.json').then(g=>{
    const l=L.geoJSON(g,{style:{color:NAVY,weight:1,fillColor:GOLD,fillOpacity:.12},onEachFeature:(f,ly)=>{const d=f.properties.d;items[d]={layer:ly,li:document.getElementById('d'+pad(d))};
      ly.bindTooltip(String(d),{permanent:true,direction:'center',className:'div-label'});ly.on('click',()=>{pick(d,false);items[d].li&&items[d].li.scrollIntoView({block:'nearest',behavior:'smooth'})})}}).addTo(m);
    m.fitBounds(l.getBounds());
    document.querySelectorAll('.div-list li').forEach(li=>li.addEventListener('click',()=>{pick(parseInt(li.id.slice(1),10),true);document.getElementById('map').scrollIntoView({behavior:'smooth',block:'center'})}));
    const h=location.hash.match(/^#d(\d+)/);if(h)pick(parseInt(h[1],10),true);
    // Polling places for every division in the ward
    polls('ward='+(+w)).then(list=>{
      const groups={};list.forEach(p=>{if(!p.lat)return;const k=p.lat.toFixed(5)+','+p.lng.toFixed(5);(groups[k]=groups[k]||{p,ds:[]}).ds.push(p.division)});
      const layer=L.layerGroup().addTo(m);
      Object.values(groups).forEach(g=>{g.ds.sort((a,b)=>a-b);
        const mk=L.marker([g.p.lat,g.p.lng],{icon:pollIcon(),title:'Polling place: '+place(g.p.placename)}).bindPopup(pollHtml(g.p)+'<br><span class="pp-meta">Votes here: '+g.ds.map(d=>w+'-'+pad(d)).join(', ')+'</span><br><a href="'+dirUrl(g.p)+'">Directions</a>').addTo(layer);
        g.ds.forEach(d=>{if(items[d])items[d].poll=mk;const li=document.getElementById('d'+pad(d));if(li){const s=li.querySelector('span');if(s)s.innerHTML='Votes at '+esc(place(g.p.placename))}})});
      L.control.layers(null,{'Polling places':layer},{collapsed:false,position:'topright'}).addTo(m);
    }).catch(()=>{});
  });
}
window.WM={home,allWards,ward,clean,partyLinks};
})();
