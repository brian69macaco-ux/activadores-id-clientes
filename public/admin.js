let token = localStorage.getItem('adminToken');
let currentTab = 'pending';

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const titles = {
  pending: ['Pedidos pendentes', 'Aprove ou recuse os pedidos dos clientes'],
  approved: ['Aprovados', 'Pedidos já ativados'],
  rejected: ['Recusados', 'Pedidos negados'],
  activations: ['Contas ativadas', 'Histórico de ativações com validade']
};

function showToast(text, isError = false) {
  const t = $('#toast');
  t.textContent = text;
  t.style.borderColor = isError ? 'var(--red)' : 'var(--green)';
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 3500);
}

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (token) headers['X-Admin-Token'] = token;
  const res = await fetch(path, { ...opts, headers });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) { logout(); throw new Error('Sessão expirada'); }
  if (!res.ok) throw new Error(data.message || 'Erro');
  return data;
}

function logout() {
  token = null;
  localStorage.removeItem('adminToken');
  $('#app').classList.add('hidden');
  $('#login-screen').classList.remove('hidden');
}

function formatDate(d) {
  if (!d) return '—';
  return new Date(d.replace(' ', 'T') + 'Z').toLocaleString('pt-BR');
}

function planBadge(plan, label) {
  return `<span class="badge ${plan}">${label || plan}</span>`;
}

async function loadStats() {
  const { data } = await api('/api/admin/stats');
  $('#stat-pending').textContent = data.pending;
  $('#stat-approved').textContent = data.approved;
  $('#stat-rejected').textContent = data.rejected;
  $('#stat-total').textContent = data.total;
}

async function loadTable() {
  const head = $('#table-head');
  const body = $('#table-body');
  const [t1, t2] = titles[currentTab];
  $('#page-title').textContent = t1;
  $('#page-sub').textContent = t2;

  if (currentTab === 'activations') {
    head.innerHTML = `<tr><th>ID</th><th>Plano</th><th>Ativado em</th><th>Expira em</th></tr>`;
    const { data } = await api('/api/admin/activations');
    if (!data.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="4">Nenhuma ativação ainda</td></tr>';
      return;
    }
    body.innerHTML = data.map((r) => `
      <tr>
        <td><strong>${r.uid}</strong></td>
        <td>${planBadge(r.plan, r.plan_label)}</td>
        <td>${formatDate(r.approved_at)}</td>
        <td>${formatDate(r.expires_at)}</td>
      </tr>
    `).join('');
    return;
  }

  head.innerHTML = `<tr><th>ID</th><th>Plano</th><th>Status</th><th>Enviado em</th><th>Ações</th></tr>`;
  const { data } = await api(`/api/admin/requests?status=${currentTab}`);
  if (!data.length) {
    body.innerHTML = `<tr class="empty-row"><td colspan="5">Nenhum pedido ${currentTab === 'pending' ? 'pendente' : ''}</td></tr>`;
    return;
  }

  body.innerHTML = data.map((r) => `
    <tr>
      <td><strong>${r.uid}</strong></td>
      <td>${planBadge(r.plan, r.plan_label)}</td>
      <td><span class="badge ${r.status}">${r.status === 'pending' ? 'Pendente' : r.status === 'approved' ? 'Aprovado' : 'Recusado'}</span></td>
      <td>${formatDate(r.created_at)}</td>
      <td class="actions">
        ${r.status === 'pending' ? `
          <button class="btn-approve" onclick="approve('${r.id}')">Ativar</button>
          <button class="btn-reject" onclick="reject('${r.id}')">Recusar</button>
        ` : ''}
        <button class="btn-delete" onclick="removeReq('${r.id}')">Excluir</button>
      </td>
    </tr>
  `).join('');
}

async function refresh() {
  await Promise.all([loadStats(), loadTable()]);
}

window.approve = async (id) => {
  try {
    const res = await api(`/api/admin/requests/${id}/approve`, { method: 'POST' });
    const legacy = res.legacy_sync;
    if (legacy?.synced) showToast('Ativado aqui e no servidor antigo ✓');
    else if (legacy && !legacy.skipped) showToast('Aprovado aqui, falhou no servidor antigo', true);
    else showToast(res.message || 'Pedido aprovado!');
    refresh();
  } catch (e) { showToast(e.message, true); }
};

window.reject = async (id) => {
  if (!confirm('Recusar este pedido?')) return;
  try {
    await api(`/api/admin/requests/${id}/reject`, { method: 'POST' });
    showToast('Pedido recusado');
    refresh();
  } catch (e) { showToast(e.message, true); }
};

window.removeReq = async (id) => {
  if (!confirm('Excluir este registro?')) return;
  try {
    await api(`/api/admin/requests/${id}`, { method: 'DELETE' });
    showToast('Excluído');
    refresh();
  } catch (e) { showToast(e.message, true); }
};

$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { token: t } = await api('/api/admin/login', {
      method: 'POST',
      body: JSON.stringify({ password: $('#password').value })
    });
    token = t;
    localStorage.setItem('adminToken', t);
    $('#login-screen').classList.add('hidden');
    $('#app').classList.remove('hidden');
    refresh();
  } catch (err) {
    $('#login-error').textContent = err.message;
    $('#login-error').classList.remove('hidden');
  }
});

$$('.nav-item').forEach((btn) => {
  btn.addEventListener('click', () => {
    $$('.nav-item').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    currentTab = btn.dataset.tab;
    loadTable();
  });
});

$('#refresh-btn').onclick = refresh;

if (token) {
  $('#login-screen').classList.add('hidden');
  $('#app').classList.remove('hidden');
  refresh().catch(logout);
}
