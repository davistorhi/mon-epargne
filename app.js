const $ = id => document.getElementById(id);
const key = 'mon-epargne-v1';
const blank = () => ({ version: 1, target: 0, weekly: 0, entries: [] });
const validAmount = n => Number.isSafeInteger(n) && n >= 0 && n <= 100000000000;
function validState(s) {
  return s && s.version === 1 && validAmount(s.target) && validAmount(s.weekly)
    && Array.isArray(s.entries) && s.entries.every(e => e && ['add','withdraw'].includes(e.type)
      && validAmount(e.amount) && e.amount > 0 && typeof e.date === 'string'
      && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && typeof e.note === 'string' && e.note.length <= 100)
    && Number.isSafeInteger(total(s)) && total(s) >= 0;
}
function total(s) { return s.entries.reduce((a,e) => a + (e.type === 'add' ? e.amount : -e.amount), 0); }
let state = blank();
try {
  const saved = localStorage.getItem(key);
  if (saved) {
    const parsed = JSON.parse(saved);
    if (!validState(parsed)) throw Error('invalid');
    state = parsed;
  }
} catch { $('notice').textContent = 'Impossible de lire les données locales. Vérifie les autorisations du navigateur ou restaure une sauvegarde.'; }
const money = n => new Intl.NumberFormat('fr-FR').format(n) + ' FCFA';
function render() {
  const balance = total(state);
  $('balance').textContent = money(balance);
  $('goalText').textContent = state.target ? 'Objectif : ' + money(state.target) : 'Aucun objectif défini';
  $('progress').value = state.target ? Math.min(100, balance / state.target * 100) : 0;
  $('remaining').textContent = state.target ? Math.min(100, Math.floor(balance / state.target * 100)) + ' % atteint · Reste ' + money(Math.max(0, state.target - balance)) : '';
  $('weekly').textContent = state.weekly ? 'Objectif par semaine : ' + money(state.weekly) : 'Objectif hebdomadaire non défini';
  $('empty').hidden = state.entries.length > 0;
  $('history').replaceChildren();
  for (const e of [...state.entries].reverse()) {
    const li = document.createElement('li');
    const detail = document.createElement('span');
    detail.textContent = (e.type === 'add' ? 'Épargne' : 'Retrait') + ' · ' + e.date + (e.note ? ' · ' + e.note : '');
    const value = document.createElement('strong');
    value.className = e.type === 'add' ? 'positive' : 'negative';
    value.textContent = (e.type === 'add' ? '+ ' : '− ') + money(e.amount);
    li.append(detail, value);
    $('history').append(li);
  }
}
function save(next) {
  try {
    localStorage.setItem(key, JSON.stringify(next));
    state = next;
    render();
    $('notice').textContent = 'Données enregistrées.';
    return true;
  } catch {
    $('notice').textContent = 'Enregistrement impossible. Vérifie le stockage du navigateur.';
    return false;
  }
}
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
}
let mode = 'add';
function openEntry(type) {
  mode = type;
  $('entryTitle').textContent = type === 'add' ? 'Ajouter une épargne' : 'Enregistrer un retrait';
  $('entryForm').reset();
  $('date').value = today();
  $('entryError').textContent = '';
  $('entry').showModal();
}
$('add').onclick = () => openEntry('add');
$('withdraw').onclick = () => openEntry('withdraw');
$('cancelEntry').onclick = () => $('entry').close();
$('entryForm').onsubmit = e => {
  e.preventDefault();
  const amount = Number($('amount').value);
  if (!validAmount(amount) || amount <= 0) { $('entryError').textContent = 'Saisis un montant entier positif valide.'; return; }
  if (mode === 'withdraw' && amount > total(state)) { $('entryError').textContent = 'Le retrait dépasse ton solde.'; return; }
  const next = {...state, entries: [...state.entries, {type: mode, amount, date: $('date').value, note: $('note').value.trim()}]};
  if (!validState(next)) { $('entryError').textContent = 'Montant ou date invalide.'; return; }
  if (save(next)) $('entry').close();
  else $('entryError').textContent = 'Impossible d’enregistrer sur cet appareil.';
};
$('editGoal').onclick = () => {
  $('target').value = state.target;
  $('weekTarget').value = state.weekly;
  $('goal').showModal();
};
$('cancelGoal').onclick = () => $('goal').close();
$('goalForm').onsubmit = e => {
  e.preventDefault();
  const target = Number($('target').value), weekly = Number($('weekTarget').value);
  if (!validAmount(target) || !validAmount(weekly)) { alert('Saisis des montants entiers valides.'); return; }
  if (save({...state, target, weekly})) $('goal').close();
};
$('export').onclick = () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'mon-epargne-' + today() + '.json';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
$('import').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  $('file').value = '';
  if (!file) return;
  try {
    if (file.size > 5000000) throw Error('size');
    const next = JSON.parse(await file.text());
    if (!validState(next)) throw Error('invalid');
    if (confirm('Restaurer cette sauvegarde ? Les données actuelles seront remplacées.')) save(next);
  } catch { $('notice').textContent = 'Cette sauvegarde est invalide.'; }
};
render();
if ('serviceWorker' in navigator && ['https:', 'http:'].includes(location.protocol)) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
