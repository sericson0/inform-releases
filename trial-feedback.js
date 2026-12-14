(() => {
  const form = document.querySelector('#trial-survey');
  const fields = document.querySelector('#survey-fields');
  const submit = form.querySelector('button[type="submit"]');
  const status = document.querySelector('#survey-status');
  const thanks = document.querySelector('#survey-thanks');
  const followUp = document.querySelector('#survey-follow-up');
  const endpoint = 'https://xbdktxmthtkwyfbeevse.supabase.co/functions/v1/trial-engagement';
  const params = new URLSearchParams(location.hash.slice(1));
  const candidate = new URLSearchParams(location.search).get('invite') || params.get('invite');
  let invite = /^[0-9a-f]{64}$/.test(candidate ?? '') ? candidate : null;
  const followUpToken = invite ? null : params.get('follow-up');
  if (invite) {
    document.querySelector('#tracking-info').hidden = false;
    // Keep reloads working without propagating the query to later requests.
    try { history.replaceState(null, '', location.pathname + '#invite=' + invite); } catch {}
    const signal = action => {
      if (!invite) return;
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        referrerPolicy: 'no-referrer', credentials: 'omit', keepalive: true,
        body: JSON.stringify({ action, invite }) }).catch(() => {});
    };
    const visit = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', visit);
      signal('visit');
    };
    document.addEventListener('visibilitychange', visit);
    visit();
    fields.addEventListener('input', () => signal('start'), { once: true });
  }
  if (invite || /^[A-Za-z0-9_-]{39,1600}$/.test(followUpToken ?? '')) {
    followUp.hidden = false;
    followUp.disabled = false;
  }
  const randomBytes = crypto.getRandomValues(new Uint8Array(16));
  const submissionId = Array.from(randomBytes, byte => byte.toString(16).padStart(2, '0')).join('');

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;

    const formData = new FormData(form);
    const answers = {
      ...Object.fromEntries(formData),
      uses: formData.getAll('uses'),
      tools: formData.getAll('tools'),
      submissionId,
    };
    if (invite) Object.assign(answers, { action: 'submit', invite });
    else if (answers.followUp === 'yes') answers.followUpToken = followUpToken;
    fields.disabled = true;
    submit.disabled = true;
    status.removeAttribute('data-error');
    status.textContent = 'Sending your feedback…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(invite ? endpoint : form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
        signal: controller.signal,
      });
      if (response.status === 429) {
        status.setAttribute('data-error', '');
        status.textContent = invite ? 'Please try again in an hour. Your answers are still here.' :
          'Please wait a minute and try again. Your answers are still here.';
        return;
      }
      const result = await response.json();
      if (response.status === 400 && ['invalid_follow_up_link', 'expired_invitation'].includes(result.error)) {
        if (result.error === 'expired_invitation') invite = null;
        followUp.disabled = true;
        followUp.hidden = true;
        status.setAttribute('data-error', '');
        status.textContent = 'Your follow-up link is invalid or expired. Your answers are still here. Select Send feedback to submit them.';
        return;
      }
      if (!response.ok || result.status !== 'received') throw new Error('Submission failed');
      status.textContent = '';
      form.hidden = true;
      thanks.hidden = false;
      thanks.querySelector('h2').focus();
    } catch {
      status.setAttribute('data-error', '');
      status.textContent = 'We couldn’t send your feedback. Your answers are still here. Please try again.';
    } finally {
      clearTimeout(timeout);
      if (!form.hidden) {
        fields.disabled = false;
        submit.disabled = false;
      }
    }
  });

  submit.disabled = false;
})();
