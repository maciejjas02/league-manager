import { Link } from 'react-router-dom';
import { 
  Trophy, 
  Calendar, 
  ShieldAlert, 
  Users, 
  FileText, 
  ArrowRight, 
  Flame, 
  MapPin, 
  Clock,
  Shield,
  Sparkles,
  CheckCircle2
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { TEAMS_DB, PLAYERS_DB } from '../data/mockDatabase';

export function DashboardHome() {
  const { isPublicUser, currentRole } = useUserRole();

  const topTeams = [...TEAMS_DB]
    .filter((t) => t.leagueId === 1)
    .sort((a, b) => b.w * 3 + b.d - (a.w * 3 + a.d))
    .slice(0, 4);

  const topScorers = [...PLAYERS_DB]
    .sort((a, b) => b.stats.goals - a.stats.goals)
    .slice(0, 3);

  if (isPublicUser) {
    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 rounded-2xl p-6 sm:p-8 text-white shadow-md">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center text-xs font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-3 py-1 rounded-full">
                <Flame className="w-3.5 h-3.5 mr-1.5 text-amber-400" /> Sezon Jesień 2026 • Strefa Kibica
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                Oficjalne Centrum Rozgrywek Orlikowych
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Śledź na bieżąco tabele ligowe, terminarz nadchodzących kolejek, statystyki zawodników oraz pomeczowe relacje prasowe.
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
                      Bilans: {team.goalsFor}:{team.goalsAgainst}
                    </span>
                    <span className="font-extrabold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg">
                      {team.w * 3 + team.d} pkt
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
            Zintegrowany podgląd modułów optymalizacyjnych CSP, rankingów ELO oraz detekcji anomalii.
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
            Terminarz (Solver CSP)
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            Układanie harmonogramu bez kolizji boisk i sędziów.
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
            Porównanie siły drużyn między dywizjami i predyktor szans.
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