import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trophy, 
  Calendar, 
  ShieldAlert, 
  FileText, 
  ArrowRight, 
  Flame, 
  MapPin, 
  Clock,
  Shield,
  Sparkles,
  CheckCircle2,
  Heart
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';

import { API_URL } from '../config/api';

interface SummaryTeam {
  id: number;
  name: string;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}

interface SummaryScorer {
  id: number;
  firstName: string;
  lastName: string;
  teamName: string;
  goals: number;
}

interface FeaturedMatch {
  id: number;
  matchday: number;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  matchDate: string;
  timeSlot: string;
  pitchName: string;
}

interface DashboardSummary {
  leagueName: string;
  topTeams: SummaryTeam[];
  topScorers: SummaryScorer[];
  featuredMatch: FeaturedMatch | null;
  pendingAnomalies: number;
}

export function DashboardHome() {
  const { isPublicUser, currentRole, favoriteTeamIds } = useUserRole();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/dashboard/summary`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setSummary(data);
      })
      .catch(() => setSummary(null));
  }, []);

  if (isPublicUser) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full">
                <Flame className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                {currentRole === 'fan' ? 'Strefa Kibica – League Manager' : 'League Manager – Portal Rozgrywek'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Oficjalne Centrum Rozgrywek Orlikowych
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Śledź na bieżąco tabele ligowe, archiwum wyników historycznych, statystyki zawodników oraz pomeczowe relacje prasowe.
              </p>
            </div>

            {summary?.featuredMatch && (
              <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl p-4 min-w-[280px]">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-2">
                  Hit Nadchodzącej {summary.featuredMatch.matchday}. Kolejki
                </p>
                <div className="flex items-center justify-between text-sm font-extrabold">
                  <Link to={`/teams/${summary.featuredMatch.homeTeamId}`} className="hover:text-emerald-300">
                    {summary.featuredMatch.homeTeam}
                  </Link>
                  <span className="text-xs bg-emerald-600 px-2 py-0.5 rounded text-white mx-2">
                    VS
                  </span>
                  <Link to={`/teams/${summary.featuredMatch.awayTeamId}`} className="hover:text-emerald-300">
                    {summary.featuredMatch.awayTeam}
                  </Link>
                </div>
                <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                  <span className="flex items-center">
                    <Clock className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                    {summary.featuredMatch.matchDate}, {summary.featuredMatch.timeSlot}
                  </span>
                  <span className="flex items-center">
                    <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                    {summary.featuredMatch.pitchName}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-sm flex items-center">
                <Trophy className="w-4 h-4 text-emerald-600 mr-2" />
                Czołówka: {summary?.leagueName || 'I Liga Orlikowa'}
              </h3>
              <Link
                to="/rankings"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center"
              >
                Pełna tabela <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
            <div className="divide-y divide-gray-100">
              {(summary?.topTeams || []).map((team, idx) => {
                const isFav = currentRole === 'fan' && favoriteTeamIds.includes(team.id);
                return (
                  <div
                    key={team.id}
                    className="px-6 py-3.5 flex items-center justify-between hover:bg-gray-50/80"
                  >
                    <div className="flex items-center space-x-3">
                      <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                        {idx + 1}
                      </span>
                      <Shield className={`w-4 h-4 ${isFav ? 'text-red-500' : 'text-gray-400'}`} />
                      <Link
                        to={`/teams/${team.id}`}
                        className={`text-sm font-bold hover:underline flex items-center ${
                          isFav ? 'text-red-600' : 'text-gray-900 hover:text-emerald-600'
                        }`}
                      >
                        {team.name}
                        {isFav && <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500 ml-1.5" />}
                      </Link>
                    </div>
                    <div className="flex items-center space-x-4 text-xs">
                      <span className="text-gray-500">
                        Bramki: {team.goalsFor}:{team.goalsAgainst}
                      </span>
                      <span className="font-extrabold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg">
                        {team.points} pkt
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-sm">Najlepsi Strzelcy Ligi</h3>
              <span className="text-xs text-gray-400">Gole</span>
            </div>
            <div className="divide-y divide-gray-100">
              {(summary?.topScorers || []).map((player, idx) => (
                <Link
                  key={player.id}
                  to={`/players/${player.id}`}
                  className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/40 transition-colors"
                >
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {idx + 1}. {player.firstName} {player.lastName}
                    </p>
                    <p className="text-xs text-gray-500">{player.teamName}</p>
                  </div>
                  <span className="text-base font-extrabold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-lg">
                    {player.goals}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md mb-2">
            <Sparkles className="w-3.5 h-3.5 mr-1" /> League Manager – System Zarządzania
          </span>
          <h2 className="text-xl font-bold text-gray-900">
            {currentRole === 'referee'
              ? 'Panel Sędziego – Twoje Mecze i Protokoły'
              : currentRole === 'club_owner'
              ? 'Panel Właściciela Klubu'
              : 'Pulpit Zarządczy Organizatora Ligi'}
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Zintegrowany podgląd terminarza, tabel ligowych, rankingów ELO oraz modułów analitycznych.
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>Połączono z bazą API</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {currentRole === 'club_owner' && (
          <Link
            to="/my-club"
            className="bg-white p-5 rounded-xl border border-emerald-200 shadow-xs hover:border-emerald-500 transition-all group"
          >
            <Shield className="w-6 h-6 text-emerald-600 mb-3" />
            <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
              Mój Klub i Skład
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Zarządzaj kadrą, numerami koszulek, dyspozycyjnością i składem meczowym.
            </p>
          </Link>
        )}

        <Link
          to="/schedule"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <Calendar className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Terminarz i Wyniki
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Harmonogram nadchodzących spotkań oraz archiwum rozegranych kolejek.
          </p>
        </Link>

        <Link
          to="/rankings"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <Trophy className="w-6 h-6 text-amber-500 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Tabele i Ranking ELO
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Oficjalne tabele dywizji, kary punktowe oraz globalny ranking ELO.
          </p>
        </Link>

        {(currentRole === 'organizer' || currentRole === 'admin') && (
          <Link
            to="/anomalies"
            className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
          >
            <ShieldAlert className="w-6 h-6 text-red-500 mb-3" />
            <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
              Wykrywanie Anomalii
            </h3>
            <p className="text-xs text-gray-500 mt-1">
              Flagi oczekujące na weryfikację: {summary?.pendingAnomalies ?? 0}.
            </p>
          </Link>
        )}

        <Link
          to="/news"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <FileText className="w-6 h-6 text-blue-600 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Relacje z Meczów
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Podsumowania spotkań i redakcja raportów pomeczowych.
          </p>
        </Link>
      </div>
    </div>
  );
}