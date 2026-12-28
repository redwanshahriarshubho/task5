const all = document.getElementById('all');
const rows = [...document.querySelectorAll('.row-check')];

// note: keeps the header checkbox and toolbar buttons in step with the selection
function refresh() {
  const n = rows.filter(r => r.checked).length;
  all.checked = n > 0 && n === rows.length;
  all.indeterminate = n > 0 && n < rows.length;
  document.querySelectorAll('.needs-selection').forEach(b => (b.disabled = n === 0));
}

all.addEventListener('change', () => {
  rows.forEach(r => (r.checked = all.checked));
  refresh();
});
rows.forEach(r => r.addEventListener('change', refresh));
document.querySelectorAll('[data-bs-toggle="tooltip"]').forEach(el => new bootstrap.Tooltip(el));
refresh();