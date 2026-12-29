import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, Bookmark, Heart, Eye, Home, Compass, UserRound, X, Play, Star, LogOut, RotateCcw, Check, Film, Tv, ChevronRight, Info } from 'lucide-react';
import { GoogleAuthProvider, signInWithCredential, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, onAuthStateChanged, signOut } from 'firebase/auth';
import { firebaseServices } from './firebase/config.js';
import { loadLibrary, saveLibrary } from './firebase/library.js';

const IMG = 'https://image.tmdb.org/t/p/';
const genres = ['Action','Adventure','Animation','Comedy','Crime','Documentary','Drama','Family','Fantasy','History','Horror','Music','Mystery','Romance','Science Fiction','Thriller','War','Western'];
const years = ['All Years','2027 Upcoming','2026 New','2025','2024','2023','2022','2021','2020','2020–2022','2023–2025','2025–2027'];
const languages = [['English','en'],['Hindi','hi'],['Korean','ko'],['Japanese','ja'],['Spanish','es'],['Nepali','ne'],['Tamil','ta'],['Telugu','te'],['Malayalam','ml']];
const platforms = ['Netflix','Amazon Prime Video','Disney Plus','Apple TV Plus','SonyLIV','ZEE5','JioCinema','Max','Hulu'];
const initialFilters = { query:'', year:'All Years', status:'All', platform:'All', type:'All', genres:[], language:'All', rating:0, runtime:'All', sort:'Popularity' };
const readCatalog = async () => { try { const r = await fetch('/data/releases.json'); return (await r.json()).results ?? []; } catch { return []; } };
const titleOf = m => m.title || m.name || 'Untitled';
const dateOf = m => m.release_date || m.first_air_date || '';
const providerNames = m => (m.providers || []).map(p => p.name);
const yearOf = m => Number(m.year || dateOf(m).slice(0,4)) || 0;

function App() {
  const { auth, db, configured, FirebaseAuthentication } = firebaseServices();
  const [user,setUser] = useState(null), [authMode,setAuthMode] = useState('signin'), [email,setEmail] = useState(''), [password,setPassword] = useState(''), [showPass,setShowPass] = useState(false), [authError,setAuthError] = useState(''), [authBusy,setAuthBusy] = useState(false);
  const [catalog,setCatalog] = useState([]), [loading,setLoading] = useState(true), [tab,setTab] = useState('Home'), [filters,setFilters] = useState(initialFilters), [filterOpen,setFilterOpen] = useState(false), [selected,setSelected] = useState(null), [trailer,setTrailer] = useState(false);
  const [library,setLibrary] = useState({watchlist:[],favorites:[],watched:[],presets:[]}), [notice,setNotice] = useState('');
  useEffect(() => { readCatalog().then(setCatalog).finally(()=>setLoading(false)); }, []);
  useEffect(() => { if (!auth) return; return onAuthStateChanged(auth, async u => { setUser(u); if (u && db) { try { setLibrary(await loadLibrary(db,u.uid)); } catch { setNotice('Could not sync your library. Check your connection.'); } } else setLibrary({watchlist:[],favorites:[],watched:[],presets:[]}); }); }, [auth,db]);
  useEffect(() => { if (!filterOpen && !selected && !trailer) return; const old = document.body.style.overflow; document.body.style.overflow='hidden'; return ()=>{document.body.style.overflow=old;}; }, [filterOpen,selected,trailer]);
  const updateLibrary = async next => { setLibrary(next); if (user && db) try { await saveLibrary(db,user.uid,next); } catch { setNotice('Sync failed. Your changes may not be saved to the cloud.'); } };
  const setF = (key,value) => setFilters(f=>({...f,[key]:value}));
  const filtered = useMemo(() => {
    let list = catalog.filter(m => {
      const y=yearOf(m), q=filters.query.trim().toLowerCase();
      if (q && ![titleOf(m),m.overview,...(m.genres||[])].join(' ').toLowerCase().includes(q)) return false;
      if (filters.type==='Movies' && m.media_type!=='movie') return false;
      if (filters.type==='TV Series' && m.media_type!=='tv') return false;
      if (filters.year==='2027 Upcoming' && !(y>=2027)) return false;
      if (filters.year==='2026 New' && y!==2026) return false;
      const range = {'2020–2022':[2020,2022],'2023–2025':[2023,2025],'2025–2027':[2025,2027]}[filters.year];
      if (range && (y<range[0] || y>range[1])) return false;
      if (/^20\d\d$/.test(filters.year) && y!==Number(filters.year)) return false;
      if (filters.status==='Upcoming' && m.status!=='Upcoming') return false;
      if (filters.status==='In Theaters' && !(m.status==='Now Playing' || providerNames(m).includes('In Theaters'))) return false;
      if (filters.status==='Streaming Now' && m.status!=='Streaming') return false;
      if (filters.status==='Already Released' && !['Released','Streaming','Now Playing'].includes(m.status)) return false;
      if (filters.platform!=='All' && !providerNames(m).includes(filters.platform)) return false;
      if (filters.language!=='All' && m.original_language!==filters.language) return false;
      if (filters.genres.length && !filters.genres.every(g=>(m.genres||[]).includes(g))) return false;
      if (Number(m.vote_average||0)<filters.rating) return false;
      const runtime=Number(m.runtime||0);
      if (filters.runtime==='Under 90 min' && (!runtime || runtime>=90)) return false;
      if (filters.runtime==='90–120 min' && (runtime<90 || runtime>120)) return false;
      if (filters.runtime==='120–150 min' && (runtime<120 || runtime>150)) return false;
      if (filters.runtime==='150+ min' && runtime<150) return false;
      return true;
    });
    const sorters = { 'Popularity':(a,b)=>(b.popularity||0)-(a.popularity||0), 'Release Date':(a,b)=>dateOf(b).localeCompare(dateOf(a)), 'Upcoming First':(a,b)=>dateOf(a).localeCompare(dateOf(b)), 'Rating':(a,b)=>(b.vote_average||0)-(a.vote_average||0), 'Most Voted':(a,b)=>(b.vote_count||0)-(a.vote_count||0), 'Title A–Z':(a,b)=>titleOf(a).localeCompare(titleOf(b)) };
    return [...list].sort(sorters[filters.sort]||sorters.Popularity);
  },[catalog,filters]);
  const toggle = async (key,item) => { const id=item.media_type+':'+item.id, arr=library[key]||[]; await updateLibrary({...library,[key]:arr.includes(id)?arr.filter(x=>x!==id):[...arr,id]}); };
  const inList = (key,m)=>(library[key]||[]).includes(m.media_type+':'+m.id);
  const savePreset = async () => { const name=window.prompt('Name this filter preset'); if (!name?.trim()) return; await updateLibrary({...library,presets:[...library.presets,{id:Date.now(),name:name.trim(),filters}]}); setNotice('Filter preset saved.'); };
  const restorePreset = p => { setFilters(p.filters); setFilterOpen(true); };
  const google = async () => {
    setAuthBusy(true); setAuthError('');
    try {
      if (!configured) throw new Error('Firebase is not configured yet. Follow the README setup steps.');
      const result = await FirebaseAuthentication.signInWithGoogle();
      const credential = GoogleAuthProvider.credential(result.credential?.idToken, result.credential?.accessToken);
      await signInWithCredential(auth,credential);
    } catch(e) { setAuthError(e.message || 'Google sign-in failed.'); } finally { setAuthBusy(false); }
  };
  const emailAuth = async e => {
    e.preventDefault(); setAuthBusy(true); setAuthError('');
    try {
      if (!configured) throw new Error('Firebase is not configured yet. Follow the README setup steps.');
      if (authMode==='signup') { const cred=await createUserWithEmailAndPassword(auth,email,password); await sendEmailVerification(cred.user); }
      else await signInWithEmailAndPassword(auth,email,password);
    } catch(e) { setAuthError(e.code==='auth/invalid-credential'?'Email or password is incorrect.':e.message); } finally { setAuthBusy(false); }
  };
  const resetPassword = async () => { if (!email) return setAuthError('Enter your email address first.'); try { await sendPasswordResetEmail(auth,email); setNotice('Password reset email sent.'); } catch(e) { setAuthError(e.message); } };
  const activeCount = Object.entries(filters).filter(([k,v])=>k!=='query' && k!=='sort' && (Array.isArray(v)?v.length>0:!['All','All Years',0].includes(v))).length + (filters.query?1:0);
  const sections = [
    ['Trending Now', [...catalog].sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,12)],
    ['2020–2025 Top Rated', [...catalog].filter(m=>yearOf(m)>=2020&&yearOf(m)<=2025).sort((a,b)=>(b.vote_average||0)-(a.vote_average||0)).slice(0,12)],
    ['2026–2027 Upcoming', catalog.filter(m=>m.status==='Upcoming').slice(0,12)],
    ['Now Streaming', catalog.filter(m=>m.status==='Streaming').slice(0,12)]
  ];
  const card = m => <button className="poster" key={m.media_type+':'+m.id} onClick={()=>setSelected(m)}><img loading="lazy" src={m.poster_path||''} alt={titleOf(m)} onError={e=>{e.currentTarget.style.visibility='hidden';}}/><span className="poster-rating"><Star size={11} fill="currentColor"/> {Number(m.vote_average||0).toFixed(1)}</span><b>{titleOf(m)}</b><small>{yearOf(m)||'—'} · {m.media_type==='tv'?'Series':'Movie'}</small></button>;
  const authScreen = !user && <main className="auth-screen"><div className="brand-mark">F<span>.</span></div><p className="eyebrow">YOUR NEXT OBSESSION STARTS HERE</p><h1>Find your<br/><em>next story.</em></h1><p className="muted">A considered collection of films and series worth your time.</p><button className="google-btn" onClick={google} disabled={authBusy}>G&nbsp; Continue with Google</button><div className="or"><span/>or continue with email<span/></div><form onSubmit={emailAuth} className="auth-form"><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><label>Password<div className="password-wrap"><input type={showPass?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)} minLength="6" required placeholder="At least 6 characters"/><button type="button" onClick={()=>setShowPass(!showPass)}>{showPass?'Hide':'Show'}</button></div></label>{authError&&<p className="error">{authError}</p>}<button className="primary" disabled={authBusy}>{authBusy?'Please wait…':authMode==='signup'?'Create account':'Sign in'}</button></form><div className="auth-switch">{authMode==='signin'?<>New to Flimora? <button onClick={()=>setAuthMode('signup')}>Create account</button> · <button onClick={resetPassword}>Forgot password?</button></>:<>Already registered? <button onClick={()=>setAuthMode('signin')}>Sign in</button></>}</div>{!configured&&<p className="setup-note">Firebase setup is required before authentication can work. See README.</p>}</main>;
  if (!user) return authScreen;
  return <div className="app-shell"><header className="topbar"><div className="brand">flimora<span>.</span></div><button className="icon-btn" onClick={()=>{setTab('Discover');setFilterOpen(true);}} aria-label="Search"><Search/></button></header>
    {notice&&<button className="notice" onClick={()=>setNotice('')}>{notice} <X size={14}/></button>}
    <main className="feed">
      {tab==='Home'&&<><section className="hero"><div className="hero-copy"><p className="eyebrow">THE ART OF CHOOSING</p><h1>Stories that<br/><em>stay with you.</em></h1><p>Explore the films and series everyone will be talking about.</p><button className="primary compact" onClick={()=>{setTab('Discover');setFilterOpen(true);}}>Explore titles <ChevronRight size={16}/></button></div><div className="hero-orb"/></section>{loading?<div className="skeleton-grid">{Array.from({length:8},(_,i)=><div className="skeleton" key={i}/>)}</div>:sections.map(([name,items])=><section className="shelf" key={name}><div className="section-head"><h2>{name}</h2><button onClick={()=>{setTab('Discover');setFilters({...initialFilters, status:name==='Now Streaming'?'Streaming Now':name==='2026–2027 Upcoming'?'Upcoming':'All'});}}>See all <ChevronRight size={14}/></button></div><div className="poster-row">{items.map(card)}</div></section>)}{!catalog.length&&!loading&&<div className="empty"><Film/><h3>Your cinema is waiting</h3><p>The catalog has not been published yet. Add the TMDB_API_KEY GitHub secret and run Update movie catalog.</p></div>}</>}
      {tab==='Discover'&&<><div className="page-heading"><p className="eyebrow">CURATED BY YOU</p><h1>Discover</h1><p className="muted">Find the right story for right now.</p></div><div className="searchbar"><Search size={17}/><input placeholder="Search titles, genres…" value={filters.query} onChange={e=>setF('query',e.target.value)}/><button onClick={()=>setFilterOpen(true)}><SlidersHorizontal size={18}/> Filters {activeCount>0&&<i>{activeCount}</i>}</button></div><div className="active-chips">{filters.year!=='All Years'&&<button onClick={()=>setF('year','All Years')}>{filters.year} ×</button>}{filters.status!=='All'&&<button onClick={()=>setF('status','All')}>{filters.status} ×</button>}{filters.platform!=='All'&&<button onClick={()=>setF('platform','All')}>{filters.platform} ×</button>}{filters.genres.map(g=><button key={g} onClick={()=>setF('genres',filters.genres.filter(x=>x!==g))}>{g} ×</button>)}</div><div className="result-meta">{filtered.length} titles <span>Sorted by {filters.sort}</span></div><div className="poster-grid">{filtered.map(card)}</div>{!filtered.length&&!loading&&<div className="empty"><Search/><h3>No matches found</h3><p>Try broadening your filters.</p><button className="secondary" onClick={()=>setFilters(initialFilters)}>Reset filters</button></div>}</>}
      {tab==='Watchlist'&&<><div className="page-heading"><p className="eyebrow">YOUR PERSONAL COLLECTION</p><h1>Watchlist</h1></div><div className="poster-grid">{catalog.filter(m=>inList('watchlist',m)).map(card)}</div>{!library.watchlist.length&&<div className="empty"><Bookmark/><h3>Nothing saved yet</h3><p>Add a title to your watchlist to find it here.</p></div>}</>}
      {tab==='Profile'&&<><div className="page-heading"><p className="eyebrow">YOUR FLIMORA</p><h1>Profile</h1></div><div className="profile-card"><div className="avatar">{(user.displayName||user.email||'F')[0].toUpperCase()}</div><div><b>{user.displayName||'Film lover'}</b><p>{user.email}</p>{!user.emailVerified&&<button className="text-btn" onClick={()=>sendEmailVerification(user)}>Verify email address</button>}</div></div><section className="settings-block"><h3>Saved filter presets</h3>{library.presets.map(p=><button className="preset-row" key={p.id} onClick={()=>restorePreset(p)}>{p.name}<ChevronRight size={16}/></button>)}{!library.presets.length&&<p className="muted">Your saved presets will appear here.</p>}</section><section className="settings-block"><h3>Data attribution</h3><div className="tmdb"><b>TMDB</b><p>This product uses the TMDB API but is not endorsed or certified by TMDB.</p><a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">Visit The Movie Database ↗</a></div></section><button className="secondary signout" onClick={()=>signOut(auth)}><LogOut size={16}/> Sign out</button></>}
    </main>
    <nav className="bottom-nav">{[['Home',Home],['Discover',Compass],['Watchlist',Bookmark],['Profile',UserRound]].map(([name,Icon])=><button key={name} className={tab===name?'selected':''} onClick={()=>setTab(name)}><Icon size={20}/><span>{name}</span></button>)}</nav>
    {filterOpen&&<div className="overlay" onClick={()=>setFilterOpen(false)}><section className="filter-sheet" onClick={e=>e.stopPropagation()}><div className="sheet-handle"/><header><div><p className="eyebrow">MAKE IT YOURS</p><h2>Smart Filter Studio</h2></div><button className="icon-btn" onClick={()=>setFilterOpen(false)}><X/></button></header><div className="filter-scroll">
      <FilterGroup title="Year & era"><div className="chip-wrap">{years.map(y=><Chip key={y} active={filters.year===y} onClick={()=>setF('year',y)}>{y}</Chip>)}</div><div className="range-label"><span>2020</span><span>2027+</span></div><input aria-label="From year" type="range" min="2020" max="2027" value={filters.minYear||2020} onChange={e=>setF('minYear',Number(e.target.value))}/></FilterGroup>
      <FilterGroup title="Release status"><div className="chip-wrap">{['All','In Theaters','Streaming Now','Already Released','Upcoming'].map(x=><Chip key={x} active={filters.status===x} onClick={()=>setF('status',x)}>{x}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Streaming platforms"><div className="platform-strip"><Chip active={filters.platform==='All'} onClick={()=>setF('platform','All')}>All</Chip><Chip active={filters.platform==='In Theaters'} onClick={()=>setF('platform','In Theaters')}>Theaters</Chip>{platforms.map(x=><Chip key={x} active={filters.platform===x} onClick={()=>setF('platform',x)}>{x}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Content type"><div className="chip-wrap">{['All','Movies','TV Series'].map(x=><Chip key={x} active={filters.type===x} onClick={()=>setF('type',x)}>{x}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Genres"><div className="chip-wrap">{genres.map(g=><Chip key={g} active={filters.genres.includes(g)} onClick={()=>setF('genres',filters.genres.includes(g)?filters.genres.filter(x=>x!==g):[...filters.genres,g])}>{g}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Original language"><select value={filters.language} onChange={e=>setF('language',e.target.value)}><option value="All">All languages</option>{languages.map(([n,c])=><option value={c} key={c}>{n}</option>)}</select></FilterGroup>
      <FilterGroup title="Minimum rating"><div className="chip-wrap">{[0,6,7,7.5,8,8.5].map(n=><Chip key={n} active={filters.rating===n} onClick={()=>setF('rating',n)}>{n===0?'Any':n.toFixed(1)+'+'}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Runtime"><div className="chip-wrap">{['All','Under 90 min','90–120 min','120–150 min','150+ min'].map(x=><Chip key={x} active={filters.runtime===x} onClick={()=>setF('runtime',x)}>{x}</Chip>)}</div></FilterGroup>
      <FilterGroup title="Sort by"><select value={filters.sort} onChange={e=>setF('sort',e.target.value)}>{['Popularity','Release Date','Upcoming First','Rating','Most Voted','Title A–Z'].map(x=><option key={x}>{x}</option>)}</select></FilterGroup>
      <FilterGroup title="Saved presets"><div className="chip-wrap">{library.presets.map(p=><Chip key={p.id} onClick={()=>restorePreset(p)}>{p.name}</Chip>)}</div><button className="text-btn" onClick={savePreset}>＋ Save current preset</button></FilterGroup>
    </div><footer><button className="text-btn" onClick={()=>setFilters(initialFilters)}><RotateCcw size={14}/> Reset all</button><button className="primary" onClick={()=>setFilterOpen(false)}>Show {filtered.length} Titles <ChevronRight size={16}/></button></footer></section></div>}
    {selected&&<div className="overlay detail-overlay" onClick={()=>setSelected(null)}><article className="detail-sheet" onClick={e=>e.stopPropagation()}><button className="close-detail icon-btn" onClick={()=>setSelected(null)}><X/></button>{selected.backdrop_path&&<img className="detail-backdrop" src={selected.backdrop_path} alt="" loading="lazy"/>}<div className="detail-content"><p className="eyebrow">{selected.media_type==='tv'?'SERIES':'FEATURE FILM'} · {yearOf(selected)}</p><h2>{titleOf(selected)}</h2><div className="detail-stats"><span><Star size={14} fill="currentColor"/> {Number(selected.vote_average||0).toFixed(1)} TMDB</span><span>{selected.original_language?.toUpperCase()}</span><span>{selected.runtime?selected.runtime+' min':''}</span></div><p>{selected.overview}</p><div className="chip-wrap">{(selected.genres||[]).map(g=><span className="genre-tag" key={g}>{g}</span>)}</div><div className="providers"><b>Where to watch</b><p>{providerNames(selected).join(' · ')||'Provider information unavailable'}</p></div>{selected.trailer_key&&<button className="primary" onClick={()=>setTrailer(true)}><Play size={16}/> Watch trailer</button>}<div className="detail-actions"><button className={inList('watchlist',selected)?'action-on':''} onClick={()=>toggle('watchlist',selected)}><Bookmark size={16}/> {inList('watchlist',selected)?'In watchlist':'Watchlist'}</button><button className={inList('favorites',selected)?'action-on':''} onClick={()=>toggle('favorites',selected)}><Heart size={16}/> Favorite</button><button className={inList('watched',selected)?'action-on':''} onClick={()=>toggle('watched',selected)}><Eye size={16}/> Watched</button></div><div className="external-links">{selected.imdb_id&&<a href={'https://www.imdb.com/title/'+selected.imdb_id+'/'} target="_blank" rel="noreferrer">IMDb ↗</a>}<a href={'https://www.themoviedb.org/'+selected.media_type+'/'+selected.id} target="_blank" rel="noreferrer">TMDB ↗</a></div></div></article></div>}
    {trailer&&selected?.trailer_key&&<div className="overlay" onClick={()=>setTrailer(false)}><div className="trailer-box"><button onClick={()=>setTrailer(false)} className="icon-btn"><X/></button><iframe title="Official trailer" src={'https://www.youtube-nocookie.com/embed/'+selected.trailer_key+'?autoplay=1'} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen/></div></div>}
  </div>;
}
function Chip({active,children,onClick}) { return <button className={'chip '+(active?'active':'')} onClick={onClick}>{children}</button>; }
function FilterGroup({title,children}) { return <section className="filter-group"><h3>{title}</h3>{children}</section>; }
export default App;
