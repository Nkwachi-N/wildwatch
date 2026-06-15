import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import ReportIncident from './pages/ReportIncident'

function App() {
    return (
        <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/report" element={<ReportIncident />} />
        </Routes>
    )
}

export default App