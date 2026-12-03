/* © 2026 Shirah M. Brown. All rights reserved. Philadelphia Ward Maps. PWM-SMB-26-AB02DD */
(function(){
const TILE='https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', ATTR='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Boundaries: City of Philadelphia';
const NAVY='#17324d', GOLD='#f2b84b';
const pad=n=>String(n).padStart(2,'0');
function base(){const m=L.map('map',{scrollWheelZoom:false}).setView([39.99,-75.13],11);L.tileLayer(TILE,{maxZoom:18,attribution:ATTR}).addTo(m);return m}
const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(u);return r.json()});
function wardsLayer(m,onclick){return get('/data/wards.json').then(g=>{const l=L.geoJSON(g,{style:{color:NAVY,weight:1.5,fillColor:NAVY,fillOpacity:.08},onEachFeature:(f,ly)=>{ly.bindTooltip('Ward '+f.properties.w,{sticky:true});ly.on('mouseover',()=>ly.setStyle({fillOpacity:.25}));ly.on('mouseout',()=>ly.setStyle({fillOpacity:.08}));ly.on('click',()=>onclick(f.properties.w))}}).addTo(m);m.fitBounds(l.getBounds());return l})}
function inRing(p,r){let x=p[0],y=p[1],ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1];if(((yi>y)!=(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))ins=!ins}return ins}
function inPoly(p,c){if(!inRing(p,c[0]))return false;for(let k=1;k<c.length;k++)if(inRing(p,c[k]))return false;return true}
function contains(g,p){return g.type==='Polygon'?inPoly(p,g.coordinates):g.coordinates.some(c=>inPoly(p,c))}
let DIVS=null;
function findDivision(lat,lng){return (DIVS||(DIVS=get('/data/divisions.json'))).then(g=>g.features.find(f=>contains(f.geometry,[lng,lat])))}
function show(res,html){res.innerHTML=html;res.hidden=false}
function home(){
  const m=base(),res=document.getElementById('result');let pin=null,hl=null;
  wardsLayer(m,()=>{});
  function at(lat,lng,label){
    if(pin)m.removeLayer(pin);pin=L.circleMarker([lat,lng],{radius:8,color:'#fff',weight:2,fillColor:'#c0392b',fillOpacity:1}).addTo(m);
    findDivision(lat,lng).then(f=>{
      if(hl){m.removeLayer(hl);hl=null}
      if(!f){show(res,'<h2>Outside Philadelphia</h2><p>That spot isn\'t inside a Philadelphia division. Check the address and try again.</p>');return}
      const w=f.properties.w,d=f.properties.d;hl=L.geoJSON(f,{style:{color:'#c98a12',weight:3,fillColor:GOLD,fillOpacity:.35}}).addTo(m);m.fitBounds(hl.getBounds(),{maxZoom:16});
      show(res,'<p class="eyebrow" style="color:#c98a12">'+(label||'Your location')+'</p><h2>Ward '+w+', Division '+d+'</h2><p>Your division code is <b>'+pad(w)+'-'+pad(d)+'</b>.</p><div class="links"><a href="/wards/'+w+'/#d'+pad(d)+'">See Ward '+w+' →</a><a href="https://vote.phila.gov/voting/voting-at-the-polls/">Polling places</a><a href="https://phillycommitteeperson.com/">Represent this division</a></div><p class="note" style="color:#566476">Map boundaries are simplified. Confirm with the City before Election Day.</p>');
    }).catch(()=>show(res,'<p>Something went wrong loading the map data. Please try again.</p>'));
  }
  document.getElementById('search').addEventListener('submit',e=>{e.preventDefault();const q=document.getElementById('q').value.trim();if(!q)return;
    show(res,'<p>Looking up that address…</p>');
    fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=us&bounded=1&viewbox=-75.2803,40.1379,-74.9558,39.8670&q='+encodeURIComponent(q+', Philadelphia, PA'))
      .then(r=>r.json()).then(a=>{if(!a.length){show(res,'<h2>Address not found</h2><p>Try adding the street type (St, Ave) or a nearby cross street, or tap the map.</p>');return}at(+a[0].lat,+a[0].lon,q)})
      .catch(()=>show(res,'<p>Address search is unavailable right now. Tap the map or use your location instead.</p>'))});
  document.getElementById('locate').addEventListener('click',()=>{if(!navigator.geolocation){show(res,'<p>Your browser can\'t share a location. Search an address instead.</p>');return}
    show(res,'<p>Finding your location…</p>');navigator.geolocation.getCurrentPosition(p=>at(p.coords.latitude,p.coords.longitude,'Your location'),()=>show(res,'<p>Location was not shared. Search an address instead.</p>'),{enableHighAccuracy:true,timeout:10000})});
  m.on('click',e=>at(e.latlng.lat,e.latlng.lng,'Spot you tapped'));
}
function allWards(){const m=base();wardsLayer(m,w=>location.href='/wards/'+w+'/').then(l=>l.eachLayer(ly=>ly.bindTooltip(String(ly.feature.properties.w),{permanent:true,direction:'center',className:'div-label'})))}
function ward(w){
  const m=base();const items={};let on=null;
  function pick(d,fly){const it=items[d];if(!it)return;if(on){on.layer.setStyle({fillOpacity:.12,color:NAVY,weight:1});on.li&&on.li.classList.remove('on')}
    it.layer.setStyle({fillOpacity:.45,color:'#c98a12',weight:3});it.layer.bringToFront();it.li&&it.li.classList.add('on');on=it;if(fly)m.fitBounds(it.layer.getBounds(),{maxZoom:17})}
  get('/data/wards/'+pad(w)+'.json').then(g=>{
    const l=L.geoJSON(g,{style:{color:NAVY,weight:1,fillColor:GOLD,fillOpacity:.12},onEachFeature:(f,ly)=>{const d=f.properties.d;items[d]={layer:ly,li:document.getElementById('d'+pad(d))};
      ly.bindTooltip(String(d),{permanent:true,direction:'center',className:'div-label'});ly.on('click',()=>{pick(d,false);items[d].li&&items[d].li.scrollIntoView({block:'nearest',behavior:'smooth'})})}}).addTo(m);
    m.fitBounds(l.getBounds());
    document.querySelectorAll('.div-list li').forEach(li=>li.addEventListener('click',()=>{pick(parseInt(li.id.slice(1),10),true);document.getElementById('map').scrollIntoView({behavior:'smooth',block:'center'})}));
    const h=location.hash.match(/^#d(\d+)/);if(h)pick(parseInt(h[1],10),true);
  });
}
window.WM={home,allWards,ward};
})();
