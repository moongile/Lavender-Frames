
'use strict';const seed=JSON.parse(document.getElementById('catalog').textContent),$=id=>document.getElementById(id),statuses=['Unwatched','Plan to watch','Currently watching','Completed','Dropped','Not interested'],dimensions=['Story & writing','Sapphic chemistry','Worldbuilding','Visuals & art direction','Ending satisfaction','Character development'],tags=['Worldbuilding','Romantic chemistry','Psychological complexity','Animation style','Mature storytelling','Action','Horror','Political intrigue','Comedy','Slow burn','Tragedy','Domestic intimacy'],key='lavender-frames-media-v1';
const previousFeaturedFields = {
  "lf-001": {
    "verification": "Editorial assessment; source review pending",
    "release": "Released or unverified",
    "watch": null,
    "watchLabel": null
  },
  "lf-002": {
    "verification": "Editorial assessment; source review pending",
    "season": "",
    "release": "Released or unverified",
    "synopsis": "A pilot and her fiancee confront corporate warfare and generational trauma.",
    "watch": null,
    "watchLabel": null
  },
  "lf-125": {
    "verification": "Editorial assessment; source review pending",
    "significance": "Not yet assessed",
    "season": "",
    "release": "Released or unverified",
    "length": "",
    "synopsis": "Neighbors Nomoto and Kasuga bond through cooking and shared meals.",
    "watch": null,
    "watchLabel": null,
    "trailer": "https://www.youtube.com/results?search_query=She%20Loves%20to%20Cook%2C%20and%20She%20Loves%20to%20Eat%20Live-action%20television+trailer"
  },
  "lf-177": {
    "verification": "Editorial assessment; source review pending",
    "significance": "Not yet assessed",
    "release": "Released or unverified",
    "length": "",
    "synopsis": "A painter and her subject develop a forbidden romance.",
    "watch": null,
    "watchLabel": null
  }
};
const featuredArt = {
  'lf-177':'featured-portrait-of-a-lady-on-fire.webp',
  'lf-001':'featured-simoun.webp',
  'lf-002':'featured-witch-from-mercury.webp',
  'lf-125':'featured-she-loves-to-cook.webp'
};
const defaultWeights = [50, 30, 20];
const excludedMedia = ['Manga & comics', 'Video game'];
const navigation = [['Home', '⌂'], ['Browse', '▦'], ['Discover', '◇'], ['Library', '▤'], ['Stats', '▥']];
const mediaQuery = matchMedia('(max-width: 760px)');
const freshFilters = () => ({medium:'', q:'', genre:'', status:'', classification:'', sort:'match', country:'', decade:'', year:'', release:'', tag:'', viewing:''});
let state, storageLoadError = false;
try {
  const saved = localStorage.getItem(key);
  if (saved !== null) state = normalizeBackup(JSON.parse(saved));
} catch {
  storageLoadError = true;
}
if (!state) {
  state = {
    catalog: structuredClone(seed),
    profiles: {Original: {items: Object.fromEntries(seed.filter(title => title.watched).map(title => [
      title.id, {status:'Completed', ...(title.title === 'She Loves to Cook, and She Loves to Eat' ? {favorite:true} : {})}
    ])), weights: [...defaultWeights]}},
    current: 'Original',
    dark: true,
    catalogEdits: {},
    removedIds: [],
    seedVersion: 'metadata-1',
    featuredRevision: 1
  };
}
let page = 'Home';
let browseFilters = freshFilters(), libraryFilters = freshFilters();
let discoveryMedium = '', libraryShortcut = '', viewStyle = 'grid', resultLimit = 24;
const open = new Set();
let importMode = '', friend = null;

const profile=()=>state.profiles[state.current],rec=x=>profile().items[x.id]||{},status=x=>rec(x).status||'Unwatched';let noticeTimeout;
function save() {
  if (storageLoadError) return;
  clearTimeout(noticeTimeout);
  try {
    localStorage.setItem(key,JSON.stringify(state));
    $('notice').textContent = 'Saved locally.';
    noticeTimeout = setTimeout(()=>$('notice').textContent='',2200);
  } catch {
    $('notice').textContent = 'Storage unavailable. Export a backup.';
  }
}function el(t,txt,cls){let n=document.createElement(t);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n}function button(txt,fn){let b=el('button',txt);b.type='button';b.onclick=fn;return b}function field(label,control) {
  const wrapper = el(control.matches('input,select,textarea') ? 'label' : 'div',null,'field');
  wrapper.append(el('span',label),control);
  if (wrapper.tagName === 'LABEL') control.setAttribute('aria-label',label);
  else {
    control.setAttribute('role','group');
    control.setAttribute('aria-label',label);
  }
  return wrapper;
}function input(v='',type='text'){let n=el('input');n.type=type;n.value=v;return n}function select(vals,v){let n=el('select');for(let a of vals){let o=el('option',Array.isArray(a)?a[1]:a);o.value=Array.isArray(a)?a[0]:a;n.append(o)}n.value=v;return n}function link(txt,url){let a=el('a',txt);try{let u=new URL(url);if(['https:','http:'].includes(u.protocol))a.href=u.href}catch{}a.target='_blank';a.rel='noopener noreferrer';return a}function update(title,patch,redraw=true) {
  profile().items[title.id] = {...rec(title),...patch};
  save();
  if (!redraw) return;
  const before = document.activeElement?.closest('.entry, .collection-title');
  const sections = [...(before?.querySelectorAll('details[data-section][open]') || [])].map(node => node.dataset.section);
  const interactive = 'summary,button,select,input,textarea,a[href]';
  const position = [...(before?.querySelectorAll(interactive) || [])].indexOf(document.activeElement);
  render();
  const after = [...$('view').querySelectorAll('.entry, .collection-title')].find(node => node.dataset.id === title.id);
  for (const section of sections) {
    const detail = after?.querySelector(`details[data-section="${section}"]`);
    if (detail) detail.open = true;
  }
  if (position >= 0) (after?.querySelectorAll(interactive)[position] || $('view')).focus({preventScroll:true});
}

function validRating(rating) {
  const hasNumber = value => (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) &&
    Number.isFinite(Number(value));
  return hasNumber(rating.score) && hasNumber(rating.max) && Number(rating.max)>0 &&
    Number(rating.score)>=0 && Number(rating.score)<=Number(rating.max);
}

function publicScore(title) {
  const scores = (title.public || []).filter(validRating);
  return scores.length ? scores.reduce((sum,rating)=>sum+100*rating.score/rating.max,0)/scores.length : null;
}

function similarity(a,b) {
  const tags = a.tags || [], otherTags = b.tags || [];
  return Number(Boolean(a.genre && a.genre===b.genre))*2 +
    Number(Boolean(a.classification && a.classification===b.classification)) + tags.filter(tag=>otherTags.includes(tag)).length;
}

function prediction(title, user = profile()) {
  const related = [];
  for (const watched of state.catalog) {
    const rating = Number(user.items[watched.id]?.rating);
    if (watched.id === title.id || !(rating>0 && rating<=5)) continue;
    const weight = similarity(title,watched);
    if (weight>0) related.push({title:watched.title,weight,rating});
  }
  const total = related.reduce((sum,item)=>sum+item.weight,0);
  const seedScore = Number(title.score);
  const baseline = seedScore>0 && seedScore<=5 ? seedScore*20 : 60;
  let taste = total ? related.reduce((sum,item)=>sum+item.weight*item.rating*20,0)/total : baseline;
  const likes = new Set(Object.values(user.items).filter(item=>item.rating>=4).flatMap(item=>item.likes || []));
  taste = Math.min(100,taste+Math.min(12,(title.tags || []).filter(tag=>likes.has(tag)).length*4));
  const classification = title.classification || '';
  const representation = /^Canonical/.test(classification) ? 95 :
    /^Significant subtext/.test(classification) ? 75 : /^Supporting/.test(classification) ? 60 : 45;
  const pub = publicScore(title);
  const weights = user.weights || defaultWeights;
  const combinedWeight = weights[0]+weights[1]+(pub===null ? 0 : weights[2]);
  const score = combinedWeight ? (taste*weights[0]+representation*weights[1]+(pub ?? 0)*weights[2])/combinedWeight : taste;
  const examples = related.sort((a,b)=>b.weight*b.rating-a.weight*a.rating || a.title.localeCompare(b.title)).slice(0,3);
  return {
    score:Math.round(score), why:examples.map(item=>item.title).join(', ') || 'Initial editorial match',
    taste:Math.round(taste), representation, pub
  };
}

function download(name,obj){let a=el('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}function rating(n,fn){let d=el('div',null,'bar stars');for(let i=1;i<=5;i++){let b=button(i<=n?'★':'☆',()=>fn(i));b.className=i<=n?'on':'';b.setAttribute('aria-label',i+' stars');b.setAttribute('aria-pressed',String(i===n));d.append(b)}d.append(button('Clear',()=>fn(0)));return d}function openPage(next) {
  page = next;
  resultLimit = 24;
  $('settings').open = false;
  render();
  $('view').focus({preventScroll:true});
  window.scrollTo(0, 0);
}

function render() {
  document.documentElement.dataset.theme = state.dark ? 'dark' : 'light';
  $('theme').value = document.documentElement.dataset.theme;
  $('profiles').replaceChildren(...Object.keys(state.profiles).map(name => el('option',name)));
  $('profiles').value = state.current;
  for (const control of $('nav').children) {
    if (control.dataset.page === page) control.setAttribute('aria-current','page');
    else control.removeAttribute('aria-current');
  }
  const view = $('view');
  view.replaceChildren();
  if (Object.hasOwn(curatedCollections,page)) {
    showCollection(view);
    return;
  }
  ({Home:home, Browse:library, Library:library, Discover:discover, Stats:taste, 'Watch Together':together, Manage:manage}[page])(view);
}

function posterArt(title) {
  const genre = (title.genre || '').toLowerCase();
  const rules = [
    [/science fiction|mecha/, 'science-fiction'], [/histor/, 'historical'],
    [/documentar/, 'documentary'], [/thriller|psychological/, 'thriller'],
    [/horror|dark fantasy/, 'night'], [/fantasy/, 'fantasy'],
    [/coastal|ocean/, 'coastal'], [/adventure/, 'forest'],
    [/coming of age/, 'blossoms'], [/slice of life|comedy/, 'slice-of-life'],
    [/romance/, 'romance']
  ];
  const genreArt = rules.find(([match]) => match.test(genre))?.[1];
  if (genreArt && !['romance','slice-of-life'].includes(genreArt)) return genreArt;
  const storyArt = [
    ['Horror','night'], ['Psychological complexity','thriller'],
    ['Domestic intimacy','slice-of-life'], ['Slow burn','romance'],
    ['Romantic chemistry','romance'], ['Action','forest']
  ];
  return storyArt.find(([tag]) => title.tags?.includes(tag))?.[1] || genreArt || 'general';
}

function placeholder(element, name) {
  element.style.setProperty('--art', `url("assets/placeholders/${name}.webp")`);
}

function titleList(titles, illustrations = {}) {
  const list = el('div',null,'entries');
  list.append(...titles.map(title => entry(title,illustrations[title.id])));
  return list;
}

function statCards() {
  const grid = el('div',null,'grid');
  const counts = [
    ['Titles',state.catalog.length],
    ['Completed',state.catalog.filter(title => status(title) === 'Completed').length],
    ['Rated',state.catalog.filter(title => rec(title).rating).length],
    ['Favorites',state.catalog.filter(title => rec(title).favorite).length]
  ];
  for (const [label, value] of counts) {
    const card = el('div',null,'panel');
    card.append(el('small',label),el('div',value,'stat'));
    grid.append(card);
  }
  return grid;
}

function recommended(medium = '', limit = 12) {
  const scores = state.catalog
    .filter(title => (!medium || (title.medium || 'Animation') === medium) &&
      ['Unwatched','Plan to watch'].includes(status(title)) && !title.verification?.startsWith('Questionable'))
    .map(title => ({title, score:prediction(title).score}))
    .sort((a,b) => b.score - a.score || a.title.title.localeCompare(b.title.title));
  if (medium) return scores.slice(0,limit).map(item => item.title);
  const animation = scores.filter(item => (item.title.medium || 'Animation') === 'Animation');
  const liveAction = scores.filter(item => item.title.medium?.startsWith('Live-action'));
  const balanced = [];
  for (let i = 0; i < limit / 2; i++) {
    if (animation[i]) balanced.push(animation[i]);
    if (liveAction[i]) balanced.push(liveAction[i]);
  }
  return [...balanced, ...scores.filter(item => !balanced.includes(item))].slice(0,limit).map(item => item.title);
}

const curatedCollections = {
  'Sci-Fi & Complex Worldbuilding': [
    ['lf-001','2006 anime','The rules of flight, religion and gender shape how the pilots of Simoun experience both war and intimacy.','Bandai Channel (Japan)','https://www.b-ch.com/titles/774/','Official release notes','https://simoun.tv/products/index.html'],
    ['lf-002','2022–2023 anime, both seasons and prologue','A school run by corporate families makes Suletta and Miorine’s growing relationship inseparable from who controls Gundam technology.','Crunchyroll · Episode 1','https://www.crunchyroll.com/watch/GX9UQZVK4/the-witch-and-the-bride','Official Gundam story guide','https://en.gundam-official.com/witch-from-mercury/'],
    ['lf-046','Season 1 (2021)','Vi and Caitlyn’s budding attraction crosses the divide between Zaun and Piltover as a new technology disrupts the balance of power.','Netflix · select Season 1','https://www.netflix.com/title/81435684','Netflix Season 1 recap (spoilers)','https://www.netflix.com/tudum/articles/arcane-season-1-recap'],
    ['lf-055','Book Four: Balance (2014)','The final season tests what coexistence between the spirit and human worlds means as Korra’s bond with Asami takes on romantic significance.','Paramount+ · select Season 4','https://www.paramountplus.com/shows/the-legend-of-korra/episodes/','Co-creator’s note (finale spoilers)','https://bryankonietzko.tumblr.com/post/105916338157/korrasami-is-canon-you-can-celebrate-it'],
    ['lf-027','2021 anime adaptation','Sorawo and Toriko’s growing attachment is read as subtext in this adaptation, which sends them into a parallel world governed by the logic of urban legends.','Crunchyroll series page','https://www.crunchyroll.com/series/GEXH3WGGV/otherside-picnic','Licensed final episode listing','https://www.crunchyroll.com/watch/G14U42PX2/sorawo-and-toriko'],
    ['lf-022','Rebellion (2013 sequel film)','Homura’s attachment to Madoka drives a puzzle about how their world works, with her feelings clearer than their reciprocity.','Aniplex · digital purchase options','https://10th.madokamagicausa.com/digital/','Aniplex release synopsis (PDF)','https://aniplexusa.com/pdf/PR_011615_Madoka_Movie_Rebellion.pdf']
  ],
  'Slow-Burn Romance': [
    ['lf-177','2019 film','Marianne and Héloïse fall for each other through the quiet attention of a portrait sitting.','BFI Player (UK subscription)','https://player.bfi.org.uk/subscription/film/watch-portrait-of-a-lady-on-fire-2019-online','Criterion film notes','https://www.criterion.com/films/30469-portrait-of-a-lady-on-fire'],
    ['lf-125','NHK live-action seasons 1–2 (2022, 2024)','What begins as a practical arrangement over dinner gradually becomes a way for Nomoto and Kasuga to make room for each other.','NHK On Demand (Japan)','https://www.nhk-ondemand.jp/program/P202200312900000/','NHK Enterprises program catalog (PDF)','https://20503037.fs1.hubspotusercontent-na1.net/hubfs/20503037/catalog_PDF/NEP_Catalog_April_2024_for_distribution.pdf'],
    ['lf-062','2018 anime adaptation','Touko confesses early, but Yuu needs time to understand what she feels and whether it fits her idea of falling in love.','Sentai · complete Blu-ray edition','https://www.sentaifilmworks.com/products/816726027579-bloom-into-you-complete-collection-blu-ray','Sentai series synopsis','https://www.sentaifilmworks.com/blogs/catalog/bloom-into-you'],
    ['lf-139','2024 Thai television series','Ongsa can speak to Sun more easily online than at school, and their relationship develops as that gap becomes harder to maintain.','GMMTV on YouTube · Episode 1, part 1','https://www.youtube.com/watch?v=KQHxmOA3Yd4','GMMTV official trailer','https://www.gmm-tv.com/contents/VB39K/'],
    ['lf-316','1985 film','As Vivian waits out a divorce in Reno, Cay’s company gradually opens up a life Vivian hadn’t pictured for herself.','Criterion Channel · film page','https://www.criterionchannel.com/films/I0NW0fBR/desert-hearts','Director Donna Deitch’s film notes','https://donnadeitch.com/desert-hearts'],
    ['lf-341','Alice Wu’s 2004 film','Wil and Vivian’s courtship grows through the tension between private affection and what Wil feels able to share with her family.','Apple TV · U.S. store listing','https://tv.apple.com/us/movie/saving-face/umc.cmc.6sre5vqh9m2h47v3rr0bp5mkq','Sony Pictures film synopsis','https://www.sonypictures.com/movies/savingface']
  ]
};

const viewingFormats = {
  'lf-001':['streaming','Japan'], 'lf-002':['streaming','Varies'],
  'lf-046':['streaming','Varies'], 'lf-055':['streaming','U.S. listing'],
  'lf-027':['streaming','Varies'], 'lf-022':['digital','U.S. distributor listing'],
  'lf-177':['streaming','UK'], 'lf-125':['streaming','Japan'],
  'lf-062':['disc','U.S. distributor listing'], 'lf-139':['streaming','Varies'],
  'lf-316':['streaming','U.S. listing'], 'lf-341':['digital','U.S. store']
};
const formatNames = {streaming:'Streaming',digital:'Digital purchase',disc:'Disc'};
const curatedViewing = new Map(Object.values(curatedCollections).flat().map(entry => {
  const [id,, ,label,url] = entry;
  const [format,region] = viewingFormats[id];
  return [id,{label,url,format,region,checked:'2026-11-28'}];
}));

function viewingOptions(title) {
  const checked = curatedViewing.get(title.id);
  const options = checked ? [checked] : [];
  if (validWebUrl(title.watch) && title.watch !== checked?.url) {
    options.push({label:title.watchLabel || 'Direct viewing source',url:title.watch});
  }
  return options;
}

function matchesViewing(title, filter) {
  if (!filter) return true;
  const reviewed = curatedViewing.get(title.id);
  if (filter === 'reviewed') return Boolean(reviewed);
  if (filter === 'direct') return Boolean(reviewed || validWebUrl(title.watch));
  if (filter === 'unknown') return !reviewed && !validWebUrl(title.watch);
  return reviewed?.format === filter;
}

function viewingSection(title) {
  const section = el('section',null,'viewing-section');
  section.append(el('h3','Where to watch'));
  const options = viewingOptions(title);
  if (!options.length) {
    section.append(el('p','No viewing option has been checked for this title.','muted'));
    return section;
  }
  const table = el('table',null,'viewing-table');
  const head = el('thead'), headings = el('tr'), body = el('tbody');
  for (const label of ['Provider','Format','Region','Listing checked']) {
    const cell = el('th',label);
    cell.scope = 'col';
    headings.append(cell);
  }
  head.append(headings);
  for (const option of options) {
    const row = el('tr'), provider = el('td');
    provider.append(link(option.label,option.url));
    row.append(provider,el('td',formatNames[option.format] || 'Unspecified'),
      el('td',option.region || 'Unspecified'),el('td',option.checked || 'Unverified'));
    body.append(row);
  }
  table.append(head,body);
  section.append(table,el('p','Listings can change. Access may depend on your region or subscription.','muted'));
  return section;
}

function showCollection(view) {
  view.append(button('Back to home',() => openPage('Home')),el('h1',page),
    el('p','Viewing options may vary by region.','muted'));
  const list = el('div',null,'collection-stories');
  for (const [id,scope,reason,watchLabel,watch,sourceLabel,source] of curatedCollections[page]) {
    const title = state.catalog.find(item => item.id === id);
    if (!title) continue;
    const card = el('section',null,'panel collection-title');
    card.dataset.id = id;
    const links = el('div',null,'bar');
    links.append(link(watchLabel,watch),link(sourceLabel,source));
    const detail = button('Open catalog entry',() => {
      browseFilters = {...freshFilters(),q:title.title};
      open.add(id);
      openPage('Browse');
    });
    detail.setAttribute('aria-label','Open catalog entry for '+title.title);
    card.append(el('h2',title.title),el('p',scope,'muted'),el('p',reason),links,detail,quickActions(title));
    list.append(card);
  }
  if (!list.children.length) list.append(el('p','No titles from this collection are in your catalog.'));
  view.append(list);
}

function home(view) {
  const layout = el('div',null,'home-layout');
  const main = el('div',null,'home-main');
  const aside = el('aside',null,'home-aside');
  const featured = state.catalog.find(title => title.title === 'Portrait of a Lady on Fire') ||
    state.catalog.find(title => !title.verification?.startsWith('Questionable'));
  const hero = el('section',null,'hero');
  const content = el('div',null,'hero-content');
  placeholder(hero,featured ? posterArt(featured) : 'general');
  if (featured) {
    const actions = el('div',null,'bar');
    const browseTitle = button('View title',() => {
      browseFilters = {...freshFilters(), q:featured.title};
      open.add(featured.id);
      openPage('Browse');
    });
    browseTitle.className = 'primary';
    actions.append(browseTitle);
    content.append(el('p','Featured title','eyebrow'),el('h1',featured.title),
      el('p',[featured.year,featured.medium,featured.genre,featured.country].filter(Boolean).join(' · ')),
      el('p',featured.synopsis),el('small','Illustrative artwork'),actions);
  } else {
    content.append(el('h1','Lavender Frames'),button('Browse catalog',() => openPage('Browse')));
  }
  hero.append(content);
  main.append(hero);

  const collectionList = el('div',null,'collection-row');
  const collections = [
    ['Animation & Anime','blossoms',{medium:'Animation'}],
    ['Science Fiction','science-fiction',{genre:'Science fiction'}],
    ['Fantasy','fantasy',{genre:'Fantasy'}],
    ['Romance','romance',{genre:'Romance & drama'}],
    ['Psychological Stories','thriller',{genre:'Psychological & surreal'}],
    ['Horror & Dark Fantasy','night',{genre:'Dark fantasy & horror'}],
    ['Live-action Films','historical',{medium:'Live-action film'}],
    ['Live-action Television','coastal',{medium:'Live-action television'}]
  ];
  for (const [label, art, filters] of collections) {
    const control = button(label,() => {
      browseFilters = {...freshFilters(), ...filters};
      openPage('Browse');
    });
    control.className = 'collection';
    placeholder(control,art);
    collectionList.append(control);
  }
  const sectionTitle = el('div',null,'section-title');
  sectionTitle.append(el('h2','Recommended for you'),button('Open Discover',() => openPage('Discover')));
  const spotlight = Object.keys(featuredArt).map(id => state.catalog.find(title => title.id === id)).filter(Boolean);
  if (spotlight.length) main.append(el('h2','Featured stories'),titleList(spotlight,featuredArt));
  const curated = el('div',null,'grid');
  for (const [name,art] of [['Sci-Fi & Complex Worldbuilding','science-fiction'],['Slow-Burn Romance','romance']]) {
    const control = button(name,() => openPage(name));
    control.className = 'collection';
    placeholder(control,art);
    curated.append(control);
  }
  main.append(el('h2','Curated collections'),curated,el('h2','Explore by genre and medium'),
    collectionList,sectionTitle,titleList(recommended('',6)));

  const activity = el('section',null,'panel');
  activity.append(el('h2','Your cinema'),statCards(),button('Open stats',() => openPage('Stats')));
  const watching = el('section',null,'panel');
  const titles = state.catalog.filter(title => status(title) === 'Currently watching');
  watching.append(el('h2','Currently watching'));
  if (titles.length) {
    const list = titleList(titles.slice(0,3));
    list.classList.add('is-list');
    watching.append(list);
  } else {
    watching.append(el('p','Mark a title as currently watching to see it here.','muted'));
  }
  watching.append(button('Open library',() => openPage('Library')));
  aside.append(activity,watching);
  layout.append(main,aside);
  view.append(layout);
}
let filmToken = '';
function filmSettings() {
  const token = prompt('Enter your own TMDB API Read Access Token. It is kept in memory only until this page is reloaded.',filmToken);
  if (token !== null) filmToken = token.trim();
}

async function providerJson(response, provider) {
  if (!response.ok) throw Error(provider+' HTTP '+response.status);
  return response.json();
}

async function bulkFetch(title, signal) {
  if (title.medium === 'Animation') {
    const response = await fetch('https://graphql.anilist.co',{
      method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},signal,
      body:JSON.stringify({
        query:'query($q:String!){Page(perPage:8){media(search:$q,type:ANIME){id title{english romaji} startDate{year} format episodes duration countryOfOrigin coverImage{large} averageScore stats{scoreDistribution{amount}} siteUrl}}}',
        variables:{q:title.title}
      })
    });
    const data = await providerJson(response,'AniList');
    if (data.errors?.length) throw Error(data.errors[0].message);
    return (data.data?.Page?.media || []).filter(item=>item?.title?.english || item?.title?.romaji).map(item=>({
      title:item.title.english || item.title.romaji, alternateTitle:item.title.romaji,
      year:item.startDate?.year, format:item.format, art:item.coverImage?.large, country:item.countryOfOrigin,
      length:item.format==='MOVIE' && item.duration ? item.duration+' min' : item.episodes ? item.episodes+' episodes' : '',
      score:item.averageScore, max:100, count:item.stats?.scoreDistribution?.reduce((sum,bin)=>sum+bin.amount,0),
      url:item.siteUrl, source:'AniList'
    }));
  }
  if (title.medium === 'Live-action television') {
    const url = 'https://api.tvmaze.com/search/shows?q='+encodeURIComponent(title.title);
    const data = await providerJson(await fetch(url,{signal}),'TVmaze');
    return data.filter(result=>result?.show?.name).map(({show:item})=>({
      title:item.name, year:Number(item.premiered?.slice(0,4))||null, format:item.type,
      art:item.image?.original, country:item.network?.country?.name||item.webChannel?.country?.name,
      length:item.averageRuntime ? item.averageRuntime+' min per episode' : '',
      score:item.rating?.average, max:10, url:item.url, source:'TVmaze'
    }));
  }
  if (title.medium === 'Live-action film') {
    if (!filmToken) throw Error('Set a TMDB read token in Manage first');
    const url = 'https://api.themoviedb.org/3/search/movie?query='+encodeURIComponent(title.title);
    const response = await fetch(url,{headers:{Authorization:'Bearer '+filmToken,Accept:'application/json'},signal});
    const data = await providerJson(response,'TMDB');
    return (data.results || []).filter(item=>item?.title).slice(0,8).map(item=>({
      title:item.title, alternateTitle:item.original_title, year:Number(item.release_date?.slice(0,4))||null, format:'Film',
      art:item.poster_path ? 'https://image.tmdb.org/t/p/w500'+item.poster_path : '',
      score:item.vote_count > 0 ? item.vote_average : null, max:10, count:item.vote_count,
      url:'https://www.themoviedb.org/movie/'+item.id, source:'TMDB'
    }));
  }
  return [];
}

function matchIssue(title, match) {
  if (!validWebUrl(match.url)) return 'Provider record unavailable';
  if (match.source === 'TVmaze' && /\b(season|episode)\s*\d/i.test(title.season || title.title)) {
    return 'Series record cannot confirm this season or episode';
  }
  if (title.year && match.year && Number(title.year) !== Number(match.year)) return 'Year mismatch';
  const format = String(title.format || '').toLowerCase();
  if (match.source === 'AniList' && format && match.format &&
      ((/^(film|movie)$/.test(format) && match.format !== 'MOVIE') ||
       (/^(tv|series|television)$/.test(format) && match.format === 'MOVIE'))) return 'Format mismatch';
  return '';
}

function matchLabel(title, match) {
  return [match.title,match.year || 'Unknown year',match.format,matchIssue(title,match) ||
    (norm(title.title) === norm(match.title) || norm(title.title) === norm(match.alternateTitle)
      ? 'Review production details' : 'Title differs — check provider record')].filter(Boolean).join(' · ');
}

function applyMetadata(id,match) {
  const title = state.catalog.find(item=>item.id===id);
  if (!title || matchIssue(title,match)) return false;
  const locked = state.catalogEdits[id] || [];
  for (const field of ['art','country','length','year']) {
    if (!locked.includes(field) && !title[field] && match[field]) title[field] = match[field];
  }
  if (!locked.includes('public') && validRating(match)) {
    title.public = (title.public || []).filter(rating=>rating.source!==match.source);
    title.public.push({
      source:match.source,score:match.score,max:match.max,count:match.count??null,
      date:new Date().toISOString().slice(0,10),url:match.url
    });
  }
  if (!locked.includes('sources')) {
    title.sources ||= [];
    if (!title.sources.some(source=>source.url===match.url)) {
      title.sources.push({label:match.source+' metadata (not representation evidence)',url:match.url});
    }
  }
  return true;
}

function matchPreview(match) {
  const preview = el('div',null,'bar');
  if (typeof match.art === 'string' && /^https:\/\//i.test(match.art)) {
    const art = el('img');
    art.alt = 'Provider artwork preview';
    art.width = 64;
    art.src = match.art;
    preview.append(art);
  }
  if (validWebUrl(match.url)) preview.append(link('Provider record',match.url));
  return preview;
}

async function lookupMetadata(title,host) {
  if (host.dataset.loading) return;
  host.dataset.loading = 'true';
  host.replaceChildren(el('p','Searching metadata provider…'));
  try {
    const matches = await bulkFetch(title);
    host.replaceChildren(el('p',matches.length ? 'Review the title, year and format before applying a match.' : 'No matches found.'));
    for (const match of matches) {
      const row = el('div',null,'panel');
      row.append(el('p',matchLabel(title,match)),matchPreview(match));
      if (!matchIssue(title,match)) {
        row.append(button('Apply this match',()=>{
          if (applyMetadata(title.id,match)) {
            save();
            render();
          }
        }));
      }
      host.append(row);
    }
  } catch (error) {
    host.replaceChildren(el('p','Lookup failed: '+error.message+'. Try again later.'));
  } finally {
    delete host.dataset.loading;
  }
}

function bulkReview() {
  const dialog = $('editor');
  const results = el('div');
  const notice = el('p','Select a batch. Matches require your approval.');
  notice.setAttribute('role','status');
  const size = select(['5','10','20'],'5');
  const medium = select([['','All supported media'],'Animation','Live-action television','Live-action film'],'');
  const approved = new Map();
  let scan;
  const start = button('Scan batch',runScan);
  const stop = button('Stop scan',()=>scan?.abort());
  stop.disabled = true;
  const apply = button('Apply approved matches',()=>{
    let count = 0;
    for (const [id,match] of approved) if (applyMetadata(id,match)) count++;
    if (count) save();
    approved.clear();
    results.replaceChildren();
    apply.disabled = true;
    notice.textContent = count+' matches saved.';
    render();
  });
  apply.disabled = true;

  async function runScan() {
    if (scan) return;
    const controller = new AbortController();
    scan = controller;
    approved.clear();
    results.replaceChildren();
    start.disabled = true;
    stop.disabled = false;
    apply.disabled = true;
    const titles = state.catalog.filter(title =>
      (['Animation','Live-action television'].includes(title.medium) || (title.medium==='Live-action film' && filmToken)) &&
      (!medium.value || title.medium===medium.value) &&
      (!title.art || !title.length || !title.country || !(title.public || []).length)
    ).slice(0,Number(size.value));
    let failure;
    try {
      for (const [index,title] of titles.entries()) {
        if (controller.signal.aborted) break;
        notice.textContent = `Scanning ${index+1}/${titles.length} · ${title.title}`;
        const row = el('div',null,'panel');
        row.append(el('strong',title.title+' · '+(title.year || 'Unknown year')));
        results.append(row);
        const matches = await bulkFetch(title,controller.signal);
        if (controller.signal.aborted) break;
        const options = select([['','Skip / no match'],...matches.map((match,i)=>[String(i),matchLabel(title,match)])],'');
        matches.forEach((match,i)=>{options.options[i+1].disabled=Boolean(matchIssue(title,match));});
        const preview = el('div');
        options.onchange = ()=>{
          approved.delete(title.id);
          preview.replaceChildren();
          if (options.value !== '') {
            const match = matches[Number(options.value)];
            if (!matchIssue(title,match)) {
              approved.set(title.id,match);
              preview.append(matchPreview(match));
            }
          }
          apply.disabled = Boolean(scan) || !approved.size;
        };
        if (matches.length) row.append(field('Match for '+title.title,options),preview);
        else row.append(el('p','No matches found.'));
        if (index < titles.length-1) await scanPause(controller.signal);
      }
    } catch (error) {
      if (!controller.signal.aborted) failure = error.message;
    } finally {
      scan = undefined;
      stop.disabled = true;
      start.disabled = false;
      apply.disabled = !approved.size;
      notice.textContent = controller.signal.aborted ? 'Scan stopped.' :
        failure ? 'Scan paused: '+failure : titles.length ? 'Scan finished. Select matches and apply.' : 'No eligible titles in this batch.';
    }
  }

  dialog.addEventListener('close',()=>scan?.abort(),{once:true});
  dialog.replaceChildren(el('h2','Bulk metadata review'),notice,field('Media',medium),field('Batch size',size),
    start,stop,apply,results,button('Close',()=>dialog.close()));
  dialog.showModal();
}

function scanPause(signal) {
  return new Promise(resolve=>{
    const finish = ()=>{
      clearTimeout(timer);
      signal.removeEventListener('abort',finish);
      resolve();
    };
    const timer = setTimeout(finish,1600);
    signal.addEventListener('abort',finish,{once:true});
  });
}

function quickActions(title) {
  const actions = el('div',null,'quick-actions');
  actions.setAttribute('role','group');
  actions.setAttribute('aria-label','Quick actions for '+title.title);
  const currentStatus = status(title);
  if (currentStatus === 'Unwatched' || currentStatus === 'Plan to watch') {
    const planned = currentStatus === 'Plan to watch';
    const control = button(planned ? 'On watchlist' : '+ Watchlist',() => {
      update(title,{status:planned ? 'Unwatched' : 'Plan to watch'});
    });
    control.setAttribute('aria-label','Watchlist for '+title.title);
    control.setAttribute('aria-pressed',String(planned));
    actions.append(control);
  }
  const saved = Boolean(rec(title).favorite);
  const favorite = button(saved ? '♥ Favorited' : '♡ Favorite',() => {
    update(title,{favorite:!rec(title).favorite});
  });
  favorite.setAttribute('aria-label','Favorite '+title.title);
  favorite.setAttribute('aria-pressed',String(saved));
  actions.append(favorite);
  return actions;
}

function entry(title, illustration) {
  const record = rec(title), article = el('article',null,'entry');
  article.dataset.id = title.id;
  article.dataset.status = status(title);
  const details = el('details');
  const summary = el('summary');
  const poster = el('div',null,'poster');
  const heading = el('span',title.title,'entry-title');
  const artLabel = el('small',[title.year,'Illustrative artwork'].filter(Boolean).join(' · '),'muted');
  poster.append(heading,artLabel);
  const fallback = 'assets/placeholders/'+posterArt(title)+'.webp';
  const catalogArt = typeof title.art === 'string' && /^https:\/\//i.test(title.art) ? title.art : '';
  const image = el('img',null,'cover-image');
  image.alt = '';
  image.loading = 'lazy';
  poster.classList.add('has-poster');
  image.onload = () => {
    const credit = illustration && image.getAttribute('src') === illustration ? 'Original illustration' :
      image.getAttribute('src') === fallback ? 'Illustrative artwork' : '';
    artLabel.textContent = [title.year,credit].filter(Boolean).join(' · ');
  };
  image.onerror = () => {
    if (image.getAttribute('src') !== fallback) image.src = fallback;
    else image.remove();
  };
  image.src = illustration || catalogArt || fallback;
  poster.prepend(image);
  const caption = el('div',null,'entry-summary-text');
  const publicRating = publicScore(title);
  caption.append(el('span',status(title),'status'),el('small',[
    title.medium || 'Animation', title.season, prediction(title).score+'% match',
    record.rating ? 'Your '+record.rating+'/5' : '',
    publicRating === null ? '' : 'Internet '+Math.round(publicRating)+'/100'
  ].filter(Boolean).join(' · ')));
  summary.append(poster,caption);
  details.append(summary);
  const content = el('div',null,'entry-body');
  const showDetails = () => {
    if (details.open) {
      open.add(title.id);
      if (!content.hasChildNodes()) entryDetails(title,content);
    } else {
      open.delete(title.id);
    }
  };
  details.append(content);
  details.open = open.has(title.id);
  if (details.open) showDetails();
  details.ontoggle = showDetails;
  article.append(details,quickActions(title));
  return article;
}

function entryDetails(x,d) {
const r = rec(x);
if(x.adaptation){let linked=state.catalog.filter(y=>y.id!==x.id&&y.adaptation===x.adaptation);if(linked.length)d.append(el('p','Related adaptations: '+linked.map(y=>y.title+' ('+y.medium+')').join('; ')))}d.append(el('p',[x.country||'Country not documented',x.length||'Runtime not documented',x.year||'Year not documented'].join(' · '),'muted'),el('p',x.synopsis),el('p',[x.classification,x.significance,x.verification].filter(Boolean).join(' · '),'muted'));let st=select(statuses,status(x));st.onchange=()=>update(x,{status:st.value});const favorite = button(r.favorite?'♥ Favorited':'♡ Favorite',()=>update(x,{favorite:!rec(x).favorite}));
favorite.setAttribute('aria-pressed',String(Boolean(r.favorite)));
d.append(field('Watch status',st),favorite,el('h3','Your overall rating'),rating(r.rating||0,n=>update(x,{rating:n})));let detail=el('details');detail.dataset.section='ratings';detail.append(el('summary','Detailed ratings & notes'));for(let k of dimensions)detail.append(field(k,rating(r.details?.[k]||0,n=>update(x,{details:{...rec(x).details,[k]:n}}))));for(let k of x.seasons||[]){detail.append(field(k,rating(r.seasons?.[k]||0,n=>update(x,{seasons:{...r.seasons,[k]:n}}))))}let chips=el('div',null,'chips');for(let t of tags){let c=input('','checkbox');c.checked=(r.likes||[]).includes(t);c.onchange=()=>update(x,{likes:c.checked?[...(rec(x).likes||[]),t]:(rec(x).likes||[]).filter(z=>z!==t)},false);let l=el('label');l.append(c,document.createTextNode(t));chips.append(l)}let note=el('textarea');note.value=r.note||'';note.oninput=()=>update(x,{note:note.value},false);detail.append(el('p','What did you enjoy?'),chips,field('Personal notes',note));d.append(detail);let sp=el('details');sp.dataset.section='spoilers';sp.append(el('summary','Spoilers & content notes'),el('p','Outcome: '+(x.outcome||'Not verified')),el('p','Warnings: '+(x.warnings||'Not assessed')),el('p','Fan service: '+(x.fanservice||'Not assessed')+' · Queerbaiting: '+(x.queerbait||'Not assessed')));d.append(sp);let p=prediction(x);d.append(el('p','Match basis: '+p.why+' · Personal '+p.taste+'/100 · Representation '+p.representation+'/100 · Internet '+(p.pub===null?'unavailable':Math.round(p.pub)+'/100')));let sim=state.catalog.filter(y=>y.id!==x.id&&similarity(x,y)>0).sort((a,b)=>similarity(x,b)-similarity(x,a)).slice(0,3);d.append(el('p','Similar: '+sim.map(y=>y.title).join(', ')));let links=el('div',null,'bar');links.append(link(x.trailer&&!x.trailer.includes('results?')?'Trailer / video link':'Trailer search',x.trailer||'https://www.youtube.com/results?search_query='+encodeURIComponent(x.title+' trailer')),link('Streaming search','https://www.justwatch.com/us/search?q='+encodeURIComponent(x.title)),...(x.medium==='Animation'?[link('AniList search','https://anilist.co/search/anime?search='+encodeURIComponent(x.title))]:[]),link('IMDb search','https://www.imdb.com/find/?q='+encodeURIComponent(x.title)));for(let z of x.sources||[])links.append(link(z.label||'Source',z.url));d.append(viewingSection(x),links);let pub=el('div',null,'panel');pub.append(el('strong','Internet ratings'));for(let z of (x.public||[]).filter(validRating))pub.append(el('p',`${z.source}: ${z.score}/${z.max} · ${z.count??'unknown'} votes · ${z.date||'undated'}`),link('Source',z.url));if(publicScore(x)===null)pub.append(el('p','No verified rating snapshot yet.'));let mh=el('div');d.append(pub,button('Find artwork & metadata',()=>lookupMetadata(x,mh)),mh,button('Edit title / ratings / artwork',()=>edit(x)));}


function library(view) {
  const isLibrary = page === 'Library';
  const filters = isLibrary ? libraryFilters : browseFilters;
  view.append(el('h1',isLibrary ? 'Your library' : 'Browse'));
  const shortcuts = [
    ['Watchlist',title => status(title) === 'Plan to watch'],
    ['Watching',title => status(title) === 'Currently watching'],
    ['Favorites',title => Boolean(rec(title).favorite)],
    ['Completed',title => status(title) === 'Completed']
  ];
  const shortcutMatch = shortcuts.find(([name]) => name === libraryShortcut)?.[1];
  if (isLibrary) {
    const choices = el('div',null,'library-shortcuts');
    choices.setAttribute('role','group');
    choices.setAttribute('aria-label','Library shortcuts');
    for (const [name,matches] of shortcuts) {
      const active = libraryShortcut === name;
      const count = state.catalog.filter(matches).length;
      const control = button(name+' · '+count,() => {
        libraryShortcut = active ? '' : name;
        libraryFilters = freshFilters();
        resultLimit = 24;
        render();
        $('view').querySelectorAll('.library-shortcuts button')[shortcuts.findIndex(([label]) => label === name)].focus({preventScroll:true});
      });
      control.setAttribute('aria-pressed',String(active));
      if (active) control.classList.add('active');
      choices.append(control);
    }
    view.append(choices);
  }
  const top = el('div',null,'browse-top');
  const search = input(filters.q,'search');
  search.placeholder = 'Search titles or stories';
  search.oninput = () => { filters.q = search.value; refresh(); };
  const sort = select([['match','Best match'],['public','Internet rating'],['hidden','Hidden gems'],['rating','Your rating'],['az','Title A–Z'],['new','Newest']],filters.sort);
  sort.onchange = () => { filters.sort = sort.value; refresh(); };
  const style = button(viewStyle === 'grid' ? 'List view' : 'Grid view',() => {
    viewStyle = viewStyle === 'grid' ? 'list' : 'grid';
    style.textContent = viewStyle === 'grid' ? 'List view' : 'Grid view';
    draw();
  });
  const chooser = button('Filters',() => {
    sheet.replaceChildren(el('h2','Filters'),filterFields,button('Show results',() => sheet.close()));
    sheet.firstElementChild.id = 'filters-heading';
    sheet.showModal();
  });
  chooser.id = 'show-filters';
  top.append(field('Search',search),field('Sort',sort),style,chooser);
  const inline = el('div');
  inline.id = 'inline-filters';
  const sheet = $('filters-dialog');
  const filterFields = el('div',null,'grid');
  const valuesFor = name => [...new Set(state.catalog.map(title => title[name]).filter(Boolean))].sort();
  const definitions = [
    ['medium','Medium',valuesFor('medium')], ['genre','Genre',valuesFor('genre')],
    ['status','Watch status',statuses], ['classification','Representation',valuesFor('classification')],
    ['country','Country',valuesFor('country')], ['year','Year',valuesFor('year').map(String).sort().reverse()],
    ['decade','Decade',[...new Set(state.catalog.filter(title => title.year).map(title => String(Math.floor(title.year/10)*10)))].sort().reverse()],
    ['release','Release',valuesFor('release')], ['tag','Story element',tags],
    ['viewing','Where to watch',[['reviewed','Checked listing'],['streaming','Streaming'],['digital','Digital purchase'],['disc','Disc'],['direct','Any viewing link'],['unknown','No viewing link']]]
  ];
  for (const [key,label,values] of definitions) {
    const control = select([['','All'],...values],filters[key]);
    control.onchange = () => { filters[key] = control.value; refresh(); };
    filterFields.append(field(label,control));
  }
  inline.append(filterFields);
  sheet.onclose = () => {
    if (!sheet.contains(filterFields)) return;
    inline.append(filterFields);
    if (mediaQuery.matches) chooser.focus();
  };

  const tools = el('div',null,'bar');
  tools.append(button('Add title',()=>edit()));
  if (!isLibrary) {
    tools.append(
      button('Research queue',()=>{let q=[{"title": "My Turn (Priorizarse)", "status": "Pending", "reason": "Festival sapphic program, but partner gender not explicit in synopsis", "source": "https://image-nation.org/festival-2026/en/short-programmes/"}, {"title": "Fight!! Iczer-One", "status": "Resolved", "reason": "Catalog match or alias: Fight!! Iczer-One"}, {"title": "Dirty Pair Flash: Mission II", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Witchblade", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Magical Girl Lyrical Nanoha", "status": "Resolved", "reason": "Catalog match or alias: Magical Girl Lyrical Nanoha"}, {"title": "Nanoha StrikerS", "status": "Resolved", "reason": "Catalog match or alias: Nanoha StrikerS"}, {"title": "Konohana Kitan", "status": "Resolved", "reason": "Catalog match or alias: Konohana Kitan"}, {"title": "Manaria Friends", "status": "Resolved", "reason": "Catalog match or alias: Manaria Friends"}, {"title": "Kuttsukiboshi", "status": "Resolved", "reason": "Catalog match or alias: Kuttsukiboshi"}, {"title": "Happy Sugar Life", "status": "Resolved", "reason": "Catalog match or alias: Happy Sugar Life"}, {"title": "The Second Best Hospital in the Galaxy", "status": "Resolved", "reason": "Catalog match or alias: The Second Best Hospital in the Galaxy"}, {"title": "Helluva Boss", "status": "Resolved", "reason": "Catalog match or alias: Helluva Boss"}, {"title": "Dead End: Paranormal Park", "status": "Resolved", "reason": "Catalog match or alias: Dead End: Paranormal Park"}, {"title": "Bootstrapping for the Boobied", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Felt Me", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Pantheon", "status": "Resolved", "reason": "Catalog match or alias: Pantheon"}, {"title": "The Hollow", "status": "Resolved", "reason": "Catalog match or alias: The Hollow"}, {"title": "Final Space", "status": "Resolved", "reason": "Catalog match or alias: Final Space"}, {"title": "Invincible", "status": "Resolved", "reason": "Catalog match or alias: Invincible"}, {"title": "Exploding Kittens", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Twelve Forever", "status": "Resolved", "reason": "Catalog match or alias: Twelve Forever"}, {"title": "Summer Camp Island", "status": "Resolved", "reason": "Catalog match or alias: Summer Camp Island"}, {"title": "Craig of the Creek", "status": "Resolved", "reason": "Catalog match or alias: Craig of the Creek"}, {"title": "OK K.O.! Let\u2019s Be Heroes", "status": "Resolved", "reason": "Catalog match or alias: OK K.O.! Let\u2019s Be Heroes"}, {"title": "Mobile Suit Gundam: Iron-Blooded Orphans", "status": "Resolved", "reason": "Catalog match or alias: Mobile Suit Gundam: Iron-Blooded Orphans"}, {"title": "Michiko & Hatchin", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Two Lovely Maids", "status": "Pending", "reason": "Individual representation and prominence check required"}, {"title": "Sweet Blue Flowers", "status": "Resolved", "reason": "Catalog match or alias: Aoi Hana"}, {"title": "Destiny of the Shrine Maiden", "status": "Resolved", "reason": "Catalog match or alias: Kannazuki no Miko"}, {"title": "Mysteria Friends", "status": "Resolved", "reason": "Catalog match or alias: Manaria Friends"}, {"title": "The Stranger by the Shore", "status": "Excluded", "reason": "Primarily gay male romance"}, {"title": "Daria\u2019s Night Flowers", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "SunKissed Sapphics", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Beloved Murderer!", "status": "Resolved", "reason": "Admitted or matched to catalog after source review", "source": "https://queeranimation.omeka.net/items/browse?tags=germany"}, {"title": "Me and Mrs. Berger", "status": "Resolved", "reason": "Admitted or matched to catalog after source review", "source": "https://queeranimation.omeka.net/items/browse?tags=germany"}, {"title": "Adam", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Picture Show", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Some Protection", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Dear Girl", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "The Girl Bunnies: Big Tree", "status": "Resolved", "reason": "Catalog match or alias: The Girl Bunnies: Big Tree"}, {"title": "Our Bed Is Green", "status": "Resolved", "reason": "Catalog match or alias: Our Bed Is Green"}, {"title": "Are You Still Watching?", "status": "Resolved", "reason": "Catalog match or alias: Are You Still Watching?"}, {"title": "High Guardian Spice", "status": "Resolved", "reason": "Catalog match or alias: High Guardian Spice"}, {"title": "Epithet Erased", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "RWBY: Ice Queendom", "status": "Resolved", "reason": "Catalog match or alias: RWBY: Ice Queendom"}, {"title": "The Sappho Project: Fragment 147", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Forza, Rea!", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "If/When", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "The Eating of an Orange", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "The Problem With Valentine\u2019s Day", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Avsked (Farewell)", "status": "Resolved", "reason": "Admitted or matched to catalog after source review", "source": "https://queeranimation.omeka.net/items/browse?sort_field=Dublin+Core%2CTitle&tags=lesbian"}, {"title": "Deep Sea Pearl", "status": "Resolved", "reason": "Admitted with source-backed representation; missing metadata remains blank", "source": "https://queeranimation.omeka.net/items/browse?tags=lesbian"}, {"title": "Amour Iris\u00e9", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Acrobats", "status": "Resolved", "reason": "Admitted or matched to catalog after source review", "source": "https://queeranimation.omeka.net/items/browse?tags=lesbian"}, {"title": "Chado", "status": "Pending", "reason": "Archive tags lesbian; synopsis does not independently establish specific attraction or relationship. Retain for scene review.", "source": "https://queeranimation.omeka.net/items/browse?tags=lesbian"}, {"title": "B.", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Adorable", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Amours Libres", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "A Short Film About Tegan & Sara", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Coraline", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Young Justice", "status": "Resolved", "reason": "Catalog match or alias: Young Justice"}, {"title": "Archer", "status": "Resolved", "reason": "Catalog match or alias: Archer"}, {"title": "The Venture Bros.", "status": "Resolved", "reason": "Catalog match or alias: The Venture Bros."}, {"title": "Star Trek: Lower Decks", "status": "Resolved", "reason": "Catalog match or alias: Star Trek: Lower Decks"}, {"title": "Scott Pilgrim Takes Off", "status": "Resolved", "reason": "Catalog match or alias: Scott Pilgrim Takes Off"}, {"title": "Creature Commandos", "status": "Resolved", "reason": "Catalog match or alias: Creature Commandos"}, {"title": "The Mighty Nein", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Sultana\u2019s Dream", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Saki", "status": "Resolved", "reason": "Catalog match or alias: Saki"}, {"title": "A Certain Scientific Railgun", "status": "Resolved", "reason": "Catalog match or alias: A Certain Scientific Railgun"}, {"title": "Miyuki-chan in Wonderland", "status": "Resolved", "reason": "Catalog match or alias: Miyuki-chan in Wonderland"}, {"title": "K\u00e4mpfer", "status": "Resolved", "reason": "Catalog match or alias: K\u00e4mpfer"}, {"title": "Pandora in the Crimson Shell", "status": "Resolved", "reason": "Catalog match or alias: Pandora in the Crimson Shell"}, {"title": "KanColle", "status": "Resolved", "reason": "Catalog match or alias: KanColle"}, {"title": "Azur Lane", "status": "Resolved", "reason": "Catalog match or alias: Azur Lane"}, {"title": "Akiba Maid War", "status": "Resolved", "reason": "Catalog match or alias: Akiba Maid War"}, {"title": "Stardust Telepath", "status": "Resolved", "reason": "Catalog match or alias: Stardust Telepath"}, {"title": "Narenare: Cheer for You!", "status": "Resolved", "reason": "Catalog match or alias: Narenare: Cheer for You!"}, {"title": "Girls Band Cry", "status": "Resolved", "reason": "Catalog match or alias: Girls Band Cry"}, {"title": "BanG Dream! It\u2019s MyGO!!!!!", "status": "Resolved", "reason": "Catalog match or alias: BanG Dream! It\u2019s MyGO!!!!!"}, {"title": "Ave Mujica", "status": "Resolved", "reason": "Catalog match or alias: Ave Mujica"}, {"title": "Turkey! Time to Strike", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Bodacious Space Pirates", "status": "Resolved", "reason": "Catalog match or alias: Bodacious Space Pirates"}, {"title": "The Rolling Girls", "status": "Resolved", "reason": "Catalog match or alias: The Rolling Girls"}, {"title": "Valkyrie Drive: Mermaid", "status": "Resolved", "reason": "Catalog match or alias: Valkyrie Drive: Mermaid"}, {"title": "The Girl in Twilight", "status": "Resolved", "reason": "Catalog match or alias: The Girl in Twilight"}, {"title": "Release the Spyce", "status": "Resolved", "reason": "Catalog match or alias: Release the Spyce"}, {"title": "Endro!", "status": "Resolved", "reason": "Catalog match or alias: Endro!"}, {"title": "A Ninja and an Assassin Under One Roof", "status": "Resolved", "reason": "Catalog match or alias: A Ninja and an Assassin Under One Roof"}, {"title": "Slow Start", "status": "Resolved", "reason": "Catalog match or alias: Slow Start"}, {"title": "Comic Girls", "status": "Resolved", "reason": "Catalog match or alias: Comic Girls"}, {"title": "New Game!", "status": "Resolved", "reason": "Catalog match or alias: New Game!"}, {"title": "Asteroid in Love", "status": "Resolved", "reason": "Catalog match or alias: Asteroid in Love"}, {"title": "Ms. Vampire Who Lives in My Neighborhood", "status": "Resolved", "reason": "Catalog match or alias: Ms. Vampire Who Lives in My Neighborhood"}, {"title": "The Lady ParaNorma", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Angel\u2019s Drop", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Rick & Steve", "status": "Pending", "reason": "Representation and metadata require independent verification"}, {"title": "Jenny (Studio Killers)", "status": "Resolved", "reason": "Catalog match or alias: Jenny (Studio Killers)"}, {"title": "Roll Over and Die", "status": "Resolved", "reason": "Admitted with source-backed representation; missing metadata remains blank", "source": "https://www.yurivan.com/blog/best-yuri-anime-2026"}, {"title": "I Want to Love You Till Your Dying Day", "status": "Resolved", "reason": "Admitted with source-backed representation; missing metadata remains blank", "source": "https://www.crunchyroll.com/series/GT00374354"}, {"title": "Botan Kamiina Fully Blossoms When Drunk", "status": "Resolved", "reason": "Admitted with source-backed representation; missing metadata remains blank", "source": "https://www.yurivan.com/blog/best-yuri-anime-2026"}, {"title": "Does It Count If You Lose Your Virginity to an Android?", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Lazarus", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "See You Tomorrow at the Food Court", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Once Upon a Witch's Death", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Please Put Them On, Takamine-san", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "From Bureaucrat to Villainess", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "I'm Living with an Otaku NEET Kunoichi!?", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Grisaia: Phantom Trigger", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "You and Idol Pretty Cure", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Uma Musume: Cinderella Gray", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Fourth Period Swimming Class", "status": "Resolved", "reason": "Admitted with source-backed representation; missing metadata remains blank", "source": "https://queeranimation.omeka.net/items/browse?tags=lesbian"}, {"title": "Princess Perfect", "status": "Resolved", "reason": "Admitted or matched to catalog after source review", "source": "https://queeranimation.omeka.net/items/browse?tags=lesbian"}, {"title": "Cherry, Passion Fruit", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Devil's Beacon", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Casual", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "How a River Is Born", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Ili-Ili", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Apples and Oranges", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Long Story Short", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Haibane Renmei", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Kuma Kuma Kuma Bear", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "I've Been Killing Slimes for 300 Years", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Alien Nine", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Gakuen Alice", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Taisho Baseball Girls", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "So Ra No Wo To", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Maria the Virgin Witch", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Carole & Tuesday", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Granblue Fantasy: The Animation", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "American Dad!", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Futurama", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Rick and Morty", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Bob's Burgers", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Super Drags", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Kite Man: Hell Yeah!", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Knights of Guinevere", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Pretty Pretty Please I Don't Want to Be a Magical Girl", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Barber Westchester", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Goldilocks and the Three Families of Bears", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Queer Duck: The Movie", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Dragon Dentist", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Yatterman Night", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Legend of Hei", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Amphibia", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Midnight Gospel", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Bravest Knight", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Pani Poni Dash!", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Morita-san Is Taciturn", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Sakura Quest", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Uchitama?! Have You Seen My Tama?", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Akuma-kun", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "RPG Real Estate", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "My Adventures with Superman", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "DC Super Hero Girls", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "RWBY x Justice League", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Futari Escape", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Young Ladies Don't Play Fighting Games", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Stardust Telepath (live action)", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "In That Moment, It Was Love", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Annihilation", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Byzantium", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Old Town Girls", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Last Summer of La Boyita", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Summer of Flying Fish", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Chambermaid", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Valentina", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Tr\u00eas Tigres Tristes", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "Fallout", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Bastard Son & The Devil Himself", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Wedding Ring", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Secret Diaries of Miss Anne Lister", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}, {"title": "The Peculiar Kind", "status": "Pending", "reason": "Representation, release or format needs individual review", "source": ""}];let dlg=$('editor');dlg.replaceChildren(el('h2','Research queue'),el('p','Pending candidates are not published recommendations.'),...q.map(x=>{let a=el('div',null,'panel');a.append(el('strong',x.title),el('p',x.status+': '+x.reason));if(x.source)a.append(link('Source',x.source));return a}),button('Close',()=>dlg.close()));dlg.showModal()}),
      button('Random unwatched',() => {
        const choices = state.catalog.filter(title => status(title) === 'Unwatched' && !title.verification?.startsWith('Questionable'));
        if (!choices.length) return;
        browseFilters = {...freshFilters(), q:choices[Math.floor(Math.random()*choices.length)].title};
        openPage('Browse');
      })
    );
  }
  const count = el('p',null,'muted');
  count.setAttribute('role','status');
  const list = el('div');
  view.append(top,inline,tools,count,list);
  function refresh() {
    resultLimit = 24;
    draw();
  }
  function draw() {
    const query = filters.q.trim().toLocaleLowerCase();
    const titles = state.catalog.filter(title => {
      const record = rec(title);
      return (!isLibrary || !shortcutMatch || shortcutMatch(title)) &&
        (!isLibrary || Boolean(record.rating || record.favorite || record.note || record.details || record.seasons || record.likes?.length || status(title) !== 'Unwatched')) &&
        (!filters.medium || (title.medium || 'Animation') === filters.medium) &&
        (!query || [title.title,title.synopsis,...(Array.isArray(title.aliases) ? title.aliases : [])].join(' ').toLocaleLowerCase().includes(query)) &&
        (!filters.genre || title.genre === filters.genre) &&
        (!filters.status || status(title) === filters.status) &&
        (!filters.classification || title.classification === filters.classification) &&
        (!filters.country || title.country === filters.country) &&
        (!filters.decade || String(Math.floor(title.year/10)*10) === filters.decade) &&
        (!filters.year || String(title.year) === filters.year) &&
        (!filters.release || title.release === filters.release) &&
        (!filters.tag || (title.tags || []).includes(filters.tag)) &&
        matchesViewing(title,filters.viewing);
    });
    const hidden = title => (publicScore(title) ?? -1) - Math.log10(1+(title.public||[]).reduce((sum,rating) => sum + Number(rating.count || 0),0))*4;
    const sortValue = {
      'match':title => prediction(title).score, 'public':title => publicScore(title) ?? -1,
      'hidden':hidden, 'rating':title => rec(title).rating || 0, 'new':title => Number(title.year) || -1,
      'az':() => 0
    }[filters.sort];
    const sorted = titles.map(title => ({title, value:sortValue(title)})).sort((a,b) =>
      (b.value-a.value) || a.title.title.localeCompare(b.title.title));
    count.textContent = titles.length+' matching '+(titles.length === 1 ? 'title' : 'titles');
    const grid = titleList(sorted.slice(0,resultLimit).map(item => item.title));
    if (viewStyle === 'list') grid.classList.add('is-list');
    list.replaceChildren(grid);
    if (sorted.length > resultLimit) {
      const more = button('Show more titles',() => {
        const oldLimit = resultLimit;
        resultLimit += 24;
        draw();
        list.querySelectorAll('.entry > details > summary')[oldLimit]?.focus();
      });
      more.style.marginTop = '1rem';
      list.append(more);
    }
    if (!titles.length) list.append(el('p',isLibrary ? 'Tracked titles appear here when they match your filters.' : 'Try a different search or clear a filter.','muted'));
  }
  draw();
}

function discover(v){v.append(el('h1','Discover your next favorite'));let weights=profile().weights||[50,30,20];['Personal taste','Sapphic representation','Internet ratings'].forEach((k,i)=>{let n=input(weights[i],'range');n.min=0;n.max=100;let l=field(k+' · '+weights[i],n);n.onchange=()=>{weights[i]=Number(n.value);profile().weights=weights;save();render();$('view').querySelectorAll('input[type=range]')[i]?.focus({preventScroll:true})};v.append(l)});const medium = select([['','All media'],...new Set(state.catalog.map(title => title.medium || 'Animation'))],discoveryMedium);
medium.onchange = () => { discoveryMedium = medium.value; render(); $('view').querySelector('select')?.focus({preventScroll:true}); };
v.append(field('Discovery medium',medium),titleList(recommended(discoveryMedium)));
v.append(el('h3','Research new media'));let t=el('textarea');t.value='Find additional sapphic animation, live-action television, films and shorts. Exclude comics and games. Verify representation, release and sources; return JSON array with title, medium, year, genre, synopsis, classification, significance, sources (label,url), public (source,score,max,count,date,url), tags, country, length. My ratings: '+JSON.stringify(state.catalog.filter(x=>rec(x).rating).map(x=>({title:x.title,...rec(x)})))+'. Exclude: '+state.catalog.map(x=>x.title).join('; ');v.append(t,button('Copy research request',async()=>{try{await navigator.clipboard.writeText(t.value)}catch{t.select()}}),button('Import research JSON',()=>choose('catalog')),el('h3','Upcoming releases'));let up=state.catalog.filter(x=>/^Upcoming\b/i.test(x.release || ''));if(!up.length)v.append(el('p','No verified upcoming entries added yet.'));v.append(titleList(up))}
function taste(v){v.append(el('h1','Stats'),statCards(),el('h2','Your taste profile'));let a=state.catalog.filter(x=>rec(x).rating);v.append(el('p',a.length?'Average rating: '+(a.reduce((s,x)=>s+rec(x).rating,0)/a.length).toFixed(1)+'/5':'Rate titles to build your profile.'));for(let g of [...new Set(state.catalog.map(x=>x.genre))]){let b=a.filter(x=>x.genre===g);if(b.length)v.append(el('p',g+' · '+b.length+' rated · '+(b.reduce((s,x)=>s+rec(x).rating,0)/b.length).toFixed(1)+'/5'))}v.append(button('Export taste profile',()=>download('lavender-profile.json',{name:state.current,profile:profile()})),button('Export favorites',()=>download('lavender-favorites.json',state.catalog.filter(x=>rec(x).favorite).map(x=>({title:x.title,year:x.year,rating:rec(x).rating||null})))),el('h3','Favorites'));v.append(titleList(state.catalog.filter(x=>rec(x).favorite)))}
function together(v){v.append(el('h2','Watch together'),button('Import friend profile',()=>choose('friend')));let names=Object.keys(state.profiles).filter(n=>n!==state.current);let sel=select([['','Select local profile'],...names],friend?.local ? friend.name : '');sel.onchange=()=>{friend=sel.value?{name:sel.value,profile:state.profiles[sel.value],local:true}:null;render()};v.append(field('Compare profiles',sel));if(!friend){v.append(el('p','Import a friend’s exported profile or choose another local profile.'));return}let p=friend.profile;v.append(el('p','Comparing with '+friend.name));let common=state.catalog.filter(x=>rec(x).rating&&p.items[x.id]?.rating);v.append(el('p',common.length?'Shared rated titles: '+common.length+' · average rating difference '+(common.reduce((s,x)=>s+Math.abs(rec(x).rating-p.items[x.id].rating),0)/common.length).toFixed(1):'No shared ratings yet.'));state.catalog.filter(x=>['Unwatched','Plan to watch'].includes(status(x))&&['Unwatched','Plan to watch'].includes(p.items[x.id]?.status||'Unwatched')&&!x.verification?.startsWith('Questionable')).sort((a,b)=>Math.min(prediction(b).score,prediction(b,p).score)-Math.min(prediction(a).score,prediction(a,p).score)).slice(0,12).forEach(x=>{let d=el('div',null,'panel');d.append(el('strong',x.title),el('p','Joint match '+Math.min(prediction(x).score,prediction(x,p).score)+'% · You '+prediction(x).score+'% · Friend '+prediction(x,p).score+'%'));v.append(d)})}
function manage(v){v.append(button('Set TMDB read token (optional)',filmSettings),el('p','Film lookup requires your own TMDB read token. It is not saved or exported. Film metadata supplied by TMDB; this product is not endorsed or certified by TMDB.'),button('Bulk metadata review',bulkReview));v.append(button('Apply bundled catalog enrichment',()=>{for(let fresh of seed){if(!state.removedIds.includes(fresh.id)&&!state.catalog.some(x=>x.id===fresh.id))state.catalog.push({...fresh})}for(let x of state.catalog){let fresh=seed.find(y=>y.id===x.id);if(!fresh)continue;for(let k of ['medium','adaptation','public','sources','classification','verification','tags','country','length','seasons','fanservice','outcome']){if(!state.catalogEdits[x.id]?.includes(k)&&(x[k]==null||x[k]===''||(Array.isArray(x[k])&&!x[k].length))&&fresh[k]!==undefined&&fresh[k]!=='')x[k]=fresh[k]}}save();render()}),el('h2','Manage library'),button('Add title',()=>edit()),button('Import catalog / merge',()=>choose('catalog')),button('Export catalog',()=>download('lavender-catalog.json',state.catalog)),button('Backup everything',()=>download('lavender-backup.json',state)),button('Restore backup',()=>choose('backup')),button('Import profile',()=>choose('profile')),el('p','Expanded media catalog: original animation retained; new media entries are editorial candidates with source review pending. Questionable entries excluded from discovery until reviewed. Five sourced IMDb snapshots included. Representation labels are provisional editorial assessments, not verified evidence. Other ratings and artwork remain pending. No live account sync. On-demand provider lookup is available inside each title; confirm the match before saving.'),el('h3','Review queue'));state.catalog.filter(x=>x.verification!=='Verified').forEach(x=>{let d=el('div',null,'bar');d.append(el('span',x.title+' · '+x.verification),button('Review',()=>edit(x)));v.append(d)})}
function edit(x){let d=$('editor');d.replaceChildren(el('h2',x?'Edit title':'Add title'));let f=el('form');let fields={};for(let [k,label] of Object.entries({title:'Title',medium:'Medium',adaptation:'Adaptation group',year:'Year',genre:'Genre',length:'Episodes / runtime',country:'Country',season:'Season label',synopsis:'Synopsis',classification:'Canonical / subtext classification',significance:'Relationship prominence',verification:'Verification status',release:'Release status (Upcoming or Released or unverified)',art:'Cover image HTTPS URL',trailer:'Trailer URL',watch:'Direct viewing URL',watchLabel:'Viewing link label',outcome:'Relationship outcome (spoiler)',warnings:'Content warnings',fanservice:'Fan service',queerbait:'Queerbaiting',tags:'Story tags (comma separated)',seasons:'Season rating labels (comma separated)',sources:'Source links JSON [{label,url}]',public:'Internet ratings JSON [{source,score,max,count,date,url}]'})){let n=['synopsis','sources','public','warnings'].includes(k)?el('textarea'):input();n.value=['sources','public'].includes(k)?JSON.stringify(x?.[k]||[],null,2):Array.isArray(x?.[k])?x[k].join(', '):x?.[k]??'';if(k==='title')n.required=true;fields[k]=n;f.append(field(label,n))}let submit=el('button','Save title');submit.type='submit';f.append(submit);f.onsubmit=e=>{e.preventDefault();try{let o={...x,id:x?.id||'custom-'+crypto.randomUUID(),score:x?.score||3};for(let [k,n] of Object.entries(fields))o[k]=['sources','public'].includes(k)?JSON.parse(n.value):['tags','seasons'].includes(k)?n.value.split(',').map(s=>s.trim()).filter(Boolean):k==='year'?(n.value.trim() ? Number(n.value) : null):n.value.trim();if(x && o.watch!==x.watch && o.watchLabel===(x.watchLabel||''))o.watchLabel='';validateTitle(o);if(o.year!==null&&!Number.isInteger(o.year))throw Error('Enter a valid year');if(excludedMedia.includes(o.medium))throw Error('Use a screen-media format');if(state.catalog.some(y=>y.id!==o.id&&sameProduction(y,o)))throw Error('Duplicate title');if(x){state.catalogEdits ||= {};state.catalogEdits[x.id]=[...new Set([...(state.catalogEdits[x.id]||[]),...Object.keys(o).filter(k=>JSON.stringify(o[k])!==JSON.stringify(x[k]))])];state.catalog=state.catalog.map(y=>y.id===x.id?o:y);}else state.catalog.push(o);save();d.close();render()}catch(e){alert(e.message)}};d.append(f,button('Cancel',()=>d.close()));if(x)d.append(button('Remove title',()=>{if(confirm('Remove from catalog? Profile ratings are retained for backups.')){state.removedIds ||= [];state.removedIds.push(x.id);state.catalog=state.catalog.filter(y=>y.id!==x.id);save();d.close();render()}}));d.showModal()}
function isObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function validName(name) {
  return typeof name === 'string' && Boolean(name.trim());
}

function validId(id) {
  return validName(id) && !Object.hasOwn(Object.prototype,id) && id !== 'prototype';
}

function validWebUrl(url) {
  try {
    return typeof url === 'string' && ['http:','https:'].includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

function validateTitle(title, requireId = true) {
  if (!isObject(title) || typeof title.title !== 'string' || !title.title.trim() ||
      ((requireId || title.id != null) && !validId(title.id))) throw Error('Invalid catalog title or ID');
  for (const key of ['title','medium','genre','season','country','synopsis','release','classification','verification','art','watch','watchLabel','trailer']) {
    if (title[key] != null && typeof title[key] !== 'string') throw Error('Invalid title field: '+key);
  }
  if (title.year != null && !['number','string'].includes(typeof title.year)) throw Error('Invalid title year');
  for (const key of ['tags','seasons','aliases']) {
    if (title[key] != null && (!Array.isArray(title[key]) || title[key].some(value => typeof value !== 'string'))) {
      throw Error('Invalid title field: '+key);
    }
  }
  for (const key of ['sources','public']) {
    if (title[key] != null && (!Array.isArray(title[key]) || title[key].some(value => !isObject(value)))) {
      throw Error('Invalid title field: '+key);
    }
  }
}

function validateProfile(value) {
  if (!isObject(value) || !isObject(value.items) ||
      Object.entries(value.items).some(([id, item]) => !validId(id) || !isObject(item) ||
        (item.likes != null && !Array.isArray(item.likes)))) throw Error('Invalid profile');
  if (value.weights != null && (!Array.isArray(value.weights) || value.weights.length !== 3 ||
      value.weights.some(weight => !Number.isFinite(Number(weight)) || Number(weight) < 0))) {
    throw Error('Invalid recommendation weights');
  }
  if (value.weights) value.weights = value.weights.map(Number);
}

function normalizeBackup(backup) {
  if (!isObject(backup) || !Array.isArray(backup.catalog) || !isObject(backup.profiles) ||
      !validName(backup.current) || !Object.hasOwn(backup.profiles,backup.current)) throw Error('Invalid backup');
  const ids = new Set();
  for (const title of backup.catalog) {
    validateTitle(title);
    if (ids.has(title.id)) throw Error('Duplicate catalog ID');
    ids.add(title.id);
  }
  Object.entries(backup.profiles).forEach(([name,value]) => {
    if (!validName(name)) throw Error('Invalid profile name');
    validateProfile(value);
  });
  backup.catalogEdits ??= {};
  backup.removedIds ??= [];
  if (!Array.isArray(backup.removedIds) || !backup.removedIds.every(validId) || !isObject(backup.catalogEdits) ||
      Object.entries(backup.catalogEdits).some(([id,fields]) => !validId(id) ||
        !Array.isArray(fields) || fields.some(field => typeof field !== 'string'))) throw Error('Invalid catalog edits or deletions');
  backup.removedIds = [...new Set(backup.removedIds)];
  backup.catalog = backup.catalog.filter(title => !excludedMedia.includes(title.medium) && !backup.removedIds.includes(title.id));
  if (backup.seedVersion !== 'metadata-1') {
    const catalog = new Map(backup.catalog.map(title => [title.id,title]));
    for (const fresh of seed) {
      if (backup.removedIds.includes(fresh.id)) continue;
      const old = catalog.get(fresh.id);
      if (!old) {
        backup.catalog.push(structuredClone(fresh));
        continue;
      }
      for (const [key,value] of Object.entries(fresh)) {
        if (!backup.catalogEdits[fresh.id]?.includes(key) &&
            (old[key] == null || old[key] === '' || (Array.isArray(old[key]) && !old[key].length))) {
          old[key] = structuredClone(value);
        }
      }
    }
    backup.seedVersion = 'metadata-1';
  }
  if (!backup.featuredRevision) {
    for (const title of backup.catalog) {
      const old = previousFeaturedFields[title.id];
      if (!old) continue;
      const fresh = seed.find(entry => entry.id === title.id);
      const locked = backup.catalogEdits[title.id] || [];
      const previousWatch = title.watch;
      for (const [field,value] of Object.entries(old)) {
        if (!locked.includes(field) && (title[field] ?? null) === value &&
            (field !== 'watchLabel' || (!locked.includes('watch') && (previousWatch ?? null) === old.watch))) {
          title[field] = fresh[field];
        }
      }
      if (!locked.includes('sources')) {
        title.sources ||= [];
        title.sources.push(...fresh.sources.filter(source => !title.sources.some(existing => existing.url === source.url)));
      }
    }
    backup.featuredRevision = 1;
  }
  backup.dark = typeof backup.dark === 'boolean' ? backup.dark : true;
  return backup;
}

const norm = text => String(text || '').normalize('NFKD').toLocaleLowerCase().replace(/\p{Mark}/gu,'').replace(/[^\p{Letter}\p{Number}]/gu,'');
function sameProduction(a,b) {
  return Boolean(norm(a.title)) && norm(a.title) === norm(b.title) &&
    (a.medium || 'Animation') === (b.medium || 'Animation') &&
    String(a.year || '') === String(b.year || '') && (a.season || '') === (b.season || '');
}

function mergeCatalog(titles) {
  if (!Array.isArray(titles)) throw Error('Expected a JSON array');
  titles.forEach(title => validateTitle(title,false));
  const catalog = structuredClone(state.catalog);
  const tombstones = new Set(state.removedIds);
  const deletedBundledTitles = seed.filter(title => tombstones.has(title.id));
  let added = 0, merged = 0, skipped = 0;
  for (const incoming of titles) {
    if (excludedMedia.includes(incoming.medium) || tombstones.has(incoming.id) ||
        deletedBundledTitles.some(title => sameProduction(title,incoming))) {
      skipped++;
      continue;
    }
    const old = (incoming.id && catalog.find(title => title.id === incoming.id)) ||
      catalog.find(title => sameProduction(title,incoming));
    if (old) {
      const locked = state.catalogEdits[old.id] || [];
      for (const [field,value] of Object.entries(incoming)) {
        if (field !== 'id' && !Object.hasOwn(Object.prototype,field) && !locked.includes(field)) old[field] = value;
      }
      merged++;
    } else {
      catalog.push({
        ...incoming,
        id: incoming.id || 'custom-'+crypto.randomUUID(),
        medium: incoming.medium || 'Animation',
        genre: incoming.genre || 'Other',
        classification: incoming.classification || 'Unverified romantic content',
        verification: incoming.verification || 'Needs source review',
        score: Number(incoming.score) || 3
      });
      added++;
    }
  }
  state.catalog = catalog;
  return `${added} added, ${merged} merged, ${skipped} skipped`;
}

function choose(mode) {
  importMode = mode;
  $('file').click();
}

$('file').onchange = async () => {
  const file = $('file').files[0], mode = importMode;
  $('file').value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (mode === 'catalog') {
      alert(mergeCatalog(data));
    } else if (mode === 'backup') {
      const backup = normalizeBackup(data);
      if (!confirm('Replace local library and profiles with this backup?')) return;
      state = backup;
      storageLoadError = false;
      friend = null;
      open.clear();
    } else {
      if (!isObject(data) || !validName(data.name)) throw Error('Invalid profile name');
      validateProfile(data.profile);
      if (mode === 'friend') {
        friend = data;
        openPage('Watch Together');
        return;
      }
      let name = data.name;
      while (Object.hasOwn(state.profiles,name)) name += ' (imported)';
      Object.defineProperty(state.profiles,name,{value:data.profile,writable:true,enumerable:true,configurable:true});
      state.current = name;
      friend = null;
    }
    save();
    render();
  } catch (error) {
    alert('Import failed: '+error.message);
  }
};

for (const [name,icon] of navigation) {
  const control = button(name,() => openPage(name));
  const glyph = el('span',icon,'nav-icon');
  glyph.setAttribute('aria-hidden','true');
  control.prepend(glyph);
  control.dataset.page = name;
  $('nav').append(control);
}
$('brand').onclick = () => openPage('Home');
$('together').onclick = () => openPage('Watch Together');
$('manage').onclick = () => openPage('Manage');
$('theme').onchange = () => {
  document.documentElement.dataset.theme = $('theme').value;
  state.dark = $('theme').value === 'dark';
  save();
};
$('profiles').onchange = () => {
  state.current = $('profiles').value;
  friend = null;
  save();
  render();
};
$('newprofile').onclick = () => {
  const name = prompt('Profile name')?.trim();
  if (!name) return;
  if (Object.hasOwn(state.profiles,name)) {
    alert('Choose a unique profile name.');
    return;
  }
  Object.defineProperty(state.profiles,name,{
    value:{items:{},weights:[...defaultWeights]},writable:true,enumerable:true,configurable:true
  });
  state.current = name;
  friend = null;
  save();
  render();
};

render();
if (storageLoadError) $('notice').textContent = 'Saved library could not be read. Restore a compatible backup to resume saving.';
