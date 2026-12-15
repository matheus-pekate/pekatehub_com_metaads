import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthGate } from './AuthGate.jsx'
import { PekateDash } from './pages/PekateDash.jsx'
import { PekateB2BDash } from './pages/PekateB2BDash.jsx'
import { PktHub } from './pages/PktHub.jsx'
import { SellerAnalysis } from './pages/SellerAnalysis.jsx'
import { SellerRanking } from './pages/SellerRanking.jsx'
import { MetasSemanais } from './pages/MetasSemanais.jsx'
import { LauraChats } from './pages/LauraChats.jsx'
import { MetaAdsDash } from './pages/MetaAdsDash.jsx'
import { ComandoEventos } from './pages/ComandoEventos.jsx'
import { ComandoOrganico } from './pages/ComandoOrganico.jsx'
import { CronogramaOperacoes } from './pages/CronogramaOperacoes.jsx'
import { RentabilidadePaex } from './pages/RentabilidadePaex.jsx'
import { DocsWiki } from './pages/DocsWiki.jsx'
import { TvMode } from './pages/TvMode.jsx'
import './theme.css'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthGate>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/pkt-hub" replace />} />
          <Route path="/pkt-hub" element={<PktHub />} />
          <Route path="/pekate-dash" element={<PekateDash />} />
          <Route path="/comando-b2b" element={<PekateB2BDash />} />
          <Route path="/seller-analysis" element={<SellerAnalysis />} />
          <Route path="/seller-ranking" element={<SellerRanking />} />
          <Route path="/metas-semanais" element={<MetasSemanais />} />
          <Route path="/laura-chats" element={<LauraChats />} />
          <Route path="/meta-ads" element={<MetaAdsDash />} />
          <Route path="/eventos" element={<ComandoEventos />} />
          <Route path="/organico" element={<ComandoOrganico />} />
          <Route path="/cronograma" element={<CronogramaOperacoes />} />
          <Route path="/rentabilidade" element={<RentabilidadePaex />} />
          <Route path="/documentacao" element={<DocsWiki />} />
          <Route path="/tv" element={<TvMode />} />
        </Routes>
      </BrowserRouter>
    </AuthGate>
  </React.StrictMode>
)
