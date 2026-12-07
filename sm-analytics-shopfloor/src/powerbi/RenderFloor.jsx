// Static render of the factory for the Power BI shopfloor background (?render=floor).
// Status-neutral (statuses are drawn live by Power BI markers); no labels or UI.
// Add &debug=1 to draw the projected marker anchors for alignment checks.
import FactoryScene from '../components/scene/FactoryScene'
import { RENDER_CAMERA, RENDER_SIZE, projectMarkers } from './renderCamera'

const noop = () => {}
const DEBUG = new URLSearchParams(location.search).get('debug') === '1'

export default function RenderFloor() {
  const markers = projectMarkers()
  return (
    <div style={{ position: 'fixed', inset: 0, width: RENDER_SIZE.width, height: RENDER_SIZE.height, background: '#0a0a0c' }}>
      <FactoryScene summaries={{}} hoveredId={null} selectedId={null} onHover={noop} onSelect={noop} overview={RENDER_CAMERA} fov={RENDER_CAMERA.fov} showLabels={false} renderMode />
      {DEBUG &&
        markers.map((m, i) => (
          <div key={i} style={{ position: 'absolute', left: `${m.x * 100}%`, bottom: `${m.y * 100}%`, width: 14, height: 14, marginLeft: -7, marginBottom: -7, borderRadius: 7, background: '#f0f' }} />
        ))}
    </div>
  )
}
