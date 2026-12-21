/* Stash Ember • optional scene search. No third-party dependencies. */
(() => {
  function mount() {
    const nav = document.querySelector('.top-nav');
    if (!nav || nav.querySelector('.ember-search')) return;
    const form = document.createElement('form');
    form.className = 'ember-search';
    form.role = 'search';
    form.action = '/scenes';
    const input = document.createElement('input');
    input.type = 'search';
    input.name = 'q'; if (location.pathname==='/scenes') input.value=new URLSearchParams(location.search).get('q') || '';
    input.placeholder = (nav.querySelector('.nav-link span')?.textContent === 'Scènes' ? 'fr' : navigator.language).startsWith('fr')
      ? 'Rechercher des vidéos' : 'Search videos';
    input.setAttribute('aria-label', input.placeholder);
    const button = document.createElement('button');
    button.type = 'submit';
    button.setAttribute('aria-label', input.placeholder);
    button.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6"><circle cx="10" cy="10" r="7"/><path d="M15 15L22 22"/></svg>';
    form.append(input, button);
    const phone = button.cloneNode(true);
    phone.className='ember-phone-search';
    phone.type='button';
    phone.setAttribute('aria-expanded','false');
    function openSearch(show) {
      form.classList.toggle('ember-open',show);
      phone.setAttribute('aria-expanded',String(show));
      if(show) input.focus();
    }
    phone.onclick=()=>{
      if(nav.querySelector('.navbar-collapse.show'))nav.querySelector('.nav-menu-toggle')?.click();
      openSearch(!form.classList.contains('ember-open'));
    };
    nav.addEventListener('click',e=>{if(e.target.closest('.nav-menu-toggle'))openSearch(false)});
    nav.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(form.classList.contains('ember-open')){openSearch(false);phone.focus()}
      else if(nav.querySelector('.navbar-collapse.show'))nav.querySelector('.nav-menu-toggle')?.click();
    });
    nav.append(form,phone);

  }
  mount();
  new MutationObserver(mount).observe(document.documentElement, {subtree:true, childList:true});
})();

/* Convert the native studio artwork to a compact, linked name. */
;(() => {
  function label(img) {
    const link = img.closest('.scene-card .studio-overlay a');
    if (!link) return;
    if (img.alt) link.dataset.emberName = img.alt;
    else delete link.dataset.emberName;
  }
  const selector = '.studio-overlay img';
  document.querySelectorAll(selector).forEach(label);
  new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'attributes') label(record.target);
      for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        if (node.matches(selector)) label(node);
        else node.querySelectorAll(selector).forEach(label);
      }
    }
  }).observe(document.documentElement, {subtree:true, childList:true, attributeFilter:['alt']});
})();

/* Detect an existing collapsed library menu without changing its entries. */
;(() => {
  let last;
  const refresh = () => {
    const toggle = document.querySelector('.top-nav .nav-menu-toggle');
    last = toggle;
    document.documentElement.classList.toggle('ember-library-menu',
      !!toggle && innerWidth >= 1200 && getComputedStyle(toggle).display !== 'none');
  };
  new MutationObserver(() => {
    if (!last?.isConnected) refresh();
  }).observe(document.documentElement, {subtree:true, childList:true});
  window.addEventListener('resize', refresh, {passive:true});
  window.addEventListener('load', refresh, {once:true});
  refresh();
})();

/* Display preferences only. Reuse the configuration already cached by Stash. */
;(() => {
  const api = window.PluginApi;
  if (!api?.GQL?.useConfigurationQuery || !api.patch?.before) return;
  const { React } = api;
  function Appearance() {
    const { data } = api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const opts = data?.configuration?.plugins?.['stash-ember'];
    const locale = data?.configuration?.interface?.language;
    React.useEffect(() => {
      const root = document.documentElement;
      for (const [option, cls] of [
        ['compactGrid','ember-dense'],
        ['plainHeaders','ember-plain'],
        ['hideSearch','ember-no-search'],
        ['reduceMotion','ember-still']
      ]) root.classList.toggle(cls, opts?.[option] === true);
      if (locale) root.dataset.emberLocale = locale;
    }, [opts,locale]);
    return null;
  }
  api.patch.before('MainNavBar.MenuItems', props => [{
    ...props, children:React.createElement(React.Fragment,null,props.children,React.createElement(Appearance))
  }]);
})();

/* Read only the active Discovery home selection in this tab. */
;(()=>{
function discoverySelection(scene) {
  try {
    if (!document.querySelector('script[src*="/plugin/discovery/javascript"]')) return [];
    const key='stash-discovery.v1:'+new URL(document.querySelector('base')?.href || location.origin+'/').pathname;
    const saved=JSON.parse(sessionStorage.getItem(key+':home'));
    const index=JSON.parse(localStorage.getItem(key))?.index ?? 0;
    if(saved?.index!==index || !saved.shelves)return [];
    const ids=new Set();
    for(const kind of ['mixed','tags','performers','studios']){
      const rows=saved.shelves[kind]?.ids;
      if(!Array.isArray(rows))continue;
      for(const value of rows.slice(0,20)){
        const n=Number(value);
        if(Number.isSafeInteger(n)&&n>0&&n<=2147483647&&n!==Number(scene.id))ids.add(n);
      }
    }
    return [...ids].slice(0,8);
  } catch {return []}
}
;(() => {
  const api = window.PluginApi;
  if (!api?.GQL?.useFindScenesQuery || !api.patch?.after) return;
  const { React } = api, h = React.createElement;
    function card(s) {
      const seconds = Math.floor(s.files?.[0]?.duration || 0);
      return h('a',{href:'/scenes/'+s.id,key:s.id,'data-ember-scene':s.id},
        h('div',null,h('img',{src:s.paths?.screenshot,alt:'',loading:'lazy'}),
          seconds>0 && h('time',null,Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))),
        h('small',null,[s.studio?.name,s.date].filter(Boolean).join(' · ')),
        h('span',null,s.title || s.files?.[0]?.basename || '#'+s.id));
    }
  function WatchTools({scene,fr}){
    const [expanded,toggle]=React.useState(false);
    const [timeline,scrub]=React.useState(false);
    const [status,message]=React.useState('');
    const [all,showAll]=React.useState(false);
    const tags=scene.tags||[];
    const icon=path=>h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path}));
    const studio=scene.studio;
    const share=async()=>{
      const url=new URL('/scenes/'+scene.id,location.origin).href;
      try{
        if(navigator.share)await navigator.share({title:scene.title,url});
        else {await navigator.clipboard.writeText(url);message(fr?'Lien copié':'Link copied')}
      }catch(e){if(e.name!=='AbortError')window.prompt(fr?'Copier le lien':'Copy link',url)}
    };
    return h(React.Fragment,null,h('div',{className:'ember-watch-actions','data-expanded':expanded,'data-timeline':timeline},
      studio&&h('a',{href:'/studios/'+studio.id},
        studio.image_path&&h('img',{
          key:studio.image_path,src:studio.image_path,alt:'',
          onLoad:({currentTarget:img})=>{
            // Classify the original image, never its constrained layout box.
            const ratio=img.naturalWidth/img.naturalHeight;
            img.dataset.shape=ratio>=0.8&&ratio<=1.25?'round':'rect';
          },
          onError:({currentTarget:img})=>{img.hidden=true}
        }),h('span',null,studio.name),h('b',null,fr?'Voir le studio ›':'Visit studio ›')),
      h('button',{type:'button',onClick:share},icon('M4 13v7h16v-7 M12 15V3 M6 9l6-6 6 6'),status||(fr?'Partager':'Share')),
      h('button',{type:'button',className:'ember-scrub','aria-pressed':timeline,onClick:()=>scrub(!timeline)},icon('M3 12h18 M6 8v8 M12 4v16 M18 9v6'),fr?'Chronologie':'Timeline'),
      h('button',{type:'button','aria-expanded':expanded,onClick:()=>toggle(!expanded)},icon(expanded?'M5 15l7-7 7 7':'M5 9l7 7 7-7'),expanded?(fr?'Réduire':'Less'):(fr?'Détails':'Details'))),
      tags.length>0&&h('div',{className:'ember-category-list'},
        (all?tags:tags.slice(0,5)).map(tag=>h('a',{href:api.utils?.NavUtils?.makeTagScenesUrl?.(tag)||'/tags/'+tag.id,key:tag.id},tag.name)),
        tags.length>5&&h('button',{type:'button','aria-expanded':all,onClick:()=>showAll(!all)},all?(fr?'Moins':'Less'):'+'+(tags.length-5))));
  }

  // Movies Toolkit owns the tab-local queue and handles transport.
  function readMovie(sceneId){
    try{
      if(!document.querySelector('script[src*="/plugin/MoviesToolkit/javascript"]'))return null;
      const raw=sessionStorage.getItem('moviesQueue');
      const q=JSON.parse(raw);
      if(!q||!/^\d+$/.test(q.gid)||!Array.isArray(q.ids)||!q.ids.every(id=>/^\d+$/.test(id)))return null;
      return q.ids.map(String).includes(String(sceneId))?raw:null;
    }catch{return null}
  }
  function useMovie(id){
    const [raw,set]=React.useState(()=>readMovie(id));
    React.useEffect(()=>{
      const sync=()=>set(readMovie(id));
      window.addEventListener('movies:queue-change',sync);
      // Older versions update their status chip instead of sending events.
      const observer=new MutationObserver(records=>{
        if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(n=>n.id==='mv-queue')))sync();
      });
      observer.observe(document.body,{childList:true});
      sync();
      return ()=>{observer.disconnect();window.removeEventListener('movies:queue-change',sync)};
    },[id]);
    return React.useMemo(()=>raw?JSON.parse(raw):null,[raw]);
  }
  async function filmQuery(query,variables,signal){
    const r=await fetch('/graphql',{method:'POST',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables})});
    const result=await r.json();
    if(!r.ok||result.errors)throw Error('Film query');
    return result.data;
  }
  function filmFeatures(g){
    const scenes=g.scenes||[],ids=values=>new Set(values.filter(Boolean).map(x=>x.id));
    return {
      cast:ids(scenes.flatMap(s=>s.performers)),
      tags:ids([...g.tags,...scenes.flatMap(s=>s.tags)]),
      studios:ids([g.studio,...scenes.map(s=>s.studio)])
    };
  }
  const filmFields='id name studio{id} tags{id}';
  const sceneFields='id performers{id} tags{id} studio{id}';
  async function relatedFilms(group,q,signal){
    const ref=filmFeatures(group),excluded=new Set([...q.ids.map(String),...group.scenes.map(s=>s.id)]);
    const clauses=[],vars={},defs=[];
    function add(name,set,byScene=false){
      if(!set.size)return;
      const key='f'+clauses.length;
      const rule={[name]:{modifier:'INCLUDES',value:[...set].slice(0,40)}};
      vars[key]=byScene?{scenes_filter:rule}:rule;
      defs.push('$'+key+':GroupFilterType!');
      clauses.push(key+':findGroups(filter:{per_page:20,sort:"date",direction:DESC},group_filter:$'+key+'){groups{...Film}}');
    }
    add('performers',ref.cast);
    add('studios',ref.studios);
    add('tags',ref.tags);
    add('tags',ref.tags,true);
    if(!clauses.length)return [];
    const result=await filmQuery('query EmberSimilarFilms('+defs.join(',')+'){'+clauses.join(' ')+'} fragment Film on Group{'+filmFields+' front_image_path scene_count scenes{'+sceneFields+'}}',vars,signal);
    const matches=new Map();
    const common=(a,b)=>[...a].filter(id=>b.has(id)).length;
    for(const {groups} of Object.values(result))for(const g of groups){
      if(g.id===String(q.gid)||matches.has(g.id)||!g.scenes.length||g.scenes.some(s=>excluded.has(s.id)))continue;
      const f=filmFeatures(g);
      const score=4*common(f.cast,ref.cast)+2*Number(!!common(f.studios,ref.studios))+
        5*common(f.tags,ref.tags)/Math.max(1,new Set([...f.tags,...ref.tags]).size);
      if(score>0)matches.set(g.id,{...g,score});
    }
    return [...matches.values()].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name)).slice(0,12);
  }
  function MovieShelf({movie:q,scene,fr}){
    const [parts,setParts]=React.useState([]);
    const [films,setFilms]=React.useState([]);
    const [failed,fail]=React.useState(false);
    const [attempt,retry]=React.useReducer(n=>n+1,0);
    const current=React.useRef(null);
    const ids=q.ids.map(String),at=ids.indexOf(String(scene.id));
    const modern=Array.isArray(q.items);
    const command=(action,id)=>window.dispatchEvent(new CustomEvent('movies:queue-command',{detail:{action,id}}));
    React.useEffect(()=>{
      const c=new AbortController();
      fail(false);setParts([]);setFilms([]);
      filmQuery('query EmberMovie($id:ID!){findGroup(id:$id){'+filmFields+' scenes{'+sceneFields+' title files{duration basename} paths{screenshot}}}}',{id:String(q.gid)},c.signal)
        .then(async({findGroup:g})=>{
          if(c.signal.aborted)return;
          if(!g)throw Error('Missing group');
          setParts(g.scenes);
          const items=await relatedFilms(g,q,c.signal);
          if(!c.signal.aborted)setFilms(items);
        }).catch(()=>{if(!c.signal.aborted)fail(true)});
      return ()=>c.abort();
    },[q,attempt]);
    React.useLayoutEffect(()=>{
      const n=current.current;
      if(n)n.parentElement.scrollTop=Math.max(0,n.offsetTop-n.clientHeight);
    },[at,parts]);
    const data=new Map([...(q.items||[]),...parts].map(p=>[String(p.id),p]));
    const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
    return h(React.Fragment,null,h(WatchTools,{scene,fr}),
      h('aside',{className:'ember-rail ember-film','data-ember-movie-queue':'','aria-label':fr?'Liste de lecture du film':'Film playlist'},
        h('header',null,h('a',{href:'/groups/'+q.gid},q.name||(fr?'Film':'Movie')),
          h('small',null,(fr?'Scène ':'Scene ')+(at+1)+' / '+ids.length),
          h('button',{type:'button',onClick:()=>{command('stop');if(!modern)document.querySelector('#mv-queue [data-a="stop"]')?.click()}},fr?'Quitter le film':'Exit movie')),
        h('div',{className:'ember-parts'},ids.map((id,i)=>{
          const part=data.get(id),active=i===at;
          const seconds=part?.files?.[0]?.duration||part?.duration;
          return h('a',{key:id+'-'+i,href:'/scenes/'+id,'aria-current':active?'step':undefined,ref:active?current:null,
            onClick:e=>{
              if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
              if(active||modern)e.preventDefault();
              if(!active&&modern)command('play',id);
            }},
            h('b',null,active?'▶':i+1),
            h('div',null,part?.paths?.screenshot&&h('img',{src:part.paths.screenshot,alt:'',loading:'lazy'}),seconds>0&&h('time',null,clock(seconds))),
            h('span',null,part?.title||part?.files?.[0]?.basename||(fr?'Scène ':'Scene ')+(i+1)));
        }))),
      failed&&h('button',{type:'button',className:'btn btn-secondary ember-films',onClick:retry},fr?'Réessayer les films similaires':'Retry similar movies'),
      films.length>0&&h('section',{className:'ember-films'},h('h3',null,fr?'Films similaires':'Similar movies'),
        h('div',null,films.map(g=>h('a',{key:g.id,href:'/groups/'+g.id},
          h('img',{loading:'lazy',alt:'',src:g.front_image_path,onLoad:e=>{const img=e.currentTarget;img.classList.toggle('ember-wide-cover',img.naturalWidth>img.naturalHeight)}}),
          h('strong',null,g.name),h('small',null,g.scene_count+(fr?' scène':' scene')+(g.scene_count>1?'s':'')))))));
  }

  function ConnectedShelf({scene}) {
    const { data: config }=api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const native=config?.configuration?.plugins?.['stash-ember']?.nativeWatch;
    const fr=config?.configuration?.interface?.language?.startsWith('fr');
    const movie=useMovie(scene.id);
    const [service,setService]=React.useState(()=>window.StashDiscovery);
    const [result,setResult]=React.useState(null);
    const [revision,refresh]=React.useReducer(n=>n+1,0);
    React.useEffect(()=>{
      const ready=()=>setService(window.StashDiscovery);
      const sync=()=>refresh();
      window.addEventListener('stash-discovery:ready',ready);
      window.addEventListener('stash-discovery:profile',sync);
      ready();
      return ()=>{
        window.removeEventListener('stash-discovery:ready',ready);
        window.removeEventListener('stash-discovery:profile',sync);
      };
    },[]);
    const stacked=config?.configuration?.plugins?.['stash-ember']?.stackRecommendations;
    const enabled=!native&&service?.version===1;
    React.useLayoutEffect(()=>{
      setResult(null);
      if(!enabled)return;
      const c=new AbortController();
      let release;
      try{release=service.claimScenePage(scene.id)}catch{setResult(false);return}
      if(movie)return ()=>release();
      service.getSceneRecommendations(scene.id,{limit:12,signal:c.signal})
        .then(value=>{if(!c.signal.aborted)setResult(value)})
        .catch(()=>{if(!c.signal.aborted){release();setResult(false)}});
      return ()=>{c.abort();release()};
    },[enabled,scene.id,service,revision,movie]);
    const choices=result?.sceneId===String(scene.id)?result:null;
    const ids=choices?[...choices.similar,...choices.forYou].map(x=>Number(x.id)):[];
    const {data,error,loading}=api.GQL.useFindScenesQuery({
      variables:{scene_ids:ids,filter:{per_page:ids.length||1}},
      skip:!!movie||!enabled||!ids.length,fetchPolicy:'cache-first'
    });
    if(native)return null;
    if(movie)return h(MovieShelf,{scene,movie,fr});
    if(!enabled||result===false)return h(Shelf,{scene});
    if(error)return h('button',{className:'btn btn-secondary order-last',onClick:refresh},fr?'Réessayer':'Retry');
    if(!choices||loading||!ids.length)return null;
    const found=new Map((data?.findScenes?.scenes||[]).map(s=>[String(s.id),s]));
    const section=(key,title)=>{
      const items=choices[key].map(x=>found.get(x.id)).filter(Boolean);
      return items.length?h('section',{key,'data-discovery-section':key,className:'ember-shelf '+(key==='forYou'?(stacked?'ember-rail ember-below':'ember-rail'):'ember-more')},
        h('h5',null,title),items.map(card)):null;
    };
    return h(React.Fragment,null,choices.forYou.length>0&&h(WatchTools,{scene,fr}),section('similar',fr?'Vidéos similaires':'Similar videos'),
      section('forYou',fr?'Recommandées pour toi':'Recommended for you'));
  }


  function Shelf({scene}) {
    const { data: config } = api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const native = config?.configuration?.plugins?.['stash-ember']?.nativeWatch;
    const fr = config?.configuration?.interface?.language?.startsWith('fr');
    const [related,setRelated]=React.useState(false);
    React.useEffect(()=>{
      const check=()=>setRelated(!!document.querySelector('.sd-scene-related[data-scene="'+scene.id+'"]'));
      check();
      const observer=new MutationObserver(check);
      observer.observe(document.querySelector('#root')||document.body,{childList:true,subtree:true});
      return ()=>observer.disconnect();
    },[scene.id]);
    const chosen=React.useMemo(()=>native||related?[]:discoverySelection(scene),[scene.id,native,related]);
    const studio = scene.studio?.id;
    const artist = scene.performers?.[0]?.id;
    const field = studio ? 'studios' : 'performers';
    const id = studio || artist;
    const {data,error} = api.GQL.useFindScenesQuery({
      variables:chosen.length?{scene_ids:chosen,filter:{per_page:chosen.length}}:{filter:{per_page:9,sort:'date',direction:'DESC'},
        scene_filter:{[field]:{value:[String(id)],modifier:'INCLUDES'}}},
      skip:!!native || (!chosen.length && !id), fetchPolicy:'cache-first'
    });
    if (native || error) return null;
    const found=data?.findScenes?.scenes || [];
    const items = chosen.length ? chosen.map(id=>found.find(s=>Number(s.id)===id)).filter(Boolean) : data?.findScenes?.scenes?.filter(s=>s.id!==scene.id).slice(0,8);
    if (!items?.length) return null;
    const heading = chosen.length ? (fr?'Pour toi · Discovery':'For you · Discovery') : studio ? (fr?'Du même studio':'Same studio') : (fr?'Avec cet artiste':'Same performer');
    return h(React.Fragment,null,
      h(WatchTools,{scene,fr}),h('aside',{className:'ember-shelf ember-rail'},h('h5',null,heading),items.slice(0,2).map(card)),
      !related && items.length>2 && h('section',{className:'ember-shelf ember-more'},h('h5',null,chosen.length?h('a',{href:'/plugins/discovery'},fr?'Explorer Discovery ›':'Explore Discovery ›'):heading),items.slice(2).map(card)));
  }
  api.patch.after('ScenePage',(props,...rest)=>props.scene && !props.collapsed
    ? h(React.Fragment,null,rest.at(-1),h(ConnectedShelf,{scene:props.scene,key:props.scene.id})) : rest.at(-1));
})();



})();
/* Display only. Never change plugin preferences or library metadata. */
;(() => {
  const has=id=>!!document.querySelector('script[src*="/plugin/'+id+'/javascript"]');
  const el=(tag,cls,label)=>{
    const node=document.createElement(tag);
    if(cls)node.className=cls;
    if(label!=null)node.textContent=label;
    return node;
  };
  function link(path,label,cls){
    const node=el('a',cls,label);
    node.href=path;
    return node;
  }
  async function read(query,variables={}){
    const response=await fetch('/graphql',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({query,variables})});
    if(!response.ok)throw Error('Stash unavailable');
    const result=await response.json();
    if(result.errors)throw Error('Unavailable fields');
    return result.data;
  }
  const sources={
    scenes:['findScenes','id title files{basename} paths{screenshot}',4,'date'],
    tags:['findTags','id name image_path scene_count',18,'scenes_count'],
    performers:['findPerformers','id name image_path scene_count',6,'scenes_count'],
    studios:['findStudios','id name image_path scene_count',6,'scenes_count'],
    galleries:['findGalleries','id title image_count paths{cover}',8,'date']
  };
  const memo=new Map();
  function entries(kind){
    const [field,selection,n,sort]=sources[kind];
    const hit=memo.get(kind);
    if(hit && Date.now()-hit.time<60000)return hit.result;
    const result=read('query EmberMenu { '+field+'(filter:{per_page:'+n+',sort:"'+sort+'",direction:DESC}){'+kind+'{'+selection+'}}}').then(data=>data[field][kind]);
    memo.set(kind,{time:Date.now(),result});
    result.catch(()=>memo.delete(kind));
    return result;
  }
  function preview(kind,item,fr){
    const a=link('/'+kind+'/'+item.id,null,'ember-preview');
    const img=el('img');
    const src=item.image_path||item.paths?.screenshot||item.paths?.cover;
    if(src){img.src=src;img.alt='';a.append(img)}
    const text=el('div');
    text.append(el('strong',null,item.title||item.name||item.files?.[0]?.basename||'#'+item.id));
    const count=item.scene_count??item.image_count;
    if(count!=null)text.append(el('small',null,count+' '+(kind==='galleries'?'photos':fr?'vidéos':'videos')));
    a.append(text);
    return a;
  }
  function attachMenu(bar,fr) {
    let timer,active,panel;
    function close(){
      clearTimeout(timer);
      active?.setAttribute('aria-expanded','false');
      panel?.remove();panel=null;active=null;
    }
    function open(trigger,kind,focus){
      clearTimeout(timer);
      if(trigger===active){if(focus)panel.querySelector('a')?.focus();return}
      close();
      if(bar.closest('.top-nav').querySelector('.navbar-collapse.show'))return;
      active=trigger;
      active.setAttribute('aria-expanded','true');
      panel=el('div','ember-fly ember-'+kind);
      const left=el('div','ember-links');
      left.append(el('h5',null,trigger.textContent));
      left.append(link('/'+kind,fr?'Tout voir ›':'View all ›'));
      if(has('discovery'))left.append(link('/plugins/discovery','Discovery'));
      if(has('Insights'))left.append(link('/stats?tab=library','Insights'));
      if(kind==='galleries'&&has('giffy'))left.append(link('/plugins/giffy','GIFs'));
      if(kind==='scenes')left.append(link('/scenes/markers',fr?'Marqueurs':'Markers'));
      const grid=el('div','ember-previews');
      panel.append(left,grid);
      trigger.after(panel);
      if(focus)left.querySelector('a').focus();
      entries(kind).then(rows=>{
        if(!grid.isConnected)return;
        for(const row of rows)grid.append(preview(kind,row,fr));
        if(kind==='scenes'||kind==='galleries')entries('tags').then(tags=>{
          if(!grid.isConnected)return;
          const chips=el('div','ember-chips');
          for(const tag of tags.slice(0,9))chips.append(link('/tags/'+tag.id,tag.name));
          grid.append(chips);
        }).catch(()=>{});
      }).catch(()=>{});
    }
    for(const a of [...bar.children]){
      const kind=a.pathname.slice(1);
      if(!Object.hasOwn(sources,kind)){a.onmouseenter=close;continue}
      a.setAttribute('aria-expanded','false');
      a.onmouseenter=()=>{clearTimeout(timer);timer=setTimeout(()=>open(a,kind,false),140)};
      a.onkeydown=e=>{if(e.key==='ArrowDown'){e.preventDefault();open(a,kind,true)}};
    }
    bar.onkeydown=e=>{if(e.key==='Escape'&&active){const a=active;close();a.focus()}};
    bar.onmouseleave=close;
    bar.onfocusout=e=>{if(!bar.contains(e.relatedTarget))close()};
    bar.onfocusin=e=>{if(active&&e.target!==active&&!panel.contains(e.target))close()};
  }
  function decorate(fr){
    const type=location.pathname.match(/^\/(scenes|tags|performers|galleries)\/?$/)?.[1];
    const grid=type && document.querySelector('.row.justify-content-center:has(> .grid-card)');
    const term=new URLSearchParams(location.search).get('q')||'';
    const field=document.querySelector('.ember-search input');
    if(field&&field.dataset.location!==location.href){
      field.dataset.location=location.href;
      field.value=type==='scenes'?term:'';
    }
    const previous=document.querySelector('.ember-browse');
    const key=[type,fr,term].join('|');
    if(previous&&(!grid||previous.nextElementSibling!==grid||previous.dataset.key!==key))previous.remove();
    if(grid&&!grid.previousElementSibling?.classList.contains('ember-browse')){
      const block=el('section','ember-browse');
      block.dataset.key=key;
      const title=({scenes:fr?'Vidéos':'Videos',tags:fr?'Catégories':'Categories',performers:fr?'Artistes':'Performers',galleries:fr?'Albums photo':'Photo albums'})[type];
      const heading=el('h3',null,term?term+' · '+title:title);
      block.append(heading);
      grid.before(block);
      if(type==='scenes'||type==='galleries'||type==='tags'){
        entries('tags').then(tags=>{
          if(!block.isConnected||!tags.length)return;
          const popular=type==='tags';
          const strip=el('div',popular?'ember-featured':'ember-strip');
          if(popular)heading.textContent=fr?'Catégories populaires':'Popular categories';
          for(const tag of tags.slice(0,popular?5:14)){
            const href=has('discovery')&&type==='scenes'?'/plugins/discovery?tags='+tag.id:'/tags/'+tag.id;
            strip.append(popular?preview('tags',tag,fr):link(href,tag.name));
          }
          block.append(strip);
          if(popular)block.append(el('h4',null,fr?'Toutes les catégories':'All categories'));
        }).catch(()=>{});
      }
    }
    const drawer=document.querySelector('.top-nav .navbar-collapse.show');
    if(drawer&&!drawer.querySelector('.ember-tools')&&innerWidth<1200){
      const tools=el('div','ember-tools');
      tools.append(link('/tags',fr?'Catégories':'Categories'));
      if(has('discovery'))tools.append(link('/plugins/discovery?mixed=1',fr?'À la une':'Featured'));
      if(has('Insights'))tools.append(link('/stats?tab=library','Insights'));
      drawer.append(tools);
    }
  }
  function profile(fr){
    const match=location.pathname.match(/^\/(studios|performers)\/(\d+)/);
    const header=document.querySelector('#performer-page .detail-header:not(.edit,.collapsed) .detail-container,#studio-page .detail-header:not(.edit,.collapsed) .detail-container');
    if(!match||!header)return;
    const [,kind,id]=match;
    const key=kind+id+fr+has('Insights');
    if(header.querySelector('.ember-metrics')?.dataset.key===key)return;
    header.querySelector('.ember-metrics')?.remove();
    const metrics=el('div','ember-metrics');
    metrics.dataset.key=key;
    header.append(metrics);
    const field=kind==='studios'?'findStudio':'findPerformer';
    read('query EmberProfile($id:ID!){'+field+'(id:$id){scene_count image_count gallery_count}}',{id}).then(data=>{
      if(!metrics.isConnected||!data[field])return;
      for(const [k,label] of [['scene_count',fr?'Vidéos':'Videos'],['image_count','Photos'],['gallery_count',fr?'Albums':'Galleries']]){
        const stat=el('div');
        stat.append(el('strong',null,data[field][k].toLocaleString()),el('small',null,label));
        metrics.append(stat);
      }
      if(has('discovery'))metrics.append(link('/plugins/discovery?'+kind+'='+id,'Discovery ›'));
      if(has('Insights'))metrics.append(link('/stats?tab=library','Insights ↗'));
    }).catch(()=>{});
  }
  let timer;
  function refresh() {
    const nav = document.querySelector('.top-nav');
    if (!nav) return;
    const fr = document.documentElement.dataset.emberLocale?.startsWith('fr');
    profile(fr);
    decorate(fr);
    let bar = nav.querySelector('.ember-sections');
    if (!nav.classList.contains('scl-nav') || innerWidth < 1200) {
      bar?.remove();
      return;
    }
    const routes = [...nav.querySelectorAll('.navbar-collapse a[href]')];
    const current = location.pathname;
    const entries = [['/',fr?'Accueil':'Home']];
    for (const route of ['/scenes','/groups','/tags','/performers','/studios','/images','/galleries']) {
      const item = routes.find(n=>n.getAttribute('href')===route && !n.closest('.scl-source,[hidden]'));
      const label = item?.textContent.trim();
      if(route==='/tags')entries.push([route,fr?'Catégories':'Categories']);
      else if(label)entries.push([route,route==='/scenes'?(fr?'Vidéos':'Videos'):route==='/performers'?(fr?'Artistes':'Performers'):label]);
    }
    if(has('discovery'))entries.push(['/plugins/discovery?mixed=1',fr?'À la une':'Featured']);
    if(has('Insights'))entries.push(['/stats','Insights']);
    if (entries.length===1) { bar?.remove(); return; }
    const key = JSON.stringify([entries,current]);
    if (bar?.dataset.routes===key) return;
    if (!bar) {
      bar = document.createElement('nav');
      bar.className = 'ember-sections';
      nav.append(bar);
    }
    bar.setAttribute('aria-label',fr?'Bibliothèque':'Library');
    bar.dataset.routes = key;
    bar.replaceChildren(...entries.map(([route,label])=>{
      const a = document.createElement('a');
      a.href=route;
      a.textContent=label;
      if (current===route.split('?')[0] || current.startsWith(route+'/')) a.setAttribute('aria-current','page');

      return a;
    }));
    attachMenu(bar,fr);
  }
  function schedule() {
    if (!timer) timer=requestAnimationFrame(()=>{timer=0;refresh()});
  }
  new MutationObserver(records=>{
    if(records.some(r=>r.target===document.documentElement || r.target.closest?.('.top-nav,.detail-header') ||
       [...r.addedNodes].some(n=>n.matches?.('.grid-card,.top-nav,.detail-container,.row') || n.querySelector?.('.detail-container,.grid-card,.top-nav')))) schedule();
    else if(location.pathname!==lastPath) schedule();
    lastPath=location.pathname;
  }).observe(document.documentElement,{childList:true,subtree:true,attributeFilter:['data-ember-locale','aria-expanded']});
  let lastPath=location.pathname;
  document.addEventListener('transitionend',e=>{if(e.target.matches?.('.navbar-collapse'))schedule()});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('popstate',schedule);
  schedule();
})();




/* Discovery already owns the first home row. Keep its controls and cards. */
;(() => {
  let scheduled=false;
  function refresh(){
    scheduled=false;
    const home=document.querySelector('.sd-home');
    const fr=(document.documentElement.dataset.emberLocale||navigator.language).startsWith('fr');
    const label=fr?'À la une':'Featured';
    const mixed=home?.querySelector('.sd-group[data-kind="mixed"] .scene-card');
    const title=home?.querySelector(':scope > .sd-line h3');
    if(title){
      if(mixed && !title.querySelector('.ember-feature-link')){
        const link=document.createElement('a');
        link.className='ember-feature-link';
        link.href='/plugins/discovery?mixed=1';
        const origin=document.createElement('span');
        origin.textContent='Discovery ›';
        link.append(document.createTextNode(label),origin);
        title.append(link);
      }
      if(!mixed)title.querySelector('.ember-feature-link')?.remove();
    }
  }
  function queue(){if(!scheduled){scheduled=true;requestAnimationFrame(refresh)}}
  new MutationObserver(records=>{
    if(records.some(r=>r.target===document.documentElement||r.target.closest?.('.sd-home')||
       [...r.addedNodes].some(n=>n.matches?.('.sd-home')||n.querySelector?.('.sd-home'))))queue()
  }).observe(document.documentElement,{subtree:true,childList:true,attributeFilter:['data-ember-locale']});
  queue();
})();
/* Shared server artwork, kept separate from library metadata. */
;(() => {
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const t=(en,fr)=>(document.documentElement.dataset.emberLocale||navigator.language).startsWith('fr')?fr:en;
  async function query(query,variables={}){
    const res=await fetch('/graphql',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,variables})});
    const result=await res.json();
    if(!res.ok||result.errors)throw Error('Stash');
    return result.data;
  }
  async function server(args){
    const data=await query('mutation EmberArtwork($args:Map!){runPluginOperation(plugin_id:"stash-ember",args:$args)}',{args});
    const result=data.runPluginOperation;
    return typeof result==='string'?JSON.parse(result):result;
  }
  const queue=new Map();
  let reading=false;
  async function flush(){
    if(reading)return;
    reading=true;
    while(queue.size){
      const keys=Array.from(queue.keys()).slice(0,100);
      try{
        const data=await server({action:'read',keys});
        if(!Object.hasOwn(data,keys[0]))throw Error();
        for(const key of keys){
          if(!Object.hasOwn(data,key))break;
          const value=data[key];
          queue.get(key).resolve(/^data:image\/(jpeg|png|gif|webp);base64,/.test(value)?value:null);
          queue.delete(key);
        }
      }catch(e){
        for(const key of keys){queue.get(key).reject(e);queue.delete(key)}
      }
    }
    reading=false;
  }
  function art(key){
    if(!queue.has(key)){
      const item={};
      item.promise=new Promise((resolve,reject)=>Object.assign(item,{resolve,reject}));
      queue.set(key,item);
      if(queue.size===1)setTimeout(flush,30);
    }
    return queue.get(key).promise;
  }
  async function bytes(src){
    if(src.startsWith('data:'))return src;
    const r=await fetch(src,{credentials:'omit',referrerPolicy:'no-referrer'});
    if(!r.ok||Number(r.headers.get('Content-Length'))>8388608)throw Error();
    const blob=await r.blob();
    if(blob.size>8388608||!/^image\/(png|jpeg|webp|gif)$/.test(blob.type))throw Error();
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();
      reader.onload=()=>resolve(reader.result);
      reader.onerror=reject;
      reader.readAsDataURL(blob);
    });
  }
  async function legacy(key,remove=false){
    if(!window.indexedDB)return;
    return new Promise((resolve,reject)=>{
      const r=indexedDB.open('stash-ember-art-v1');
      r.onupgradeneeded=()=>r.transaction.abort();
      r.onerror=()=>reject(r.error);
      r.onsuccess=()=>{
        const db=r.result;
        if(!db.objectStoreNames.contains('covers')){db.close();resolve();return}
        const tx=db.transaction('covers',remove?'readwrite':'readonly');
        const store=tx.objectStore('covers');
        const op=remove?store.delete(key):store.get(key);
        tx.oncomplete=()=>resolve(op.result);
        tx.onabort=()=>reject(tx.error);
        db.close();
      };
    });
  }

  const image=src=>{
    const i=node('img');i.alt='';i.referrerPolicy='no-referrer';i.src=src;return i;
  };
  function valid(src){
    if(/^data:image\/(jpeg|png|webp|gif);base64,/i.test(src))return src;
    const u=new URL(src);
    if((u.protocol!=='https:'&&u.origin!==location.origin)||u.username||u.password)throw Error('URL');
    return u.href;
  }
  async function sources(kind,id,display){
    const studio=kind==='studios',field=studio?'findStudio':'findPerformer';
    const meta=await query('query Artwork($id:ID!){configuration{general{stashBoxes{endpoint}}} '+field+'(id:$id){name stash_ids{endpoint stash_id}}}',{id});
    const profile=meta[field];
    for(const {endpoint} of meta.configuration.general.stashBoxes){
      const host=new URL(endpoint).hostname;
      if(!/(^|\.)(stashdb\.org|theporndb\.net|theporndb\.com)$/i.test(host))continue;
      const match=profile.stash_ids.find(x=>x.endpoint===endpoint);
      const op=studio?'scrapeSingleStudio':'scrapeSinglePerformer';
      display(host.includes('stashdb')?'StashDB':'TPDB',async()=>{
        const result=await query('query Suggestions($src:ScraperSourceInput!,$q:String!){'+op+'(source:$src,input:{query:$q}){name remote_site_id '+(studio?'image':'images')+'}}',
          {src:{stash_box_endpoint:endpoint},q:studio&&match?match.stash_id:profile.name});
        return result[op].filter(x=>match&&x.remote_site_id?x.remote_site_id===match.stash_id:x.name?.toLowerCase()===profile.name.toLowerCase())
          .flatMap(x=>studio?[x.image]:x.images||[]).filter(Boolean).slice(0,12);
      });
    }
  }
  function editor(kind,id){
    const key=kind+'/'+id,tag=kind==='tags';
    const d=node('dialog','ember-art-editor');
    const line=node('div','ember-art-row'),options=node('div','ember-art-row'),choices=node('div','ember-choices');
    const preview=node('div','ember-art-preview'),info=node('p','',t('Shared on this Stash server.','Partagée sur tous les appareils de ce serveur Stash.'));
    const file=node('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif';
    const url=node('input');url.type='url';url.placeholder=t('Direct HTTPS image URL','Lien HTTPS direct vers l’image');
    const action=(parent,text,fn)=>{
      const b=node('button','btn btn-secondary',text);b.type='button';b.onclick=fn;parent.append(b);return b;
    };
    const footer=node('div','ember-art-row');
    const heading=node('h3','',tag?t('Category cover','Couverture de catégorie'):t('Banner','Bannière'));
    d.append(heading,info,preview,file,line,options,choices,footer);
    document.body.append(d);
    let pending,attempt=0,importing=false,busy=false;
    function fail(){info.textContent=t('Image unavailable. Try a local file.','Image indisponible. Essaie un fichier local.')}
    async function select(src,old=false){
      importing=old;
      const n=++attempt;save.disabled=true;
      try{
        const safe=valid(src),img=image(safe);
        await img.decode();
        if(n!==attempt)return;
        preview.replaceChildren(img);pending=safe;save.disabled=false;
        info.textContent=t('Shared on this Stash server.','Partagée sur tous les appareils de ce serveur Stash.');
      }catch{if(n===attempt)fail()}
    }
    file.onchange=()=>{
      const f=file.files[0];if(!f)return;
      if(f.size>8*1024*1024){info.textContent=t('Maximum 8 MB','Maximum 8 Mo');save.disabled=true;return}
      const r=new FileReader();r.onload=()=>select(r.result);r.onerror=fail;r.readAsDataURL(f);
    };
    line.append(url);action(line,t('Preview','Aperçu'),()=>select(url.value.trim()));
    if(!tag)sources(kind,id,(name,load)=>{
      const b=action(options,name,async()=>{
        b.disabled=true;choices.replaceChildren();info.textContent=t('Searching…','Recherche…');
        try{
          const values=await load();
          for(const src of values){
            try{
              const safe=valid(src),btn=action(choices,'',()=>select(safe));
              btn.setAttribute('aria-label',name+' '+choices.children.length);btn.append(image(safe));
            }catch{}
          }
          info.textContent=choices.children.length?t('Select an image','Choisis une image'):t('No matching cover','Aucune couverture correspondante');
        }catch{fail()}finally{b.disabled=false}
      });
    }).catch(()=>{});
    async function commit(value){
      try{
        if(busy)return;
        busy=true;
        const result=await server(value===null?{action:'reset',key}:{action:importing?'import':'save',key,value:await bytes(value)});
        if(result!==true){info.textContent=t('Already saved on server. Reload.','Déjà enregistrée sur le serveur. Actualise la page.');return}
        await legacy(key,true).catch(()=>{});
        await art(key).catch(()=>{});
        for(const n of document.querySelectorAll('[data-ember-art="'+key+'"]')){n.removeAttribute('data-ember-art');n.querySelector(':scope > .ember-artwork')?.remove()}
        d.close();schedule();
      }catch{info.textContent=t('Server save failed. For blocked links, try a local file (8 MB max).','Échec de l’enregistrement serveur. Si le lien est bloqué, essaie un fichier local (8 Mo max).')}finally{busy=false}
    }
    action(footer,t('Cancel','Annuler'),()=>d.close());
    action(footer,tag?t('Graphic cover','Couverture graphique'):t('Scene mosaic','Mosaïque de scènes'),()=>commit(null));
    const save=action(footer,t('Save','Enregistrer'),()=>commit(pending));
    save.className='btn btn-primary';save.disabled=true;
    d.onclose=()=>d.remove();d.showModal();
    art(key).then(async src=>{
      if(src&&!attempt)return select(src);
      if(src)return;
      const old=await legacy(key).catch(()=>null);
      if(old&&!attempt)action(options,t('Preview old browser image','Aperçu de l’ancienne image locale'),()=>select(old,true));
    }).catch(()=>{info.textContent=t('Server unavailable','Serveur indisponible')});
  }
  async function paint(host,kind,id){
    const key=kind+'/'+id;
    if(host.dataset.emberArt===key)return;
    host.dataset.emberArt=key;
    host.querySelector(':scope > .ember-artwork')?.remove();
    const layer=node('div','ember-artwork');
    layer.setAttribute('aria-hidden','true');
    host.prepend(layer);
    const tag=kind==='tags';
    if(tag)layer.style.setProperty('--tone',String(Number(id)*137%360));
    const saved=await art(key).catch(()=>null);
    if(!layer.isConnected)return;
    if(saved){
      const i=image(saved);layer.append(i);
      if(await i.decode().then(()=>true,()=>false)){layer.classList.add('is-custom');return}
      i.remove();
    }
    if(tag)return;
    try{
      const data=await query('query BannerScenes($id:ID!){findScenes(filter:{per_page:12,sort:"date",direction:DESC},scene_filter:{'+kind+':{value:[$id],modifier:INCLUDES}}){scenes{paths{screenshot}}}}',{id});
      const pics=data.findScenes.scenes.map(s=>s.paths?.screenshot).filter(Boolean);
      if(!layer.isConnected||!pics.length)return;
      const cols=Math.min(6,Math.ceil(pics.length/2));
      layer.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
      for(const path of pics)layer.append(image(path));
    }catch{}
  }
  function draw(){
    const match=location.pathname.match(/^\/(tags|performers|studios)\/(\d+)/);
    if(match){
      const [,kind,id]=match;
      const host=document.querySelector('#'+kind.slice(0,-1)+'-page .detail-header:not(.edit,.collapsed)');
      if(host){
        const container=host.querySelector('.detail-container');
        if(container){
          paint(host,kind,id);
          let btn=host.querySelector('.ember-pick');
          if(!btn){
            btn=node('button','ember-pick');btn.type='button';host.append(btn);
          }
          const label=kind==='tags'?t('Choose cover','Choisir la couverture'):t('Banner','Bannière');
          if(btn.textContent!==label)btn.textContent=label;
          btn.onclick=()=>editor(kind,id);
        }
      }
    }
    for(const host of document.querySelectorAll('.tag-card .thumbnail-section,.ember-preview[href^="/tags/"]')){
      const href=(host.matches('a')?host:host.closest('.tag-card')?.querySelector('a[href^="/tags/"]'))?.pathname;
      const id=href?.match(/^\/tags\/(\d+)/)?.[1];
      if(id)paint(host,'tags',id);
    }
  }
  let frame=0;
  function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
  const selector='.tag-card,.detail-header,.ember-preview,.detail-container';
  new MutationObserver(rs=>{
    if(rs.some(r=>[...r.addedNodes].some(n=>n.matches?.(selector)||n.querySelector?.(selector))||r.target.closest?.('.detail-header,.tag-card')))schedule();
  }).observe(document.documentElement,{childList:true,subtree:true});
  addEventListener('popstate',schedule);schedule();
})();

/* Home history comes from Stash, separately from Discovery's rankings. */
;(() => {
  const api=window.PluginApi;
  if(!api?.patch?.after || !api.GQL?.useConfigurationQuery)return;
  const R=api.React,h=R.createElement;
  const duration=s=>Number(s.files?.[0]?.duration)||0;
  const continuing=s=>s.resume_time>0 && duration(s)>0 && s.resume_time<duration(s)*.95;
  const time=seconds=>{
    const n=Math.max(0,Math.floor(seconds)),pad=v=>String(v).padStart(2,'0');
    return (n>=3600?Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60):Math.floor(n/60))+':'+pad(n%60);
  };
  async function load(resume,signal){
    const scenes=[];
    const filter=resume?{resume_time:{modifier:'GREATER_THAN',value:0}}:
      {play_count:{modifier:'GREATER_THAN',value:0},rating100:{modifier:'GREATER_THAN',value:79}};
    for(let page=1;page<=6 && scenes.length<12;page++){
      const response=await fetch('/graphql',{method:'POST',signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({query:'query EmberHistory($f:FindFilterType!,$s:SceneFilterType!){findScenes(filter:$f,scene_filter:$s){count scenes{id title rating100 play_count resume_time files{basename duration} paths{screenshot}}}}',
          variables:{f:{page,per_page:60,sort:resume?'last_played_at':'rating',direction:'DESC'},s:filter}})});
      if(!response.ok)throw Error('History');
      const data=(await response.json()).data?.findScenes;
      if(!data)throw Error('History');
      for(const row of data.scenes){
        if(!duration(row)||continuing(row)!==resume||scenes.some(s=>s.id===row.id))continue;
        if(!resume&&!(row.play_count>0&&row.rating100>=80))continue;
        scenes.push(row);
        if(scenes.length===12)break;
      }
      if(page*60>=data.count||!data.scenes.length)break;
    }
    return scenes;
  }
  function Row({resume,fr,rows}){
    const ref=R.useRef(null);
    const [edges,set]=R.useState([true,true]);
    function check(){
      const n=ref.current;
      if(n)set([n.scrollLeft<2,n.scrollLeft+n.clientWidth>=n.scrollWidth-2]);
    }
    R.useEffect(()=>{
      if(!ref.current)return;
      const observer=new ResizeObserver(check);
      observer.observe(ref.current);
      check();
      return ()=>observer.disconnect();
    },[rows]);
    if(!rows.length)return null;
    const title=resume?(fr?'Reprendre la lecture':'Continue watching'):(fr?'À revoir':'Watch again');
    const label=resume?(fr?'Temps restant':'Time left'):(fr?'Revoir depuis le début':'Play from the start');
    function arrow(i){
      return h('button',{type:'button',disabled:edges[i],
        'aria-label':title+' · '+(i?(fr?'Suivant':'Next'):(fr?'Précédent':'Previous')),
        onClick:()=>ref.current.scrollBy({left:(i?1:-1)*ref.current.clientWidth})},i?'›':'‹');
    }
    return h('section',{className:'ember-history','aria-label':title,'data-history':resume?'resume':'again'},
      h('header',null,h('h3',null,title),!resume&&h('small',null,fr?'★ 4/5 et plus':'★ 4/5 or higher'),
        (!edges[0]||!edges[1])&&h('div',null,arrow(0),arrow(1))),
      h('div',{className:'ember-history-track',ref,onScroll:check},rows.map(s=>{
        const start=resume?s.resume_time:0.01;
        const caption=s.title||s.files[0].basename||'#'+s.id;
        return h('a',{href:'/scenes/'+s.id+'?t='+start,key:s.id,title:caption+' · '+(resume?time(start):label)},
          h('div',null,h('img',{src:s.paths?.screenshot,loading:'lazy',alt:''}),
            h('time',null,time(duration(s))),
            resume&&h('i',{'aria-hidden':true,style:{width:(100*s.resume_time/duration(s))+'%'}})),
          h('span',null,caption),
          h('small',null,resume?label+' · '+time(duration(s)-start):'★ '+(s.rating100/20).toLocaleString(fr?'fr':'en')+'/5 · '+label));
      })));
  }
  function History(){
    const {data}=api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const opts=data?.configuration?.plugins?.['stash-ember'];
    const fr=data?.configuration?.interface?.language?.startsWith('fr');
    const enabled=!!data?.configuration&&!opts?.hideHistory;
    const [lists,set]=R.useState([[],[]]);
    R.useEffect(()=>{
      if(!enabled)return;
      const controller=new AbortController();
      Promise.all([true,false].map(flag=>load(flag,controller.signal).catch(()=>[])))
        .then(rows=>{if(!controller.signal.aborted)set(rows)});
      return ()=>controller.abort();
    },[enabled]);
    return enabled?h(R.Fragment,null,h(Row,{resume:true,fr,rows:lists[0]}),h(Row,{resume:false,fr,rows:lists[1]})):null;
  }
  api.patch.after('FrontPage',(...args)=>h(R.Fragment,null,h(History),args.at(-1)));
})();
