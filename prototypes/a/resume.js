import { education, experience, period, skills } from '../../src/data/experience.ts';
import { profiles } from '../../src/data/links.ts';
import { drawHero, lookAt } from './hero.js';

const main = document.querySelector('main');
const make = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });
const anchor = ({ label, url }) => Object.assign(make('a', label), { href: url });
function part(title, rows) {
  const section = document.createElement('section'); section.append(make('h2', title));
  for (const [when, ...content] of rows) {
    const row = document.createElement('article'), body = document.createElement('div');
    body.append(...content); row.append(make('p', when, 'soft'), body); section.append(row);
  }
  main.append(section);
}
const contact = document.createElement('p');
contact.className = 'contact';
contact.append(...[profiles.linkedin, profiles.github].map(({ url }) => anchor({ url, label: url.replace('https://', '') })));
document.querySelector('header p').after(contact);
part('Experience', experience.map((job) => {
  const list = document.createElement('ul'); list.append(...job.highlights.map(text => make('li', text)));
  return [period(job), make('h3', `${job.role}, ${job.company}`), make('p', job.location, 'soft'), make('p', job.description), ...job.highlights.length ? [list] : []];
}));
part('Education', education.map(e => [e.period, make('h3', e.degree), make('p', `${e.school}, ${e.location}`, 'soft')]));
part('Skills', skills.map(s => [s.group, make('p', s.items.join(', '))]));

// He sits on the rule under the name. Only his eyes move, and on paper he looks at the text.
const canvas = document.querySelector('.him'), c = canvas.getContext('2d'), scale = 4;
canvas.width = 110 * scale; canvas.height = 150 * scale;
function draw(look) {
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, canvas.width, canvas.height);
  c.setTransform(scale, 0, 0, scale, 55 * scale, 110 * scale);
  drawHero(c, 60, 76, { face: -1, look, sit: true });
}
const reading = [-0.8, 0.6];
draw(reading);
// A canvas prints on a white box that hides the rule, a picture does not.
const print = Object.assign(new Image(), { src: canvas.toDataURL(), className: 'him paper', alt: '' });
canvas.after(print);
addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); draw(lookAt(r.left + 55, r.top + 65, e.clientX, e.clientY)); });
document.querySelector('button').addEventListener('click', () => window.print());
