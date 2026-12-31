// The character creator: first the look and name, then the class.
'use strict';

const NAME_PATTERN = /^[A-Za-z][A-Za-z '-]{1,15}$/;
const TEST_NAMES = ['Aria', 'Bram', 'Cato', 'Dessa', 'Evan', 'Fern', 'Galen', 'Hollis', 'Iris', 'Joss', 'Kaia', 'Lumen'];

// draft = { look, name, classId, step }. onChange redraws the preview; onCreate and onCancel leave.
function showCreator(el, draft, { onChange, onCreate, onCancel }) {
  const again = () => { onChange(); showCreator(el, draft, { onChange, onCreate, onCancel }); };
  const scroll = el.querySelector('.creator')?.scrollTop || 0;
  el.innerHTML = '<div class="creator"></div>';
  const panel = el.querySelector('.creator');
  const add = (tag, className, text, parent = panel) => {
    const e = document.createElement(tag);
    e.className = className;
    e.textContent = text || '';
    parent.appendChild(e);
    return e;
  };
  const button = (parent, text, onClick, chosen) => {
    const b = add('button', chosen ? 'chosen' : '', text, parent);
    b.onclick = onClick;
    return b;
  };
  const look = draft.look;
  const options = (title, list, key) => {
    add('h3', '', title);
    const row = add('div', 'options');
    list.forEach((name, i) => button(row, name, () => { look[key] = i; again(); }, look[key] === i));
  };
  const colors = (title, list, key) => {
    add('h3', '', title);
    const row = add('div', 'options');
    list.forEach((color, i) => {
      const b = button(row, '', () => { look[key] = i; again(); }, look[key] === i);
      b.classList.add('swatch');
      b.style.background = typeof color === 'number' ? '#' + color.toString(16).padStart(6, '0') : color;
    });
  };

  if (draft.step === 'look') {
    add('h2', '', 'Create your character');
    const sexes = add('div', 'options');
    for (const sex of ['male', 'female']) {
      button(sexes, sex === 'male' ? 'Male' : 'Female', () => { look.sex = sex; again(); }, look.sex === sex);
    }
    options('Hairstyle', HAIR_STYLES[look.sex], 'hair');
    colors('Hair colour', HAIR_COLORS, 'hairColor');
    options('Eyes', EYE_STYLES, 'eyes');
    colors('Eye colour', EYE_COLORS, 'eyeColor');
    options('Mouth', MOUTH_STYLES, 'mouth');
    add('h3', '', 'Accessories (pick any)');
    const extras = add('div', 'options');
    for (const name of ACCESSORIES) {
      const on = look.extras.includes(name);
      button(extras, name, () => { look.extras = on ? look.extras.filter(x => x !== name) : [...look.extras, name]; again(); }, on);
    }
    add('h3', '', 'Name');
    const input = add('input', '');
    input.value = draft.name;
    input.maxLength = 16;
    input.placeholder = '2-16 letters';
    const actions = add('div', 'options actions');
    button(actions, 'Back', onCancel);
    button(actions, 'Random look', () => { Object.assign(look, randomLook()); again(); });
    const next = button(actions, 'Choose class', () => { draft.name = draft.name.trim(); draft.step = 'class'; again(); });
    next.classList.add('enter');
    next.disabled = !NAME_PATTERN.test(draft.name.trim());
    input.oninput = () => { draft.name = input.value; next.disabled = !NAME_PATTERN.test(input.value.trim()); };
  } else {
    add('h2', '', `Choose ${draft.name}'s class`);
    add('p', '', 'A character keeps its class for good.');
    const list = add('div', 'classes');
    for (const [id, cls] of Object.entries(CLASSES)) {
      button(list, `${cls.name} — ${cls.role}`, () => { draft.classId = id; again(); }, draft.classId === id);
    }
    add('p', 'about', draft.classId ? CLASSES[draft.classId].about : 'Pick a class to read about it.');
    const actions = add('div', 'options actions');
    button(actions, 'Back', () => { draft.step = 'look'; again(); });
    const create = button(actions, 'Create', onCreate);
    create.classList.add('enter');
    create.disabled = !draft.classId;
  }
  panel.scrollTop = scroll;
}
