import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardLayout } from './components/DashboardLayout';
import { DashboardHome } from './views/DashboardHome';
import { ScheduleView } from './views/ScheduleView';
import { RankingsView } from './views/RankingsView';
import { AnomaliesView } from './views/AnomaliesView';
import { RefereesView } from './views/RefereesView';
import { NewsView } from './views/NewsView';
import { TeamProfileView } from './views/TeamProfileView';
import { PlayerProfileView } from './views/PlayerProfileView';
import { AuthView } from './views/AuthView';
import { ClubOwnerView } from './views/ClubOwnerView';
import { RefereeLiveView } from './views/RefereeLiveView';
import { FavoriteTeamsView } from './views/FavoriteTeamsView';
import { AdminView } from './views/AdminView';
import { initAnalytics, trackPageView } from './utils/analytics';

function RouteTracker() {
  const location = useLocation();
  const { currentRole } = useAuth();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    trackPageView(`${location.pathname}${location.search}`, currentRole);
  }, [location.pathname, location.search, currentRole]);

  return null;
}

function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <RouteTracker />
        <Routes>
          <Route path="/login" element={<AuthView mode="login" />} />
          <Route path="/register" element={<AuthView mode="register" />} />
          <Route element={<DashboardLayout />}>
            <Route path="/favorites" element={<FavoriteTeamsView />} />
            <Route path="/admin" element={<AdminView />} />
            <Route path="/referee-live" element={<RefereeLiveView />} />
            <Route path="/my-club" element={<ClubOwnerView />} />
            <Route path="/" element={<DashboardHome />} />
            <Route path="/schedule" element={<ScheduleView />} />
            <Route path="/rankings" element={<RankingsView />} />
            <Route path="/anomalies" element={<AnomaliesView />} />
            <Route path="/referees" element={<RefereesView />} />
            <Route path="/news" element={<NewsView />} />
            <Route path="/teams/:id" element={<TeamProfileView />} />
            <Route path="/players/:id" element={<PlayerProfileView />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;