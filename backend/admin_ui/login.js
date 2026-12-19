const form = document.getElementById('admin-login')
const errorMessage = document.getElementById('login-error')
const button = form.querySelector('[type="submit"]')
const credentialDialog = document.getElementById('login-credentials-dialog')
const credentialForm = document.getElementById('login-credentials-form')
const credentialError = document.getElementById('login-credentials-error')
const loginStatus = document.getElementById('login-status')
const saveButton = credentialForm.querySelector('[type="submit"]')
const cancelButton = document.getElementById('cancel-login-credentials')

for (const field of document.querySelectorAll('.password-field')) {
  const input = field.querySelector('input')
  const label = field.querySelector('label').textContent.toLowerCase()
  const template = document.getElementById('password-toggle-template')
  const toggle = template.content.firstElementChild.cloneNode(true)
  function setVisible(visible) {
    input.type = visible ? 'text' : 'password'
    toggle.setAttribute('aria-label', `${visible ? 'Hide' : 'Show'} ${label}`)
    toggle.toggleAttribute('data-visible', visible)
  }
  toggle.setAttribute('aria-controls', input.id)
  setVisible(false)
  toggle.addEventListener('click', () => setVisible(input.type === 'password'))
  input.form.addEventListener('reset', () => setVisible(false))
  input.parentElement.append(toggle)
}

form.addEventListener('submit', async event => {
  event.preventDefault()
  if (button.disabled) return
  button.disabled = true
  errorMessage.hidden = true
  try {
    const response = await fetch('/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' },
      body: JSON.stringify(Object.fromEntries(new FormData(form))),
    })
    if (response.status === 401) throw new Error('Username or password is incorrect.')
    if (!response.ok) throw new Error('Sign-in is unavailable. Please try again.')
    window.location.replace('/admin')
  } catch (error) {
    errorMessage.textContent = error.message
    errorMessage.hidden = false
    button.disabled = false
  }
})

document.getElementById('open-login-credentials').addEventListener('click', () => {
  credentialForm.reset()
  credentialForm.elements.namedItem('current_username').value = form.elements.namedItem('username').value
  credentialError.hidden = true
  loginStatus.hidden = true
  credentialDialog.showModal()
})

cancelButton.addEventListener('click', () => credentialDialog.close())
credentialDialog.addEventListener('cancel', event => {
  if (saveButton.disabled) event.preventDefault()
})
credentialForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (saveButton.disabled) return
  credentialError.hidden = true
  const { confirm_password, ...fields } = Object.fromEntries(new FormData(credentialForm))
  if (fields.new_password !== confirm_password) {
    credentialError.textContent = 'The new passwords must match.'
    credentialError.hidden = false
    return
  }
  saveButton.disabled = true
  cancelButton.disabled = true
  try {
    const response = await fetch('/admin/login/credentials', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' },
      body: JSON.stringify(fields),
    })
    if (!response.ok) {
      const result = await response.json().catch(() => null)
      throw new Error(typeof result?.detail === 'string' ? result.detail : 'Could not save the new sign-in details.')
    }
    credentialForm.reset()
    credentialDialog.close()
    form.reset()
    form.elements.namedItem('username').value = fields.username.trim()
    errorMessage.hidden = true
    loginStatus.textContent = 'Details saved. Sign in with your new password.'
    loginStatus.hidden = false
    form.elements.namedItem('password').focus()
  } catch (error) {
    credentialError.textContent = error.message
    credentialError.hidden = false
  } finally {
    saveButton.disabled = false
    cancelButton.disabled = false
  }
})
