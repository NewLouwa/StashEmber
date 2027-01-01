/* Helpers shared by the sections below, kept out of the global scope. */
(() => {
const isFrench = () => (document.documentElement.dataset.emberLocale || navigator.language).startsWith('fr');
const t = (en, fr) => isFrench() ? fr : en;
const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text != null) node.textContent = text;
  return node;
};
const clock = seconds => {
  const n = Math.max(0, Math.floor(seconds)), pad = v => String(v).padStart(2, '0');
  return (n >= 3600 ? Math.floor(n / 3600) + ':' + pad(Math.floor(n / 60) % 60) : Math.floor(n / 60)) + ':' + pad(n % 60);
};
async function gql(query, variables = {}, signal) {
  const response = await fetch('/graphql', {method:'POST', signal, headers:{'Content-Type':'application/json'}, body:JSON.stringify({query, variables})});
  const result = await response.json();
  if (!response.ok || result.errors) throw Error('Stash');
  return result.data;
}
// Ask artwork.py on the server.
async function server(args) {
  const {runPluginOperation:result} = await gql('mutation EmberArtwork($args:Map!){runPluginOperation(plugin_id:"stash-ember",args:$args)}', {args});
  return typeof result === 'string' ? JSON.parse(result) : result;
}
// Each section installs on its own: one that fails must not stop the next ones.
const section = install => {
  try { install(); } catch (e) { console.error('Stash Ember', e); }
};

/* Stash Ember • one search bar: global on Home, scoped to the list on screen elsewhere. */
section(() => {
  const root = document.documentElement;
  const names = {
    '/scenes':['videos','des vidéos'], '/scenes/markers':['markers','des marqueurs'],
    '/groups':['movies','des films'], '/tags':['categories','des catégories'],
    '/performers':['performers','des artistes'], '/studios':['studios','des studios'],
    '/images':['images','des images'], '/galleries':['galleries','des galeries']
  };
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;
  const listPath = () => location.pathname.replace(/\/+$/,'');
  const shown = node => !!node?.getClientRects().length;
  let scoped = false, queued = false;
  // Stash keeps its own field in the page, so filters, sorting and the URL stay under its control.
  function nativeList() {
    const bar = [...document.querySelectorAll('.filtered-list-toolbar')].find(b => !b.closest('.modal') && shown(b));
    if (!bar) return null;
    const field = bar.querySelector('.search-term-input input')
      || bar.closest('.item-list-container')?.querySelector('.sidebar-search-container input');
    return {field};
  }
  function sync() {
    queued = false;
    const form = document.querySelector('.top-nav .ember-search');
    if (!form) return;
    const input = form.querySelector('input'), phone = document.querySelector('.ember-phone-search');
    const list = nativeList(), name = names[listPath()];
    if (list?.field) { if (input.value !== list.field.value) input.value = list.field.value; }
    else if (scoped && !list) input.value = '';
    scoped = !!list;
    // Between phone and desktop widths, the search button only shows away from lists.
    root.classList.toggle('ember-listing', scoped);
    // Keep the native field wherever the top bar itself is hidden.
    root.classList.toggle('ember-scoped', scoped && (shown(form) || shown(phone)));
    phone.classList.toggle('ember-active', scoped && !!input.value);
    const fr = isFrench();
    const [en, french] = name || (list ? ['this page','dans cette page'] : names['/scenes']);
    const label = fr ? 'Rechercher ' + french : 'Search ' + en;
    if (input.placeholder === label) return;
    input.placeholder = label;
    for (const node of [input, form.querySelector('button'), phone]) node.setAttribute('aria-label', label);
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(sync);
  }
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
    const button = document.createElement('button');
    button.type = 'submit';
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
      else if(nav.querySelector('.navbar-collapse.show')){
        const toggle=nav.querySelector('.nav-menu-toggle');
        toggle?.click();toggle?.focus();
      }
    });
    // Stash does not expose its menu state. The menu comes before its button, so a keyboard user starts inside it.
    const menu=nav.querySelector('.navbar-collapse');
    if(menu){
      let open;
      const tell=()=>{
        const toggle=nav.querySelector('.nav-menu-toggle'),now=menu.classList.contains('show');
        if(!toggle||now===open)return;
        open=now;
        toggle.setAttribute('aria-expanded',String(open));
        if(open&&toggle.matches(':focus-visible'))menu.querySelector('a[href]')?.focus();
      };
      new MutationObserver(tell).observe(menu,{attributes:true,attributeFilter:['class']});
      tell();
    }
    input.addEventListener('input',()=>{
      const field=nativeList()?.field;
      if(!field)return;
      setValue.call(field,input.value);
      field.dispatchEvent(new Event('input',{bubbles:true}));
    });
    form.addEventListener('submit',e=>{
      if(nativeList()){
        const small=form.classList.contains('ember-open');
        e.preventDefault();openSearch(false);
        if(small)phone.focus();else input.blur();
        return;
      }
      const path=listPath();
      form.action=names[path]?path:'/scenes';
    });
    nav.append(form,phone);
  }
  document.addEventListener('keydown',e=>{
    if(e.key!=='/'||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.closest?.('input,textarea,select,[contenteditable="true"],.modal'))return;
    const input=document.querySelector('.ember-search input'),phone=document.querySelector('.ember-phone-search');
    if(shown(input)){e.preventDefault();input.focus()}
    else if(shown(phone)){e.preventDefault();phone.click()}
  });
  mount();
  queue();
  new MutationObserver(()=>{mount();queue()}).observe(root,{subtree:true,childList:true,attributes:true,attributeFilter:['value','data-ember-locale']});
  addEventListener('resize',queue,{passive:true});
});

/* Convert the native studio artwork to a compact, linked name. */
section(() => {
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
});

/* Detect an existing collapsed library menu without changing its entries. */
section(() => {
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
});

/* Display preferences only. Reuse the configuration already cached by Stash. */
section(() => {
  const api = window.PluginApi;
  if (!api?.GQL?.useConfigurationQuery || !api.patch?.before) return;
  const { React } = api;
  function Appearance() {
    // Follow Ember's own links to Stash pages without reloading the application.
    const history = api.libraries?.ReactRouterDOM?.useHistory?.();
    React.useEffect(() => {
      if (!history) return;
      const go = e => {
        if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        const a = e.target.closest?.('a[href]');
        if (!a || a.target || a.origin !== location.origin
          || !a.closest('.ember-shelf,.ember-watch-actions,.ember-category-list,.ember-history,.ember-browse,.ember-sections,.ember-films,.ember-film>header,.ember-metrics')
          || !/^\/($|(scenes|tags|studios|performers|groups|images|galleries)(\/|$))/.test(a.pathname)) return;
        e.preventDefault();
        // Otherwise Stash's player shows the next video as already playing.
        const from = location.href, player = document.querySelector('.VideoPlayer .video-js')?.player;
        const playing = player && !player.paused();
        if (playing) player.pause();
        history[a.href === from ? 'replace' : 'push'](a.pathname + a.search + a.hash);
        if (playing && a.href !== from && location.href === from) player.play()?.catch(() => {});
        // An unsaved form can keep the page where it is.
        if (a.href === location.href) scrollTo(0,0);
      };
      document.addEventListener('click', go);
      // Cached results can keep the same cards: tell the list title that the address changed.
      const unlisten = history.listen(() => dispatchEvent(new Event('ember:address')));
      return () => {document.removeEventListener('click', go);unlisten()};
    }, [history]);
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
});

/* Read only the active Discovery home selection in this tab. */
section(() => {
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
  function PreviewCard({s}) {
    const [active,setActive]=React.useState(false);
    const timer=React.useRef();
    const stop=()=>{clearTimeout(timer.current);setActive(false)};
    React.useEffect(()=>{
      document.addEventListener('visibilitychange',stop);
      window.addEventListener('blur',stop);
      return ()=>{
        clearTimeout(timer.current);
        document.removeEventListener('visibilitychange',stop);
        window.removeEventListener('blur',stop);
      };
    },[]);
    const enter=e=>{
      if(e.pointerType==='touch'||document.documentElement.classList.contains('ember-still')||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      clearTimeout(timer.current);
      timer.current=setTimeout(()=>setActive(true),250);
    };
    const seconds=Math.floor(s.files?.[0]?.duration||0);
    return h('a',{href:'/scenes/'+s.id,'data-ember-scene':s.id,
      onPointerEnter:enter,onPointerLeave:stop,onPointerCancel:stop,onClick:stop},
      h('div',null,h('img',{src:s.paths?.screenshot,alt:'',loading:'lazy'}),
        active&&h('video',{className:'ember-hover-preview',src:s.paths?.preview||'/scene/'+s.id+'/preview',
          muted:true,loop:true,playsInline:true,autoPlay:true,tabIndex:-1,'aria-hidden':true,
          onPlaying:e=>e.currentTarget.classList.add('playing'),onError:stop}),
        seconds>0&&h('time',null,clock(seconds))),
      h('small',null,[s.studio?.name,s.date].filter(Boolean).join(' · ')),
      h('span',null,s.title||s.files?.[0]?.basename||'#'+s.id));
  }
  function card(s){return h(PreviewCard,{key:s.id,s})}

  // Keep the native tabs mounted so plugin actions and edit state survive folding.
  function VideoInfo({fr}) {
    const [open,setOpen]=React.useState(()=>{try{return sessionStorage.getItem('emberInfo')==='1'}catch{return false}});
    React.useEffect(()=>{try{sessionStorage.setItem('emberInfo',open?'1':'0')}catch{}},[open]);
    const [host,setHost]=React.useState(null);
    const anchor=React.useRef(null);
    React.useLayoutEffect(()=>{
      const row=anchor.current?.parentElement;
      const tabs=row?.querySelector(':scope > .scene-tabs');
      const header=tabs?.querySelector('.scene-header-container')?.parentElement;
      const panel=tabs?.querySelector(':scope > .tab-content');
      if(!header||!panel)return;
      const old=panel.id;
      if(!old)panel.id='ember-video-panel';
      row.classList.add('ember-info-layout');
      setHost({header,id:panel.id});
      return ()=>{
        row.classList.remove('ember-info-layout');
        if(!old)panel.removeAttribute('id');
      };
    },[]);
    // Stash's tab shortcuts must show the tab they pick, even the one already active.
    React.useEffect(()=>{
      const nav=host?.header.parentElement.querySelector('.nav-tabs');
      if(!nav)return;
      const active=()=>nav.querySelector('.nav-link.active')?.dataset.rbEventKey;
      const keys={a:'scene-details-panel',e:'scene-edit-panel',k:'scene-markers-panel',i:'scene-file-info-panel',h:'scene-history-panel',q:'scene-queue-panel'};
      let last=active();
      const observer=new MutationObserver(()=>{
        const now=active();
        if(now&&now!==last){last=now;setOpen(true)}
      });
      observer.observe(nav,{subtree:true,attributes:true,attributeFilter:['class']});
      const press=e=>{
        if(e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||e.target.closest?.('input,textarea,select,[contenteditable="true"],.modal'))return;
        if(keys[e.key]&&keys[e.key]===active())setOpen(true);
      };
      document.addEventListener('keydown',press);
      return ()=>{observer.disconnect();document.removeEventListener('keydown',press)};
    },[host]);
    return h(React.Fragment,null,h('i',{ref:anchor,hidden:true,'data-ember-info':open?'open':'closed'}),
      host&&api.ReactDOM.createPortal(h('button',{className:'ember-info-toggle',type:'button',
        'aria-expanded':open,'aria-controls':host.id,onClick:()=>setOpen(v=>!v)},
        fr?'Informations de la vidéo':'Video information',
        h('span',{'aria-hidden':true},open?'−':'+')),host.header));
  }

  function WatchTools({scene,fr,skip}){
    const [timeline,scrub]=React.useState(false);
    const [status,message]=React.useState('');
    const [all,showAll]=React.useState(false);
    const tags=scene.tags||[];
    const icon=path=>h('svg',{width:16,height:16,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true},h('path',{d:path}));
    const studio=scene.studio;
    React.useEffect(()=>{
      if(!status)return;
      const timer=setTimeout(()=>message(''),2500);
      return ()=>clearTimeout(timer);
    },[status]);
    // Browsers only offer the clipboard API over HTTPS or on this machine.
    const copy=text=>{
      const box=document.createElement('textarea'),back=document.activeElement;
      box.value=text;box.style.cssText='position:fixed;top:0;opacity:0';
      document.body.append(box);box.select();
      const done=document.execCommand('copy');
      box.remove();back?.focus({preventScroll:true});
      if(!done)throw Error('Copy');
    };
    const share=async()=>{
      const url=new URL('/scenes/'+scene.id,location.origin).href;
      try{
        if(navigator.share)await navigator.share({title:scene.title,url});
        else {await (navigator.clipboard?navigator.clipboard.writeText(url):copy(url));message(fr?'Lien copié':'Link copied')}
      }catch(e){if(e.name!=='AbortError')window.prompt(fr?'Copier le lien':'Copy link',url)}
    };
    return h(React.Fragment,null,h('div',{className:'ember-watch-actions','data-timeline':timeline},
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
      skip&&h(React.Fragment,null,
        h('button',{type:'button',disabled:!skip.previous,onClick:skip.previous||undefined},icon('M18 5v14L8 12z M6 5v14'),fr?'Précédente':'Previous'),
        h('button',{type:'button',disabled:!skip.next,onClick:skip.next||undefined},fr?'Suivante':'Next',icon('M6 5v14l10-7z M18 5v14'))),
      h('button',{type:'button',onClick:share},icon('M4 13v7h16v-7 M12 15V3 M6 9l6-6 6 6'),status||(fr?'Partager':'Share')),
      h('span',{role:'status',className:'sr-only'},status),
      h('button',{type:'button',className:'ember-scrub','aria-pressed':timeline,onClick:()=>scrub(!timeline)},icon('M3 12h18 M6 8v8 M12 4v16 M18 9v6'),fr?'Chronologie':'Timeline')),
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
      const text=v=>v==null||typeof v==='string';
      if(!text(q.name)||q.items!=null&&!(Array.isArray(q.items)&&q.items.every(p=>p&&text(p.title))))return null;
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
    const result=await gql('query EmberSimilarFilms('+defs.join(',')+'){'+clauses.join(' ')+'} fragment Film on Group{'+filmFields+' front_image_path scene_count scenes{'+sceneFields+'}}',vars,signal);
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
  // The numbered list of a movie or of a performer. Without play, its links work on their own.
  function Parts({rows,at,first=1,word,href,play,before,after}){
    const current=React.useRef(null);
    React.useLayoutEffect(()=>{
      const n=current.current;
      if(n)n.parentElement.scrollTop=Math.max(0,n.offsetTop-n.clientHeight);
    },[at,rows.length]);
    return h('div',{className:'ember-parts'},before,rows.map(({id,part},i)=>{
      const active=i===at,seconds=part?.files?.[0]?.duration||part?.duration;
      return h('a',{key:id+'-'+i,href:href(id,i),'aria-current':active?'step':undefined,ref:active?current:null,
        onClick:e=>{
          if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
          if(active||play)e.preventDefault();
          if(!active&&play)play(id,i);
        }},
        h('b',null,active?'▶':first+i),
        h('div',null,part?.paths?.screenshot&&h('img',{src:part.paths.screenshot,alt:'',loading:'lazy'}),seconds>0&&h('time',null,clock(seconds))),
        h('span',null,part?.title||part?.files?.[0]?.basename||word+(first+i)));
    }),after);
  }
  function MovieShelf({movie:q,scene,fr}){
    const [parts,setParts]=React.useState([]);
    const [films,setFilms]=React.useState([]);
    const [failed,fail]=React.useState(false);
    const [attempt,retry]=React.useReducer(n=>n+1,0);
    const ids=q.ids.map(String),at=ids.indexOf(String(scene.id));
    const modern=Array.isArray(q.items);
    const command=(action,id)=>window.dispatchEvent(new CustomEvent('movies:queue-command',{detail:{action,id}}));
    React.useEffect(()=>{
      const c=new AbortController();
      fail(false);setParts([]);setFilms([]);
      gql('query EmberMovie($id:ID!){findGroup(id:$id){'+filmFields+' scenes{'+sceneFields+' title files{duration basename} paths{screenshot}}}}',{id:String(q.gid)},c.signal)
        .then(async({findGroup:g})=>{
          if(c.signal.aborted)return;
          if(!g)throw Error('Missing group');
          setParts(g.scenes);
          const items=await relatedFilms(g,q,c.signal);
          if(!c.signal.aborted)setFilms(items);
        }).catch(()=>{if(!c.signal.aborted)fail(true)});
      return ()=>c.abort();
    },[q,attempt]);
    const data=new Map([...(q.items||[]),...parts].map(p=>[String(p.id),p]));
    return h(React.Fragment,null,h(WatchTools,{scene,fr}),
      h('aside',{className:'ember-rail ember-film','data-ember-movie-queue':'','aria-label':fr?'Liste de lecture du film':'Film playlist'},
        h('header',null,h('a',{href:'/groups/'+q.gid},q.name||(fr?'Film':'Movie')),
          h('small',null,(fr?'Scène ':'Scene ')+(at+1)+' / '+ids.length),
          h('button',{type:'button',onClick:()=>{command('stop');if(!modern)document.querySelector('#mv-queue [data-a="stop"]')?.click()}},fr?'Quitter le film':'Exit movie')),
        h(Parts,{rows:ids.map(id=>({id,part:data.get(id)})),at,word:fr?'Scène ':'Scene ',href:id=>'/scenes/'+id,
          play:modern&&(id=>command('play',id))})),
      failed&&h('button',{type:'button',className:'btn btn-secondary ember-films',onClick:retry},fr?'Réessayer les films similaires':'Retry similar movies'),
      films.length>0&&h('section',{className:'ember-films'},h('h3',null,fr?'Films similaires':'Similar movies'),
        h('div',null,films.map(g=>h('a',{key:g.id,href:'/groups/'+g.id},
          h('img',{loading:'lazy',alt:'',src:g.front_image_path,onLoad:e=>{const img=e.currentTarget;img.classList.toggle('ember-wide-cover',img.naturalWidth>img.naturalHeight)}}),
          h('strong',null,g.name),h('small',null,g.scene_count+(fr?' scène':' scene')+(g.scene_count>1?'s':'')))))));
  }

  // Stash's own queue, when it holds every video of one performer and plays on.
  // The address carries it, so it survives a reload and needs no storage.
  function readPerformer(search){
    try{
      const p=new URLSearchParams(search),rules=p.getAll('qfc');
      if(rules.length!==1||p.get('qfq'))return null;
      // Stash writes ( ) for { } outside the texts.
      const rule=JSON.parse(rules[0].replace(/"(?:\\.|[^"\\])*"|[()]/g,c=>c==='('?'{':c===')'?'}':c));
      const [who,...others]=rule.value.items;
      if(rule.type!=='performers'||!/^INCLUDES/.test(rule.modifier)||others.length||rule.value.excluded?.length||!/^\d+$/.test(who.id))return null;
      return {id:String(who.id),name:String(who.label)};
    }catch{return null}
  }
  const totals=new Map();
  function PerformerQueue({scene,fr,who,queue}){
    const {useHistory}=api.libraries.ReactRouterDOM,history=useHistory();
    const [total,setTotal]=React.useState(totals.get(who.id));
    React.useEffect(()=>{
      const c=new AbortController();
      gql('query EmberPerformerTotal($id:ID!){findPerformer(id:$id){scene_count}}',{id:who.id},c.signal)
        .then(({findPerformer:p})=>{if(p&&!c.signal.aborted){totals.set(who.id,p.scene_count);setTotal(p.scene_count)}}).catch(()=>{});
      return ()=>c.abort();
    },[who.id]);
    const scenes=queue.queueScenes||[],first=queue.queueStart||1;
    const at=scenes.findIndex(s=>s.id===scene.id);
    const href=(id,i)=>{
      const p=new URLSearchParams(history.location.search);
      // Stash reads its queue 40 videos at a time.
      p.set('qfp',Math.floor((first-1+i)/40)+1);
      p.set('autoplay','true');p.set('continue','true');p.delete('t');
      return '/scenes/'+id+'?'+p;
    };
    const more=(label,load)=>h('button',{type:'button',onClick:()=>load()},label);
    // The player's own buttons, too small on a phone. Stash loads the next 40 videos when needed.
    // A video without a file has no player.
    const press=name=>()=>(document.querySelector('.VideoPlayer .video-js')?.player?.skipButtons?.()[name]||queue[name.replace('on','onQueue')])?.();
    const skip={previous:at>=0&&first+at>1&&press('onPrevious'),next:at>=0&&(at<scenes.length-1||queue.queueHasMoreScenes)&&press('onNext')};
    return h(React.Fragment,null,h(WatchTools,{scene,fr,skip}),
      h('aside',{className:'ember-rail ember-film','data-ember-performer-queue':'','aria-label':fr?'Liste de lecture':'Playlist'},
        h('header',null,h('a',{href:'/performers/'+who.id},who.name),
          h('small',null,at<0?'':(fr?'Vidéo ':'Video ')+(first+at)+(total?' / '+total:'')),
          h('button',{type:'button',onClick:()=>{queue.setContinuePlaylist(false);history.replace('/scenes/'+scene.id)}},fr?'Quitter la liste':'Exit playlist')),
        h(Parts,{rows:scenes.map(part=>({id:part.id,part})),at,first,word:fr?'Vidéo ':'Video ',href,
          play:(id,i)=>history.replace(href(id,i)),
          before:first>1&&more(fr?'Vidéos précédentes':'Previous videos',queue.onQueueLessScenes),
          after:queue.queueHasMoreScenes&&more(fr?'Vidéos suivantes':'More videos',queue.onQueueMoreScenes)})));
  }

  function ConnectedShelf({scene,queue}) {
    const {data}=api.GQL.useConfigurationQuery({fetchPolicy:'cache-only'});
    const search=api.libraries?.ReactRouterDOM?.useLocation?.().search||'';
    const options=data?.configuration?.plugins?.['stash-ember'];
    if(options?.nativeWatch)return null;
    const fr=data?.configuration?.interface?.language?.startsWith('fr');
    const who=queue.continuePlaylist?readPerformer(search):null;
    if(who)return h(React.Fragment,null,h(VideoInfo,{fr}),h(PerformerQueue,{scene,fr,who,queue}));
    return h(React.Fragment,null,h(VideoInfo,{fr}),h(Recommendations,{scene,fr,stacked:options?.stackRecommendations}));
  }
  function Recommendations({scene,fr,stacked}) {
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
    const enabled=service?.version===1;
    React.useLayoutEffect(()=>{
      setResult(null);
      if(!enabled)return;
      const c=new AbortController();
      let release;
      try{release=service.claimScenePage(scene.id)}catch{setResult(false);return}
      if(movie)return ()=>release();
      const rows=list=>Array.isArray(list)?list.filter(x=>/^\d+$/.test(x?.id)).map(x=>({id:String(x.id)})):[];
      (async()=>service.getSceneRecommendations(scene.id,{limit:12,signal:c.signal}))()
        .then(({sceneId,similar,forYou})=>{
          if(!Array.isArray(similar)&&!Array.isArray(forYou))throw Error('Discovery');
          if(!c.signal.aborted)setResult({sceneId,similar:rows(similar),forYou:rows(forYou)});
        })
        .catch(()=>{if(!c.signal.aborted){release();setResult(false)}});
      return ()=>{c.abort();release()};
    },[enabled,scene.id,service,revision,movie]);
    const choices=result?.sceneId===String(scene.id)?result:null;
    const ids=choices?[...choices.similar,...choices.forYou].map(x=>Number(x.id)):[];
    const {data,error,loading}=api.GQL.useFindScenesQuery({
      variables:{scene_ids:ids,filter:{per_page:ids.length||1}},
      skip:!!movie||!enabled||!ids.length,fetchPolicy:'cache-first'
    });
    if(movie)return h(MovieShelf,{scene,movie,fr});
    if(!enabled||result===false)return h(Shelf,{scene,fr});
    if(error)return h(React.Fragment,null,h(Shelf,{scene,fr}),h('button',{className:'btn btn-secondary order-last',onClick:refresh},fr?'Réessayer':'Retry'));
    if(!choices||loading||!ids.length)return h(LoneTools,{scene,fr});
    const found=new Map((data?.findScenes?.scenes||[]).map(s=>[String(s.id),s]));
    const section=(key,title)=>{
      const items=choices[key].map(x=>found.get(x.id)).filter(Boolean);
      return items.length?h('section',{key,'data-discovery-section':key,className:'ember-shelf '+(key==='forYou'?(stacked?'ember-rail ember-below':'ember-rail'):'ember-more')},
        h('h5',null,title),items.map(card)):null;
    };
    return h(React.Fragment,null,h(choices.forYou.length?WatchTools:LoneTools,{scene,fr}),section('similar',fr?'Vidéos similaires':'Similar videos'),
      section('forYou',fr?'Recommandées pour toi':'Recommended for you'));
  }


  // An empty rail keeps the single-column grid when nothing is recommended.
  const LoneTools=props=>h(React.Fragment,null,h(WatchTools,props),h('aside',{className:'ember-rail ember-below ember-empty',hidden:true}));
  function Shelf({scene,fr}) {
    const [related,setRelated]=React.useState(false);
    React.useEffect(()=>{
      const check=()=>setRelated(!!document.querySelector('.sd-scene-related[data-scene="'+scene.id+'"]'));
      check();
      const observer=new MutationObserver(check);
      observer.observe(document.querySelector('#root')||document.body,{childList:true,subtree:true});
      return ()=>observer.disconnect();
    },[scene.id]);
    // Stash refuses the whole list when one of its videos was deleted.
    const [stale,setStale]=React.useState(false);
    const chosen=React.useMemo(()=>related||stale?[]:discoverySelection(scene),[scene.id,related,stale]);
    const studio = scene.studio?.id;
    const artist = scene.performers?.[0]?.id;
    const field = studio ? 'studios' : 'performers';
    const id = studio || artist;
    const {data,error} = api.GQL.useFindScenesQuery({
      variables:chosen.length?{scene_ids:chosen,filter:{per_page:chosen.length}}:{filter:{per_page:9,sort:'date',direction:'DESC'},
        scene_filter:{[field]:{value:[String(id)],modifier:'INCLUDES'}}},
      skip:!chosen.length && !id, fetchPolicy:'cache-first'
    });
    React.useEffect(()=>{if(error&&chosen.length)setStale(true)},[error,chosen]);
    const found=data?.findScenes?.scenes || [];
    const items = chosen.length ? chosen.map(id=>found.find(s=>Number(s.id)===id)).filter(Boolean) : data?.findScenes?.scenes?.filter(s=>s.id!==scene.id).slice(0,8);
    if (error || !items?.length) return h(LoneTools,{scene,fr});
    const heading = chosen.length ? (fr?'Pour toi · Discovery':'For you · Discovery') : studio ? (fr?'Du même studio':'Same studio') : (fr?'Avec cet artiste':'Same performer');
    return h(React.Fragment,null,
      h(WatchTools,{scene,fr}),h('aside',{className:'ember-shelf ember-rail'},h('h5',null,heading),items.slice(0,2).map(card)),
      !related && items.length>2 && h('section',{className:'ember-shelf ember-more'},h('h5',null,chosen.length?h('a',{href:'/plugins/discovery'},fr?'Explorer Discovery ›':'Explore Discovery ›'):heading),items.slice(2).map(card)));
  }
  api.patch.after('ScenePage',(props,...rest)=>props.scene && !props.collapsed
    ? h(React.Fragment,null,rest.at(-1),h(ConnectedShelf,{scene:props.scene,queue:props,key:props.scene.id})) : rest.at(-1));
})();



});
/* Display only. Never change plugin preferences or library metadata. */
section(() => {
  const has=id=>!!document.querySelector('script[src*="/plugin/'+id+'/javascript"]');
  function link(path,label,cls){
    const node=el('a',cls,label);
    node.href=path;
    return node;
  }
  const sources={
    scenes:['findScenes','id title files{basename} paths{screenshot}',4,'date'],
    tags:['findTags','id name image_path scene_count',18,'scenes_count'],
    performers:['findPerformers','id name image_path scene_count',6,'scenes_count'],
    studios:['findStudios','id name image_path scene_count',6,'scenes_count'],
    galleries:['findGalleries','id title image_count files{basename} folder{basename} paths{cover}',8,'date']
  };
  const memo=new Map();
  function entries(kind){
    const [field,selection,n,sort]=sources[kind];
    const hit=memo.get(kind);
    if(hit && Date.now()-hit.time<60000)return hit.result;
    const result=gql('query EmberMenu { '+field+'(filter:{per_page:'+n+',sort:"'+sort+'",direction:DESC}){'+kind+'{'+selection+'}}}').then(data=>data[field][kind]);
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
    text.append(el('strong',null,item.title||item.name||item.files?.[0]?.basename||item.folder?.basename||'#'+item.id));
    const count=item.scene_count??item.image_count;
    if(count!=null)text.append(el('small',null,count+' '+(kind==='galleries'?'photo':fr?'vidéo':'video')+((fr?count>1:count!==1)?'s':'')));
    a.append(text);
    return a;
  }
  function attachMenu(bar,fr) {
    let timer,active,panel;
    // The bar outlives its entries: drop the previous listeners.
    bar.emberMenu?.abort();
    const {signal}=bar.emberMenu=new AbortController();
    signal.addEventListener('abort',close);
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
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape'||!active)return;
      const a=active,inside=panel.contains(document.activeElement);
      close();
      if(inside)a.focus();
    },{signal});
    document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target))close()},{signal});
    // The page changes without a reload: let the link work, then close.
    bar.addEventListener('click',e=>{if(!(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey))setTimeout(close)},{signal});
    bar.onmouseleave=close;
    bar.addEventListener('focusout',e=>{if(e.relatedTarget&&!bar.contains(e.relatedTarget))close()},{signal});
    bar.addEventListener('focusin',e=>{if(active&&e.target!==active&&!panel.contains(e.target))close()},{signal});
  }
  function decorate(fr){
    const type=location.pathname.match(/^\/(scenes|tags|performers|galleries)\/?$/)?.[1];
    const grid=type && document.querySelector('.row.justify-content-center:has(> .grid-card)');
    const term=new URLSearchParams(location.search).get('q')||'';
    const previous=document.querySelector('.ember-browse:not(.ember-no-results)');
    const key=[type,fr,term].join('|');
    if(previous&&(!grid||previous.nextElementSibling!==grid||previous.dataset.key!==key))previous.remove();
    if(grid&&!grid.previousElementSibling?.classList.contains('ember-browse')){
      const block=el('section','ember-browse');
      block.dataset.key=key;
      const title=({scenes:fr?'Vidéos':'Videos',tags:fr?'Catégories':'Categories',performers:fr?'Artistes':'Performers',galleries:fr?'Albums photo':'Galleries'})[type];
      const heading=el('h3',null,term?term+' · '+title:title);
      block.append(heading);
      grid.before(block);
      if(type==='scenes'||type==='galleries'||type==='tags'&&!term){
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
    const listed=drawer?.querySelector('.ember-tools');
    if(drawer&&innerWidth<1200&&listed?.dataset.fr!==String(fr)){
      listed?.remove();
      const tools=el('div','ember-tools');
      tools.dataset.fr=fr;
      tools.append(link('/tags',fr?'Catégories':'Categories'));
      if(has('discovery'))tools.append(link('/plugins/discovery?mixed=1',fr?'À la une':'Featured'));
      if(has('Insights'))tools.append(link('/stats?tab=library','Insights'));
      drawer.append(tools);
    }
  }
  // Stash still shows the previous count while it loads, so wait for a settled zero.
  let settle;
  function noResults(fr,settled){
    clearTimeout(settle);
    const term=/^\/(scenes|groups|tags|performers|studios|images|galleries)\/?$/.test(location.pathname)&&new URLSearchParams(location.search).get('q');
    const count=term&&!document.querySelector('.item-list-container :is(.LoadingIndicator,.grid-card)')&&
      document.querySelector('.item-list-container .paginationIndex');
    const text=count&&/^0-0\D/.test(count.textContent)?(fr?'Aucun résultat pour « '+term+' »':'No results for “'+term+'”'):'';
    const old=document.querySelector('.ember-no-results');
    if(old?.textContent===text)return;
    old?.remove();
    if(!count)return;
    if(!settled){settle=setTimeout(noResults,200,fr,true);return}
    if(!text)return;
    const note=el('section','ember-browse ember-no-results');
    note.setAttribute('role','status');
    note.append(el('h3',null,text));
    count.parentElement.after(note);
  }
  // Stash's own queue does the work: next and previous in its player, then the next video on its own.
  function playAll(id,name,first,fr){
    const url=first&&window.PluginApi?.utils?.NavUtils?.makePerformerScenesUrl?.({id,name});
    const rule=url&&new URL(url,location.origin).searchParams.get('c');
    if(!rule)return null;
    const a=link('/scenes/'+first+'?'+new URLSearchParams({qsort:'date',qsortd:'desc',qfc:rule,qfp:1,autoplay:true,continue:true}),fr?'▶ Tout lire':'▶ Play all');
    a.className='ember-play-all';
    a.addEventListener('click',()=>{
      // A movie still queued by Movies Toolkit would take over at the end of a shared video.
      if(!sessionStorage.getItem('moviesQueue'))return;
      dispatchEvent(new CustomEvent('movies:queue-command',{detail:{action:'stop'}}));
      sessionStorage.removeItem('moviesQueue');
    });
    return a;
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
    const performer=kind==='performers';
    gql('query EmberProfile($id:ID!'+(performer?',$of:SceneFilterType':'')+'){'+field+'(id:$id){name scene_count image_count gallery_count}'+
      (performer?'findScenes(scene_filter:$of,filter:{per_page:1,sort:"date",direction:DESC}){scenes{id}}':'')+'}',
      performer?{id,of:{performers:{value:[id],modifier:'INCLUDES_ALL'},file_count:{value:0,modifier:'GREATER_THAN'}}}:{id}).then(data=>{
      if(!metrics.isConnected||!data[field])return;
      const play=playAll(id,data[field].name,data.findScenes?.scenes[0]?.id,fr);
      if(play)metrics.append(play);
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
    // Its message stands where the title goes: clear it first.
    noResults(fr);
    decorate(fr);
    let bar = nav.querySelector('.ember-sections');
    if (!nav.classList.contains('scl-nav') || innerWidth < 1200) {
      bar?.emberMenu?.abort();
      bar?.remove();
      return;
    }
    const routes = [...nav.querySelectorAll('.navbar-collapse a[href]')];
    const current = location.pathname;
    const entries = [['/',fr?'Accueil':'Home']];
    for (const route of ['/scenes','/groups','/tags','/performers','/studios','/images','/galleries']) {
      const item = routes.find(n=>n.getAttribute('href')===route && !n.closest('.scl-source,[hidden]'));
      const label = item?.textContent.trim();
      if(route==='/tags'&&item)entries.push([route,fr?'Catégories':'Categories']);
      else if(label)entries.push([route,route==='/scenes'?(fr?'Vidéos':'Videos'):route==='/performers'?(fr?'Artistes':'Performers'):label]);
    }
    if(has('discovery'))entries.push(['/plugins/discovery?mixed=1',fr?'À la une':'Featured']);
    if(has('Insights'))entries.push(['/stats','Insights']);
    if (entries.length===1) { bar?.emberMenu?.abort(); bar?.remove(); return; }
    const key = JSON.stringify([fr,entries]);
    const mark = () => {
      for (const a of bar.querySelectorAll(':scope > a')) {
        const route = a.getAttribute('href');
        if (current===route.split('?')[0] || current.startsWith(route+'/')) a.setAttribute('aria-current','page');
        else a.removeAttribute('aria-current');
      }
    };
    // Rebuilding under the pointer would open the menu again.
    if (bar?.dataset.routes===key) { mark(); return; }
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
      return a;
    }));
    mark();
    attachMenu(bar,fr);
  }
  function schedule() {
    if (!timer) timer=requestAnimationFrame(()=>{timer=0;refresh()});
  }
  new MutationObserver(records=>{
    // Stash translates its menu in place once the new language has loaded.
    if(records.some(r=>r.target===document.documentElement || r.target.closest?.('.top-nav,.detail-header') ||
       r.type==='characterData'&&r.target.parentElement?.closest('.navbar-collapse') ||
       [...r.addedNodes,...r.removedNodes].some(n=>n.matches?.('.grid-card,.top-nav,.detail-container,.row,.LoadingIndicator,.paginationIndex') || n.querySelector?.('.detail-container,.grid-card,.top-nav,.LoadingIndicator,.paginationIndex')))) schedule();
    else if(location.pathname+location.search!==lastPath) schedule();
    lastPath=location.pathname+location.search;
  }).observe(document.documentElement,{childList:true,subtree:true,characterData:true,attributeFilter:['data-ember-locale','aria-expanded','hidden']});
  let lastPath=location.pathname+location.search;
  document.addEventListener('transitionend',e=>{if(e.target.matches?.('.navbar-collapse'))schedule()});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('popstate',schedule);
  addEventListener('ember:address',schedule);
  schedule();
});




/* Discovery already owns the first home row. Keep its controls and cards. */
section(() => {
  let scheduled=false;
  function refresh(){
    scheduled=false;
    const home=document.querySelector('.sd-home');
    const fr=isFrench();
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
});
/* Shared server artwork, kept separate from library metadata. */
section(() => {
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
  // Artwork stays in memory for a minute, up to about 48 MB: the oldest entries leave first.
  const known=new Map();
  const recent=entry=>Date.now()-entry.time<60000;
  function remember(key,value){
    const entry={value,time:Date.now(),size:0};
    known.delete(key);known.set(key,entry);
    value.then(src=>{
      entry.size=src?.length||0;
      let total=0;
      for(const [k,e] of [...known].reverse()){
        total+=e.size;
        if(total>48e6||!recent(e))known.delete(k);
      }
    },()=>{if(known.get(key)===entry)known.delete(key)});
    return value;
  }
  function art(key,fresh=false){
    const entry=known.get(key);
    return !fresh&&entry&&recent(entry)?entry.value:remember(key,load(key));
  }
  function load(key){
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
    // Stash's policy blocks fetch() to other hosts, but lets a CORS image into a canvas.
    if(new URL(src).origin!==location.origin){
      const i=el('img');i.crossOrigin='anonymous';i.referrerPolicy='no-referrer';i.src=src;
      await i.decode();
      const c=el('canvas'),scale=Math.min(1,2560/Math.max(i.naturalWidth,i.naturalHeight));
      c.width=Math.max(1,Math.round(i.naturalWidth*scale));c.height=Math.max(1,Math.round(i.naturalHeight*scale));
      c.getContext('2d').drawImage(i,0,0,c.width,c.height);
      return c.toDataURL('image/webp',.92);
    }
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
    const i=el('img');i.alt='';i.referrerPolicy='no-referrer';i.src=src;return i;
  };
  function valid(src){
    if(/^data:image\/(jpeg|png|webp|gif);base64,/i.test(src))return src;
    const u=new URL(src);
    if((u.protocol!=='https:'&&u.origin!==location.origin)||u.username||u.password)throw Error('URL');
    return u.href;
  }
  async function sources(kind,id,display){
    const studio=kind==='studios',field=studio?'findStudio':'findPerformer';
    const meta=await gql('query Artwork($id:ID!){configuration{general{stashBoxes{endpoint}}} '+field+'(id:$id){name stash_ids{endpoint stash_id}}}',{id});
    const profile=meta[field];
    for(const {endpoint} of meta.configuration.general.stashBoxes){
      const host=new URL(endpoint).hostname;
      if(!/(^|\.)(stashdb\.org|theporndb\.net|theporndb\.com)$/i.test(host))continue;
      const match=profile.stash_ids.find(x=>x.endpoint===endpoint);
      const op=studio?'scrapeSingleStudio':'scrapeSinglePerformer';
      display(host.includes('stashdb')?'StashDB':'TPDB',async()=>{
        const result=await gql('query Suggestions($src:ScraperSourceInput!,$q:String!){'+op+'(source:$src,input:{query:$q}){name remote_site_id '+(studio?'image':'images')+'}}',
          {src:{stash_box_endpoint:endpoint},q:studio&&match?match.stash_id:profile.name});
        return result[op].filter(x=>match&&x.remote_site_id?x.remote_site_id===match.stash_id:x.name?.toLowerCase()===profile.name.toLowerCase())
          .flatMap(x=>studio?[x.image]:x.images||[]).filter(Boolean).slice(0,12);
      });
    }
  }
  function editor(kind,id){
    const key=kind+'/'+id,tag=kind==='tags';
    const d=el('dialog','ember-art-editor');
    const line=el('div','ember-art-row'),options=el('div','ember-art-row'),choices=el('div','ember-choices');
    const preview=el('div','ember-art-preview'),info=el('p','',t('Shared on this Stash server.','Partagée sur tous les appareils de ce serveur Stash.'));
    const file=el('input');file.type='file';file.accept='image/jpeg,image/png,image/webp,image/gif';
    const url=el('input');url.type='url';url.placeholder=t('Direct HTTPS image URL','Lien HTTPS direct vers l’image');
    const action=(parent,text,fn)=>{
      const b=el('button','btn btn-secondary',text);b.type='button';b.onclick=fn;parent.append(b);return b;
    };
    const footer=el('div','ember-art-row');
    const heading=el('h3','',tag?t('Category cover','Couverture de catégorie'):t('Banner','Bannière'));
    heading.id='ember-art-title';d.setAttribute('aria-labelledby',heading.id);
    info.setAttribute('role','status');
    file.setAttribute('aria-label',t('Image file','Fichier image'));url.setAttribute('aria-label',url.placeholder);
    d.append(heading,info,preview,file,line,options,choices,footer);
    document.body.append(d);
    let pending,attempt=0,importing=false,busy=false,stored=true;
    function fail(src){
      info.textContent=!src?t('Paste an image link first.','Colle d’abord le lien d’une image.'):
        /^data:/i.test(src)?t('Image unavailable: this file is not a readable JPEG, PNG, WebP or GIF.','Image indisponible : ce fichier n’est pas un JPEG, PNG, WebP ou GIF lisible.'):
        !/^https:/i.test(src)?t('Image unavailable: the link must start with https://','Image indisponible : le lien doit commencer par https://'):
        t('Image unavailable at this link. Try a local file.','Image indisponible à ce lien. Essaie un fichier local.');
    }
    async function select(src,old=false){
      importing=old;
      const n=++attempt;save.disabled=true;
      try{
        const safe=valid(src),img=image(safe);
        await img.decode();
        if(n!==attempt)return;
        preview.replaceChildren(img);pending=safe;save.disabled=false;
        info.textContent=t('Shared on this Stash server.','Partagée sur tous les appareils de ce serveur Stash.');
      }catch{if(n===attempt)fail(src)}
    }
    file.onchange=()=>{
      const f=file.files[0];if(!f)return;
      if(f.size>8*1024*1024){info.textContent=t('Maximum 8 MB','Maximum 8 Mo');save.disabled=true;return}
      const r=new FileReader();r.onload=()=>select(r.result);r.onerror=()=>fail('data:');r.readAsDataURL(f);
    };
    line.append(url);action(line,t('Preview','Aperçu'),()=>select(url.value.trim()));
    url.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();select(url.value.trim())}};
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
        }catch{info.textContent=name+t(' is unavailable. Try a link or a local file.',' est indisponible. Essaie un lien ou un fichier local.')}finally{b.disabled=false}
      });
    }).catch(()=>{});
    async function commit(value){
      try{
        if(busy)return;
        busy=true;
        const data=value===null?null:await bytes(value).catch(()=>{});
        if(data===undefined){info.textContent=t('This image could not be copied. Try a local file (8 MB max).','Cette image n’a pas pu être copiée. Essaie un fichier local (8 Mo max).');return}
        const result=await server(data===null?{action:'reset',key}:{action:importing?'import':'save',key,value:data});
        if(result!==true){info.textContent=t('Already saved on server. Reload.','Déjà enregistrée sur le serveur. Actualise la page.');return}
        await legacy(key,true).catch(()=>{});
        remember(key,Promise.resolve(data));
        for(const n of document.querySelectorAll('[data-ember-art="'+key+'"]')){n.removeAttribute('data-ember-art');n.querySelector(':scope > .ember-artwork')?.remove()}
        d.close();schedule();
      }catch{info.textContent=t('Server save failed. Check that Python 3 is installed on the Stash server and that you are still signed in.','Échec de l’enregistrement serveur. Vérifie que Python 3 est installé sur le serveur Stash et que tu es toujours connecté.')}finally{busy=false}
    }
    action(footer,t('Cancel','Annuler'),()=>d.close());
    action(footer,tag?t('Graphic cover','Couverture graphique'):t('Scene mosaic','Mosaïque de scènes'),()=>{
      if(!stored||confirm(t('Delete the saved image for everyone on this server?','Supprimer l’image enregistrée pour tous les utilisateurs de ce serveur ?')))commit(null);
    });
    const save=action(footer,t('Save','Enregistrer'),()=>commit(pending));
    save.className='btn btn-primary';save.disabled=true;
    // The browser's Back button changes the page under the dialog.
    const leave=()=>d.close();
    addEventListener('popstate',leave);
    d.onclose=()=>{removeEventListener('popstate',leave);d.remove()};d.showModal();
    art(key,true).then(async src=>{
      stored=!!src;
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
    const layer=el('div','ember-artwork');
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
      const data=await gql('query BannerScenes($id:ID!){findScenes(filter:{per_page:12,sort:"date",direction:DESC},scene_filter:{'+kind+':{value:[$id],modifier:INCLUDES}}){scenes{paths{screenshot}}}}',{id});
      const pics=data.findScenes.scenes.map(s=>s.paths?.screenshot).filter(Boolean);
      if(!layer.isConnected||!pics.length)return;
      const cols=Math.min(6,Math.ceil(pics.length/2));
      layer.style.gridTemplateColumns='repeat('+cols+',minmax(0,1fr))';
      for(const path of pics)layer.append(image(path));
    }catch{}
  }
  function tagOf(host){
    const href=(host.matches('a')?host:host.closest('.tag-card')?.querySelector('a[href^="/tags/"]'))?.pathname;
    return href?.match(/^\/tags\/(\d+)/)?.[1];
  }
  const near=new IntersectionObserver(entries=>{
    for(const {isIntersecting,target} of entries){
      if(!isIntersecting)continue;
      near.unobserve(target);
      const id=tagOf(target);
      if(id)paint(target,'tags',id);
    }
  },{rootMargin:'400px'});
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
            btn=el('button','ember-pick');btn.type='button';host.append(btn);
          }
          const label=kind==='tags'?t('Choose cover','Choisir la couverture'):t('Banner','Bannière');
          if(btn.textContent!==label)btn.textContent=label;
          btn.onclick=()=>editor(kind,id);
        }
      }
    }
    for(const host of document.querySelectorAll('.tag-card .thumbnail-section,.ember-preview[href^="/tags/"]')){
      const id=tagOf(host);
      if(id&&host.dataset.emberArt!=='tags/'+id)near.observe(host);
    }
  }
  let frame=0;
  function schedule(){if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw()})}
  const selector='.tag-card,.detail-header,.ember-preview,.detail-container';
  new MutationObserver(rs=>{
    if(rs.some(r=>[...r.addedNodes].some(n=>n.matches?.(selector)||n.querySelector?.(selector))||r.target.closest?.('.detail-header,.tag-card')))schedule();
  }).observe(document.documentElement,{childList:true,subtree:true});
  addEventListener('popstate',schedule);schedule();
});

/* Home history comes from Stash, separately from Discovery's rankings. */
section(() => {
  const api=window.PluginApi;
  if(!api?.patch?.after || !api.GQL?.useConfigurationQuery)return;
  const R=api.React,h=R.createElement;
  const duration=s=>Number(s.files?.[0]?.duration)||0;
  const continuing=s=>s.resume_time>0 && duration(s)>0 && s.resume_time<duration(s)*.95;
  async function load(resume,signal){
    const scenes=[];
    const filter=resume?{resume_time:{modifier:'GREATER_THAN',value:0}}:
      {play_count:{modifier:'GREATER_THAN',value:0},rating100:{modifier:'GREATER_THAN',value:79}};
    for(let page=1;page<=6 && scenes.length<12;page++){
      const {findScenes:data}=await gql('query EmberHistory($f:FindFilterType!,$s:SceneFilterType!){findScenes(filter:$f,scene_filter:$s){count scenes{id title rating100 play_count resume_time files{basename duration} paths{screenshot}}}}',
        {f:{page,per_page:60,sort:resume?'last_played_at':'rating',direction:'DESC'},s:filter},signal);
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
      return h('button',{type:'button','aria-disabled':edges[i],
        'aria-label':title+' · '+(i?(fr?'Suivant':'Next'):(fr?'Précédent':'Previous')),
        onClick:()=>!edges[i]&&ref.current.scrollBy({left:(i?1:-1)*ref.current.clientWidth})},i?'›':'‹');
    }
    return h('section',{className:'ember-history','aria-label':title,'data-history':resume?'resume':'again'},
      h('header',null,h('h3',null,title),!resume&&h('small',null,fr?'★ 4/5 et plus':'★ 4/5 or higher'),
        (!edges[0]||!edges[1])&&h('div',null,arrow(0),arrow(1))),
      h('div',{className:'ember-history-track',ref,onScroll:check},rows.map(s=>{
        const start=resume?s.resume_time:0.01;
        const caption=s.title||s.files[0].basename||'#'+s.id;
        return h('a',{href:'/scenes/'+s.id+'?t='+start,key:s.id,title:caption+' · '+(resume?clock(start):label)},
          h('div',null,h('img',{src:s.paths?.screenshot,loading:'lazy',alt:''}),
            h('time',null,clock(duration(s))),
            resume&&h('i',{'aria-hidden':true,style:{width:(100*s.resume_time/duration(s))+'%'}})),
          h('span',null,caption),
          h('small',null,resume?label+' · '+clock(duration(s)-start):'★ '+(s.rating100/20).toLocaleString(fr?'fr':'en')+'/5 · '+label));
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
});

/* Studio fallbacks are views of local Stash assets. No generated logo is saved. */
section(() => {
  if (window.__emberStudios) return;
  window.__emberStudios = true;
  let pending;
  function missing() {
    if(!pending) pending=gql('query EmberMissing {findStudios(studio_filter:{is_missing:"image"},filter:{per_page:-1,sort:"name"}){studios{id name scene_count}}}')
      .then(d=>new Map(d.findStudios.studios.map(s=>[s.id,s])))
      .catch(e=>{pending=null;throw e});
    return pending;
  }
  const queue=new Map(),cache=new Map();
  let running=false;
  async function flush(){
    if(running)return;
    running=true;
    while(queue.size){
      const ids=[...queue.keys()].slice(0,8);
      try {
        const d=await gql('query EmberStudioStill { '+ids.map(id=>'s'+id+':findScenes(scene_filter:{studios:{value:["'+id+'"],modifier:INCLUDES,depth:0}},filter:{per_page:4,sort:"date",direction:DESC}){scenes{id studio{id} paths{screenshot vtt sprite} performers{id name}}}').join(' ')+' }');
        for(const id of ids)queue.get(id)(d['s'+id].scenes.filter(s=>s.studio?.id===id));
      } catch {
        for(const id of ids){cache.delete(id);queue.get(id)([])}
      }
      ids.forEach(id=>queue.delete(id));
    }
    running=false;
  }
  function samples(id){
    if(!/^\d+$/.test(id))return Promise.resolve([]);
    if(!cache.has(id)){
      cache.set(id,new Promise(resolve=>queue.set(id,resolve)));
      if(!running&&queue.size===1)setTimeout(flush,45);
    }
    return cache.get(id);
  }
  function local(path){
    if(!path)throw Error('missing');
    const u=new URL(path,location.href);
    if(u.origin!==location.origin||!u.pathname.startsWith('/scene/'))throw Error('not local');
    return u.href;
  }
  async function still(path){
    const src=local(path);
    const i=new Image();
    i.src=src;
    await i.decode();
    return i;
  }
  async function frames(paths){
    const r=await fetch(local(paths.vtt));
    if(!r.ok)throw Error('vtt');
    const cues=[...(await r.text()).matchAll(/#xywh=(\d+),(\d+),(\d+),(\d+)/g)];
    if(cues.length<4)throw Error('cues');
    const sprite=await still(paths.sprite);
    return [.12,.37,.62,.87].map(f=>{
      const [x,y,w,h]=cues[Math.floor(f*cues.length)].slice(1).map(Number);
      if(!w||!h||x+w>sprite.naturalWidth||y+h>sprite.naturalHeight)throw Error('bounds');
      const crop=el('div','esm-cell'), i=sprite.cloneNode();
      crop.style.aspectRatio=w+'/'+h;
      i.style.cssText='position:absolute;width:'+(100*sprite.naturalWidth/w)+'%!important;height:'+(100*sprite.naturalHeight/h)+'%!important;left:'+(-100*x/w)+'%;top:'+(-100*y/h)+'%;max-width:none!important;max-height:none!important';
      crop.append(i);return crop;
    });
  }
  async function tiles(id){
    const scenes=await samples(id);
    if(!scenes.length)return;
    const grid=el('div','esm-grid');
    grid.setAttribute('aria-hidden','true');
    let cells=[];
    if(scenes.length===1){
      try{cells=await frames(scenes[0].paths)}catch{}
    }
    if(!cells.length){
      cells=(await Promise.all(scenes.map(async s=>{
        try{
          const r=await fetch(local(s.paths.screenshot));
          if(!r.ok||!/^image\/(jpeg|png|webp|gif|avif)/i.test(r.headers.get('Content-Type')||''))return;
          await r.blob();
          // Stash's policy blocks blob: images, so load the checked still by its address.
          const i=await still(s.paths.screenshot);
          const cell=el('div','esm-cell');cell.append(i);return cell;
        }catch{}
      }))).filter(Boolean);
    }
    if(!cells.length)return;
    grid.dataset.count=cells.length;
    grid.append(...cells);return grid;
  }
  const mounted=new Map();
  function remove(img){
    const entry=mounted.get(img);
    if(!entry)return;
    entry.grid?.remove();entry.resize?.disconnect();mounted.delete(img);
    img.classList.remove('esm-original');
    if(entry.parent&&!entry.parent.querySelector('.esm-grid'))entry.parent.classList.remove('esm-parent');
  }
  async function decorate(img){
    const id=img.src.match(/\/studio\/(\d+)\/image(?:[?#]|$)/)?.[1];
    // Stash marks its own placeholder: a studio with a real logo needs no lookup.
    if(!id||mounted.has(img)||!/[?&]default=true(&|$)/.test(img.src))return;
    const entry={src:img.src};
    mounted.set(img,entry);
    try {
      const grid=await tiles(id);
      if(!grid||!img.isConnected||mounted.get(img)!==entry||img.src!==entry.src)return;
      const parent=img.parentElement;
      if(getComputedStyle(parent).position==='static')parent.classList.add('esm-parent');
      entry.grid=grid;entry.parent=parent;
      img.classList.add('esm-original');
      parent.append(grid);
      function fit(){
        grid.style.left=img.offsetLeft+'px';grid.style.top=img.offsetTop+'px';
        grid.style.width=img.offsetWidth+'px';grid.style.height=img.offsetHeight+'px';
      }
      entry.resize=new ResizeObserver(fit);entry.resize.observe(img);entry.resize.observe(parent);fit();
    }catch{remove(img)}
  }
  const selector='img.studio-card-image,.ember-watch-actions a img,.ember-studios .ember-preview img,#studio-page .detail-header:not(.edit) .detail-header-image img.logo';
  const io=new IntersectionObserver(entries=>{
    for(const e of entries)if(e.isIntersecting){io.unobserve(e.target);decorate(e.target)}
  },{rootMargin:'150px'});
  function check(n){
    if(n.nodeType!==1)return;
    if(n.matches(selector))io.observe(n);
    n.querySelectorAll(selector).forEach(i=>io.observe(i));
  }
  new MutationObserver(rs=>{
    for(const r of rs){
      if(r.type==='attributes'){
        if(r.target.matches('img')&&mounted.get(r.target)?.src!==r.target.src){
          remove(r.target);if(r.target.matches(selector))io.observe(r.target);
        }
      } else {
        r.addedNodes.forEach(check);
        for(const n of r.removedNodes)if(n.nodeType===1){
          if(n.matches('img')){io.unobserve(n);remove(n)}
          for(const i of n.querySelectorAll('img')){io.unobserve(i);remove(i)}
        }
      }
    }
    install();
  }).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']});

  const route='/plugins/ember-studios';
  function install(){
    if(!/^\/studios\/?$/.test(location.pathname))return;
    const bar=document.querySelector('.filtered-list-toolbar');
    if(!bar||bar.querySelector('.esm-launch'))return;
    const link=el('a','btn btn-secondary esm-launch',t('Review studios','Revue des studios'));
    link.href=route;
    const entry=bar.querySelector('.stt-entry');
    if(entry)entry.before(link);else bar.append(link);
  }
  const clean=s=>s.normalize('NFKC').toLowerCase().replace(/^(fansdb|manyvids|hobbyporn|pornhub(?: premium)?):\s*/,'').replace(/\s*\((onlyfans|fansly|manyvids)\)$/,'').trim();
  const norm=s=>clean(s).replace(/[^\p{L}\p{N}]/gu,'');
  function button(text,run,cls=''){
    const b=el('button',cls,text);b.type='button';b.onclick=run;return b;
  }
  async function init(root){
    root.replaceChildren(el('p','',t('Loading studios…','Chargement des studios…')));
    pending=null;
    const [studios,local,review]=await Promise.all([missing(),gql('query EmberPortraits {findPerformers(filter:{per_page:-1}){performers{id name alias_list}} blank:findPerformers(performer_filter:{is_missing:"image"},filter:{per_page:-1}){performers{id}}}'),server({action:'reviewList'}).catch(()=>null)]);
    if(!root.isConnected)return;
    const absent=new Set(local.blank.performers.map(p=>p.id)),people=local.findPerformers.performers.filter(p=>!absent.has(p.id));
    const byId=new Map(),index=new Map();
    for(const p of people){
      byId.set(p.id,p);
      p.keys=[...new Set([p.name,...(p.alias_list||[])].map(norm).filter(Boolean))];
      for(const k of p.keys){
        if(!index.has(k))index.set(k,[]);
        index.get(k).push(p);
      }
    }
    const kept=new Set(review?.kept||[]),external=review?.external||{};
    const profiles=s=>(external[s.id]||[]).filter(p=>p.label===s.name);
    const exact=s=>index.get(norm(s.name))||[];
    const suggested=s=>exact(s).length||profiles(s).length;
    const header=el('header'),title=el('div'),home=el('a','',t('← Studios','← Studios'));
    home.href='/studios';title.append(home,el('h1','',t('Studio review','Revue des studios')));
    const count=el('strong'),intro=el('p','',t('Only studios without a logo. Choose a portrait after checking the name. The default preview uses local scene stills.','Studios sans logo uniquement. Vérifie le nom avant de choisir un portrait. L’aperçu par défaut utilise les captures locales.'));
    header.append(title,count);
    const tools=el('div','esm-tools'),search=el('input'),filters=el('select'),grid=el('div','esm-list'),foot=el('footer'),info=el('p','esm-info');
    info.setAttribute('role','status');
    search.type='search';search.placeholder=t('Find a studio','Rechercher un studio');search.setAttribute('aria-label',search.placeholder);
    filters.setAttribute('aria-label',t('Filter studios','Filtrer les studios'));
    const options=[
      [t('To review','À vérifier'),s=>!kept.has(s.id)],
      [t('Name matches','Noms correspondants'),s=>suggested(s)&&!kept.has(s.id)],
      [t('No scenes','Sans scène'),s=>!s.scene_count],
      [t('Kept as default','Affichage par défaut validé'),s=>kept.has(s.id)],
      [t('External profiles','Profils externes'),s=>profiles(s).length&&!kept.has(s.id)],
      [t('All','Tous'),()=>true]];
    tools.append(search,filters);
    root.replaceChildren(header,intro,tools,info,grid,foot);
    if(!review){
      const alert=el('p','',t('Choices cannot be saved: the Ember script did not answer. Check that Python 3 is installed on the Stash server.','Les choix ne peuvent pas être enregistrés : le script d’Ember ne répond pas. Vérifie que Python 3 est installé sur le serveur Stash.'));
      alert.setAttribute('role','alert');intro.after(alert);
    }
    let offset=0;
    const size=12;
    // Redrawing removes the focused button: continue from the card now at the same place.
    const land=(at,options)=>((grid.children[at]||grid.lastElementChild)?.querySelector('.esm-title')||search).focus(options);
    function draw(){
      const all=[...studios.values()].sort((a,b)=>Number(!!suggested(b))-Number(!!suggested(a))||a.name.localeCompare(b.name));
      const selected=Number(filters.value||0);
      filters.replaceChildren(...options.map(([label,fn],i)=>new Option(label+' · '+all.filter(fn).length,i)));
      filters.value=String(selected);
      const rows=all.filter(options[selected][1]).filter(s=>s.name.toLowerCase().includes(search.value.toLowerCase().trim()));
      if(offset>=rows.length)offset=Math.max(0,Math.floor((rows.length-1)/size)*size);
      count.textContent=all.length+t(' without a logo',' sans logo');
      grid.replaceChildren();
      if(!rows.length)grid.append(el('p','',t('No matching studios.','Aucun studio correspondant.')));
      for(const s of rows.slice(offset,offset+size))card(s);
      const move=step=>{offset+=step;draw();tools.scrollIntoView({block:'center'});land(0,{preventScroll:true})};
      const prev=button('‹ '+t('Previous','Précédent'),()=>move(-size)),next=button(t('Next','Suivant')+' ›',()=>move(size));
      prev.disabled=!offset;next.disabled=offset+size>=rows.length;
      foot.replaceChildren(prev,el('span','',(rows.length?offset+1:0)+'–'+Math.min(offset+size,rows.length)+' / '+rows.length),next);
    }
    function card(s){
      const article=el('article'),label=el('a','esm-title',s.name);
      label.href='/studios/'+s.id;label.target='_blank';label.rel='noopener';
      const meta=el('small','',s.scene_count+' '+t(s.scene_count===1?'scene':'scenes',s.scene_count<2?'scène':'scènes')),preview=el('div','esm-default',s.scene_count?t('Loading…','Chargement…'):t('No scenes','Sans scène'));
      const choices=el('div','esm-choices'),input=el('input'),results=el('div','esm-results');
      input.placeholder=t('Find a local performer','Chercher un artiste local');input.setAttribute('aria-label',input.placeholder+' · '+s.name);
      const keep=button(kept.has(s.id)?t('Review again','Réexaminer'):s.scene_count?t('Keep preview','Garder cet aperçu'):t('Keep icon','Garder l’icône'),async()=>{
        keep.disabled=true;
        try {
          const value=!kept.has(s.id);
          if(!await server({action:'reviewKeep',id:s.id,value}))throw Error();
          if(value)kept.add(s.id);else kept.delete(s.id);
          const at=[...grid.children].indexOf(article);
          draw();land(at);
          info.textContent=s.name+' · '+(!value?t('back to review','à réexaminer'):s.scene_count?t('preview kept','aperçu gardé'):t('icon kept','icône gardée'));
        }catch{keep.disabled=false;info.textContent=t('Could not save your choice.','Enregistrement impossible.')}
      });
      if(!review)keep.disabled=true;
      article.append(label,meta,preview,choices,input,results,keep);grid.append(article);
      const seen=new Map();
      function add(p,source){
        if(!p||seen.has(p.id))return;
        const b=button('',()=>confirmPhoto(s,p,source,b),'esm-person');
        seen.set(p.id,b);
        const i=el('img');i.alt='';i.loading='lazy';i.src=p.src||'/performer/'+p.id+'/image';
        const text=el('span','',p.name);text.append(el('small','',source));
        b.append(i,text,el('span','','›'));choices.append(b);
      }
      for(const p of exact(s))add(p,t('Name or alias','Nom ou alias'));
      for(const p of profiles(s)){
        if(!/^https:\/\/(?:www\.)?(?:manyvids|babepedia)\.com\//i.test(p.link))continue;
        const link=el('a','esm-external',p.source+' · '+p.name+' ↗');
        link.href=p.link;link.target='_blank';link.rel='noopener noreferrer';
        choices.append(link);
        if(p.photo)server({action:'reviewPortrait',id:p.id}).then(result=>{
          if(choices.isConnected&&/^data:image\/(?:jpeg|png|webp);base64,/.test(result.src))add({...p,src:result.src},p.source);
        }).catch(()=>{});
      }
      if(s.scene_count){
        tiles(s.id).then(g=>{if(g)preview.replaceChildren(g);else preview.textContent=t('No stills','Aucune capture')});
        samples(s.id).then(scenes=>{
          for(const row of scenes)for(const p of row.performers)if(seen.size<5)add(byId.get(p.id),t('In a scene','Dans une scène'));
        });
      }
      input.oninput=()=>{
        results.replaceChildren();
        const q=norm(input.value);if(q.length<2)return;
        for(const p of people.filter(p=>p.keys.some(k=>k.includes(q))).slice(0,6)){
          const b=button(p.name,()=>{add(p,t('Manual search','Recherche manuelle'));results.replaceChildren();input.value='';seen.get(p.id).focus()});
          results.append(b);
        }
      };
    }
    function confirmPhoto(s,p,source,opener){
      const dlg=el('dialog','esm-dialog'),img=el('img'),status=el('p');
      const at=[...grid.children].indexOf(opener.closest('article'));
      dlg.setAttribute('aria-label',s.name);status.setAttribute('role','status');
      img.alt=p.name;
      img.src=p.src||'/performer/'+p.id+'/image';
      const save=button(t('Use as studio logo','Utiliser comme logo du studio'),async()=>{
        save.disabled=true;
        try{
          const r=await fetch(img.src);
          if(!r.ok)throw Error();
          const blob=await r.blob();
          if(!/^image\/(png|jpeg|webp|gif)$/i.test(blob.type)||blob.size>8388608)throw Error();
          const image=await new Promise((ok,fail)=>{const reader=new FileReader();reader.onload=()=>ok(reader.result);reader.onerror=fail;reader.readAsDataURL(blob)});
          const fresh=await gql('query EmberCheck {findStudios(studio_filter:{is_missing:"image"},filter:{per_page:-1}){studios{id name}}}');
          if(!fresh.findStudios.studios.some(x=>x.id===s.id&&x.name===s.name)){
            status.textContent=t('Studio changed. Reload first.','Fiche modifiée. Actualise la page.');return;
          }
          await gql('mutation EmberLogo($input:StudioUpdateInput!){studioUpdate(input:$input){id}}',{input:{id:s.id,image}});
          studios.delete(s.id);pending=null;
          dlg.close();info.textContent=s.name+t(' · logo saved',' · logo enregistré');draw();
        }catch{status.textContent=t('Unable to apply this image.','Impossible d’appliquer cette image.');save.disabled=false}
      },'esm-primary');
      dlg.append(el('h3','',s.name),img,el('p','',p.name+' · '+source),el('p','',t('This copies the portrait to the studio in Stash for everyone.','Ce portrait sera copié sur la fiche du studio pour tous les utilisateurs de Stash.')),status,button(t('Cancel','Annuler'),()=>dlg.close()),save);
      const leave=()=>dlg.close();
      addEventListener('popstate',leave);
      dlg.onclose=()=>{removeEventListener('popstate',leave);dlg.remove();if(opener.isConnected)opener.focus();else land(at)};
      document.body.append(dlg);dlg.showModal();
    }
    search.oninput=filters.onchange=()=>{offset=0;draw()};
    draw();
  }
  const api=window.PluginApi;
  if(api?.register?.route){
    const R=api.React;
    api.register.route(route,function Review(){
      const ref=R.useRef(null);
      R.useEffect(()=>{const root=ref.current;init(root).catch(()=>{root.textContent=t('Reload to retry.','Actualise la page pour réessayer.')})},[]);
      R.useEffect(()=>{
        // Stash puts its own title back just after the page changes: add to that one.
        let own,title;
        const wait=setTimeout(()=>{own=document.title;document.title=title=t('Studio review','Revue des studios')+' | '+own},100);
        return ()=>{clearTimeout(wait);if(title&&document.title===title)document.title=own};
      },[]);
      return R.createElement('section',{ref,className:'esm-review'});
    });
    check(document.documentElement);install();
  }
});

/* Compact embedded Movie Splitter toolbar */
section(() => {
  function prepare(frame) {
    if (!frame.matches?.('dialog[data-movie-splitter] > iframe[data-movie-splitter]')) return;
    const doc = frame.contentDocument;
    const back = frame.parentElement.querySelector(':scope > button');
    if (!doc || !back || doc.getElementById('ember-ms-actions')) return;
    const actions = doc.querySelector('main > header > .row:has(#draft):has(#final)');
    const label = doc.querySelector('main > header > .row:first-child');
    if (!actions || !label || !doc.querySelector('#v')) return;
    const toggle = doc.createElement('button');
    toggle.type = 'button';
    toggle.id = 'ember-ms-actions';
    actions.id ||= 'ember-ms-tools';
    toggle.setAttribute('aria-controls', actions.id);
    function language() {
      const fr = doc.documentElement.lang.startsWith('fr');
      back.textContent = fr ? 'Retour aux films' : 'Back to movies';
      toggle.textContent = 'Actions';
      toggle.setAttribute('aria-label', fr ? 'Actions de la revue' : 'Review actions');
    }
    function expand(value) {
      actions.classList.toggle('ember-ms-collapsed', !value);
      toggle.setAttribute('aria-expanded', String(value));
    }
    toggle.onclick = () => expand(toggle.getAttribute('aria-expanded') !== 'true');
    language();
    new MutationObserver(language).observe(doc.documentElement, {attributes:true, attributeFilter:['lang']});
    label.append(toggle);
    expand(false);
    const style = doc.createElement('style');
    style.textContent = `
      #ember-ms-actions {display:none}
      @media(max-width:620px) {
        html[data-ms-theme=ember] main {width:97%;padding-top:2px}
        html[data-ms-theme=ember] main > header {gap:3px;padding-bottom:6px}
        main > header > .row:first-child {width:100%;gap:5px}
        main > header > .row:first-child > small {display:none}
        html[data-ms-theme=ember] #ember-ms-actions {display:inline-flex;align-items:center;gap:8px;margin-left:auto;padding:5px 12px;min-height:34px;border-radius:20px;color:var(--ms-accent)}
        #ember-ms-actions:after {content:"";border:4px solid transparent;border-top-color:currentColor;transform:translateY(2px)}
        #ember-ms-actions[aria-expanded=true]:after {transform:rotate(180deg) translateY(2px)}
        html[data-ms-theme=ember] .ember-ms-collapsed > :is(#draft,#load,#final) {display:none}
        main > header > .row:last-child {width:100%;gap:4px 8px}
        main > header :is(#viewStash,#markerState) {font-size:12px}
        main > header #viewStash {margin-left:auto}
        html[data-ms-theme=ember] #production {margin:7px 0;padding:7px 10px}
        #production .spread {gap:5px}
        #production label {font-size:12px;min-height:26px;display:inline-flex;align-items:center;gap:3px}
        #production #clipOpen {width:100%;padding:6px}
        #production #clipInfo:empty {display:none}
        main > .intro {margin:7px 0;gap:4px}
        main > .intro h1 {font-size:19px;overflow-wrap:anywhere}
        main > .intro > div:last-child {display:flex;flex-wrap:wrap;gap:2px 6px;align-items:center}
        main > .intro > div:last-child > * {font-size:11px}
        main > details.merge {margin:6px 0;padding:7px 10px}
        main > .grid {gap:8px}
      }`;
    doc.head.append(style);
  }
  document.addEventListener('load', event => prepare(event.target), true);
  document.querySelectorAll('iframe[data-movie-splitter]').forEach(prepare);
});
})();
