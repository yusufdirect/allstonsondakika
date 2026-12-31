'use strict'

const $ = selector => document.querySelector(selector);
const root = $('#root');
let people = [];
let includeLikely=false;
const isLikely=p=>Boolean(p&&p.lead&&!p.answers&&!p.personal);
const extraPool=()=>people.filter(isLikely);
const extrasFor=k=>extraPool().filter(p=>p.lead[k]).length;
const pool=()=>{
 const base=people.filter(p=>p.answers);
 if(!includeLikely)return base;
 return base.concat(extraPool().map(p=>({...p,answers:p.lead,tentative:true})))
};
const escapeHTML=x=>String(x).replace(/[&<>"']/g,t=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[t]));
const clean=s=>escapeHTML(s);
function shuffle(arr){let r=[...arr];for(let i=r.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[r[i],r[j]]=[r[j],r[i]]}return r}
const art={
 university:'<path d="M2 9h20L12 3zM3 20h18M2 22h20M5 11v7m5-7v7m4-7v7m5-7v7"/>',
 city:'<path d="M4 21V7h7v14m0-10h4V3h5v18M2 21h20M7 10h1m-1 3h1m-1 3h1m8-8h1m-1 4h1m-1 4h1"/>',
 country:'<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.4" ry="9.5"/><path d="M2.5 12h19M4 7h16M4 17h16"/>',
 arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
 back:'<path d="M21 12H4m7 7-7-7 7-7"/>',
};
const icon=id=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${art[id]}</svg>`;
const choices={university:['University','Which university did they start at?'],city:['City','Where was their first university campus?'],country:['Country','Which country or region was the campus in?']};
const count=(n,noun,plural=noun+'s')=>n+' '+(n===1?noun:plural);
const getPool=k=>pool().filter(p=>p.answers[k]);
const values=k=>[...new Set(getPool(k).map(p=>p.answers[k]))];
let mode='university',roundSize=10,screen='entry',queue=[],step=0,answers=[],locked=false,options=[];
const approx=n=>String(n).padStart(2,'0');
function useScreen(key) {
  stopRaceClock();
  screen = key;
  $('#viewBoard').hidden = !['competition','home','done'].includes(key);
  window.scrollTo(0,0);
}
function skyline(){
 const windows=Array.from({length:19},(_,i)=>`<path d="M${90+i*12} 217v12" stroke="#e5d7b6" stroke-width="5"/>`).join('');
 let ropes='';for(let i=0;i<106;i+=7){let a=72+1.35*i-.0128*i*i;ropes+=`<path d="M${353+i} ${a}V137" stroke="#455e70" stroke-width=".75"/>`}
 let houses='',seed=30;let rand=()=>((seed=seed*16807%2147483647)/2147483647);
 for(let i=0;i<34;i++){let x=140+i*11.5,y=151+Math.sin(i/3)*12+rand()*16;houses+=`<path d="M${x} ${y}l7-5 8 5v9h-15Z" fill="${i%4===1?'#af6b52':'#f2e3bf'}" stroke="#4a6a76" stroke-width="1"/><path d="M${x+4} ${y+3}h5" stroke="#59747b" stroke-width="3"/>`}
 let hatch='';for(let i=0;i<118;i++){let x=rand()*520,y=201+rand()*112;hatch+=`<path d="M${x} ${y}h${2+rand()*41}" stroke="${i%3?'#e6f1e6':'#1c4763'}" stroke-width="${i%4?.9:2}" opacity=".67"/>`}
 let grove='';for(let i=0;i<31;i++){let x=i*8.4,y=135-25*Math.cos(i/9)+rand()*20;grove+=`<path d="M${x-7} 200Q${x-7} ${y+19} ${x} ${y}Q${x+7} ${y+20} ${x+7} 200" fill="${i%3?'#204d55':'#37675e'}"/>`}
 return `<svg class="skyline" role="img" aria-label="The Bosphorus with a ferry passing below a suspension bridge" viewBox="0 0 520 309" preserveAspectRatio="xMidYMax meet">
 <circle cx="381" cy="89" r="65" fill="#ea8d65"/><path d="M148 96q42-22 84 1h52m96-40h68q19-11 44 0" stroke="#fff5d9" opacity=".85" fill="none" stroke-width="3"/>
 <path d="M0 127q40-12 81 6t81 2q88-28 170 4t110-1q46-24 80-15v107H0Z" fill="#739e9b"/>
 ${houses}
 <path d="M0 161Q88 191 206 166T520 175v30H0Z" fill="#426e72"/>
 <g fill="none" stroke="#15384e">
 <path d="M224 136L350 66Q405 144 460 66L520 128" stroke-width="2.4"/><path d="M235 139H520" stroke-width="5"/>
 ${ropes}<path d="M346 166V63h8v105m102 0V63h8v101M346 79h8m102 0h8m-118 29h8m102 0h8" stroke-width="3.4"/></g>
 <path d="M0 196H520V309H0z" fill="#5d98ad"/>${hatch}
 <path d="M0 140Q123 117 294 218L0 231Z" fill="#386968"/>${grove}
 <path d="M0 214L313 206l25 36L0 262Z" fill="#183d49"/>
 <path d="M0 183L77 156l106 14 114 38H0Z" fill="#ae634b" stroke="#1d4252" stroke-width="3"/>
 <path d="M0 184l75-19 108 14 113 30v30L0 253Z" fill="#b99677" stroke="#183e4c" stroke-width="3"/>
 <path d="M95 190H178L304 215V239L91 247Z" fill="#a4614d"/>
 <path d="M94 199L298 218V238L95 247Z" fill="#3b5360"/>${windows}
 <path d="M0 137l49-6 40 8v110L0 255Z" fill="#dab994" stroke="#16384e" stroke-width="3"/>
 <path d="M0 132l44-38 52 49-52-8-49 6Z" fill="#a84c3d" stroke="#16384e" stroke-width="3"/>
 <path d="M45 103V66" stroke="#173b50" stroke-width="2"/><path d="M46 67q12-5 26 2v15q-14-6-26-1Z" fill="#b64334"/>
 <path d="M15 249V147m50 96v-97" stroke="#825841" stroke-width="5"/><path d="M28 249v-24a15 15 0 0 1 30 0v24M26 172v-10a7 7 0 0 1 14 0v10Zm22 0v-10a7 7 0 0 1 14 0v10Z" fill="#16384e"/>
 <path d="M0 250L319 232L358 245L0 283Z" fill="#123447"/><path d="M0 254l302-21" stroke="#ecd5ad" stroke-width="4"/>
 <g stroke="#1d435b" stroke-width="2.6"><path d="M336 242h142l-15 16H354Z" fill="#17384c"/><path d="M354 242v-15h102v15m-81-16v-12h63v12" fill="#fff5db"/>
 <path d="M389 214v-13h11v13" fill="#b84431"/><path d="M360 232h92M380 220h54" stroke-dasharray="7 4" stroke-width="5"/></g>
 <path d="M311 261l158 1m-64 8h97m-134 5h36" stroke="#f4f3d8" stroke-width="2.3"/>
 <g stroke="#1a405a" stroke-width="2.3" fill="none" stroke-linecap="round"><path d="M105 42q14-3 24 8q6-12 18-13M183 63q8-2 15 5q4-8 13-9M192 26q8-4 15 3q4-8 14-9M308 34q8 0 13 6q7-9 13-8"/></g></svg>`
}

const poster = () => `<div class="poster"><div class="type"><div class="eyebrow">ROBERT COLLEGE &nbsp; / &nbsp; İSTANBUL</div><h1>Class of <em>’23</em></h1></div>${skyline()}<div class="tape"><span class="mini">The Bosphorus</span><span class="mini">Arnavutköy &nbsp; ◇ &nbsp; 2023</span></div></div>`;

function menuPoster() {
  return `<div class="menuPoster">${poster()}${publication()}</div>`;
}

function publication() {
  return `<aside class="publication" lang="tr" aria-label="Allston Son Dakika">
      <div class="followLinks">
        <a href="https://www.instagram.com/allston_son_dakika/" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.1"/><circle cx="17.5" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>
          <span>Bizi Instagram’da takip edin<strong>@allston_son_dakika</strong></span>
        </a>
        <a href="https://allstonsondakika.com/" target="_blank" rel="noopener noreferrer">
          ${icon('country')}
          <span>Web sitemizi takip edin<strong>allstonsondakika.com</strong></span>
        </a>
      </div>
      <p><strong>Allston Son Dakika</strong> — Bir Allston Robert Kolejliler Cemiyeti hareketi</p>
      <p class="byline" lang="en">By SST OE and YT</p>
    </aside>`;
}

function home(){
 useScreen('home');const num=getPool(mode).length;
 const max=Math.min(roundSize,num),extra=extrasFor(mode);
 root.innerHTML=`<section class="card start">
 ${menuPoster()}
 <div class="menu">${gameTabs(false)}<div><h2>How well do you<br>know your class?</h2><p class="muted" style="margin-top:11px">Guess the first undergraduate destination.</p></div>
 <div class="modes">${Object.entries(choices).map(([k,t])=>`<button class="mode" data-mode="${k}" aria-pressed="${mode===k}">${icon(k)}<span>${t[0]}</span><span class="caption">${k==='university'?count(pool().length,'classmate'):k==='city'?count(values(k).length,'campus city','campus cities'):count(values(k).length,'country','countries')}</span></button>`).join('')}</div>
 <div><div class="line"><span class="sm">Questions</span><div class="sizes">${[5,10,20,9999].map(z=>`<button data-size="${z}" ${z>num&&z!==9999?'disabled':''} aria-pressed="${z===roundSize&&z<num||z===9999&&roundSize>=num}">${z===9999?'All':z}</button>`).join('')}</div></div>
 ${extra?`<label class="likely"><input type="checkbox" id="includeLikely" ${includeLikely?'checked':''} aria-describedby="likelyHint"><span>Include ${count(extra,'tentative answer')}</span></label><p id="likelyHint" class="likely-note">These matches still need confirmation.</p>`:''}</div>
 <div><button class="primary wide" data-do="go" ${num?'':'disabled'}><span>Start ${count(max,'question')}</span>${icon('arrow')}</button>
 <p class="caption" style="margin-top:11px">${num} classmates · ${new Set(getPool(mode).map(p=>p.answers.university)).size} universities · ${new Set(getPool(mode).map(p=>p.answers.country)).size} countries</p></div></div></section>`
}
const shortAnswer=(p,k)=>p.answers[k];
function candidates(p,k){
 const key=shortAnswer(p,k);
 const all=values(k);
 const rest=shuffle([...new Set(all)].filter(x=>x!==key));
 return shuffle([key,...rest.slice(0,3)])
}
function start(overrides){queue=overrides?shuffle(overrides):shuffle(getPool(mode)).slice(0,roundSize);if(!queue.length){home();return}
 step=0;answers=[];useScreen('round');ask()}
function ask(){
 locked=false;let p=queue[step];options=candidates(p,mode);
 root.innerHTML=`<section class="center stage">
 <div class="line"><button class="quiet" data-do="home">${icon('back')} Menu</button><span class="mini">${approx(step+1)} / ${approx(queue.length)}</span><span class="sm" id="score">${answers.filter(m=>m.hit).length} correct</span></div>
 <div class="meter" aria-hidden="true">${queue.map((_,i)=>`<i class="${i===step?'now':i<step?(answers[i].hit?'hit':'miss'):''}"></i>`).join('')}</div>
 <div class="card quizCard"><div class="eyebrow">RC ’23 &nbsp; / &nbsp; ${choices[mode][0]}${p.tentative?' &nbsp; · &nbsp; Tentative':''}</div>
 <h2 class="question" style="font-family:inherit;letter-spacing:0;line-height:1.4">${choices[mode][1]}</h2>
 <p class="target" lang="tr">${clean(p.name)}</p>
 <div class="opts">${options.map((o,i)=>`<button class="answer" data-answer="${i}"><i>${i+1}</i><span>${clean(o)}</span></button>`).join('')}</div>
 <div id="feedback" aria-live="polite"><div class="line"><span class="caption hint">Keys 1 – 4</span><button data-do="skip" class="quiet">Skip question</button></div></div></div></section>`;
 window.scrollTo(0,0)
}
function answer(i){
 if(locked||screen!=='round')return;locked=true;
 let p=queue[step],key=shortAnswer(p,mode),hit=options[i]===key;
 answers.push({p,hit,selected:options[i]||'Skipped',key});
 document.querySelectorAll('.answer').forEach((b,j)=>{b.disabled=true;let c=options[j]===key?'hit':i===j?'miss':'';if(c){b.classList.add(c);b.querySelector('i').textContent=c==='hit'?'✓':'×'}});
 $('.meter i.now').className=hit?'hit':'miss';$('#score').textContent=answers.filter(v=>v.hit).length+' correct';
 const desc=[p.answers.university,p.answers.city,p.answers.country].filter(Boolean).join(' · ');
 $('#feedback').innerHTML=`<div class="resultbar"><div><b class="${hit?'correct':'wrong'}">${p.tentative?(hit?'Matches the suggestion! ':'Suggested answer · '):hit?'Correct! ':i<0?'Skipped. ':'The answer is '}${clean(key)}${hit?'':'.'}</b><p class="muted">${p.tentative?'Tentative · ':''}${clean(desc)}</p></div><button class="primary next" data-do="next">${step+1===queue.length?'Score':'Next'} ${icon('arrow')}</button></div>`;
 $('.next').focus({preventScroll:true});$('.next').scrollIntoView({block:'nearest'})
}
function next(){
 if(locked&&screen==='round'){step++;if(step<queue.length)ask();else endRound()}
}
function endRound(){
 useScreen('done');let wrong=answers.filter(v=>!v.hit),total=answers.length,score=total-wrong.length;
 root.innerHTML=`<section class="center card quizCard"><p class="eyebrow">RC ’23 &nbsp; / &nbsp; ${choices[mode][0]}</p>
 <div class="score">${score}<small style="font-size:.47em;color:var(--muted)"> / ${total}</small></div><h2>${score===total?'Full marks!':score*2>=total?'Nice work!':'Worth another round?'}</h2>
 ${answers.some(v=>v.p.tentative)?`<p class="muted" style="margin-top:10px">${count(answers.filter(v=>v.p.tentative).length,'question')} scored against tentative answers.</p>`:''}
 ${publication()}
 <div class="recap">${wrong.map(v=>`<div class="review"><b>${clean(v.p.name)}</b><div><strong>${v.p.tentative?'Tentative · ':''}${clean(v.key)}</strong><p class="caption">${v.selected==='Skipped'?'Skipped':'You chose '+clean(v.selected)}</p></div></div>`).join('')}</div>
 <div class="flex" style="justify-content:center">${wrong.length?'<button class="primary" data-do="missed">Retry missed questions</button>':''}<button class="${wrong.length?'outline':'primary'}" data-do="go">Play again</button><button class="outline" data-do="home">Change mode</button></div></section>`
}

// Each unlocked tab gets temporary access. Guest runs never call these endpoints.
let access = '';
let latestRun = '';
let race = null;
let raceClock = null;
const dateLabel = value => new Date(value).toLocaleDateString('en-GB',
  {day:'numeric', month:'short', year:'numeric', timeZone:'Europe/Istanbul'});
async function boardApi(path, body) {
  const response = await fetch('/minigames/milyoner23/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: 'Bearer ' + access, ...(body ? {'Content-Type':'application/json'} : {}) },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'omit', cache: 'no-store', redirect: 'error',
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw Object.assign(new Error('Game request failed'), {status:response.status});
  return response.json();
}
function boardProblem(error) {
  if (error.status === 401 || error.status === 403) return 'Your session expired. Reload the page and enter the class code again.';
  if (error.status === 429) return 'Too many attempts. Try again in five minutes.';
  return 'Couldn’t reach the leaderboard. Check your connection and try again.';
}

function boardTable(runs) {
  if (!runs.length) return `<div class="emptyBoard">
    ${trophy}<h3>No ranked runs yet</h3>
    <p class="muted">Play with a nickname to put the first score on the board.</p>
    <button class="primary" data-do="compete">Play competitive ${icon('arrow')}</button></div>`;
  return `<table class="standings" aria-label="Top 10 competitive runs">
    <thead><tr><th scope="col">Rank</th><th scope="col">Nickname</th><th scope="col">Date</th><th scope="col">Points</th></tr></thead>
    <tbody>${runs.map((row,i)=>`<tr class="${row.id === latestRun?'myRun':''}">
      <td><span class="place">${i+1}</span></td>
      <th scope="row"><bdi>${clean(row.name)}</bdi>${row.id === latestRun?'<small>Your latest run</small>':''}</th>
      <td><time datetime="${clean(row.playedAt)}">${dateLabel(row.playedAt)}</time></td>
      <td>${pointsText(row.score)}</td>
    </tr>`).join('')}</tbody>
  </table>`;
}
let backFromBoard = null;
async function showBoard() {
  if (screen !== 'board') {
    backFromBoard = screen === 'results' ? competitionResults : screen === 'home' ? home : competitionHome;
  }
  useScreen('board');
  root.innerHTML = `<section class="boardWrap">
    <div class="line"><button class="quiet" data-do="backBoard">${icon('back')} ${backFromBoard===competitionResults?'Scorecard':'Back to play'}</button>
      <button class="quiet" data-do="board">Refresh</button></div>
    <div class="card boardCard">
      <header class="boardTitle">
        <div><div class="eyebrow">RC ’23 &nbsp; / &nbsp; Leaderboard</div><h2>Top 10 runs</h2></div>
        ${trophy}
      </header>
      <div id="standings" aria-live="polite"><p class="boardNote">Loading scores…</p></div>
      <p class="caption boardNote">Dates use Istanbul time. Earlier runs win ties.</p>
    </div>
  </section>`;
  const panel = $('#standings');
  try {
    const {runs} = await boardApi('leaderboard');
    panel.innerHTML = boardTable(runs);
  } catch (error) {
    panel.innerHTML = `<p class="boardNote" role="alert">${boardProblem(error)}</p>`;
  }
}
const playerPool = () => people.filter(p => p.answers?.country && p.answers.university && !p.tentative);
const pointsText = n => n.toLocaleString('en-US');
const secondsText = ms => (ms / 1000).toFixed(1) + 's';
const trophy = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2c0 5 2 7 5 7m11-7h4c0 5-2 7-5 7m-5 3v5M7 21h10"/></svg>';
function gameTabs(competitive) {
  return `<div class="gameTabs" aria-label="Game type">
    <button data-do="compete" aria-pressed="${competitive}">${trophy} Competitive</button>
    <button data-do="home" aria-pressed="${!competitive}">Practice</button>
  </div>`;
}
function stopRaceClock() {
  if (raceClock !== null) clearInterval(raceClock);
  raceClock = null;
}
function competitionHome() {
  useScreen('competition');
  race = null;
  root.innerHTML = `<section class="card start">${menuPoster()}
    <div class="menu contest">
      ${gameTabs(true)}
      <div><h2>15 classmates.<br>30 guesses.</h2>
      <p class="muted">Guess the country, then the university for each name.</p></div>
      <details class="raceRules">
        <summary>How scoring works</summary>
        <div class="rules">
          <div><b>100 pts</b> per correct answer</div>
          <div><b>+50 max</b> for speed, dropping by 5 per second</div>
          <div><b>+50 max</b> for a streak, adding 10 per previous hit</div>
          <p class="caption">A miss or skip resets your streak. Each guess has its own clock. Take your time between names.</p>
        </div>
      </details>
      <div class="joinGame">
        <label for="nickname" class="sm">Nickname for this run</label>
        <input id="nickname" autocomplete="off" maxlength="28" placeholder="Enter a nickname" aria-describedby="rankInfo joinError">
        <p id="rankInfo" class="caption">Ranked runs save your nickname, points and date. The class can see the top 10.</p>
        <p id="joinError" role="alert" class="wrong" hidden></p>
        <button class="primary wide" id="ranked" data-do="ranked">Play ranked ${icon('arrow')}</button>
        <button class="guest" data-do="guest">Play as guest <span>Private score</span></button>
      </div>
    </div>
  </section>`;
  $('#nickname').addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.isComposing) {
      event.preventDefault();
      $('#ranked').click();
    }
  });
}
async function startCompetition(ranked) {
  if (screen !== 'competition') return;
  const pool = playerPool();
  const input = $('#nickname');
  const name = ranked ? input.value.normalize('NFC').trim().replace(/\s+/g,' ') : '';
  const error = $('#joinError');
  const submit = $('#ranked');
  let run, players;
  if (ranked) {
    if (submit.disabled) return;
    if (!/[\p{L}\p{N}]/u.test(name) || !/^[\p{L}\p{M}\p{N} ._’'-]{1,28}$/u.test(name)) {
      error.textContent = 'Enter a nickname with letters or numbers, or play as a guest.';
      error.hidden = false;
      input.focus();
      return;
    }
    error.hidden = true;
    submit.disabled = true;
    input.disabled = true;
    submit.textContent = 'Starting…';
    try {
      const ticket = await boardApi('runs', {name});
      if (!submit.isConnected) return;
      run = ticket.run;
      players = ticket.order.map(i=>pool[i]);
    } catch (e) {
      submit.disabled = false;
      input.disabled = false;
      submit.innerHTML = `Play ranked ${icon('arrow')}`;
      error.textContent = boardProblem(e);
      error.hidden = false;
      return;
    }
  } else {
    players = shuffle(pool).slice(0,15);
  }
  race = { players, run, name, index: 0, phase: 'country', options: [],
    log: [], streak: 0, best: 0, total: 0 };
  useScreen('race');
  askCompetition();
}
function competitionOptions(person, kind) {
  const right = person.answers[kind];
  const others = playerPool().filter(p => p.answers[kind] !== right);
  // Prefer universities in the same country, then fill from the whole pool.
  const schools = kind === 'university' ? others.filter(p => p.answers.country === person.answers.country) : [];
  const distractors = rows => shuffle([...new Set(rows.map(p => p.answers[kind]))]);
  const wrong = new Set([...distractors(schools), ...distractors(others)]);
  return shuffle([right, ...[...wrong].slice(0,3)]);
}
function raceHeader() {
  // Wait until both guesses are locked to show the score for this name.
  const visible = race.phase === 'university' ? race.log.slice(0, -1) : race.log;
  const last = visible.at(-1);
  return `<div class="line raceHead"><button class="quiet" data-do="compete">${icon('back')} Menu</button>
    <span class="mini">Name ${approx(race.index+1)} / 15</span>
    <strong>${pointsText(last?.total ?? 0)} pts</strong></div>
    <div class="meter" aria-hidden="true">${race.players.map((_,i) => {
      const pair = visible.slice(i*2,i*2+2);
      return `<i class="${pair.length===2 ? (pair.every(q=>q.correct)?'hit':pair.some(q=>q.correct)?'half':'miss') : i===race.index?'now':''}"></i>`;
    }).join('')}</div>`;
}
function askCompetition() {
  stopRaceClock();
  const p = race.players[race.index], kind = race.phase;
  const country = kind === 'country';
  race.options = competitionOptions(p,kind);
  root.innerHTML = `<section class="center stage">${raceHeader()}
    <div class="card quizCard">
      <div class="line raceStats"><span>${country ? '1 / 2 · Country' : '2 / 2 · University'}</span>
        <span id="raceClock" aria-label="Answer time">0.0s</span></div>
      <h2 class="target" lang="tr">${clean(p.name)}</h2>
      <p class="racePrompt">${country ? 'Which country or region did they study in?' : 'Which university did they start at?'}</p>
      <div class="opts">${race.options.map((v,i)=>`<button class="answer" data-pick="${i}"><i>${i+1}</i><span>${clean(v)}</span></button>`).join('')}</div>
      <div class="line"><span class="caption">${country ? 'Streak · '+race.streak : 'Country locked in'}</span>
      <button class="quiet" data-pick="-1">Skip ${kind}</button></div>
    </div></section>`;
  window.scrollTo(0,0);
  const clock = $('#raceClock');
  race.started = performance.now();
  raceClock = setInterval(() => { clock.textContent = secondsText(performance.now() - race.started); }, 100);
}
function pickCompetition(i) {
  if (screen !== 'race' || !race || race.phase === 'review' ||
      !Number.isInteger(i) || i < -1 || i >= race.options.length) return;
  const ms = Math.max(0, performance.now() - race.started);
  stopRaceClock();
  const kind = race.phase;
  const key = race.players[race.index].answers[kind];
  const selected = race.options[i];
  const correct = selected === key;
  const base = correct ? 100 : 0;
  const speed = correct ? Math.max(0, Math.round(50 - ms / 200)) : 0;
  const bonus = correct ? Math.min(50, 10 * race.streak) : 0;
  race.streak = correct ? race.streak + 1 : 0;
  race.best = Math.max(race.best, race.streak);
  const points = base + speed + bonus;
  race.total += points;
  race.log.push({kind, key, selected, correct, ms, base, speed, bonus, points, total:race.total});
  if (kind === 'country') {
    race.phase = 'university';
    askCompetition();
  } else {
    race.phase = 'review';
    reviewCompetition();
    if (race.index === 14) {
      race.date = new Date();
      if (race.run) finishRanked(race);
    }
  }
}
function reviewCompetition() {
  root.innerHTML = `<section class="center stage">${raceHeader()}
    <div class="card quizCard">
      <div class="eyebrow">Competitive · ${race.streak} in a row</div>
      <h2 class="pairName" lang="tr">${clean(race.players[race.index].name)}</h2>
      ${race.log.slice(-2).map(a=>`<div class="pair">
        <div><div class="mini">${choices[a.kind][0]} · ${secondsText(a.ms)}</div>
        <strong class="${a.correct?'correct':'wrong'}">${a.correct?'✓':'×'} ${clean(a.key)}</strong>
        ${a.correct?`<p class="caption">100 base + ${a.speed} speed + ${a.bonus} streak</p>`:`<p class="caption">${a.selected?'You chose '+clean(a.selected):'Skipped'}</p>`}</div>
        <b>+${a.points}</b></div>`).join('')}
      <button class="primary wide" data-do="continueRace">${race.index===14?'See scorecard':'Next classmate'} ${icon('arrow')}</button>
    </div></section>`;
  window.scrollTo(0,0);
}
function continueCompetition() {
  if (screen !== 'race' || race?.phase !== 'review') return;
  if (race.index === 14) return competitionResults();
  race.index++;
  race.phase = 'country';
  askCompetition();
}
function saveMessage(state) {
  if (!state.run) return 'Guest run · Your score stays on this device.';
  if (state.saving) return 'Saving your ranked run…';
  if (state.error) return `${state.error} <button class="quiet" data-do="retryScore">Retry save</button>`;
  return state.rank ? `Saved · #${state.rank} on the leaderboard when you finished.`
    : 'Ranked run saved. This score is outside the top 10.';
}
async function finishRanked(state) {
  if (!state.run || state.log.length !== 30 || state.saving || state.saved) return;
  state.saving = true;
  state.error = '';
  const notify = () => {
    if (screen === 'results' && state === race) $('#saveStatus').innerHTML = saveMessage(state);
  };
  notify();
  try {
    const pool = playerPool();
    const choices = {};
    for (const k of ['country','university']) {
      choices[k] = [...new Set(pool.map(p => p.answers[k]))];
    }
    const answers = state.log.map(({kind,selected,ms})=>({ pick: choices[kind].indexOf(selected), ms }));
    const result = await boardApi('runs/finish', {run:state.run, answers});
    state.saved = true;
    latestRun = result.id;
    state.rank = result.runs.findIndex(row => row.id === result.id) + 1;
    if (state.rank) state.date = result.runs[state.rank - 1].playedAt;
  } catch (error) {
    state.error = boardProblem(error);
  } finally {
    state.saving = false;
    notify();
  }
}
function competitionResults() {
  useScreen('results');
  const sum = key => race.log.reduce((v,a)=>v+a[key],0);
  const hits = race.log.filter(a=>a.correct);
  const countries = hits.filter(a=>a.kind==='country').length;
  const stamp = dateLabel(race.date);
  root.innerHTML = `<section class="scoreWrap">
   <div class="card scoreCard">
    <div class="line"><strong class="resultBrand">milyoner23</strong><span class="mini">RC ’23 · ${stamp}</span></div>
    <div class="prize">${trophy} Competitive · 15 names</div>
    <h2><bdi>${clean(race.name || "Guest")}</bdi></h2>
    <div class="score">${pointsText(race.total)} <small>pts</small></div>
    <div class="statGrid">
      <div><b>${hits.length}/30</b>Correct</div>
      <div><b>${race.best}</b>Best streak</div>
      <div><b>${secondsText(sum('ms')/30)}</b>Avg. answer</div>
    </div>
    <p class="resultSplit">Country ${countries}/15 &nbsp; · &nbsp; University ${hits.length-countries}/15</p>
    <div class="scoreLine"><span>Correct answers</span><b>${pointsText(sum('base'))}</b></div>
    <div class="scoreLine"><span>Speed bonus</span><b>+${pointsText(sum('speed'))}</b></div>
    <div class="scoreLine"><span>Streak bonus</span><b>+${pointsText(sum('bonus'))}</b></div>
    ${publication()}
   </div>
   <p class="muted" id="saveStatus" role="status">${saveMessage(race)}</p>
   <div class="flex"><button class="primary" data-do="board">${trophy} Leaderboard</button>
     <button class="outline" data-do="compete">Play again</button></div>
  </section>`;
  window.scrollTo(0,0);
}

document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||screen==='entry')return;
 if(b.dataset.pick!=null){pickCompetition(Number(b.dataset.pick));return}
 if(b.dataset.mode){mode=b.dataset.mode;home();return}
 if(b.dataset.size){roundSize=Number(b.dataset.size);home();return}
 if(b.dataset.answer!=null){answer(Number(b.dataset.answer));return}
 const actions={home,compete:competitionHome,ranked:()=>startCompetition(true),guest:()=>startCompetition(false),
   board:showBoard,backBoard:()=>backFromBoard(),retryScore:()=>finishRanked(race),continueRace:continueCompetition,go:()=>start(),missed:()=>start(answers.filter(v=>!v.hit).map(v=>v.p)),skip:()=>answer(-1),next};
 actions[b.dataset.do]?.()
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.id==='includeLikely'){includeLikely=t.checked;home();$('#includeLikely')?.focus({preventScroll:true});return}
});
document.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
 if(screen==='race'){
   if(e.key==='Escape'){competitionHome();return}
   if(/^[1234]$/.test(e.key)){e.preventDefault();pickCompetition(Number(e.key)-1)}
   else if(e.key==='Enter'&&race.phase==='review'){e.preventDefault();continueCompetition()}
   return;
 }
 if(screen!=='round')return;
 if(e.key==='Escape'){home();return}
 if(/^[1234]$/.test(e.key)){e.preventDefault();answer(Number(e.key)-1)}
 else if(locked&&e.key==='Enter'){e.preventDefault();next()}
});

const entry = $('#entry');
const input = $('#code');
const show = $('#show');
const enter = $('#enter');
const problem = $('#entryError');
$('#artwork').outerHTML = poster();
enter.disabled = false;

show.addEventListener('click', () => {
  const visible = input.type === 'password';
  input.type = visible ? 'text' : 'password';
  show.textContent = visible ? 'Hide' : 'Show';
  show.setAttribute('aria-pressed', String(visible));
});
input.addEventListener('input', () => { problem.hidden = true; });

entry.addEventListener('submit', async event => {
  event.preventDefault();
  if (enter.disabled) return;
  enter.disabled = true;
  enter.querySelector('span').textContent = 'Checking code…';
  problem.hidden = true;
  try {
    const result = await fetch(entry.action, {
      method: 'POST',
      body: new URLSearchParams({ code: input.value }),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(15000)
    });
    if (!result.ok) {
      problem.textContent = result.status === 401 ? 'That code didn’t match. Check it and try again.'
        : result.status === 429 ? 'Too many attempts. Try again in five minutes.'
        : 'The game is temporarily unavailable. Try again later.';
      problem.hidden = false;
      input.focus();
      input.select();
      return;
    }
    const data = await result.json();
    if (!Array.isArray(data.people) || !data.people.length) throw new Error('Empty game');
    access = result.headers.get('X-Game-Token');
    people = data.people;
    input.value = '';
    $('#private').hidden = true;
    $('#lock').hidden = false;
    competitionHome();
  } catch {
    problem.textContent = 'Couldn’t open the game. Check your connection and try again.';
    problem.hidden = false;
  } finally {
    enter.disabled = false;
    enter.querySelector('span').textContent = 'Unlock game';
  }
});

// A fresh visit always starts locked, including a history restore.
$('#lock').addEventListener('click', () => window.location.reload());
window.addEventListener('pageshow', event => {
  if (event.persisted) window.location.reload();
});
