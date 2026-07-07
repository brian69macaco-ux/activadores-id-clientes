const form = document.getElementById('request-form');
const msg = document.getElementById('form-msg');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  msg.classList.add('hidden');

  const uid = document.getElementById('uid').value.trim();
  const plan = document.querySelector('input[name="plan"]:checked')?.value;

  try {
    const res = await fetch('/api/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ uid, plan })
    });
    const data = await res.json();

    msg.classList.remove('hidden', 'ok', 'err');
    if (data.success) {
      msg.textContent = data.message;
      msg.classList.add('ok');
      form.reset();
      document.querySelector('input[value="semanal"]').checked = true;
    } else {
      msg.textContent = data.message;
      msg.classList.add('err');
    }
  } catch {
    msg.classList.remove('hidden', 'ok');
    msg.textContent = 'Erro ao enviar. Tente novamente.';
    msg.classList.add('err');
  }
});
