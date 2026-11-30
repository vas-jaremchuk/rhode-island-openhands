// Contact form progressive enhancement — reference/spec/04-frontend.md
// §JavaScript `contact-form.js`.
//
// Without JavaScript the form posts form-encoded and the contact service
// answers with a redirect to `/?sent=1#contact` or `/?error=1#contact`
// (reference/spec/03-backend.md §7). This module intercepts the submit, sends
// JSON, writes the service's field errors beside their fields (`aria-invalid`,
// `aria-describedby`) and puts the success or error message in the live
// region. The submit button is disabled while the request is in flight.
//
// Widget players run again after every edit, so `initContactForm` is
// idempotent.

const CONTROL = '[data-contact-control]';
const SUBMIT = '[data-contact-submit]';
const STATUS = '[data-contact-status]';
const ERROR = '[data-contact-error]';

// Forms already enhanced, so a second player run cannot bind a second listener.
const initialised = new WeakSet();

function errorElement(form, name) {
  return [ ...form.querySelectorAll(ERROR) ]
    .find((element) => element.getAttribute('data-contact-error') === name);
}

export function initContactForm(form) {
  if (!form || initialised.has(form)) {
    return;
  }
  initialised.add(form);

  const status = form.querySelector(STATUS);
  const submit = form.querySelector(SUBMIT);
  const controls = [ ...form.querySelectorAll(CONTROL) ];

  function setStatus(message) {
    if (status) {
      status.textContent = message || '';
    }
  }

  function clearErrors() {
    for (const control of controls) {
      control.removeAttribute('aria-invalid');
      control.removeAttribute('aria-describedby');
      const error = errorElement(form, control.name);
      if (error) {
        error.textContent = '';
        error.hidden = true;
      }
    }
  }

  // `{ field: message }` from the service (reference/spec/03-backend.md §7
  // step 3). The first invalid field takes focus, so a keyboard visitor lands
  // on the error instead of hearing only the summary.
  function showErrors(errors) {
    let first = null;
    for (const [ name, message ] of Object.entries(errors || {})) {
      const control = controls.find((candidate) => candidate.name === name);
      const error = errorElement(form, name);
      if (!control || !error) {
        continue;
      }
      control.setAttribute('aria-invalid', 'true');
      control.setAttribute('aria-describedby', error.id);
      error.textContent = message;
      error.hidden = false;
      first = first || control;
    }
    if (first) {
      first.focus();
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    clearErrors();
    setStatus('');
    const payload = Object.fromEntries(new FormData(form).entries());
    if (submit) {
      submit.disabled = true;
    }
    form.setAttribute('aria-busy', 'true');
    try {
      const response = await fetch(form.getAttribute('action'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(payload),
        credentials: 'same-origin'
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.ok) {
        form.reset();
        setStatus(body.message);
      } else if (body.errors && Object.keys(body.errors).length > 0) {
        showErrors(body.errors);
        setStatus(form.getAttribute('data-message-invalid'));
      } else {
        setStatus(form.getAttribute('data-message-error'));
      }
    } catch {
      setStatus(form.getAttribute('data-message-error'));
    } finally {
      if (submit) {
        submit.disabled = false;
      }
      form.removeAttribute('aria-busy');
    }
  });
}
