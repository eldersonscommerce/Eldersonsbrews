const byId = id => document.getElementById(id)
const number = new Intl.NumberFormat('en-IN')
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' })
const paymentLabels = { paid: 'Successful', pending_payment: 'Pending', payment_review: 'Captured · stock review', failed: 'Failed', refunded: 'Refunded', cancelled: 'Cancelled' }
const dialog = byId('stock-dialog')
const form = byId('stock-form')
const editStockDialog = byId('edit-stock-dialog')
const editStockForm = byId('edit-stock-form')
let editingStock
let currentPage = 1
let stockRequest
let loading = false
let hasLoaded = false
let saving = false
let updatingDelivery = false
let inventoryById = new Map()

async function request(url, options) {
  const response = await fetch(url, options)
  if (response.status === 401) {
    window.location.replace('/admin/login')
    throw new Error('Your sign-in session has ended.')
  }
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(typeof body.detail === 'string' ? body.detail : 'The request failed. Try again.')
  }
  return response.status === 204 ? null : response.json()
}

byId('admin-logout').addEventListener('click', async event => {
  const button = event.currentTarget
  button.disabled = true
  try {
    await request('/admin/logout', { method: 'POST', headers: { 'X-Eldersons-Admin': '1' } })
    window.location.replace('/admin/login')
  } catch (error) {
    message('dashboard-error', error.message)
    button.disabled = false
  }
})

function message(id, value = '') {
  const element = byId(id)
  element.textContent = value
  element.hidden = !value
}

function cell(value, label, className) {
  const td = document.createElement('td')
  if (value instanceof Node) td.append(value)
  else td.textContent = value || '—'
  if (label) td.dataset.label = label
  if (className) td.className = className
  return td
}

function placeholder(body, columns, value) {
  const row = body.insertRow()
  const entry = cell(value)
  entry.colSpan = columns
  row.append(entry)
}

function renderInventory(inventory) {
  inventoryById = new Map(inventory.map(product => [product.product_id, product]))
  const overview = byId('overview')
  const template = byId('flavor-total')
  overview.replaceChildren()
  const body = byId('inventory')
  body.replaceChildren()
  const picker = byId('stock-product')
  picker.replaceChildren()
  for (const product of inventory) {
    const card = template.content.firstElementChild.cloneNode(true)
    card.dataset.product = product.product_id
    card.querySelector('h2').textContent = product.product_name
    const cardBody = card.querySelector('tbody')
    for (const pack of product.packs) {
      const label = `Box of ${pack.size}`
      const sold = number.format(pack.sold)
      const stock = number.format(pack.in_stock)
      const row = cardBody.insertRow()
      const heading = document.createElement('th')
      heading.scope = 'row'
      heading.textContent = label
      row.append(heading, cell(sold, null, 'number'), cell(stock, null, 'number'))
      body.insertRow().append(
        cell(product.product_name, 'Flavor'), cell(label, 'Pack'),
        cell(sold, 'Boxes sold', 'number'), cell(stock, 'Boxes in stock', 'number'),
        cell(stockActions(product, pack), 'Actions'),
      )
    }
    if (product.unassigned_bottles) {
      const legacy = card.querySelector('.unassigned-stock')
      legacy.textContent = `Unassigned bottles from previous stock entries: ${number.format(product.unassigned_bottles)}`
      legacy.hidden = false
    }
    overview.append(card)
    picker.add(new Option(product.product_name, product.product_id))
  }
  if (!inventory.length) placeholder(body, 5, 'No flavors are configured.')
  byId('open-stock').disabled = !inventory.length
}

function stockActions(product, pack) {
  const actions = document.createElement('div')
  actions.className = 'stock-actions'
  const label = `${product.product_name}, Box of ${pack.size}`
  const edit = document.createElement('button')
  edit.type = 'button'
  edit.className = 'secondary'
  edit.textContent = 'Edit'
  edit.setAttribute('aria-label', `Edit stock for ${label}`)
  edit.addEventListener('click', () => {
    if (saving || loading || updatingDelivery) return
    editingStock = { product, pack }
    byId('edit-stock-pack').textContent = label
    editStockForm.elements.namedItem('boxes').value = Math.max(0, pack.in_stock)
    message('edit-stock-error')
    editStockDialog.showModal()
  })
  const remove = document.createElement('button')
  remove.type = 'button'
  remove.className = 'secondary stock-remove'
  remove.textContent = 'Remove'
  remove.disabled = pack.in_stock <= 0
  remove.setAttribute('aria-label', `Remove stock for ${label}`)
  remove.addEventListener('click', async () => {
    if (saving || loading || updatingDelivery || !window.confirm(`Remove all available stock for ${label}?`)) return
    remove.disabled = true
    await adjustStock(product, pack, 0)
    remove.disabled = false
  })
  actions.append(edit, remove)
  return actions
}

async function adjustStock(product, pack, boxes, editing = false) {
  if (saving || loading || updatingDelivery) return
  saving = true
  const controls = editing ? [...editStockForm.elements] : []
  controls.forEach(control => { control.disabled = true })
  message('stock-status')
  message('stock-adjustment-error')
  message('edit-stock-error')
  try {
    const path = `/admin/stock/${encodeURIComponent(product.product_id)}/${encodeURIComponent(pack.id)}`
    const updated = await request(path, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' },
      body: JSON.stringify({ expected_boxes: pack.in_stock, boxes }),
    })
    if (editing) editStockDialog.close()
    message('stock-status', `${product.product_name}, Box of ${pack.size}: ${number.format(updated.in_stock)} in stock.`)
    await load()
  } catch (error) {
    message(editing ? 'edit-stock-error' : 'stock-adjustment-error', error.message)
  } finally {
    controls.forEach(control => { control.disabled = false })
    saving = false
  }
}

byId('cancel-edit-stock').addEventListener('click', () => editStockDialog.close())
editStockDialog.addEventListener('cancel', event => {
  if (saving) event.preventDefault()
})
editStockForm.addEventListener('submit', event => {
  event.preventDefault()
  const { product, pack } = editingStock
  adjustStock(product, pack, Number(editStockForm.elements.namedItem('boxes').value), true)
})

function renderStockPacks() {
  const product = inventoryById.get(byId('stock-product').value)
  const picker = byId('stock-pack')
  picker.replaceChildren()
  for (const pack of product?.packs ?? []) {
    picker.add(new Option(`Box of ${pack.size}`, pack.id))
  }
}

function renderOrders(orders) {
  const body = byId('orders')
  body.replaceChildren()
  if (!orders.length) placeholder(body, 8, 'No orders yet.')
  for (const order of orders) {
    const row = body.insertRow()
    const reference = document.createElement('div')
    const time = document.createElement('time')
    time.dateTime = order.created_at
    time.textContent = date.format(new Date(order.created_at))
    reference.append(order.id.slice(0, 8).toUpperCase(), time)
    const badge = document.createElement('span')
    badge.className = 'badge'
    badge.dataset.payment = order.status
    badge.textContent = Object.hasOwn(paymentLabels, order.status) ? paymentLabels[order.status] : 'Unknown'
    const payment = document.createElement('div')
    payment.append(badge)
    let delivery = order.delivered_at ? 'Delivered' : '—'
    if (order.status === 'paid') {
      const select = document.createElement('select')
      select.className = 'delivery-select'
      select.setAttribute('aria-label', `Delivery status for order ${order.id.slice(0, 8).toUpperCase()}`)
      select.add(new Option('In process', 'in_process'))
      select.add(new Option('Delivered', 'delivered'))
      select.value = order.delivered_at ? 'delivered' : 'in_process'
      select.dataset.savedValue = select.value
      select.addEventListener('change', () => saveDelivery(order.id, select))
      delivery = select
    }
    const location = [order.city, order.state].filter(Boolean).join(', ') || order.shipping_area
    const products = document.createElement('ul')
    products.className = 'order-products-list'
    for (const product of order.products ?? []) {
      const item = document.createElement('li')
      const name = document.createElement('strong')
      name.textContent = product.name
      const pack = document.createElement('small')
      pack.textContent = `Box of ${product.pack_size} × ${number.format(product.quantity)}`
      item.append(name, pack)
      products.append(item)
    }
    row.append(
      cell(reference, 'Order'), cell(order.name, 'Customer'), cell(order.phone, 'Phone'),
      cell(location, 'Delivery location'),
      cell([order.address, order.postal_code].filter(Boolean).join(', '), 'Address'),
      cell(products.childElementCount ? products : '—', 'Products'),
      cell(payment, 'Payment'), cell(delivery, 'Delivery'),
    )
  }
}

async function saveDelivery(orderId, select) {
  if (loading || updatingDelivery || saving) {
    select.value = select.dataset.savedValue
    return
  }
  const delivered = select.value === 'delivered'
  updatingDelivery = true
  select.disabled = true
  message('delivery-error')
  message('delivery-status')
  try {
    const order = await request(`/admin/orders/${encodeURIComponent(orderId)}/delivery`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' },
      body: JSON.stringify({ delivered }),
    })
    select.value = order.delivered_at ? 'delivered' : 'in_process'
    select.dataset.savedValue = select.value
    message('delivery-status', order.delivered_at ? 'Order marked delivered.' : 'Order returned to in process.')
  } catch (error) {
    select.value = select.dataset.savedValue
    message('delivery-error', error.message)
  } finally {
    select.disabled = false
    updatingDelivery = false
  }
}

async function load(page = currentPage) {
  if (loading) return
  loading = true
  const previous = byId('previous')
  const next = byId('next')
  const openStock = byId('open-stock')
  const disabled = [previous.disabled, next.disabled, openStock.disabled]
  previous.disabled = true
  next.disabled = true
  openStock.disabled = true
  message('dashboard-error')
  try {
    const data = await request(`/admin/data?page=${page}`)
    const pages = Math.max(1, Math.ceil(data.total_orders / data.page_size))
    currentPage = page
    renderInventory(data.inventory)
    renderOrders(data.orders)
    hasLoaded = true
    byId('order-count').textContent = number.format(data.total_orders)
    byId('pagination').hidden = pages <= 1
    byId('page-label').textContent = `Page ${page} of ${pages}`
    previous.disabled = page <= 1
    next.disabled = page >= pages
  } catch (error) {
    message('dashboard-error', `Could not load the dashboard. ${error.message}`)
    previous.disabled = disabled[0]
    next.disabled = disabled[1]
    openStock.disabled = disabled[2]
    if (!hasLoaded) {
      byId('overview').replaceChildren()
      byId('inventory').replaceChildren()
      byId('orders').replaceChildren()
    }
  } finally {
    loading = false
  }
}

byId('previous').addEventListener('click', () => {
  if (!updatingDelivery && !saving) load(currentPage - 1)
})
byId('next').addEventListener('click', () => {
  if (!updatingDelivery && !saving) load(currentPage + 1)
})
byId('stock-product').addEventListener('change', renderStockPacks)
byId('open-stock').addEventListener('click', () => {
  if (updatingDelivery || saving) return
  form.reset()
  renderStockPacks()
  stockRequest = undefined
  message('stock-error')
  message('stock-status')
  dialog.showModal()
})
byId('cancel-stock').addEventListener('click', () => dialog.close())
dialog.addEventListener('cancel', event => {
  if (saving) event.preventDefault()
})
form.addEventListener('submit', async event => {
  event.preventDefault()
  if (saving) return
  const { product, pack, boxes } = Object.fromEntries(new FormData(form))
  const quantity = Number(boxes)
  if (stockRequest?.product_id !== product || stockRequest.pack_id !== pack || stockRequest.boxes !== quantity) {
    stockRequest = { id: crypto.randomUUID(), product_id: product, pack_id: pack, boxes: quantity }
  }
  saving = true
  const controls = [...form.elements]
  controls.forEach(control => { control.disabled = true })
  message('stock-error')
  try {
    const addition = await request('/admin/stock', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Eldersons-Admin': '1' },
      body: JSON.stringify(stockRequest),
    })
    dialog.close()
    message('stock-status', `Added ${number.format(addition.boxes)} ${addition.boxes === 1 ? 'box' : 'boxes'} to stock.`)
    await load()
  } catch (error) {
    message('stock-error', error.message)
  } finally {
    saving = false
    controls.forEach(control => { control.disabled = false })
  }
})

load()
