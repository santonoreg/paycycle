document.addEventListener('DOMContentLoaded', function () {
  // Μεταφράσεις/μορφές που δίνει ο server (βλ. includes/footer.php)
  var I18N = window.I18N || { freq: {}, js: {}, dateFormat: 'd/m/Y', locale: 'el-GR' };
  var FREQ_LABELS = I18N.freq;
  var TODAY = I18N.today || '';

  function tpl(str, params) {
    return String(str).replace(/\{(\w+)\}/g, function (m, k) { return params[k] !== undefined ? params[k] : m; });
  }

  function fmtDate(ymd) {
    if (!ymd) return '—';
    var parts = ymd.split('-');
    return I18N.dateFormat.replace(/[dmY]/g, function (c) {
      return c === 'd' ? parts[2] : (c === 'm' ? parts[1] : parts[0]);
    });
  }

  function fmtEuro(n) {
    var v = Number(n).toFixed(2);
    var parts = v.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return '€ ' + parts.join('.');
  }


  // Πεδία που αφορούν μόνο επαναλαμβανόμενες πληρωμές (δόσεις, μεταβλητό ποσό):
  // κρύβονται ΚΑΙ απενεργοποιούνται για συνδρομές, ώστε να μην αποστέλλονται.
  function applyKind(root, kind) {
    if (!root) return;
    root.querySelectorAll('.rec-only').forEach(function (el) {
      var on = kind === 'recurring';
      el.classList.toggle('d-none', !on);
      el.querySelectorAll('input, select, textarea').forEach(function (i) { i.disabled = !on; });
    });
  }

  var addKind = document.getElementById('add-kind');
  if (addKind) {
    var addForm = addKind.closest('form');
    addKind.addEventListener('change', function () { applyKind(addForm, addKind.value); });
    applyKind(addForm, addKind.value);
  }


  // --- Τρόπος πληρωμής: η επιλογή κάρτας φαίνεται μόνο όταν επιλεγεί "Κάρτα" ---
  function syncPm(scope) {
    if (!scope) return;
    var pm = scope.querySelector('.js-pm'), card = scope.querySelector('.js-card');
    if (!pm || !card) return;
    var on = pm.value === 'card';
    card.classList.toggle('d-none', !on);
    card.disabled = !on;
    var empty = scope.querySelector('.js-card-empty');
    if (empty) empty.classList.toggle('d-none', !on);
  }
  function setPm(prefix, method, cardId) {
    var pm = document.getElementById(prefix + '-pm');
    if (!pm) return;
    pm.querySelectorAll('option[data-legacy]').forEach(function (o) { o.remove(); });
    if (method && method !== 'cash' && method !== 'card') {
      // Παλιά εγγραφή με ελεύθερο κείμενο: διατηρείται όπως ήταν
      var o = document.createElement('option');
      o.value = method;
      o.textContent = method + ' (' + I18N.js.legacy_method + ')';
      o.setAttribute('data-legacy', '1');
      pm.appendChild(o);
    }
    pm.value = method || '';
    var card = document.getElementById(prefix + '-card');
    if (card && cardId) card.value = cardId;
    syncPm(pm.parentNode);
  }
  document.querySelectorAll('.js-pm').forEach(function (pm) {
    pm.addEventListener('change', function () { syncPm(pm.parentNode); });
  });


  // --- Διάταξη: πλήρες πλάτος / περιορισμένο (cookie, ισχύει αμέσως χωρίς reload) ---
  var layoutToggle = document.querySelector('.layout-toggle');
  if (layoutToggle) {
    layoutToggle.querySelectorAll('[data-layout]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-layout');
        document.body.classList.toggle('layout-boxed', mode === 'boxed');
        document.body.classList.toggle('layout-full', mode !== 'boxed');
        layoutToggle.querySelectorAll('[data-layout]').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.cookie = 'layout=' + mode + '; path=' + (layoutToggle.getAttribute('data-base') || '/') + '; max-age=31536000; SameSite=Lax';
        window.dispatchEvent(new Event('resize')); // τα γραφήματα προσαρμόζονται στο νέο πλάτος
      });
    });
  }

  // --- Θέμα: φωτεινό / σκούρο / αυτόματο (cookie, ισχύει αμέσως) ---
  var themeToggle = document.querySelector('.theme-toggle');
  if (themeToggle) {
    themeToggle.querySelectorAll('[data-theme]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var pref = btn.getAttribute('data-theme');
        if (window.applyThemePref) window.applyThemePref(pref);
        themeToggle.querySelectorAll('[data-theme]').forEach(function (b) {
          var on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        document.cookie = 'theme=' + pref + '; path=' + (themeToggle.getAttribute('data-base') || '/') + '; max-age=31536000; SameSite=Lax';
        // Τα γραφήματα παίρνουν τα χρώματα τους κατά τη δημιουργία: ξαναφορτώνεται η σελίδα στατιστικών.
        if (/stats\.php/.test(location.pathname)) location.reload();
      });
    });
  }

  // --- Ομαδοποίηση: το + / − ανοίγει και κλείνει την ομάδα ---
  function setGroupOpen(row, open) {
    var id = row.getAttribute('data-group-row');
    document.querySelectorAll('tr[data-group="' + id + '"]').forEach(function (r) { r.classList.toggle('d-none', !open); });
    row.setAttribute('aria-expanded', open ? 'true' : 'false');
    var icon = row.querySelector('.group-icon');
    if (icon) {
      icon.classList.toggle('bi-plus-square', !open);
      icon.classList.toggle('bi-dash-square', open);
    }
  }
  document.querySelectorAll('.group-row').forEach(function (row) {
    function toggle() { setGroupOpen(row, row.getAttribute('aria-expanded') !== 'true'); }
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });
  document.querySelectorAll('[data-group-all]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('data-group-all') === 'open';
      document.querySelectorAll('.group-row').forEach(function (row) { setGroupOpen(row, open); });
    });
  });

  // --- Εξόφληση δόσεων: πλήρης ή συγκεκριμένου πλήθους δόσεων ---
  var prepayModalEl = document.getElementById('prepayModal');
  var prepayForm = document.getElementById('prepayForm');
  if (prepayModalEl && prepayForm) {
    var prepay = { unit: 0, remaining: 0, dirty: false };
    var countInput = document.getElementById('prepay-count');
    var amountInput = document.getElementById('prepay-amount');
    var modeFull = document.getElementById('prepay-mode-full');
    var modeCount = document.getElementById('prepay-mode-count');
    function prepayCount() {
      if (modeFull.checked) return prepay.remaining;
      var n = parseInt(countInput.value, 10);
      return isNaN(n) ? 1 : Math.max(1, Math.min(prepay.remaining, n));
    }
    function prepayRecalc() {
      countInput.disabled = modeFull.checked;
      // Το προτεινόμενο ποσό = δόσεις × ποσό δόσης (μένει ό,τι έγραψε ο χρήστης αν το άλλαξε)
      if (!prepay.dirty) amountInput.value = (prepay.unit * prepayCount()).toFixed(2);
    }
    modeFull.addEventListener('change', prepayRecalc);
    modeCount.addEventListener('change', function () { prepayRecalc(); countInput.focus(); });
    countInput.addEventListener('input', prepayRecalc);
    amountInput.addEventListener('input', function () { prepay.dirty = true; });
    document.querySelectorAll('.js-prepay').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = btn.dataset;
        prepay.unit = parseFloat(d.unit) || 0;
        prepay.remaining = parseInt(d.remaining, 10) || 1;
        prepay.dirty = false;
        document.getElementById('prepay-id').value = d.id;
        document.getElementById('prepay-name').textContent = d.name;
        document.getElementById('prepay-remaining').textContent = tpl(I18N.js.prepay_remaining, { n: prepay.remaining });
        document.getElementById('prepay-full-label').textContent = tpl(I18N.js.prepay_full, { n: prepay.remaining });
        modeFull.checked = true;
        countInput.value = 1;
        countInput.max = prepay.remaining;
        // Αν απομένει μία δόση, η "συγκεκριμένο πλήθος" δεν έχει νόημα
        modeCount.disabled = prepay.remaining < 2;
        prepayRecalc();
        bootstrap.Modal.getOrCreateInstance(prepayModalEl).show();
      });
    });
  }

  // --- Πληρωμή της επόμενης δόσης νωρίτερα ---
  var earlyModalEl = document.getElementById('earlyModal');
  if (earlyModalEl) {
    document.querySelectorAll('.js-early').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var d = btn.dataset;
        document.getElementById('early-id').value = d.id;
        document.getElementById('early-name').textContent = d.name;
        document.getElementById('early-intro').textContent = tpl(I18N.js.early_intro, { date: d.slot });
        document.getElementById('early-amount').value = d.amount;
        bootstrap.Modal.getOrCreateInstance(earlyModalEl).show();
      });
    });
  }

  // --- Μηνύματα (toast): εμφανίζονται και εξαφανίζονται μόνα τους ---
  document.querySelectorAll('.toast-container .toast').forEach(function (el) {
    bootstrap.Toast.getOrCreateInstance(el).show();
  });

  // --- Όνομα εγγραφής: άνοιγμα λεπτομερειών ---
  document.querySelectorAll('.js-name-open').forEach(function (el) {
    function go() {
      var b = el.closest('tr').querySelector('.js-open-details');
      if (b) b.click();
    }
    el.addEventListener('click', go);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); }
    });
  });

  // --- Αντιγραφή εγγραφής: ανοίγει τη φόρμα "Νέα πληρωμή" προσυμπληρωμένη ---
  var addModalEl = document.getElementById('addModal');
  var addFormEl = document.getElementById('addForm');
  function resetAddForm() {
    if (!addFormEl) return;
    addFormEl.reset();
    document.getElementById('add-copy-from').value = '';
    document.getElementById('dup-hint').classList.add('d-none');
    document.getElementById('addModalTitleText').textContent = I18N.js.new_title;
    var kindSel = document.getElementById('add-kind');
    if (kindSel) applyKind(addFormEl, kindSel.value);
    syncPm(addFormEl);
  }
  if (addModalEl && addFormEl) {
    addModalEl.addEventListener('hidden.bs.modal', resetAddForm);
    document.querySelectorAll('.js-duplicate').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var src = btn.closest('tr').querySelector('.js-open-details');
        if (!src) return;
        var d = src.dataset;
        resetAddForm();
        function field(n) { return addFormEl.elements.namedItem(n); }
        var kindSel = document.getElementById('add-kind');
        kindSel.value = d.kind;
        applyKind(addFormEl, d.kind);
        field('name').value = d.name || '';
        field('category').value = d.category || '';
        field('frequency').value = d.frequency || 'monthly';
        field('cost').value = d.currentPrice || '';
        field('notes').value = d.notes || '';
        if (d.installments) field('installments').value = d.installments;
        field('variable_amount').checked = d.variable === '1';
        setPm('add', d.paymentMethod, d.cardId);
        document.getElementById('add-copy-from').value = d.id;
        var hint = document.getElementById('dup-hint');
        hint.textContent = tpl(I18N.js.dup_hint, { name: d.name });
        hint.classList.remove('d-none');
        document.getElementById('addModalTitleText').textContent = I18N.js.dup_title;
        bootstrap.Modal.getOrCreateInstance(addModalEl).show();
      });
    });
  }

  var detailsModal = document.getElementById('detailsModal');
  if (detailsModal) {
    detailsModal.addEventListener('show.bs.modal', function (event) {
      var btn = event.relatedTarget;
      if (!btn) return;
      var d = btn.dataset;

      var titleEl = document.getElementById('detailsModalTitle');
      if (titleEl) titleEl.textContent = d.name;

      // Κατάσταση: πράσινο όταν η εγγραφή είναι ενεργή, πορτοκαλί όταν δεν είναι
      var isOk = d.status === 'active' || d.status === 'trial';
      var pill = document.getElementById('detailsStatus');
      if (pill) {
        pill.textContent = (I18N.status || {})[d.status] || d.status;
        pill.className = 'status-pill ms-2 ' + (isOk ? 'status-pill-ok' : 'status-pill-off');
      }
      var head = detailsModal.querySelector('.modal-header');
      if (head) {
        head.classList.toggle('modal-status-ok', isOk);
        head.classList.toggle('modal-status-off', !isOk);
      }

      // Editable fields (logged in)
      setVal('edit-id', d.id);
      setVal('edit-name', d.name);
      setVal('edit-category', d.category);
      setVal('edit-frequency', d.frequency);
      setPm('edit', d.paymentMethod, d.cardId);
      setVal('edit-end-date', d.endDate);
      setVal('edit-start-date', d.startDate);
      setVal('edit-notes', d.notes);
      setVal('edit-installments', d.installments);
      applyKind(detailsModal, d.kind);
      var editVariable = document.getElementById('edit-variable');
      if (editVariable) editVariable.checked = d.variable === '1';
      setVal('edit-estimate', d.estimate);
      syncEstimateVisibility();
      setVal('price-sub-id', d.id);

      // Read-only fields (not logged in)
      setText('ro-category', d.category);
      setText('ro-frequency', FREQ_LABELS[d.frequency] || d.frequency);
      setText('ro-payment-method', d.paymentLabel || '—');
      setText('ro-end-date', d.endDate ? fmtDate(d.endDate) : '—');
      setText('ro-start-date', fmtDate(d.startDate));
      setText('ro-notes', d.notes || '—');
      setText('ro-installments', d.installments || '—');
      setText('added-by', d.addedBy || '—');

      // Payments ledger
      var payments = [];
      try { payments = JSON.parse(d.payments || '[]'); } catch (e) {}
      var paymentsTotalEl = document.getElementById('payments-total');
      if (paymentsTotalEl) {
        var total = payments.reduce(function (sum, p) { return sum + Number(p.amount); }, 0);
        var installmentCount = payments.reduce(function (n, p) { return n + (p.settlement ? 0 : (p.prepaid ? Number(p.prepaid) : 1)); }, 0);
        paymentsTotalEl.textContent = tpl(I18N.js.installments_total, { n: installmentCount, total: fmtEuro(total) });
      }
      var sortedPayments = payments.slice().sort(function (a, b) { return b.payment_date.localeCompare(a.payment_date); });
      var paymentsList = document.getElementById('payments-list');
      if (paymentsList) {
        if (sortedPayments.length === 0) {
          paymentsList.innerHTML = '<div class="text-muted small">' + escapeHtml(I18N.js.no_payments) + '</div>';
        } else {
          var payCsrf = document.querySelector('#editPriceForm [name="csrf_token"]');
          var payBack = document.querySelector('#editPriceForm [name="back"]');
          // Μεταβλητό ποσό + συνδεδεμένος διαχειριστής: κάθε γραμμή έχει πεδίο για το πραγματικό ποσό του λογαριασμού
          var canEditAmounts = !!payCsrf && d.variable === '1';
          // Κουμπί διαγραφής δόσης (μόνο για συνδεδεμένο χρήστη)
          function deleteConfirm(p) {
            return 'return confirm(' + escapeHtml(JSON.stringify(tpl(I18N.js.payment_delete_confirm, { date: fmtDate(p.payment_date) }))) + ');';
          }
          function deletePaymentForm(p) {
            if (!payCsrf) return '';
            return '<form method="post" action="actions/delete_payment.php" class="ms-auto" onsubmit="' + deleteConfirm(p) + '">' +
              '<input type="hidden" name="csrf_token" value="' + escapeHtml(payCsrf.value) + '">' +
              (payBack ? '<input type="hidden" name="back" value="' + escapeHtml(payBack.value) + '">' : '') +
              '<input type="hidden" name="id" value="' + escapeHtml(d.id) + '">' +
              '<input type="hidden" name="payment_date" value="' + escapeHtml(p.payment_date) + '">' +
              '<button type="submit" class="btn btn-sm btn-outline-danger py-0 px-2" title="' + escapeHtml(I18N.js.payment_delete) + '"><i class="bi bi-trash"></i></button></form>';
          }
          paymentsList.innerHTML = sortedPayments.map(function (p) {
            if (p.early_open && payCsrf) {
              // Δόση που πληρώθηκε νωρίτερα (η ημερομηνία της δεν έχει φτάσει): διορθώνεται ή ακυρώνεται
              return '<div class="entry"><form method="post" action="actions/edit_early_payment.php" class="d-flex align-items-center gap-2 flex-wrap">' +
                '<input type="hidden" name="csrf_token" value="' + escapeHtml(payCsrf.value) + '">' +
                (payBack ? '<input type="hidden" name="back" value="' + escapeHtml(payBack.value) + '">' : '') +
                '<input type="hidden" name="id" value="' + escapeHtml(p.pay_id) + '">' +
                '<span class="text-muted">' + fmtDate(p.payment_date) + '</span>' +
                '<span class="awaiting-badge"><i class="bi bi-calendar-check"></i> ' + escapeHtml(I18N.js.early_label) + '</span>' +
                '<input type="number" step="0.01" min="0" name="amount" value="' + Number(p.amount).toFixed(2) + '" required class="form-control form-control-sm num" style="width:100px">' +
                '<input type="date" name="paid_on" value="' + escapeHtml(p.paid_on) + '" max="' + escapeHtml(TODAY) + '" required class="form-control form-control-sm" style="width:140px" title="' + escapeHtml(I18N.js.early_paid_on) + '">' +
                '<span class="ms-auto d-flex gap-1">' +
                '<button type="submit" class="btn btn-sm btn-outline-primary py-0 px-2" title="' + escapeHtml(I18N.js.prepay_save) + '"><i class="bi bi-check-lg"></i></button>' +
                '<button type="submit" formaction="actions/delete_early_payment.php" formnovalidate class="btn btn-sm btn-outline-danger py-0 px-2" title="' + escapeHtml(I18N.js.early_cancel) + '" onclick="return confirm(' + escapeHtml(JSON.stringify(I18N.js.early_cancel_confirm)) + ');"><i class="bi bi-trash"></i></button></span>' +
                '</form></div>';
            }
            if (p.prepaid && payCsrf) {
              // Εξόφληση: διορθώνεται (πλήθος, ποσό, ημερομηνία) ή ακυρώνεται
              return '<div class="entry"><form method="post" action="actions/edit_prepayment.php" class="d-flex align-items-center gap-2 flex-wrap">' +
                '<input type="hidden" name="csrf_token" value="' + escapeHtml(payCsrf.value) + '">' +
                (payBack ? '<input type="hidden" name="back" value="' + escapeHtml(payBack.value) + '">' : '') +
                '<input type="hidden" name="id" value="' + escapeHtml(p.prepay_id) + '">' +
                '<span class="awaiting-badge"><i class="bi bi-cash-coin"></i> ' + escapeHtml(p.settlement ? I18N.js.settlement : I18N.js.prepay_label) + '</span>' +
                (p.settlement ? '' : '<input type="number" min="1" max="' + escapeHtml(p.prepay_max) + '" step="1" name="installments" value="' + escapeHtml(p.prepaid) + '" required class="form-control form-control-sm num" style="width:70px" title="' + escapeHtml(I18N.js.prepay_count) + '">') +
                '<input type="number" step="0.01" min="0" name="amount" value="' + Number(p.amount).toFixed(2) + '" required class="form-control form-control-sm num" style="width:100px">' +
                '<input type="date" name="paid_on" value="' + escapeHtml(p.payment_date) + '" min="' + escapeHtml(p.prepay_min_date) + '" required class="form-control form-control-sm" style="width:140px">' +
                '<span class="ms-auto d-flex gap-1">' +
                '<button type="submit" class="btn btn-sm btn-outline-primary py-0 px-2" title="' + escapeHtml(I18N.js.prepay_save) + '"><i class="bi bi-check-lg"></i></button>' +
                '<button type="submit" formaction="actions/delete_prepayment.php" formnovalidate class="btn btn-sm btn-outline-danger py-0 px-2" title="' + escapeHtml(I18N.js.prepay_delete) + '" onclick="return confirm(' + escapeHtml(JSON.stringify(I18N.js.prepay_delete_confirm)) + ');"><i class="bi bi-trash"></i></button></span>' +
                '</form></div>';
            }
            if (p.prepaid) {
              return '<div class="entry"><strong class="num">' + fmtEuro(p.amount) + '</strong> ' +
                '<span class="text-muted">' + fmtDate(p.payment_date) + '</span> ' +
                '<span class="awaiting-badge"><i class="bi bi-cash-coin"></i> ' + escapeHtml(p.settlement ? I18N.js.settlement : tpl(I18N.js.prepayment, { n: p.prepaid })) + '</span></div>';
            }
            var earlyBadge = p.paid_on ? ' <span class="awaiting-badge"><i class="bi bi-calendar-check"></i> ' + escapeHtml(tpl(I18N.js.early_on, { date: fmtDate(p.paid_on) })) + '</span>' : '';
            var badge = p.is_estimate ? ' <span class="awaiting-badge"><i class="bi bi-hourglass-split"></i> ' + escapeHtml(I18N.js.awaiting_bill) + '</span>' : '';
            badge += earlyBadge;
            if (canEditAmounts) {
              return '<div class="entry"><form method="post" action="actions/confirm_payment.php" class="d-flex align-items-center gap-2 flex-wrap">' +
                '<input type="hidden" name="csrf_token" value="' + escapeHtml(payCsrf.value) + '">' +
                (payBack ? '<input type="hidden" name="back" value="' + escapeHtml(payBack.value) + '">' : '') +
                '<input type="hidden" name="id" value="' + escapeHtml(d.id) + '">' +
                '<input type="hidden" name="payment_date" value="' + escapeHtml(p.payment_date) + '">' +
                '<span class="text-muted">' + fmtDate(p.payment_date) + '</span>' + badge +
                '<span class="ms-auto d-flex gap-1"><input type="number" step="0.01" min="0" name="amount" value="' + Number(p.amount).toFixed(2) + '" required ' +
                'class="form-control form-control-sm num' + (p.is_estimate ? ' estimate-input' : '') + '" style="width:110px">' +
                '<button type="submit" class="btn btn-sm btn-outline-primary py-0 px-2" title="' + escapeHtml(I18N.js.save_amount) + '"><i class="bi bi-check-lg"></i></button>' +
                '<button type="submit" formaction="actions/delete_payment.php" formnovalidate class="btn btn-sm btn-outline-danger py-0 px-2" title="' + escapeHtml(I18N.js.payment_delete) + '" onclick="' + deleteConfirm(p) + '"><i class="bi bi-trash"></i></button></span>' +
                '</form></div>';
            }
            return '<div class="entry d-flex align-items-center gap-2 flex-wrap"><div><strong class="num">' + (p.is_estimate ? '≈ ' : '') + fmtEuro(p.amount) + '</strong> ' +
              '<span class="text-muted">' + fmtDate(p.payment_date) + '</span>' + badge + '</div>' + deletePaymentForm(p) + '</div>';
          }).join('');
        }
      }

      // Price history
      var prices = [];
      try { prices = JSON.parse(d.prices || '[]'); } catch (e) {}
      prices.sort(function (a, b) { return b.effective_from.localeCompare(a.effective_from); });
      var pricesList = document.getElementById('prices-list');
      if (pricesList) {
        if (prices.length === 0) {
          pricesList.innerHTML = '<div class="text-muted small">' + escapeHtml(I18N.js.no_prices) + '</div>';
        } else {
          var csrfInput = document.querySelector('#editPriceForm [name="csrf_token"]');
          var backInput = document.querySelector('#editPriceForm [name="back"]');
          pricesList.innerHTML = prices.map(function (p) {
            var del = '';
            if (csrfInput && p.deletable) {
              del = ' <form method="post" action="actions/delete_price.php" class="d-inline ms-2" ' +
                'onsubmit="return confirm(' + escapeHtml(JSON.stringify(I18N.js.confirm_delete_price)) + ');">' +
                '<input type="hidden" name="csrf_token" value="' + csrfInput.value + '">' +
                (backInput ? '<input type="hidden" name="back" value="' + escapeHtml(backInput.value) + '">' : '') +
                '<input type="hidden" name="id" value="' + d.id + '">' +
                '<input type="hidden" name="price_id" value="' + p.id + '">' +
                '<button type="submit" class="btn btn-sm btn-outline-danger py-0 px-1" title="' + escapeHtml(I18N.js.delete_price) + '">' +
                '<i class="bi bi-trash"></i></button></form>';
            }
            return '<div class="entry"><strong class="num">' + fmtEuro(p.cost) + '</strong> ' +
              '<span class="text-muted">' + escapeHtml(tpl(I18N.js.from, { date: fmtDate(p.effective_from) })) + '</span>' + del + '</div>';
          }).join('');
        }
      }

      // Freeze history
      var freezes = [];
      try { freezes = JSON.parse(d.freezes || '[]'); } catch (e) {}
      freezes.sort(function (a, b) { return b.frozen_from.localeCompare(a.frozen_from); });
      var freezesList = document.getElementById('freezes-list');
      if (freezesList) {
        if (freezes.length === 0) {
          freezesList.innerHTML = '<div class="text-muted small">' + escapeHtml(I18N.js.no_freezes) + '</div>';
        } else {
          freezesList.innerHTML = freezes.map(function (f) {
            var until = f.frozen_until ? fmtDate(f.frozen_until) : escapeHtml(I18N.js.until_today);
            return '<div class="entry"><i class="bi bi-snow2 text-primary"></i> ' +
              fmtDate(f.frozen_from) + ' &rarr; ' + until + '</div>';
          }).join('');
        }
      }

      // Activity log (who did what)
      var activity = [];
      try { activity = JSON.parse(d.activity || '[]'); } catch (e) {}
      var activityList = document.getElementById('activity-list');
      if (activityList) {
        if (activity.length === 0) {
          activityList.innerHTML = '<div class="text-muted small">' + escapeHtml(I18N.js.no_activity) + '</div>';
        } else {
          activityList.innerHTML = activity.map(function (a) {
            return '<div class="entry"><div><i class="bi bi-person"></i> <strong>' + escapeHtml(a.who) + '</strong> ' +
              '<span class="text-muted small">' + escapeHtml(a.at) + '</span></div>' +
              '<div class="small">' + escapeHtml(a.text) + '</div></div>';
          }).join('');
        }
      }
    });
  }

  // Το πεδίο εκτίμησης φαίνεται μόνο όταν είναι τσεκαρισμένο το "Μεταβλητό ποσό"
  function syncEstimateVisibility() {
    var cb = document.getElementById('edit-variable');
    var wrap = document.getElementById('edit-estimate-wrap');
    if (cb && wrap) wrap.classList.toggle('d-none', !cb.checked);
  }
  var editVariableBox = document.getElementById('edit-variable');
  if (editVariableBox) editVariableBox.addEventListener('change', syncEstimateVisibility);

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function setVal(id, value) {
    var el = document.getElementById(id);
    if (el) el.value = value || '';
  }
  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }
});
