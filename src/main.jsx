import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import './checkout.css'
import './mobile.css'
import './story.css'

if (performance.getEntriesByType('navigation')[0]?.type === 'reload') {
  window.history.scrollRestoration = 'manual'
  window.history.replaceState(window.history.state, '', `/${window.location.search}`)
  window.scrollTo({ top: 0, behavior: 'instant' })
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
