import { brand } from './brand';
import React from 'react'
import ReactDOM from 'react-dom/client'
import { Install } from './components/Install'
import './index.css'

document.title = brand.name + ' · P2P marketplace';
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Install />
  </React.StrictMode>,
)
