// Admin form helpers, applied to every form (including ones admin.js builds later):
// list editors for "one per line" fields, character counters, auto-growing text boxes,
// an unsaved-changes warning, and Ctrl/Cmd+S to save the section you are in.
(() => {
  const textareaValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  const panelOf = node => node.closest?.('[data-panel]');

  /* ---------- "One per line" fields become a tidy list editor ---------- */
  function lineEditor(textarea) {
    if (textarea.dataset.linesReady) return;
    textarea.dataset.linesReady = '1';
    const max = Number(textarea.dataset.max) || 12;
    const list = document.createElement('ol');
    list.className = 'line-items';
    const add = document.createElement('button');
    add.type = 'button';
    add.className = 'line-add';
    add.innerHTML = '<span aria-hidden="true">+</span> Add item';
    const note = document.createElement('span');
    note.className = 'line-note';
    const foot = document.createElement('div');
    foot.className = 'line-foot';
    foot.append(add, note);
    const wrap = document.createElement('div');
    wrap.className = 'line-editor';
    wrap.append(list, foot);
    textarea.hidden = true;
    textarea.after(wrap);

    let rendering = false;
    const items = () => [...list.querySelectorAll('input')].map(input => input.value.trim()).filter(Boolean);
    const write = () => {
      textareaValue.set.call(textarea, items().join('\n'));
      note.textContent = `${items().length} / ${max}`;
      add.disabled = list.children.length >= max;
      if (!rendering) textarea.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const row = (value = '') => {
      const li = document.createElement('li');
      const input = document.createElement('input');
      input.value = value;
      input.placeholder = textarea.dataset.lines || 'Add an item';
      input.maxLength = 200;
      const button = (label, title, cls) => Object.assign(document.createElement('button'), { type: 'button', textContent: label, title, className: 'line-btn ' + cls, ariaLabel: title });
      const up = button('↑', 'Move up', 'up'), down = button('↓', 'Move down', 'down'), remove = button('×', 'Remove', 'remove');
      li.append(input, up, down, remove);
      input.addEventListener('input', write);
      input.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
          event.preventDefault();
          if (list.children.length >= max) return;
          const next = row(); li.after(next); next.querySelector('input').focus(); write();
        } else if (event.key === 'Backspace' && !input.value && list.children.length > 1) {
          event.preventDefault();
          const focus = (li.previousElementSibling || li.nextElementSibling).querySelector('input');
          li.remove(); focus.focus(); write();
        }
      });
      input.addEventListener('paste', event => {
        const text = event.clipboardData?.getData('text') || '';
        if (!text.includes('\n')) return;
        event.preventDefault();
        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
        input.value = lines.shift() || '';
        let after = li;
        for (const line of lines) { if (list.children.length >= max) break; const next = row(line); after.after(next); after = next; }
        write();
      });
      up.addEventListener('click', () => { li.previousElementSibling?.before(li); write(); });
      down.addEventListener('click', () => { li.nextElementSibling?.after(li); write(); });
      remove.addEventListener('click', () => {
        if (list.children.length === 1) input.value = ''; else li.remove();
        write();
      });
      return li;
    };
    const render = () => {
      rendering = true;
      const values = textareaValue.get.call(textarea).split(/\r?\n/).map(line => line.trim()).filter(Boolean);
      list.replaceChildren(...(values.length ? values : ['']).map(row));
      write();
      rendering = false;
    };
    add.addEventListener('click', () => { const next = row(); list.append(next); next.querySelector('input').focus(); write(); });
    // admin.js fills fields by setting .value, and forms can be reset: keep the list in step.
    Object.defineProperty(textarea, 'value', { configurable: true, get: () => textareaValue.get.call(textarea), set: value => { textareaValue.set.call(textarea, value); render(); } });
    textarea.form?.addEventListener('reset', () => setTimeout(render));
    render();
  }

  /* ---------- Character counters + auto-growing text boxes ---------- */
  function counter(field) {
    if (field.dataset.counted || field.readOnly || field.hidden || field.dataset.lines !== undefined || field.closest('.line-items, .slide-row, .client-row, .benefit, .step-row')) return;
    if (field.tagName === 'INPUT' && !['text', 'url', 'email', ''].includes(field.getAttribute('type') || '')) return;
    if (!(field.maxLength > 0)) return;
    field.dataset.counted = '1';
    const count = document.createElement('span');
    count.className = 'char-count';
    field.after(count);
    field._count = count;
  }
  function refresh(field) {
    if (field._count) {
      const used = field.value.length, max = field.maxLength;
      field._count.textContent = `${used} / ${max}`;
      field._count.classList.toggle('near', used > max * 0.85);
    }
    if (field.tagName === 'TEXTAREA' && !field.hidden && field.offsetParent) {
      field.style.height = 'auto';
      field.style.height = Math.min(field.scrollHeight + 2, 520) + 'px';
    }
  }
  const enhance = root => {
    root.querySelectorAll?.('textarea[data-lines]').forEach(lineEditor);
    root.querySelectorAll?.('input[maxlength], textarea[maxlength]').forEach(counter);
    root.querySelectorAll?.('textarea, input[data-counted]').forEach(refresh);
  };
  document.addEventListener('input', event => { if (event.target.matches?.('input, textarea')) refresh(event.target); });
  // Values are often filled in by code, so re-measure visible fields now and then.
  setInterval(() => document.querySelectorAll('[data-panel]:not([hidden]) :is(textarea, input[data-counted])').forEach(refresh), 700);
  new MutationObserver(records => { for (const record of records) record.addedNodes.forEach(node => node.nodeType === 1 && enhance(node)); })
    .observe(document.body, { childList: true, subtree: true });
  enhance(document);

  /* ---------- Unsaved changes ---------- */
  const dirty = new Set();
  const badge = panel => {
    let pill = panel.querySelector('.unsaved-pill');
    if (!pill) {
      pill = document.createElement('span');
      pill.className = 'unsaved-pill';
      pill.textContent = 'Unsaved changes';
      pill.hidden = true;
      panel.querySelector('.page-head h1')?.after(pill);
    }
    return pill;
  };
  const mark = (panel, on) => {
    if (!panel) return;
    on ? dirty.add(panel) : dirty.delete(panel);
    badge(panel).hidden = !on;
    const tab = document.querySelector(`[data-tab="${panel.dataset.panel}"]`);
    tab?.classList.toggle('has-unsaved', on);
  };
  const tracked = target => target.matches?.('input:not([type=file]), textarea, select') && !target.closest('#login-form, #case-editor') && target.id !== 'case-service' && !target.closest('.lead');
  document.addEventListener('input', event => { if (tracked(event.target)) mark(panelOf(event.target), true); });
  document.addEventListener('change', event => { if (tracked(event.target)) mark(panelOf(event.target), true); });
  document.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || !panelOf(button)) return;
    if (/^(\+|×|↑|↓|Remove)/.test(button.textContent.trim()) && !button.closest('.page-head, .case-row, #case-editor')) mark(panelOf(button), true);
  }, true);
  // A successful save (or reload of the data) clears the warning for the section you are in.
  const originalNotify = window.notify;
  if (typeof originalNotify === 'function') {
    window.notify = (message, error = false) => {
      if (!error && /saved|updated|deleted|created/i.test(message)) mark(document.querySelector('[data-panel]:not([hidden])'), false);
      return originalNotify(message, error);
    };
  }
  document.querySelectorAll('[id^="cancel-"]').forEach(button => button.addEventListener('click', () => mark(panelOf(button), false)));
  // Switching the case-study service throws away edits, so ask first.
  const caseSelect = document.getElementById('case-service');
  if (caseSelect) {
    let previous = caseSelect.value;
    caseSelect.addEventListener('focus', () => { previous = caseSelect.value; });
    caseSelect.addEventListener('change', event => {
      const panel = panelOf(caseSelect);
      if (dirty.has(panel) && !confirm('You have unsaved changes to these case studies. Switch service and lose them?')) {
        event.stopImmediatePropagation();
        caseSelect.value = previous;
        return;
      }
      mark(panel, false);
      previous = caseSelect.value;
    }, true);
  }
  // The full-page case editor keeps its own "unsaved" flag (editorDirty in admin.js).
  const editorDirtyNow = () => typeof editorDirty !== 'undefined' && editorDirty && !document.getElementById('case-editor')?.hidden;
  window.addEventListener('beforeunload', event => { if (dirty.size || editorDirtyNow()) { event.preventDefault(); event.returnValue = ''; } });

  /* ---------- Ctrl/Cmd + S saves the section you are in ---------- */
  document.addEventListener('keydown', event => {
    if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 's') return;
    const editorSave = document.querySelector('.editor-page:not([hidden]) [data-save]');
    if (editorSave) { event.preventDefault(); editorSave.click(); return; }
    const panel = document.querySelector('[data-panel]:not([hidden])');
    if (!panel) return;
    const form = [...panel.querySelectorAll('form')].find(item => !item.hidden && item.querySelector('[type="submit"]'));
    const button = form ? null : panel.querySelector('.page-head [id^="save-"], [id^="save-"]');
    if (!form && !button) return;
    event.preventDefault();
    if (form) form.requestSubmit(); else button.click();
  });

  /* ---------- Project + new-service forms open as full pages ---------- */
  [['project-form', 'cancel-project'], ['new-service-form', 'cancel-service']].forEach(([formId, cancelId]) => {
    const form = document.getElementById(formId), cancel = document.getElementById(cancelId);
    if (!form || !cancel) return;
    const heading = form.querySelector(':scope > h2');
    if (heading && !heading.querySelector('.form-back')) {
      const back = Object.assign(document.createElement('button'), { type: 'button', className: 'btn ghost small form-back', textContent: '← Back' });
      back.addEventListener('click', () => cancel.click());
      heading.prepend(back);
    }
    const sync = () => document.documentElement.classList.toggle('editor-open', !form.hidden || !document.getElementById('case-editor')?.hidden);
    new MutationObserver(sync).observe(form, { attributes: true, attributeFilter: ['hidden'] });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !form.hidden && !document.querySelector('dialog[open]')) cancel.click(); });
  });
})();
