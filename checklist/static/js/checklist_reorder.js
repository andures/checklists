// Drag and drop (and keyboard) reordering for the checklist editor (issue #30).
(() => {
  const error = document.getElementById('reorderError');
  const token = document.querySelector('input[name="csrfmiddlewaretoken"]')?.value;

  const rows = (list) => [...list.querySelectorAll(':scope > [data-reorder-id]')];

  const renumber = () => {
    document.querySelectorAll('[data-reorder-level="section"] > [data-reorder-id]').forEach((section, s) => {
      section.querySelector('.cl-section-num').textContent = `${s + 1}.`;
      section.querySelectorAll('.cl-num').forEach((num, i) => {
        num.textContent = `${s + 1}.${i + 1}`;
      });
    });
  };

  document.querySelectorAll('[data-reorder-url]').forEach((list) => {
    const level = list.dataset.reorderLevel;
    const handle = `.cl-handle-${level}`;
    let saved = rows(list);
    let queue = Promise.resolve();

    // Saves run one after another so a slow request cannot overwrite a newer order.
    const save = () => {
      renumber();
      const order = rows(list);
      queue = queue.then(async () => {
        try {
          const response = await fetch(list.dataset.reorderUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'X-CSRFToken': token },
            body: JSON.stringify({ ids: order.map((row) => Number(row.dataset.reorderId)) }),
          });
          if (!response.ok || !(await response.json()).ok) throw new Error('reorder failed');
          saved = order;
          error.classList.add('d-none');
        } catch {
          list.append(...saved);
          renumber();
          error.classList.remove('d-none');
          error.scrollIntoView({ block: 'nearest' });
        }
      });
    };

    list.addEventListener('keydown', (event) => {
      const button = event.target.closest(handle);
      if (!button || !['ArrowUp', 'ArrowDown'].includes(event.key)) return;
      const row = button.closest('[data-reorder-id]');
      if (row.parentElement !== list) return;
      event.preventDefault();
      const up = event.key === 'ArrowUp';
      const sibling = up ? row.previousElementSibling : row.nextElementSibling;
      if (!sibling) return;
      sibling[up ? 'before' : 'after'](row);
      button.focus();
      save();
    });

    if (window.Sortable) {
      window.Sortable.create(list, {
        handle,
        draggable: '[data-reorder-id]',
        // Pointer-based dragging: native HTML5 drag does not start on buttons in every browser.
        forceFallback: true,
        fallbackTolerance: 3,
        animation: 150,
        onEnd: (event) => {
          if (event.oldIndex !== event.newIndex) save();
        },
      });
    }
  });
})();
