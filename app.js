{
const $ = id => document.getElementById(id);
const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
const GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
const WEEK = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'п\'ятниця', 'субота'];
const FIRST = '2022-02-24', LEVELS = '2026-09-06';
const HOURS = [1, 3, 6, 10, 14];  // межі відтінків, годин під тривогою за добу
const SCALE = ['тривог не було', 'до 1 год', '1–3 год', '3–6 год', '6–10 год', '10–14 год', '14 год і більше'];
const STATUS = {confirmed: 'Підтверджено', partial: 'Частково підтверджено', no_data: 'Дані відсутні', needs_review: 'Потребує перевірки', disputed: 'Джерела розходяться', todo: 'Ще не опрацьовано'};
const CONTACT = 'kyiv.alerts.archive@gmail.com';  // пошта для повідомлень про неточності
const ARCHIVE = window.ARCHIVE;
const YEARS = Object.keys(ARCHIVE).map(Number), LAST = Math.max(...YEARS);
const byDate = Object.fromEntries(YEARS.flatMap(y => ARCHIVE[y].days.map(d => [d.date, d])));
const refs = Object.assign({}, ...YEARS.map(y => ARCHIVE[y].refs));
const today = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Kyiv'}).format(new Date());

const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const form = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many;
};
const plural = (n, ...forms) => n + ' ' + form(n, ...forms);
const alertsText = n => plural(n, 'тривога', 'тривоги', 'тривог');
const dur = s => {
  const m = Math.floor(s / 60);
  if (!m) return s ? s + ' с' : '0 хв';
  return [Math.floor(m / 60) && Math.floor(m / 60) + ' год', m % 60 && m % 60 + ' хв'].filter(Boolean).join(' ');
};
const exact = s => [Math.floor(s / 3600) && Math.floor(s / 3600) + ' год', Math.floor(s % 3600 / 60) && Math.floor(s % 3600 / 60) + ' хв', s % 60 && s % 60 + ' с'].filter(Boolean).join(' ') || '0 хв';
const nice = d => +d.slice(8) + ' ' + GEN[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
const weekday = d => WEEK[new Date(d + 'T12:00Z').getUTCDay()];
const shift = (d, n) => { const t = new Date(d + 'T12:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
const clock = (t, d) => t.slice(11, 19) + (t.slice(0, 10) === d ? '' : ', ' + +t.slice(8, 10) + ' ' + GEN[+t.slice(5, 7) - 1]);
const level = s => s ? 1 + HOURS.filter(h => s >= h * 3600).length : 0;
const valid = d => /^\d{4}-\d\d-\d\d$/.test(d) && shift(d, 0) === d && d >= FIRST && d <= today;
const link = d => '#d-' + d;
const until = data => data.lastDay ? ` до ${+data.lastDay.slice(8)} ${GEN[+data.lastDay.slice(5, 7) - 1]}` : '';

// Канали повідомили про тривогу, якої немає у файлі: такий день не можна назвати днем без тривог.
const noAlerts = r => r.missing ? 'У файлі КМДА тривог немає, але офіційні канали про тривогу повідомляли' : 'Тривог не було';
const isDisputed = r => r.status === 'disputed' || r.events?.status === 'disputed';
const differs = about => STATUS.disputed + ': ' + [...new Set(about)].join(', ');
const eventsAbout = r => r.events?.status === 'disputed' ? [r.events.peopleAbout, ...r.events.items.map(x => x.about)].filter(Boolean) : [];
const people = e => [e.killed && 'загинули: ' + e.killed, e.injured && 'постраждали: ' + e.injured].filter(Boolean).join(', ');
const outcome = r => !r.events ? '' : r.events.kind === 'attack' ? 'Атака без повідомлень про руйнування' : 'Наслідки атаки' + (people(r.events) ? '. ' + people(r.events).replace(/^./, c => c.toUpperCase()) : '');
const NO_CALLS = 'Повних даних про тривоги немає';
const info = d => {
  const r = byDate[d];
  // Доба без повних даних (r.gap): є сигнали й наслідки атак, але кількість і тривалість тривог невідомі.
  if (r?.gap) return {cls: ['nodata', r.events && 'event', isDisputed(r) && 'review'].filter(Boolean).join(' '),
    lines: [NO_CALLS, outcome(r) || 'Повідомлень про наслідки атак не знайдено', isDisputed(r) && differs(eventsAbout(r))].filter(Boolean)};
  if (r) return {
    cls: [r.missing ? 'nodata' : 'l' + level(r.total), r.events && (r.events.kind === 'attack' ? 'attack' : 'event'), isDisputed(r) && 'review', d === LEVELS && 'levels'].filter(Boolean).join(' '),
    lines: [r.started ? alertsText(r.started) : r.carried ? 'Нових тривог не було, тривала тривога з попередньої доби' : noAlerts(r),
      r.total && 'Загальна тривалість: ' + dur(r.total),
      outcome(r) || ('Повідомлень про наслідки атак не знайдено'),
      isDisputed(r) && differs([r.about, ...eventsAbout(r)].filter(Boolean)), d === LEVELS && 'Запроваджено жовтий і червоний рівні'].filter(Boolean)};
  return {cls: 'todo', lines: [STATUS.todo]};
};

// Райони, названі в записах дня. Якщо джерела вагаються між двома («або»), на карті не підсвічуємо жодного.
const districts = d => [...new Set([...(byDate[d]?.events?.items || []).map(x => x.district), ...(byDate[d]?.events?.extra || [])].filter(Boolean))];
const glow = d => {
  const on = new Set(d ? districts(d).filter(x => !/ або /.test(x)).flatMap(x => x.split(', ')).map(x => x.replace(/['’ʼ]/g, '')) : []);
  for (const p of document.querySelectorAll('.raion path')) p.classList.toggle('on', on.has(p.dataset.r));
};
const hide = () => { $('tip').hidden = true; if ($('sheet').hidden) glow(); };

const track = r => `<span class="track" style="display:block">${r.ticks.map(t => `<u style="left:${t[1] / r.length * 100}%"></u>`).join('')}${r.alerts.map(a => `<i style="left:${a.from / r.length * 100}%;width:${a.part / r.length * 100}%"></i>`).join('')}</span>`;

// Вкладка «Райони»: скільки днів у записах названо кожен район. Не рахуємо записів, де джерела розходяться, чи наслідки в районі взагалі були.
const UNSURE = ['чи падали уламки', 'чи було падіння уламків', 'чи це наслідок атаки', 'чи пошкоджено заклад освіти'];
const NAMES = ['Голосіївський', 'Дарницький', 'Деснянський', 'Дніпровський', 'Оболонський', 'Печерський', 'Подільський', 'Святошинський', "Солом'янський", 'Шевченківський'];
const districtDays = () => {
  const by = Object.fromEntries(NAMES.map(n => [n, []])), left = {none: 0, either: 0, unsure: 0};
  for (const r of Object.values(byDate)) {
    if (r.events?.kind !== 'consequences') continue;
    const items = r.events.items, sure = items.filter(x => x.district && !UNSURE.includes(x.about));
    const found = new Set([...sure.filter(x => !/ або /.test(x.district)).flatMap(x => x.district.split(', ')), ...(r.events.extra || [])]);
    for (const n of found) by[n].push(r.date);
    if (!found.size) left.none++;
    if (sure.some(x => / або /.test(x.district) && !x.district.split(' або ').every(n => found.has(n)))) left.either++;
    if (items.some(x => x.district && UNSURE.includes(x.about) && !found.has(x.district))) left.unsure++;
  }
  return {rows: Object.entries(by).map(([n, days]) => [n, days.sort()]).sort((a, b) => b[1].length - a[1].length), left};
};
// Колір за кількістю днів: рівномірна шкала від найменшого значення до найбільшого.
const RAMP = [[58, 72, 104], [112, 62, 92], [178, 48, 66], [255, 45, 45]];
const shade = t => { const x = Math.min(t, .9999) * (RAMP.length - 1), i = Math.floor(x); return `rgb(${RAMP[i].map((c, k) => Math.round(c + (RAMP[i + 1][k] - c) * (x - i))).join(' ')})`; };
const drawDistricts = () => {
  const {rows, left} = districtDays(), max = rows[0][1].length, min = rows.at(-1)[1].length, color = n => shade((n - min) / (max - min)), years = [2022, 2023, 2024, 2025, 2026];
  const count = (days, y) => days.filter(d => +d.slice(0, 4) === y).length;
  $('d-until').textContent = ` до ${nice(ARCHIVE[LAST].lastDay || LAST + '-12-31').replace(/ (\d{4})$/, ' $1 року')}`;
  $('d-years').innerHTML = years.map(y => `<i>${y}</i>`).join('');
  $('d-rows').innerHTML = rows.map(([n, days]) => `<details class="drow" data-r="${n.replace("'", '')}"><summary><b>${n}</b><span class="dbar"><i style="width:${days.length / max * 100}%;background:${color(days.length)}"></i></span><strong>${days.length}<span class="sr"> ${form(days.length, 'день', 'дні', 'днів')}</span></strong><span class="ys">${years.map(y => `<i><span class="sr">${y}: </span>${count(days, y)}</i>`).join('')}</span></summary>${years.map(y => {
    const own = days.filter(d => +d.slice(0, 4) === y);
    return own.length ? `<p><b>${y}</b> <span class="mute">${plural(own.length, 'день', 'дні', 'днів')}</span><br>${own.map(d => `<a href="${link(d)}">${+d.slice(8)} ${GEN[+d.slice(5, 7) - 1]}</a>`).join(', ')}</p>` : '';
  }).join('')}</details>`).join('');
  $('d-missing').textContent = `Це лише повідомлення, які ми знайшли в офіційних джерелах. Ще ${plural(left.none, 'день', 'дні', 'днів')} з наслідками ${form(left.none, 'не має', 'не мають', 'не мають')} точно названого району, тому до таблиці ${form(left.none, 'не потрапив', 'не потрапили', 'не потрапили')}. Якщо джерела вагаються між двома районами або розходяться в тому, чи були наслідки, такий запис теж не враховано. За перші тижні війни повідомлення неповні.`;
  for (const p of document.querySelectorAll('.raion path')) {
    const n = rows.find(([name]) => name.replace("'", '') === p.dataset.r)[1].length;
    p.style.setProperty('--c', color(n)); document.querySelector(`[data-l="${p.dataset.r}"] .num`).textContent = n;
  }
  $('d-min').textContent = plural(min, 'день', 'дні', 'днів'); $('d-max').textContent = plural(max, 'день', 'дні', 'днів');
  document.querySelector('#d-map i').style.background = `linear-gradient(90deg,${RAMP.map(c => `rgb(${c.join(' ')})`).join()})`;
};
let view = '';  // '', 'districts' або 'weapons': що показано під рядком кнопок замість календаря
const showView = v => {
  const on = v === 'districts'; view = v;
  $('districts').hidden = !on; $('armslist').hidden = v !== 'weapons'; document.body.classList.toggle('by-district', on);
  (on ? $('d-slot') : document.querySelector('.backdrop')).append(document.querySelector('.map'));  // карта одна: у вкладці «Райони» вона стоїть поруч із таблицею
  for (const id of ['yearnote', 'months', 'legend']) $(id).hidden = !!v;
  if (v) { $('stats-band').hidden = $('chronicle').hidden = true; for (const b of $('years').children) b.setAttribute('aria-pressed', b.dataset.view === v); }
};

let year = LAST, month = 0;
const drawYear = () => {
  const data = ARCHIVE[year];
  $('years').innerHTML = [2022, 2023, 2024, 2025, 2026].map(y => `<button type="button" data-y="${y}" aria-pressed="${y === year}">${y}</button>`).join('') + '<button type="button" data-view="districts" aria-pressed="false">Райони</button><button type="button" data-view="weapons" aria-pressed="false">Засоби атаки</button>';
  showView('');
  $('yearnote').innerHTML = data ? `Тривоги за ${year} рік внесено${until(data)}. Внесено й наслідки атак, про які повідомили міська влада та ДСНС. Пунктиром обведено ${plural(data.stats.disputed_days, 'день', 'дні', 'днів')}, де офіційні джерела розходяться в окремій деталі, наприклад у часі відбою чи кількості постраждалих.${year === 2026 ? ` З <a href="${link(LEVELS)}">6 вересня</a> Київ розрізняє жовтий і червоний рівні загрози. Архів рахує їх разом, тож кількість тривог до і після цієї дати порівнюйте обережно.` : ''}${year === 2022 ? ' Файл КМДА починається з 28 лютого. За 24–27 лютого показано лише наслідки атак і час сигналів, про які писав канал КМДА, без підрахунку тривог.' : ''}`
    : 'Цей рік ще не опрацьовано, тому кількості тривог тут немає.';
  $('months').innerHTML = MONTHS.map((name, m) => {
    const p = `${year}-${String(m + 1).padStart(2, '0')}-`, n = new Date(Date.UTC(year, m + 1, 0)).getUTCDate();
    const pad = (new Date(Date.UTC(year, m, 1)).getUTCDay() + 6) % 7;
    const cells = Array.from({length: n}, (_, i) => p + String(i + 1).padStart(2, '0')).map((d, i) => {
      if (!valid(d)) return `<span${i ? '' : ` style="grid-column:${pad + 1}"`}></span>`;
      const x = info(d);
      return `<a class="cell ${x.cls}" href="${link(d)}" data-d="${d}" aria-label="${nice(d)}. ${x.lines.join('. ')}"${i ? '' : ` style="grid-column:${pad + 1}"`}></a>`;
    });
    return cells.some(c => c[1] === 'a') ? `<section><h3>${name}</h3><div class="grid">${cells.join('')}</div></section>` : '';
  }).join('');
  $('stats-band').hidden = $('chronicle').hidden = !data;
  if (data) { drawStats(data); drawMonth(); }
};
const span = ([a, b]) => a === b ? a : `від ${a} до ${b}`;
const drawPeople = (p, data) => {
  const day = d => `<a href="${link(d)}">${nice(d)}</a>`;
  $('people').innerHTML = [[p.killed, 'загинули'], [p.injured, 'постраждали']].map(x => `<div><dt>${x[1]}${year === 2022 ? ' (неповні дані)' : ''}</dt><dd>${span(x[0])}</dd></div>`).join('');
  $('peoplenote').innerHTML = `Це сума за повідомленнями офіційних джерел про окремі атаки${year === 2022 ? ' від 24 лютого' : ''}${data.lastDay ? until(data) : ''}, а не офіційний підсумок року.`
    + (p.ranges.length ? ' Де джерела назвали різні числа, ми не обираємо одне: менша сума складена з найменших чисел, більша – з найбільших.' : '')
    + ' Людей, які померли в лікарні пізніше, джерела могли врахувати і серед загиблих, і серед постраждалих.'
    + (year === 2022 ? ' За 2022 рік сума неповна: у перші місяці про багатьох загиблих і поранених окремих повідомлень ми не знайшли, тому насправді їх більше.' : '');
  $('peopleofficial').innerHTML = (p.official || []).map(([ref, text]) => `<p class="small">${esc(text)} <a href="${esc(refs[ref][2])}">Джерело</a></p>`).join('');
  $('peopledays').hidden = !p.ranges.length && !p.open.length;
  $('peoplelist').innerHTML = [
    ...p.ranges.map(([d, f, a, b, why]) => [d, `${f === 'killed' ? 'загинули' : 'постраждали'} від ${a} до ${b}${why ? ` (${esc(why)})` : ''}`]),
    ...p.open.map(([d, why]) => [d, esc(why)])
  ].sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(([d, t]) => `<li>${day(d)}: ${t}</li>`).join('');
};
const drawStats = data => {
  const s = data.stats;
  $('stats-h').textContent = `${year} рік у цифрах${data.lastDay ? ',' + until(data) : ''}`;
  $('chronicle-h').textContent = `Хроніка ${year} року за місяцями`;
  $('stats').innerHTML = [
    [s.started, form(s.started, 'тривога', 'тривоги', 'тривог') + (year === 2022 ? ' з 28 лютого' : data.lastDay ? ' від початку року' : ' за рік')],
    [dur(s.total), 'місто провело під тривогою'],
    [s.free_days, form(s.free_days, 'день', 'дні', 'днів') + ' без жодної тривоги'],
    [dur(s.longest.seconds), 'найдовша тривога, почалася ' + nice(s.longest.start.slice(0, 10))],
    [s.consequence_days, form(s.consequence_days, 'день, для якого', 'дні, для яких', 'днів, для яких') + ' є офіційні повідомлення про наслідки атак у місті'],
    [s.attack_days, form(s.attack_days, 'день', 'дні', 'днів') + ' з атакою, після якої про руйнування в місті не повідомляли']
  ].map(x => `<div><dt>${x[1]}</dt><dd>${x[0]}</dd></div>`).join('');
  $('statsnote').textContent = `Кількість і тривалість тривог пораховано за файлом КМДА${data.fileEnd ? `. Файл закінчується ${+data.fileEnd.slice(8)} ${GEN[+data.fileEnd.slice(5, 7) - 1]}, далі взято міський журнал тривог` : ''}. Дні атак – за повідомленнями офіційних каналів КМВА, КМДА, міського голови, ДСНС і МВС. Це дні, а не кількість атак: за добу їх могло бути кілька.`;
  $('note2022').hidden = year !== 2022;
  drawPeople(s.people, data);
};
const drawMonth = () => {
  $('pills').innerHTML = MONTHS.map((n, i) => `<button type="button" data-m="${i}" aria-pressed="${i === month}">${n}</button>`).join('');
  $('rows').innerHTML = ARCHIVE[year].days.filter(d => +d.date.slice(5, 7) === month + 1).map(r =>
    `<a class="row" href="${link(r.date)}"><span>${+r.date.slice(8)} ${GEN[month]}${r.events ? `<small>${r.events.kind === 'attack' ? 'атака' : 'наслідки атаки'}</small>` : ''}</span>${r.gap ? '<span class="track nodata"></span>' : track(r)}<span>${r.gap ? 'повних даних немає' : r.started ? alertsText(r.started) + ', ' + dur(r.total) : r.carried ? 'з попередньої доби, ' + dur(r.total) : r.missing ? 'є в каналах, немає у файлі' : 'тривог не було'}</span></a>`).join('');
};

const dayArms = d => {
  const own = armsOf(d); if (!own.length) return '';
  const names = [...new Set(own.map(([w, a]) => `<a href="#w-${w.id}">${esc(w.name.replace(/[:,(].*/, '').trim())}</a>${a[2] ? ' (тип не уточнено)' : ''}`))];
  return `<div class="item"><h3>Чим атакували Україну того дня</h3><p>${names.join(', ')}.</p><p class="small mute">Зі зведення, де Київ або Київщина серед головних напрямків удару. Воно не каже, яка зброя влучила саме в місто.</p><p class="proof">${[...new Set(own.map(x => x[1][1]))].map(id => `<a href="https://t.me/kpszsu/${id}">Повітряні сили, ${nice(d)}</a>`).join('; ')}</p></div>`;
};
const after = (r, d) => `  <section class="band panel"><div class="two">
    <div><h2>Наслідки атак</h2>${eventsHtml(r)}${dayArms(d)}</div>
    <div><h2>Фото й відео</h2><p>Матеріалів із підтвердженими правами на використання для цього дня поки немає.</p>
      <h2 style="margin-top:32px">Джерела часу тривог</h2><ul class="sources">${sources(ARCHIVE[d.slice(0, 4)])}</ul></div>
  </div></section>`;

const threatText = ([color, why]) => [color && 'Рівень у файлі КМДА: ' + (color === 'red' ? 'червоний' : 'жовтий'), why.length && 'Загрози, оголошені під час тривоги: ' + why.join(', ')].filter(Boolean).join('. ') + '.';

const drawDay = d => {
  const r = byDate[d], prev = shift(d, -1), next = shift(d, 1);
  const nav = `<nav aria-label="Навігація між днями"><a href="#calendar">До календаря</a><span>${valid(prev) ? `<a href="${link(prev)}">← ${+prev.slice(8)} ${GEN[+prev.slice(5, 7) - 1]}</a>` : ''}&emsp;${valid(next) ? `<a href="${link(next)}">${+next.slice(8)} ${GEN[+next.slice(5, 7) - 1]} →</a>` : ''}</span></nav>`;
  const head = (sum, status, note) => `<section class="band dayhead">${nav}<h1 tabindex="-1">${nice(d)}, ${weekday(d)}</h1><p class="sum">${sum}</p><span class="status ${status}">${status === 'disputed' ? differs([r.about]) : 'Тривоги: ' + STATUS[status].toLowerCase()}</span>${r && eventsAbout(r).length ? ` <span class="status disputed">${differs(eventsAbout(r))}</span>` : ''}${note || ''}</section>`;
  const levels = d === LEVELS ? '<p>Цього дня Київ запровадив жовтий рівень («Дронова небезпека») і червоний рівень (ракетна або масована дронова загроза). Архів рахує обидва рівні разом. <a href="https://t.me/kyivcityofficial/20351">Повідомлення КМДА від 6 вересня 2026 року</a></p>' : '';
  if (!r) {
    $('day').innerHTML = head('Цей день ще не внесено до архіву.', 'todo') + '<section class="band"><p>Відсутність записів тут не означає, що тривог чи атак не було. Дані з’являться після перевірки.</p></section>';
    return;
  }
  if (r.gap) {
    $('day').innerHTML = head('Скільки було тривог і скільки вони тривали, невідомо', 'partial') + `
  <section class="band"><h2>Повітряні тривоги</h2><div class="about"><p>${d === FIRST ? 'Файл КМДА починається з 28 лютого, а в журналі «Київ Цифровий» за цей день немає жодного запису.' : 'Файл КМДА починається з 28 лютого. У журналі «Київ Цифровий» за цей день є сигнали початку тривоги, але немає жодного відбою.'} Тому кількість і тривалість тривог порахувати не можна.</p>
    ${r.calls.length ? '<p>Нижче показано час дописів каналу КМДА про сигнали. Кілька дописів можуть стосуватися однієї тривоги, а частини сигналів тут може бракувати.</p>' : ''}</div>
    ${r.calls.length ? `<ul class="calls">${r.calls.map(([t, ref, k]) => `<li><b>${t}</b> <a href="${esc(refs[ref][2])}">${k === 's' ? 'сигнал тривоги' : 'відбій'}, КМДА</a></li>`).join('')}</ul>` : ''}</section>` + after(r, d);
    return;
  }
  let last = null, num = 0;
  const about = [levels, r.fromLog && '<p class="small">Файл КМДА ще не охоплює цю добу повністю. Тривоги, яких у ньому немає, взято з міського журналу «Київ Цифровий» і звірено з дописами КМДА та КМВА.</p>'].filter(Boolean).join('');
  const list = r.alerts.map(a => {
    const gap = last !== null ? `<li class="gap">Проміжок без тривоги: ${exact(a.from - last)}</li>` : '';
    last = a.from + a.part;
    return gap + `<li><div><small>Повітряна тривога</small><b>${a.start.slice(0, 10) === d ? '№' + ++num : 'З попередньої доби'}</b></div><div><small>Початок</small><b>${clock(a.start, d)}</b></div><div><small>Відбій</small><b>${clock(a.end, d)}</b></div><div><small>Тривалість</small><b>${exact(a.full)}</b></div>${a.part < a.full ? `<span class="over">Тривога перейшла через північ. На цю добу припадає ${exact(a.part)}.</span>` : ''}${a.threat ? `<span class="over">${threatText(a.threat)}</span>` : ''}</li>`;
  }).join('');
  const sum = r.started ? `${alertsText(r.started)}, разом ${dur(r.total)}` : r.carried ? `Нових тривог не було. Тривога з попередньої доби тривала ще ${dur(r.total)}` : r.missing ? noAlerts(r) : 'За офіційними даними, тривог не було';
  const hours = [[0, 0], ...r.ticks, [24, r.length]].map(([h, s]) => `<span style="left:${s / r.length * 100}%">${String(h).padStart(2, '0')}:00</span>`).join('');
  $('day').innerHTML = head(sum, r.status, r.note && `<p class="small" style="margin-top:10px">${esc(r.note)} Джерела: ${cite(r.noteSrc)}.</p>`) + `
  <section class="band"><h2>Повітряні тривоги</h2><div class="about">${about}</div>
    ${r.missing ? '<p>За файлом КМДА кількість і тривалість тривог цього дня встановити не можна. Час, який назвали канали, наведено вгорі.</p>' : `${track(r).replace('class="track"', 'class="track big"')}<div class="hours" aria-hidden="true">${hours}</div>
    <dl class="facts"><div><dt>Почалося за добу</dt><dd>${r.started}</dd></div><div><dt>Під тривогою</dt><dd>${exact(r.total)}</dd></div><div><dt>Без тривоги</dt><dd>${exact(r.quiet)}</dd></div><div><dt>Тривалість доби</dt><dd>${r.length / 3600} год</dd></div></dl>`}
    ${list ? `<ol class="list">${list}</ol>` : ''}</section>` + after(r, d);
};
const sources = data => `<li><a href="${data.fileUrl}">КМДА, «Статистика повітряних тривог на території Києва»</a>, CC BY 4.0. Отримано ${nice(data.retrieved)}</li><li><a href="${data.logUrl}">КМДА, журнал тривог «Київ Цифровий»</a>, Open Data Licence. Отримано ${nice(data.retrieved)}</li>`;

const SHORT = {'Київська міська військова адміністрація': 'КМВА', 'Київська міська державна адміністрація': 'КМДА', 'Київський міський голова': 'міський голова', 'Державна служба України з надзвичайних ситуацій': 'ДСНС', 'Міністерство внутрішніх справ України': 'МВС'};
const cite = src => src.map(x => { const [who, name, url, at] = refs[x]; return `<a href="${esc(url)}" title="${esc(who + ', ' + name)}">${SHORT[who]}, ${+at.slice(8, 10)} ${GEN[+at.slice(5, 7) - 1]}${at.slice(0, 4) === (back || '').slice(0, 4) ? '' : ' ' + at.slice(0, 4)}, ${at.slice(11)}</a>`; }).join('; ');
const proof = (src, status, about) => `<p class="proof"><b class="${status}">${status === 'disputed' ? differs([about]) : STATUS[status]}</b> ${cite(src)}</p>`;
const eventsHtml = r => {
  const e = r.events;
  const air = r.airDefence ? `<p>Канали повідомляли про роботу ППО в Києві або на підступах до нього.</p><p class="proof">${cite(r.airDefence)}</p>` : '';
  if (!e) return air + (r.silent ? '<p>Канали КМВА, КМДА та міського голови цього дня нічого не публікували. У каналі ДСНС повідомлень про наслідки атак у Києві за цей день не знайдено.</p>'
    : '<p>У каналах КМВА, КМДА, міського голови та ДСНС повідомлень про наслідки атак у Києві за цей день не знайдено.</p>');
  if (e.kind === 'attack') return `<div class="item"><h3>Атака без повідомлень про руйнування</h3><p>${esc(e.text)}${e.see ? ` <a href="${link(e.see)}">Відкрити ${nice(e.see)}</a>` : ''}</p>${proof(e.src, e.status)}</div>`;
  return `<div class="item"><h3>Люди</h3><p>${esc(e.people)}</p>${e.peopleDispute ? `<p class="clash">${esc(e.peopleDispute)}</p>` : ''}${proof(e.peopleSrc, e.peopleStatus, e.peopleAbout)}</div>`
    + e.items.map(x => `<div class="item"><h3>${esc(x.title)}</h3><small class="mute">${x.district ? esc(x.district) + (/,/.test(x.district) ? ' райони' : ' район') : 'Район не вказано'}</small><p>${esc(x.text)}</p>${x.dispute ? `<p class="clash">${esc(x.dispute)}</p>` : ''}${proof(x.src, x.status, x.about)}</div>`).join('');
};

let back = null;
const mail = (subject, body = '') => `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}${body && '&body=' + encodeURIComponent(body)}`;
const report = d => {
  if (!CONTACT) return;
  const href = mail(`Неточність: ${nice(d)}`, `Дата: ${nice(d)}\r\nЩо не збігається: \r\nПосилання на офіційне джерело, якщо є: \r\n`);
  $('day').insertAdjacentHTML('beforeend', `<section class="band report"><h2>Помітили неточність?</h2><p>Напишіть нам, що саме не збігається за цей день, і, якщо можете, додайте посилання на офіційне джерело.</p><a class="btn" href="${esc(href)}">Повідомити про неточність</a><p class="small">Якщо лист не відкрився, напишіть на адресу <b>${esc(CONTACT)}</b> і вкажіть дату: ${nice(d)}.</p></section>`);
};
if (CONTACT) $('contact').innerHTML = `Пишіть на адресу <a href="${esc(mail('Неточність на сайті'))}"><b>${esc(CONTACT)}</b></a>.`;

// Вкладка «Засоби атаки»: тексти й дні атак лежать у data/weapons.js. Схеми власні, умовні, ніс праворуч.
const ARMS = window.WEAPONS;
const SHAPES = {
  shahed: '<path d="M176 50L150 41L96 37L42 8H26L34 38V62L26 92H42L96 63L150 59Z"/><path class="hole" d="M34 38H70V62H34Z"/><path d="M22 30H27V70H22Z"/>',
  jet: '<path d="M184 50L160 42L112 39L62 12H46L56 40V60L46 88H62L112 61L160 58Z"/><path class="hole" d="M52 43H84V57H52Z"/><path d="M34 44H52V56H34Z"/><path class="fire" d="M32 45L10 50L32 55Z"/>',
  cruise: '<path d="M186 50Q182 43 168 43H34L26 47V53L34 57H168Q182 57 186 50Z"/><path d="M116 43L100 8H88L94 43ZM116 57L100 92H88L94 57Z"/><path d="M50 43L38 24H28L34 43ZM50 57L38 76H28L34 57Z"/>',
  ballistic: '<path d="M188 50Q160 38 128 36H34V64H128Q160 62 188 50Z"/><path d="M60 36L38 18H26L30 36ZM60 64L38 82H26L30 64Z"/><path class="hole" d="M126 36H130V64H126ZM66 36H69V64H66Z"/>',
  kinzhal: '<path d="M190 50Q162 39 132 37H58V63H132Q162 61 190 50Z"/><path d="M58 38L26 43V57L58 62Z"/><path d="M80 37L60 16H48L58 37ZM80 63L60 84H48L58 63Z"/><path class="hole" d="M130 37H134V63H130Z"/>',
  oniks: '<path d="M188 50Q176 42 160 41H40L30 45V55L40 59H160Q176 58 188 50Z"/><path d="M96 41L70 20H60L72 41ZM96 59L70 80H60L72 59Z"/><path d="M52 41L38 28H30L38 41ZM52 59L38 72H30L38 59Z"/><path class="hole" d="M158 41H162V59H158Z"/>',
  s400: '<path d="M190 50Q168 43 146 42H30V58H146Q168 57 190 50Z"/><path d="M50 42L36 26H26V42ZM50 58L36 74H26V58Z"/><path class="hole" d="M144 42H147V58H144ZM74 42H77V58H74Z"/>',
  cluster: '<path d="M96 50Q82 38 60 36H22V64H60Q82 62 96 50Z"/><path class="hole" d="M58 36H62V64H58Z"/><circle cx="116" cy="50" r="5"/><circle cx="130" cy="32" r="5"/><circle cx="130" cy="68" r="5"/><circle cx="148" cy="50" r="5"/><circle cx="152" cy="20" r="5"/><circle cx="152" cy="80" r="5"/><circle cx="168" cy="36" r="5"/><circle cx="168" cy="64" r="5"/><circle cx="184" cy="14" r="5"/><circle cx="186" cy="50" r="5"/><circle cx="184" cy="86" r="5"/>',
  kh22: '<path d="M190 50Q170 41 146 41H26V59H146Q170 59 190 50Z"/><path d="M132 41L58 6H46L60 41ZM132 59L58 94H46L60 59Z"/><path d="M46 41L30 26H20L26 41ZM46 59L30 74H20L26 59Z"/>',
};
const shape = w => `<svg class="shape" viewBox="0 0 200 100" aria-hidden="true">${SHAPES[w.shape]}</svg>`;
const from = src => src.length ? ` <span class="src">${src.map(k => `<a href="${esc(ARMS.refs[k][1])}">${esc(ARMS.refs[k][0])}</a>`).join('<i>; </i>')}</span>` : '';
const paras = list => list.map(([t, src]) => `<p>${esc(t)}${from(src)}</p>`).join('');
const dates = list => { const by = {}; for (const a of list) (by[a[0].slice(0, 4)] ??= []).push(a); return Object.entries(by).map(([y, own]) => `<p><b>${y}</b> <span class="mute">${plural(own.length, 'день', 'дні', 'днів')}</span><br>${own.map(([d]) => byDate[d] ? `<a href="${link(d)}">${+d.slice(8)} ${GEN[+d.slice(5, 7) - 1]}</a>` : `${+d.slice(8)} ${GEN[+d.slice(5, 7) - 1]}`).join(', ')}</p>`).join(''); };
// Чи замінили реактивні дрони звичайні: частка за зведеннями Повітряних сил.
const claim = () => {
  const m = ARMS.months, pct = (a, b) => Math.round(a / b * 100), a = m.at(-1), sum = i => m.reduce((n, x) => n + x[i], 0);
  return `<section class="band panel"><h2>Чи замінили реактивні дрони звичайні «Шахеди»?</h2>
    <p>Поки не повністю. Частка реактивних зростає, але звичайні «Шахеди» росія теж запускає. Речник Повітряних сил 24 грудня 2026 року сказав, що частка реактивних близька до двох третин, а інколи сягає 100%.${from(['ihnat'])}</p>
    <div class="share"><h3>Частка реактивних серед усіх запущених дронів</h3>${m.map(([k, all, jet]) => `<div class="srow"><span>${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}</span><span class="dbar"><i style="width:${pct(jet, all)}%"></i></span><strong>${pct(jet, all)}%</strong><small>${jet} із ${all}</small></div>`).join('')}</div>
    <p class="small mute">Ми склали числа зі щоденних зведень Повітряних сил по всій Україні, не лише по Києву. Беремо зведення, де названо точну кількість реактивних. «Усі дрони» – це «Шахеди», «Гербери» та дрони-імітатори разом. Останній місяць пораховано до ${nice(ARMS.last).replace(/ \d{4}$/, '')}. Раніші місяці не показуємо, бо тоді зведення рідко називали точну кількість.</p>
    <h3 class="gap-top">Чи правда, що звичайні майже не долітають?</h3>
    <p>Офіційного підтвердження ми не знайшли. За тими самими зведеннями, ППО збила або подавила ${pct(sum(5), sum(4))}% звичайних дронів разом з імітаторами й ${pct(sum(7), sum(6))}% реактивних. Тобто звичайні збивають частіше, але частина їх могла долетіти. Це попередні числа, і скільки дронів кожного виду влучило, зведення не кажуть.</p></section>`;
};
const drawArms = id => {
  const all = ARMS.list, i = all.findIndex(w => w.id === id), w = all[i];
  if (!w) {
    const groups = [...new Set(all.map(x => x.group))];
    $('armslist').innerHTML = `<h2 tabindex="-1">Чим росія атакує Київ</h2><p class="lead">Дрони й ракети, які офіційні джерела називали в атаках на Київ або його область. Для кожного типу показуємо бойову частину, дальність, коротку історію та дні атак.</p>
      ${groups.map(g => `<h3>${g}</h3><div class="arms">${all.filter(x => x.group === g).map(x => `<a class="arm" href="#w-${x.id}">${shape(x)}<b>${esc(x.name)}</b><span>${esc(x.short)}</span></a>`).join('')}</div>`).join('')}
      <h3>Також траплялися в повідомленнях</h3>${ARMS.other.map(([n, t, src]) => `<p class="also"><b>${esc(n)}</b> – ${esc(t)}${from(src)}</p>`).join('')}
      <div class="dnote"><p><b>Чого тут немає.</b> Керованих авіабомб і FPV-дронів, бо цей розділ лише про те, чим атакують Київ здалеку.</p><p><b>Звідки дані.</b> Характеристики російської зброї засекречені. Ми беремо їх із повідомлень ГУР, Міноборони й Повітряних сил, а де їх немає – наводимо оцінки експертів, називаємо їх і пишемо «приблизно». Якщо числа різні, показуємо обидва.</p><p><b>Про зображення.</b> Це наші умовні схеми, не в масштабі.</p></div>`;
    return;
  }
  const near = (x, t) => x ? `<a href="#w-${x.id}">${t(esc(x.name.replace(/[,:(].*/, '').trim()))}</a>` : '';
  const sure = w.days.filter(a => !a[2]), city = sure.filter(a => a[3]), region = sure.filter(a => !a[3]), mixed = w.days.filter(a => a[2]);
  $('arms').innerHTML = `<section class="band dayhead"><nav aria-label="Навігація між видами зброї"><a href="#weapons">Усі види</a><span>${near(all[i - 1], n => '← ' + n)}&emsp;${near(all[i + 1], n => n + ' →')}</span></nav>
      <div class="armhead"><div><h1 tabindex="-1">${esc(w.name)}</h1><p class="sum">${esc(w.lead)}</p></div><figure>${shape(w)}<figcaption>Умовна схема, не в масштабі</figcaption></figure></div></section>
    <section class="band"><h2>Характеристики</h2><dl class="specs">${w.specs.map(([k, v, src, who]) => `<div><dt>${k}${who ? ' <b class="approx">приблизно</b>' : ''}</dt><dd>${esc(v[0].toUpperCase() + v.slice(1))}.${who ? `<small>Офіційного числа ми не знайшли. Це оцінка експертів: ${esc(who)}.</small>` : ''}${from(src)}</dd></div>`).join('')}</dl></section>
    <section class="band panel"><div class="two armtext"><div><h2>${w.storyhead || 'Історія'}</h2>${paras(w.story)}</div><div><h2>Проти Києва</h2>${paras(w.kyiv)}
      ${w.hits.map(([d, t, src]) => `<div class="item"><h3><a href="${link(d)}">${nice(d)}</a></h3><p>${esc(t)}${from(src)}</p></div>`).join('')}${w.outro ? `<div class="item">${paras(w.outro)}</div>` : ''}</div></div></section>
    ${w.claim ? claim() : ''}
    ${w.nodays ? '' : `<section class="band"><h2>Дні атак, де назвали цю зброю</h2>
      <p>Тут дні, коли Повітряні сили назвали Київ або Київщину серед головних напрямків удару й згадали цю зброю у зведенні. Це не означає, що саме вона влучила в місто: у ті самі ночі росія била й по інших областях.</p>${w.daysnote ? `<p><b>${esc(w.daysnote)}</b></p>` : ''}
      <div class="armdays">${city.length ? `<h3>Головний напрямок – Київ</h3>${dates(city)}` : ''}${region.length ? `<h3>Головний напрямок – Київщина</h3>${dates(region)}` : ''}${mixed.length ? `<h3>Тип не уточнено</h3><p class="mute">У зведенні кілька ракет записано разом, наприклад «Іскандер-М/KN-23», тож ця могла бути серед них, а могла й не бути.</p>${dates(mixed)}` : ''}${w.days.length ? '' : '<p>Таких зведень ми не знайшли.</p>'}</div>
      <p class="small mute">Список неповний: Повітряні сили не завжди називають головний напрямок удару. Перше таке зведення в нашій добірці – ${nice(ARMS.first)}.</p></section>`}`;
};
const armsOf = d => ARMS.list.map(w => [w, w.days.find(a => a[0] === d)]).filter(x => x[1]);

let armsAt = 0, fromArm = false;
const route = () => {
  const h = location.hash.slice(1), d = h.startsWith('d-') ? h.slice(2) : '';
  const isDay = valid(d), isArms = h.startsWith('w-') && ARMS.list.some(w => 'w-' + w.id === h), left = view;
  if (h === 'chronicle' && !ARCHIVE[year]) { year = LAST; drawYear(); if (!back) $('chronicle').scrollIntoView(); }
  if (!$('sheet').hidden) closeSheet();
  hide();
  if (view === 'weapons' && !$('home').hidden) armsAt = scrollY;
  if (h === 'districts') { drawDistricts(); showView(h); } else if (h === 'weapons') { drawArms(); showView(h); } else if (view && !isDay && !isArms) drawYear();
  $('home').hidden = isDay || isArms; $('day').hidden = !isDay; $('arms').hidden = !isArms;
  if (isArms) {
    drawArms(h.slice(2)); scrollTo(0, 0); $('arms').querySelector('h1').focus({preventScroll: true});
    fromArm = true; back ??= FIRST; return;
  }
  const again = fromArm; fromArm = false;
  if (isDay) {
    back = d; drawDay(d); report(d); scrollTo(0, 0); $('day').querySelector('h1').focus({preventScroll: true});
    if (+d.slice(0, 4) !== year) { year = +d.slice(0, 4); drawYear(); }
  } else if (h === 'districts' || h === 'weapons') {
    if (back) { back = null; scrollTo(0, h === 'weapons' && again ? armsAt : 0); }
  } else if (back) {
    const c = document.querySelector(`[data-d="${back}"]`); back = null;
    if (h === 'calendar' || !h) { scrollTo(0, 0); c?.focus({preventScroll: true}); hide(); } else $(h)?.scrollIntoView();
  } else if (left && h) $(h)?.scrollIntoView();  // з вкладки до хроніки, яка щойно знову з’явилася
};

$('scale').innerHTML = SCALE.map((s, i) => `<li><i class="cell l${i}"></i>${s}</li>`).join('');
$('sources').innerHTML = sources(ARCHIVE[LAST]);
$('jump-date').max = today;
$('jump-date').value = '2025-06-17';

$('years').addEventListener('click', e => { const b = e.target.closest('button'); if (b?.dataset.view) location.hash = b.dataset.view; else if (b) { year = +b.dataset.y; if (view) history.pushState(null, '', '#calendar'); drawYear(); document.querySelector(`[data-y="${year}"]`).focus(); } });
$('pills').addEventListener('click', e => { const b = e.target.closest('button'); if (b) { month = +b.dataset.m; const x = $('pills').scrollLeft; drawMonth(); $('pills').scrollLeft = x; document.querySelector(`[data-m="${month}"]`).focus({preventScroll: true}); } });
$('jump').addEventListener('submit', e => { e.preventDefault(); const d = $('jump-date').value; if (valid(d)) location.hash = link(d); });
// Дотик: перше торкання клітинки відкриває картку дня з картою районів, а сторінку дня – кнопка в картці.
let touch = false, picked = null;
addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; }, true);
addEventListener('keydown', () => { touch = false; }, true);
const closeSheet = () => {
  $('sheet').hidden = true; document.body.classList.remove('sheet-on'); picked = null;
  document.querySelector('.cell.picked')?.classList.remove('picked'); glow();
};
const openSheet = d => {
  const x = info(d), names = [...new Set(districts(d).flatMap(n => / або /.test(n) ? [n] : n.split(', ')))], first = $('sheet').hidden;
  if (!$('sheet-map').firstChild) {
    const m = document.querySelector('.map').cloneNode(true);
    m.setAttribute('class', 'mini'); m.setAttribute('viewBox', '30 20 940 960'); m.querySelector('.labels').remove(); $('sheet-map').append(m);
  }
  if (+d.slice(0, 4) !== year) { year = +d.slice(0, 4); drawYear(); }
  document.querySelector('.cell.picked')?.classList.remove('picked');
  const cell = document.querySelector(`#months [data-d="${d}"]`); cell.classList.add('picked'); picked = d;
  $('sheet-h').textContent = nice(d);
  $('sheet-text').innerHTML = x.lines.map(l => `<p>${l}</p>`).join('') + (names.length ? `<p class="mute">Райони в записах: ${esc(names.join(', '))}</p>` : '');
  $('sheet-map').hidden = !names.length; $('sheet-open').href = link(d);
  $('sheet-prev').disabled = !byDate[shift(d, -1)]; $('sheet-next').disabled = !byDate[shift(d, 1)];
  $('sheet').hidden = false; document.body.classList.add('sheet-on'); $('tip').hidden = true; glow(d);
  if (first) $('sheet-h').focus({preventScroll: true});
  const b = cell.getBoundingClientRect(), top = $('sheet').getBoundingClientRect().top;
  if (b.bottom > top - 12) scrollBy(0, b.bottom - top + 60); else if (b.top < 12) scrollBy(0, b.top - 80);
};
$('months').addEventListener('click', e => { const c = e.target.closest('a.cell'); if (c && touch && byDate[c.dataset.d]) { e.preventDefault(); openSheet(c.dataset.d); } });
$('sheet-prev').addEventListener('click', () => openSheet(shift(picked, -1)));
$('sheet-next').addEventListener('click', () => openSheet(shift(picked, 1)));
$('sheet-close').addEventListener('click', closeSheet);
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
document.addEventListener('click', e => { if (!$('sheet').hidden && !e.target.closest('#sheet, #months a.cell')) closeSheet(); });
const tip = e => {
  if (touch) return;
  const c = e.target.closest?.('#months a.cell');
  if (!c) { hide(); return; }
  const x = info(c.dataset.d), b = c.getBoundingClientRect(), t = $('tip');
  const all = [...new Set(districts(c.dataset.d).flatMap(x => / або /.test(x) ? [x] : x.split(', ')))];
  t.innerHTML = `<b>${nice(c.dataset.d)}</b>${x.lines.join('<br>')}${all.length ? `<br>Райони в записах: ${esc(all.join(', '))}` : ''}`; t.hidden = false; glow(c.dataset.d);
  t.style.left = Math.max(8, Math.min(innerWidth - t.offsetWidth - 8, b.left + b.width / 2 - t.offsetWidth / 2)) + 'px';
  t.style.top = (b.top > t.offsetHeight + 12 ? b.top - t.offsetHeight - 8 : b.bottom + 8) + 'px';
};
document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') tip(e); });
document.addEventListener('focusin', tip);
const mark = e => { const row = e.target.closest?.('.drow'); for (const p of document.querySelectorAll('.raion path')) p.classList.toggle('mark', !!row && p.dataset.r === row.dataset.r); };
$('d-rows').addEventListener('pointerover', mark); $('d-rows').addEventListener('pointerleave', mark); $('d-rows').addEventListener('focusin', mark);
$('d-slot').addEventListener('click', e => {
  const p = e.target.closest('.raion path'), row = p && document.querySelector(`.drow[data-r="${p.dataset.r}"]`);
  if (row) { row.open = true; row.scrollIntoView({block: 'nearest'}); }
});
addEventListener('hashchange', route);
addEventListener('scroll', hide, {passive: true});
drawYear(); route();
}
