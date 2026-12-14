import { useNavigate } from 'react-router-dom'
import { useOrganicoData } from '../hooks/useOrganicoData'
import { OrganicoPainel } from '../components/organico/OrganicoPainel'
import './comando-organico.css'

export function ComandoOrganico() {
  const navigate = useNavigate()
  const organico = useOrganicoData()

  return (
    <div className="pkt-organico-page">
      <header className="pkt-organico-topbar">
        <button className="pkt-organico-topbar__home" onClick={() => navigate('/pkt-hub')}>←</button>
        <div className="pkt-organico-topbar__title">
          <span className="pkt-organico-topbar__eyebrow">Pekatê Brasil · Marketing</span>
          <h1 className="pkt-organico-topbar__name">Comando <em>Orgânico</em></h1>
        </div>
      </header>
      <OrganicoPainel {...organico} />
    </div>
  )
}
