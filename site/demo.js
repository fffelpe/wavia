/* global previews, document */
const buttons = document.querySelectorAll('.choices button');
const results = document.getElementById('results');
buttons.forEach((button, index) => {
  button.addEventListener('click', () => {
    buttons.forEach(item => item.setAttribute('aria-pressed', String(item === button)));
    // Pre-rendered, fixed catalog from build.cjs. No external input.
    const list = document.createDocumentFragment();
    for (const show of previews[index]) {
      const row = document.createElement('div');
      row.className = 'show';
      const cover = document.createElement('div');
      cover.className = 'cover';
      cover.setAttribute('aria-hidden', 'true');
      const info = document.createElement('div');
      for (const [tag, value] of [['b',show.title],['span',show.style],['small',show.reason]]) {
        const node = document.createElement(tag);
        node.textContent = value;
        info.append(node);
      }
      row.append(cover, info);
      list.append(row);
    }
    results.replaceChildren(list);
  });
});
