// Chat, when playing online. Enter opens it; /s says it to those near you, /p to your party, /w to the world.
// Whatever you used last is used again. The server decides who hears it.
'use strict';

const Chat = (() => {
  const CHANNELS = { s: 'say', p: 'party', w: 'world' }, KEPT = 60, SHOWN_MS = 20000;
  let box = null, lines = null, input = null, send = null, channel = 'say';

  function build() {
    box = document.createElement('div');
    box.id = 'chat';
    box.innerHTML = '<div class="lines"></div><form hidden><b></b><input maxlength="170" autocomplete="off" spellcheck="false"></form>';
    lines = box.querySelector('.lines');
    input = box.querySelector('input');
    document.body.appendChild(box);
    box.querySelector('form').onsubmit = e => { e.preventDefault(); say(); };
    // what you type is not also a button press in the game
    input.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') stopTyping(); });
    input.addEventListener('input', () => {
      const m = input.value.match(/^\/([spw]) /i);
      if (!m) return;
      channel = CHANNELS[m[1].toLowerCase()];
      input.value = input.value.slice(3);
      label();
    });
    input.addEventListener('blur', stopTyping);
  }
  const label = () => {
    box.querySelector('b').textContent = channel[0].toUpperCase() + channel.slice(1);
    box.querySelector('form').className = channel;
  };
  function startTyping() {
    dispatchEvent(new Event('blur'));      // let go of any walking keys
    box.classList.add('typing');
    box.querySelector('form').hidden = false;
    label();
    input.focus();
    lines.scrollTop = lines.scrollHeight;
  }
  function stopTyping() {
    if (!box || box.querySelector('form').hidden) return;
    box.classList.remove('typing');
    box.querySelector('form').hidden = true;
    input.value = '';
    input.blur();
  }
  function say() {
    const text = input.value.trim();
    if (text) send({ t: 'chat', channel, text });
    stopTyping();
  }

  addEventListener('keydown', e => {
    if (e.key !== 'Enter' || !send || e.repeat || e.target.closest?.('input, textarea, button')) return;
    e.preventDefault();
    startTyping();
  });

  return {
    open(sender) {
      if (!box) build();
      send = sender;
      box.hidden = false;
      lines.textContent = '';
      this.add({ channel: 'world', text: 'Press Enter to chat. /s nearby, /p party, /w everyone.' });
    },
    close() {
      if (!box) return;
      stopTyping();
      send = null;
      box.hidden = true;
    },
    add({ channel: where, from, text }) {
      if (!box) return;
      const line = document.createElement('div');
      line.className = where;
      // always as plain text: what others type is never read as part of the page
      line.textContent = from ? `[${where[0].toUpperCase() + where.slice(1)}] ${from}: ${text}` : text;
      const follow = lines.scrollHeight - lines.scrollTop - lines.clientHeight < 30;
      lines.appendChild(line);
      while (lines.children.length > KEPT) lines.firstChild.remove();
      if (follow) lines.scrollTop = lines.scrollHeight;
      setTimeout(() => line.classList.add('old'), SHOWN_MS);
    },
  };
})();
