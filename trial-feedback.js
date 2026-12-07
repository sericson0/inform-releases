(() => {
  const form = document.querySelector('#trial-survey');
  const fields = document.querySelector('#survey-fields');
  const submit = form.querySelector('button[type="submit"]');
  const status = document.querySelector('#survey-status');
  const thanks = document.querySelector('#survey-thanks');
  const followUp = document.querySelector('#survey-follow-up');
  const followUpToken = new URLSearchParams(location.hash.slice(1)).get('follow-up');
  if (/^[A-Za-z0-9_-]{39,1600}$/.test(followUpToken ?? '')) {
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
    if (answers.followUp === 'yes') answers.followUpToken = followUpToken;
    fields.disabled = true;
    submit.disabled = true;
    status.removeAttribute('data-error');
    status.textContent = 'Sending your feedback…';
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(form.dataset.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(answers),
        signal: controller.signal,
      });
      if (response.status === 429) {
        status.setAttribute('data-error', '');
        status.textContent = 'Please wait a minute and try again. Your answers are still here.';
        return;
      }
      const result = await response.json();
      if (response.status === 400 && result.error === 'invalid_follow_up_link') {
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
