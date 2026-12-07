import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import RenderFloor from './powerbi/RenderFloor.jsx'

// StrictMode is intentionally omitted: its dev-only double mount makes drei <Html>
// overlays log spurious "synchronously unmount a root" warnings under React 19.
// ?render=floor renders the static factory image used as the Power BI shopfloor background.
const renderMode = new URLSearchParams(location.search).get('render') === 'floor'
createRoot(document.getElementById('root')).render(renderMode ? <RenderFloor /> : <App />)
