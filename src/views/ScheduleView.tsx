import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  Clock,
  MapPin,
  Play,
  AlertTriangle,
  CheckCircle2,
  Filter,
  Shield,
  UserCheck,
  Sparkles,
  History,
  FileText,
  Trophy,
  Edit3,
  Check,
  Plus,
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

interface LeagueItem {
  id: number;
  name: string;
}

interface PitchItem {
  id: number;
  name: string;
  surface: string;
}

interface ScheduleMatch {
  id: number;
  matchday: number;
  round: string;
  leagueId: number;
  leagueName: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  pitchId: number | null;
  pitchName: string;
  matchDate: string;
  timeSlot: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  refereeId: number | null;
  refereeName: string | null;
  scorers: string[];
  mvp: string;
  hasNewsReport: boolean;
}

interface SolverMetrics {
  solverStatus: string;
  solveTimeMs: number;
  matchesScheduled: number;
  preferredHits: number;
  unavailableViolations: number;
  objectiveScore: number;
}

export function ScheduleView() {
  const { currentRole, canEdit, isPublicUser } = useUserRole();
  const { token } = useAuth();

  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');
  const [leagues, setLeagues] = useState<LeagueItem[]>([]);
  const [pitches, setPitches] = useState<PitchItem[]>([]);
  const [matches, setMatches] = useState<ScheduleMatch[]>([]);
  const [historyMatches, setHistoryMatches] = useState<ScheduleMatch[]>([]);
  const [myRefereeProfileId, setMyRefereeProfileId] = useState<number | null>(null);

  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isApproved, setIsApproved] = useState<boolean>(false);
  const [approvedBy, setApprovedBy] = useState<string | null>(null);
  const [solverMetrics, setSolverMetrics] = useState<SolverMetrics | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const [editingHistoryId, setEditingHistoryId] = useState<number | null>(null);
  const [scoreDraft, setScoreDraft] = useState<{ home: number; away: number }>({ home: 0, away: 0 });

  const canManageProtocols = canEdit || currentRole === 'referee';

  const fetchSchedule = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_URL}/api/schedule`, { headers });
      if (!res.ok) return;
      const data = await res.json();
      setLeagues(data.leagues || []);
      setPitches(data.pitches || []);
      setMatches(data.upcoming || []);
      setHistoryMatches(data.history || []);
      setIsApproved(Boolean(data.isApproved));
      setApprovedBy(data.approvedBy || null);
      setMyRefereeProfileId(data.myRefereeProfileId ?? null);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const timeToMinutes = (timeStr: string) => {
    const parts = (timeStr || '00:00').split(':').map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  const collisions: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    for (let j = i + 1; j < matches.length; j++) {
      const m1 = matches[i];
      const m2 = matches[j];
      if (m1.pitchId && m1.pitchId === m2.pitchId && m1.matchDate === m2.matchDate) {
        const diff = Math.abs(timeToMinutes(m1.timeSlot) - timeToMinutes(m2.timeSlot));
        if (diff < 60) {
          collisions.push(
            `Kolizja na "${m1.pitchName}" (${m1.matchDate}): ${m1.homeTeam} vs ${m1.awayTeam} (${m1.timeSlot}) nakłada się z ${m2.homeTeam} vs ${m2.awayTeam} (${m2.timeSlot}). Wymagany odstęp min. 60 min.`
          );
        }
      }
    }
  }

  const handleUpdateMatchField = async (
    matchId: number,
    patch: { match_date?: string; time_slot?: string; pitch_id?: number }
  ) => {
    if (!token) return;
    setFeedbackError(null);
    const res = await fetch(`${API_URL}/api/schedule/matches/${matchId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const updated: ScheduleMatch = await res.json();
      setMatches((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setIsApproved(false);
    }
  };

  const handleRunSolver = async (createNewRound: boolean) => {
    if (!token) return;
    setFeedbackError(null);
    setIsGenerating(true);
    try {
      const res = await fetch(`${API_URL}/api/schedule/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ create_new_round: createNewRound }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Błąd uruchamiania solvera OR-Tools.');
      }
      setSolverMetrics(data.metrics || null);
      await fetchSchedule();
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : 'Błąd połączenia z solverem.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApproveSchedule = async () => {
    if (!token) return;
    setFeedbackError(null);
    const res = await fetch(`${API_URL}/api/schedule/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedbackError(data.detail || 'Nie udało się zatwierdzić harmonogramu.');
      return;
    }
    setIsApproved(true);
    setApprovedBy(data.approvedBy || null);
  };

  const handleSaveScoreCorrection = async (matchId: number) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/schedule/history/${matchId}/score`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        home_score: scoreDraft.home,
        away_score: scoreDraft.away,
      }),
    });
    if (res.ok) {
      setEditingHistoryId(null);
      fetchSchedule();
    }
  };

  const filteredUpcoming = matches.filter((m) => {
    const leagueMatch = selectedLeague === 'ALL' || m.leagueName === selectedLeague;
    const teamMatch =
      !teamFilter.trim() ||
      m.homeTeam.toLowerCase().includes(teamFilter.toLowerCase()) ||
      m.awayTeam.toLowerCase().includes(teamFilter.toLowerCase());
    return leagueMatch && teamMatch;
  });

  const filteredHistory = historyMatches.filter((m) => {
    const leagueMatch = selectedLeague === 'ALL' || m.leagueName === selectedLeague;
    const teamMatch =
      !teamFilter.trim() ||
      m.homeTeam.toLowerCase().includes(teamFilter.toLowerCase()) ||
      m.awayTeam.toLowerCase().includes(teamFilter.toLowerCase());
    return leagueMatch && teamMatch;
  });

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie terminarza rozgrywek z bazy danych...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-900">
              {canEdit
                ? 'Zarządzanie Terminarzem i Archiwum Wyników'
                : 'Centrum Meczowe - Terminarz i Wyniki Historyczne'}
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {canEdit
              ? 'Generuj bezkolizyjny terminarz solverem Google OR-Tools na podstawie dyspozycyjności klubów i zatwierdzaj go do publikacji.'
              : 'Sprawdź rozkład nadchodzących gier oraz wyniki, strzelców i relacje z zakończonych spotkań.'}
          </p>
        </div>

        <div className="flex items-center space-x-2 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab('upcoming')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center transition-all cursor-pointer ${
              activeTab === 'upcoming'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Calendar className="w-3.5 h-3.5 mr-1.5" />
            Nadchodzące ({matches.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center transition-all cursor-pointer ${
              activeTab === 'history'
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <History className="w-3.5 h-3.5 mr-1.5" />
            Wyniki Historyczne ({historyMatches.length})
          </button>
        </div>
      </div>

      {feedbackError && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>{feedbackError}</span>
        </div>
      )}

      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Filter className="w-4 h-4 text-gray-400" />
          <span className="text-xs font-semibold text-gray-500">Liga:</span>
          <select
            value={selectedLeague}
            onChange={(e) => setSelectedLeague(e.target.value)}
            className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none cursor-pointer"
          >
            <option value="ALL">Wszystkie ligi</option>
            {leagues.map((lg) => (
              <option key={lg.id} value={lg.name}>
                {lg.name}
              </option>
            ))}
          </select>

          <input
            type="text"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            placeholder="Filtruj po nazwie drużyny..."
            className="w-full sm:w-52 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        {canEdit && activeTab === 'upcoming' && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleRunSolver(true)}
              disabled={isGenerating}
              className="bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              Nowa kolejka (OR-Tools)
            </button>

            <button
              onClick={() => handleRunSolver(false)}
              disabled={isGenerating || matches.length === 0}
              className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-400 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5 mr-1.5" />
              {isGenerating ? 'Optymalizacja...' : 'Ułóż optymalnie (OR-Tools)'}
            </button>

            <button
              onClick={handleApproveSchedule}
              disabled={collisions.length > 0 || isApproved || matches.length === 0}
              className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center transition-colors ${
                isApproved
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default'
                  : collisions.length > 0 || matches.length === 0
                  ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
              }`}
            >
              <Check className="w-3.5 h-3.5 mr-1.5" />
              {isApproved ? 'Terminarz zatwierdzony' : 'Zatwierdź harmonogram'}
            </button>
          </div>
        )}
      </div>

      {activeTab === 'upcoming' ? (
        <>
          {canEdit && solverMetrics && (
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-indigo-950">
              <div className="flex items-center space-x-2">
                <Sparkles className="w-4 h-4 text-indigo-600 flex-shrink-0" />
                <span>
                  <strong>Google OR-Tools (CP-SAT):</strong> status{' '}
                  <span className="font-mono font-bold">{solverMetrics.solverStatus}</span> w{' '}
                  <strong>{solverMetrics.solveTimeMs} ms</strong>
                </span>
              </div>
              <div className="flex flex-wrap gap-3 font-semibold">
                <span>Ułożone mecze: {solverMetrics.matchesScheduled}</span>
                <span className="text-emerald-700">
                  Trafione preferencje klubów: {solverMetrics.preferredHits}
                </span>
                <span className={solverMetrics.unavailableViolations > 0 ? 'text-red-600' : 'text-emerald-700'}>
                  Naruszenia niedostępności: {solverMetrics.unavailableViolations}
                </span>
              </div>
            </div>
          )}

          {canEdit && (
            <div
              className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-2 ${
                collisions.length > 0
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              <div className="flex items-start space-x-3">
                {collisions.length > 0 ? (
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
                )}
                <div className="text-xs space-y-1">
                  <p className="font-bold">
                    {collisions.length > 0
                      ? `Wykryto konflikty w terminarzu (${collisions.length}) - popraw godziny lub uruchom OR-Tools:`
                      : 'Harmonogram spełnia wymagania'}
                  </p>
                  {collisions.map((col, idx) => (
                    <p key={idx} className="text-red-700">
                      • {col}
                    </p>
                  ))}
                </div>
              </div>

              {isApproved && collisions.length === 0 && (
                <span className="text-xs font-bold bg-white text-emerald-700 px-3 py-1 rounded-lg border border-emerald-200">
                  Zatwierdzony{approvedBy ? ` przez: ${approvedBy}` : ''}
                </span>
              )}
            </div>
          )}

          {filteredUpcoming.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
              Brak zaplanowanych spotkań.
              {canEdit && ' Kliknij "Nowa kolejka (OR-Tools)", aby wygenerować następną rundę.'}
            </div>
          ) : !canEdit ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredUpcoming.map((match) => {
                const isAssignedReferee =
                  currentRole === 'referee' &&
                  myRefereeProfileId !== null &&
                  match.refereeId === myRefereeProfileId;

                return (
                  <div
                    key={match.id}
                    className={`bg-white rounded-xl border p-5 shadow-xs transition-all ${
                      isAssignedReferee
                        ? 'border-amber-400 ring-2 ring-amber-400/20'
                        : 'border-gray-100'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs text-gray-500 pb-3 mb-4 border-b border-gray-100">
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                        {match.round} • {match.leagueName}
                      </span>
                      {isAssignedReferee && (
                        <span className="font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full flex items-center">
                          <UserCheck className="w-3.5 h-3.5 mr-1" /> Twój mecz
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 items-center text-center my-4">
                      <Link
                        to={`/teams/${match.homeTeamId}`}
                        className="flex flex-col items-center space-y-1.5 group"
                      >
                        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-emerald-100 group-hover:text-emerald-700 transition-colors">
                          <Shield className="w-6 h-6" />
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-gray-900 group-hover:text-emerald-600">
                          {match.homeTeam}
                        </span>
                      </Link>

                      <div className="flex flex-col items-center">
                        <span className="text-lg font-black text-slate-800 bg-gray-100 px-3 py-1 rounded-lg border border-gray-200">
                          {match.timeSlot}
                        </span>
                        <span className="text-[11px] text-gray-400 font-semibold mt-1">
                          {match.matchDate}
                        </span>
                      </div>

                      <Link
                        to={`/teams/${match.awayTeamId}`}
                        className="flex flex-col items-center space-y-1.5 group"
                      >
                        <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center group-hover:bg-blue-100 group-hover:text-blue-700 transition-colors">
                          <Shield className="w-6 h-6" />
                        </div>
                        <span className="text-xs sm:text-sm font-extrabold text-gray-900 group-hover:text-blue-600">
                          {match.awayTeam}
                        </span>
                      </Link>
                    </div>

                    <div className="pt-3 mt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-600 bg-gray-50/70 -mx-5 -mb-5 px-5 py-3 rounded-b-xl">
                      <div className="flex items-center">
                        <MapPin className="w-4 h-4 text-emerald-600 mr-1.5 flex-shrink-0" />
                        <strong>{match.pitchName}</strong>
                      </div>
                      {!isPublicUser && match.refereeName && (
                        <span className="text-gray-500">
                          Sędzia: <strong>{match.refereeName}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
                <span className="font-bold text-gray-800 text-sm flex items-center">
                  <Sparkles className="w-4 h-4 text-emerald-600 mr-2" />
                  Edytor Harmonogramu Organizatora
                </span>
                <span className="text-xs text-gray-500">
                  Zmiany daty, godziny i boiska zapisują się od razu w bazie
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Kolejka / Liga</th>
                      <th className="px-4 py-3 font-semibold">Mecz</th>
                      <th className="px-4 py-3 font-semibold">Data</th>
                      <th className="px-4 py-3 font-semibold">Godzina</th>
                      <th className="px-4 py-3 font-semibold">Boisko</th>
                      <th className="px-4 py-3 font-semibold">Sędzia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredUpcoming.map((match) => (
                      <tr key={match.id} className="hover:bg-gray-50/70">
                        <td className="px-4 py-4 text-xs">
                          <p className="font-bold text-gray-900">{match.round}</p>
                          <p className="text-gray-500">{match.leagueName}</p>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center space-x-2 font-bold text-gray-900 text-xs sm:text-sm">
                            <Link to={`/teams/${match.homeTeamId}`} className="hover:text-emerald-600">
                              {match.homeTeam}
                            </Link>
                            <span className="text-gray-400 font-normal">vs</span>
                            <Link to={`/teams/${match.awayTeamId}`} className="hover:text-emerald-600">
                              {match.awayTeam}
                            </Link>
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <input
                            type="date"
                            value={match.matchDate}
                            onChange={(e) =>
                              handleUpdateMatchField(match.id, { match_date: e.target.value })
                            }
                            className="border border-gray-300 rounded-lg px-2 py-1 text-xs font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-500"
                          />
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center space-x-1.5">
                            <Clock className="w-3.5 h-3.5 text-emerald-600" />
                            <input
                              type="time"
                              value={match.timeSlot}
                              onChange={(e) =>
                                handleUpdateMatchField(match.id, { time_slot: e.target.value })
                              }
                              className="border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <select
                            value={match.pitchId ?? ''}
                            onChange={(e) =>
                              handleUpdateMatchField(match.id, { pitch_id: Number(e.target.value) })
                            }
                            className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-800 outline-none focus:ring-2 focus:ring-emerald-500"
                          >
                            {pitches.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-4 text-xs font-semibold text-gray-700">
                          <Link to="/referees" className="hover:text-emerald-600 hover:underline">
                            {match.refereeName || 'Nieprzypisany'}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="space-y-4">
          {filteredHistory.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
              Brak zakończonych spotkań w archiwum.
            </div>
          ) : (
            filteredHistory.map((item) => {
              const isEditingThis = editingHistoryId === item.id;
              return (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-gray-100 p-5 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 border-b border-gray-100 pb-3">
                    <div className="flex items-center space-x-2">
                      <span className="font-bold text-slate-700 bg-slate-100 px-2.5 py-0.5 rounded-full">
                        {item.round}
                      </span>
                      <span>{item.leagueName}</span>
                      <span>• {item.matchDate} {item.timeSlot}</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {item.hasNewsReport && (
                        <Link
                          to="/news"
                          className="text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg flex items-center"
                        >
                          <FileText className="w-3.5 h-3.5 mr-1" /> Czytaj relację
                        </Link>
                      )}

                      {canManageProtocols && (
                        !isEditingThis ? (
                          <button
                            onClick={() => {
                              setEditingHistoryId(item.id);
                              setScoreDraft({
                                home: item.homeScore ?? 0,
                                away: item.awayScore ?? 0,
                              });
                            }}
                            className="text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1 rounded-lg flex items-center cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5 mr-1" /> Koryguj wynik
                          </button>
                        ) : (
                          <button
                            onClick={() => handleSaveScoreCorrection(item.id)}
                            className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1 rounded-lg flex items-center cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5 mr-1" /> Zapisz wynik
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 items-center text-center">
                    <Link
                      to={`/teams/${item.homeTeamId}`}
                      className="text-sm sm:text-base font-extrabold text-gray-900 hover:text-emerald-600"
                    >
                      {item.homeTeam}
                    </Link>

                    <div className="flex items-center justify-center space-x-2">
                      {!isEditingThis ? (
                        <span className="text-xl sm:text-2xl font-black bg-slate-900 text-emerald-400 px-4 py-1.5 rounded-xl">
                          {item.homeScore ?? 0} : {item.awayScore ?? 0}
                        </span>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            min={0}
                            value={scoreDraft.home}
                            onChange={(e) =>
                              setScoreDraft({ ...scoreDraft, home: Math.max(0, Number(e.target.value)) })
                            }
                            className="w-14 text-center font-black text-lg border border-amber-400 rounded-lg py-1"
                          />
                          <span className="font-bold">:</span>
                          <input
                            type="number"
                            min={0}
                            value={scoreDraft.away}
                            onChange={(e) =>
                              setScoreDraft({ ...scoreDraft, away: Math.max(0, Number(e.target.value)) })
                            }
                            className="w-14 text-center font-black text-lg border border-amber-400 rounded-lg py-1"
                          />
                        </div>
                      )}
                    </div>

                    <Link
                      to={`/teams/${item.awayTeamId}`}
                      className="text-sm sm:text-base font-extrabold text-gray-900 hover:text-emerald-600"
                    >
                      {item.awayTeam}
                    </Link>
                  </div>

                  <div className="pt-3 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-gray-600">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-gray-400 uppercase text-[10px] mr-1">Bramki:</span>
                      {item.scorers.length === 0 ? (
                        <span className="text-gray-400">Brak wpisanych strzelców</span>
                      ) : (
                        item.scorers.map((s, idx) => (
                          <span key={idx} className="bg-gray-100 px-2 py-0.5 rounded text-[11px] font-medium">
                            {s}
                          </span>
                        ))
                      )}
                    </div>
                    <div className="flex items-center text-amber-700 font-semibold whitespace-nowrap">
                      <Trophy className="w-3.5 h-3.5 mr-1 text-amber-500" />
                      MVP: {item.mvp}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}