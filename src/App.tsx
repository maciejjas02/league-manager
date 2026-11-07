import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { DashboardLayout } from './components/DashboardLayout';
import { DashboardHome } from './views/DashboardHome';
import { ScheduleView } from './views/ScheduleView';
import { RankingsView } from './views/RankingsView';
import { AnomaliesView } from './views/AnomaliesView';
import { RefereesView } from './views/RefereesView';
import { NewsView } from './views/NewsView';
import { TeamProfileView } from './views/TeamProfileView';
import { PlayerProfileView } from './views/PlayerProfileView';

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<DashboardHome />} />
          <Route path="/schedule" element={<ScheduleView />} />
          <Route path="/rankings" element={<RankingsView />} />
          <Route path="/anomalies" element={<AnomaliesView />} />
          <Route path="/referees" element={<RefereesView />} />
          <Route path="/news" element={<NewsView />} />
          <Route path="/teams/:id" element={<TeamProfileView />} />
          <Route path="/players/:id" element={<PlayerProfileView />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;