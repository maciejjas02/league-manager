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
  Heart,
  TrendingUp
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { TEAMS_DB, PLAYERS_DB } from '../data/mockDatabase';

export function DashboardHome() {
  const { isPublicUser, currentRole, favoriteTeamId } = useUserRole();

  const topTeams = [...TEAMS_DB]
    .filter((t) => t.leagueId === 1)
    .sort((a, b) => (b.w * 3 + b.d - (b.penaltyPoints || 0)) - (a.w * 3 + a.d - (a.penaltyPoints || 0)))
    .slice(0, 4);

  const topScorers = [...PLAYERS_DB]
    .sort((a, b) => b.stats.goals - a.stats.goals)
    .slice(0, 3);

  const favTeam = TEAMS_DB.find((t) => t.id === favoriteTeamId) || TEAMS_DB[0];
  const favTeamPoints = favTeam.w * 3 + favTeam.d - (favTeam.penaltyPoints || 0);

  if (isPublicUser) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full">
                <Flame className="w-3.5 h-3.5 mr-1.5 text-amber-400" />
                {currentRole === 'fan' ? 'Spersonalizowany Panel Kibica' : 'Publiczny Portal Rozgrywek (Tryb Gościa)'}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Oficjalne Centrum Rozgrywek Orlikowych
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Śledź na bieżąco tabele ligowe, archiwum wyników historycznych, statystyki zawodników oraz pomeczowe relacje prasowe.
              </p>
            </div>

            <div className="bg-white/10 backdrop-blur-xs border border-white/15 rounded-xl p-4 min-w-[280px]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 mb-2">
                Hit Nadchodzącej 13. Kolejki
              </p>
              <div className="flex items-center justify-between text-sm font-extrabold">
                <Link to="/teams/1" className="hover:text-emerald-300">
                  FC Orły Wwa
                </Link>
                <span className="text-xs bg-emerald-600 px-2 py-0.5 rounded text-white mx-2">
                  VS
                </span>
                <Link to="/teams/3" className="hover:text-emerald-300">
                  KS Tygrysy
                </Link>
              </div>
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-300">
                <span className="flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1 text-emerald-400" /> Sobota, 18:00
                </span>
                <span className="flex items-center">
                  <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-400" /> Orlik Mokotów
                </span>
              </div>
            </div>
          </div>
        </div>

        {currentRole === 'fan' && (
          <div className="bg-white rounded-xl border-2 border-rose-100 shadow-xs p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 flex-shrink-0">
                <Heart className="w-6 h-6 fill-rose-500 text-rose-500" />
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider bg-rose-100 text-rose-800 px-2 py-0.5 rounded">
                    Twój Obserwowany Klub
                  </span>
                  <span className="text-xs text-gray-500">{favTeam.leagueName}</span>
                </div>
                <Link to={`/teams/${favTeam.id}`} className="text-lg font-extrabold text-gray-900 hover:text-emerald-600">
                  {favTeam.name}
                </Link>
                <p className="text-xs text-gray-500 mt-0.5">
                  Dorobek: <strong>{favTeamPoints} pkt</strong> ({favTeam.w}W - {favTeam.d}R - {favTeam.l}P) • Ranking ELO: <strong>{favTeam.elo}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="bg-gray-50 px-3.5 py-2 rounded-lg border border-gray-100 text-xs">
                <span className="text-gray-400 block text-[10px] uppercase font-bold">Forma (5 gier)</span>
                <div className="flex space-x-1 mt-1">
                  {favTeam.form.map((r, i) => (
                    <span
                      key={i}
                      className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center text-white ${
                        r === 'W' ? 'bg-emerald-500' : r === 'R' ? 'bg-gray-400' : 'bg-red-500'
                      }`}
                    >
                      {r}
                    </span>
                  ))}
                </div>
              </div>

              <Link
                to={`/teams/${favTeam.id}`}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center transition-colors"
              >
                Profil i kadra klubu <ArrowRight className="w-3.5 h-3.5 ml-1.5" />
              </Link>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-sm flex items-center">
                <Trophy className="w-4 h-4 text-emerald-600 mr-2" />
                Czołówka I Ligi Orlikowej
              </h3>
              <Link
                to="/rankings"
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center"
              >
                Pełna tabela <ArrowRight className="w-3.5 h-3.5 ml-1" />
              </Link>
            </div>
            <div className="divide-y divide-gray-100">
              {topTeams.map((team, idx) => (
                <div
                  key={team.id}
                  className="px-6 py-3.5 flex items-center justify-between hover:bg-gray-50/80"
                >
                  <div className="flex items-center space-x-3">
                    <span className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center">
                      {idx + 1}
                    </span>
                    <Shield className="w-4 h-4 text-gray-400" />
                    <Link
                      to={`/teams/${team.id}`}
                      className="text-sm font-bold text-gray-900 hover:text-emerald-600"
                    >
                      {team.name}
                    </Link>
                  </div>
                  <div className="flex items-center space-x-4 text-xs">
                    <span className="text-gray-500">
                      Bramki: {team.goalsFor}:{team.goalsAgainst}
                    </span>
                    <span className="font-extrabold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg">
                      {team.w * 3 + team.d - (team.penaltyPoints || 0)} pkt
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-sm">Najlepsi Strzelcy Ligi</h3>
              <span className="text-xs text-gray-400">Gole</span>
            </div>
            <div className="divide-y divide-gray-100">
              {topScorers.map((player, idx) => (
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
                    {player.stats.goals}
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
            <Sparkles className="w-3.5 h-3.5 mr-1" /> Aktywny System Wspomagania Decyzji (DSS)
          </span>
          <h2 className="text-xl font-bold text-gray-900">
            {currentRole === 'referee'
              ? 'Panel Sędziego – Twoje Mecze i Protokoły'
              : 'Pulpit Zarządczy Organizatora Ligi'}
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            Zintegrowany podgląd modułów optymalizacyjnych CSP, rankingów ELO, kar regulaminowych oraz detekcji anomalii.
          </p>
        </div>
        <div className="flex items-center space-x-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-2 rounded-xl border border-emerald-200">
          <CheckCircle2 className="w-4 h-4" />
          <span>Modele AI gotowe do pracy</span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/schedule"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <Calendar className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Terminarz i Wyniki (CSP)
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Układanie harmonogramu bez kolizji oraz archiwum wyników.
          </p>
        </Link>

        <Link
          to="/rankings"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <Trophy className="w-6 h-6 text-amber-500 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Tabele, ELO i Kary
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Zarządzanie punktami ujemnymi, walkowerami i predykcją ELO.
          </p>
        </Link>

        <Link
          to="/anomalies"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <ShieldAlert className="w-6 h-6 text-red-500 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Wykrywanie Anomalii
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            1 flaga (Isolation Forest) wymaga weryfikacji organizatora.
          </p>
        </Link>

        <Link
          to="/news"
          className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs hover:border-emerald-500 transition-all group"
        >
          <FileText className="w-6 h-6 text-blue-600 mb-3" />
          <h3 className="font-bold text-gray-900 group-hover:text-emerald-600">
            Relacje z Meczów (LLM)
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Redakcja i publikacja pomeczowych podsumowań AI.
          </p>
        </Link>
      </div>
    </div>
  );
}