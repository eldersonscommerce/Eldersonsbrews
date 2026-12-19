const locationDialog = byId('location-dialog')
const locationForm = byId('location-form')
const locationList = byId('location-list')
const locationHeaders = { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' }
let editingLocation
let locationPending = false

function locationButton(label, location, callback) {
  const button = document.createElement('button')
  button.type = 'button'
  button.className = label === 'Delete' ? 'secondary location-delete' : 'secondary'
  button.textContent = label
  button.setAttribute('aria-label', `${label} ${location.name}`)
  button.addEventListener('click', callback)
  return button
}

async function refreshLocations(status) {
  message('location-error')
  try {
    const locations = await request('/api/locations')
    locationList.replaceChildren()
    for (const location of locations) {
      const item = document.createElement('li')
      const details = document.createElement('div')
      const link = document.createElement('a')
      link.href = location.hyperlink
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.textContent = location.name
      const region = document.createElement('small')
      region.textContent = location.region === 'northGoa' ? 'North Goa' : 'South Goa'
      details.append(link, region)
      const actions = document.createElement('div')
      actions.className = 'location-actions'
      actions.append(
        locationButton('Edit', location, () => showLocationForm(location)),
        locationButton('Delete', location, () => removeLocation(location)),
      )
      item.append(details, actions)
      locationList.append(item)
    }
    byId('open-location').disabled = false
    message('location-status', status || (locations.length ? '' : 'No store locations yet.'))
  } catch (error) {
    message('location-status', status)
    message('location-error', `Could not refresh the store list. ${error.message}`)
  }
}

function showLocationForm(location) {
  if (locationPending) return
  editingLocation = location
  locationForm.reset()
  if (location) {
    for (const field of ['name', 'hyperlink', 'region']) {
      locationForm.elements.namedItem(field).value = location[field]
    }
  }
  byId('location-heading').textContent = location ? 'Edit location' : 'Add location'
  message('location-form-error')
  locationDialog.showModal()
}

function locationPath(location) {
  return location ? `/admin/locations/${encodeURIComponent(location.id)}` : '/admin/locations'
}

async function removeLocation(location) {
  if (locationPending || !window.confirm(`Delete “${location.name}” from Locate Us?`)) return
  locationPending = true
  message('location-error')
  try {
    await request(locationPath(location), { method: 'DELETE', headers: locationHeaders })
    await refreshLocations('Location deleted.')
  } catch (error) {
    message('location-error', error.message)
  } finally {
    locationPending = false
  }
}

byId('open-location').addEventListener('click', () => showLocationForm())
byId('cancel-location').addEventListener('click', () => locationDialog.close())
locationDialog.addEventListener('cancel', event => {
  if (locationPending) event.preventDefault()
})
locationForm.addEventListener('submit', async event => {
  event.preventDefault()
  if (locationPending) return
  const fields = Object.fromEntries(new FormData(locationForm))
  locationPending = true
  const controls = [...locationForm.elements]
  controls.forEach(control => { control.disabled = true })
  message('location-form-error')
  try {
    await request(locationPath(editingLocation), {
      method: editingLocation ? 'PUT' : 'POST',
      headers: locationHeaders,
      body: JSON.stringify(fields),
    })
    locationDialog.close()
    await refreshLocations(editingLocation ? 'Location updated.' : 'Location added.')
  } catch (error) {
    message('location-form-error', error.message)
  } finally {
    controls.forEach(control => { control.disabled = false })
    locationPending = false
  }
})

refreshLocations()
