const $ = id => document.getElementById(id);
const steps = [...document.querySelectorAll('.step')];
const links = [...document.querySelectorAll('.replay nav a')];
const number = ip => ip.split('.').reduce((n, part) => 256 * n + Number(part), 0);
let index = 0;

function update() {
  const address = number($('address').value);
  const lines = [...steps[index].querySelectorAll('.range')].map(row => {
    const [ip, length] = row.dataset.prefix.split('/');
    const delta = address - number(ip);
    const accepted = length !== '25' || $('accept').checked;
    return { row, length: Number(length), accepted, matches: accepted && delta >= 0 && delta < 2 ** (32 - length) };
  });
  $('filter').hidden = !lines.some(r => r.length === 25);
  const longest = Math.max(...lines.filter(r => r.matches).map(r => r.length));
  const winners = [];
  steps[index].style.setProperty('--address', (address - number('208.65.152.0')) * 100 / 1024 + '%');
  for (const { row, length, accepted, matches } of lines) {
    const best = matches && length === longest;
    if (best) winners.push(row.dataset.network);
    row.classList.toggle('best', best);
    row.classList.toggle('excluded', !accepted);
    row.querySelector('small').textContent = !accepted ? 'Filtered out' : best ? 'Closest match' :
      matches ? 'Also covers this address' : 'Outside this block';
  }
  $('decision').textContent = winners.length > 1
    ? `Both /${longest} announcements match equally well. Local routing policy decides between ${winners.join(' and ')}.`
    : `${winners[0]} has the closest match for ${$('address').value} in this view (/${longest}).`;
}

function render() {
  index = Math.max(0, steps.findIndex(step => '#' + step.id === location.hash));
  steps.forEach((step, i) => {
    step.hidden = i !== index;
    if (i === index) links[i].setAttribute('aria-current', 'step');
    else links[i].removeAttribute('aria-current');
  });
  $('previous').disabled = index === 0;
  $('next').textContent = index === steps.length - 1 ? 'Start again' : 'Next';
  update();
}

function go(i) {
  history.pushState(null, '', '#' + steps[i].id);
  render();
}
links.forEach((link, i) => link.addEventListener('click', e => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  go(i);
}));
$('previous').onclick = () => go(Math.max(0, index - 1));
$('next').onclick = () => go((index + 1) % steps.length);
$('address').onchange = $('accept').onchange = update;
$('moves').hidden = $('experiment').hidden = false;
window.addEventListener('hashchange', render);
render();
if (index) document.querySelector('.replay').scrollIntoView();
