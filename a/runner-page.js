/* Shared by every /a/<runner> page. Per page values ride on this script tag. */
var PAGE=(function(d){return {p:d.p,n:d.n};}(document.currentScript.dataset));
(function(){var b=document.getElementById('shr');if(!b)return;
b.addEventListener('click',function(){var u=b.getAttribute('data-u');
(navigator.clipboard?navigator.clipboard.writeText(u):Promise.reject())
.then(function(){b.textContent='Copied';}).catch(function(){b.textContent=u;});});}());
/* urt-inthenews: one small file, fetched client-side. News moves hourly and there are 40,244
   of these pages; rebuilding all of them to add a headline would be absurd, and this keeps a
   static page current between builds. */
(function(){
  var mount=document.getElementById('urt-inthenews');
  if(!mount) return;
  var me=PAGE.p;
  fetch('/athlete_news.json?t='+Date.now(),{cache:'no-store'})
    .then(function(r){ return r.ok?r.json():null; })
    .then(function(d){
      var rows=d&&d.athletes&&d.athletes[me];
      if(!rows||!rows.length) return;
      function esc(t){ return String(t==null?'':t).replace(/[&<>"']/g,function(c){
        return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
      function ago(ts){ if(!ts) return '';
        var s=Math.max(0,Date.now()/1000-ts);
        if(s<3600) return Math.max(1,Math.floor(s/60))+'m ago';
        if(s<86400) return Math.floor(s/3600)+'h ago';
        return Math.floor(s/86400)+'d ago'; }
      mount.innerHTML=rows.slice(0,2).map(function(n){
        return '<a class="inews" href="'+esc(n.link)+'" target="_blank" rel="noopener nofollow">'
          +(n.image?'<img src="'+esc(n.image)+'" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">':'')
          +'<span><i>'+esc(n.source)+(n.ts?' &middot; '+esc(ago(n.ts)):'')+'</i>'
          +'<b>'+esc(n.title)+'</b></span></a>';
      }).join('');
      mount.hidden=false;
    }).catch(function(){});
}());
/* Follow this runner. Client-side because these pages are static and there are 40,244. */
window.addEventListener('load',function(){
  if(!window.URTFollow) return;
  var m=document.getElementById('urt-follow-mount');
  if(!m) return;
  m.appendChild(URTFollow.button('athletes',PAGE.p,{name:PAGE.n},{label:'Follow'}));
});
