/**
 * Say under a field what is wrong with it, until someone types in it again.
 * @param {HTMLInputElement} input
 * @param {string} message
 */
export function showFieldError(input, message) {
  const id = `${input.id}-error`;
  let error = document.getElementById(id);
  if (!error) {
    error = document.createElement('p');
    error.id        = id;
    error.className = 'field-error';
    error.setAttribute('role', 'alert');
    input.after(error);
  }
  error.textContent = message;
  input.setAttribute('aria-invalid', 'true');
  input.setAttribute('aria-describedby', id);
  input.focus();
  input.addEventListener('input', () => {
    error.remove();
    input.removeAttribute('aria-invalid');
    input.removeAttribute('aria-describedby');
  }, { once: true });
}
