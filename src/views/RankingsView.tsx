import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trophy, 
  TrendingUp, 
  Gavel, 
  AlertCircle,
  Shield,
  Heart,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

interface LeagueOption {
  id: number;
  name: string;
  division: number;
}

interface StandingRow {
  id: number;
  name: string;
  shortName: string;
  leagueId: number;
  leagueName: string;
  elo: number;
  matches: number;
  w: number;
  d: number;
  l: number;
  goalsFor: number;
  goalsAgainst: number;
  penaltyPoints: number;
  penaltyReason: string | null;
  points: number;
  form: ('W' | 'R' | 'P')[];
}

export function RankingsView() {
  const { currentRole, canEdit, favoriteTeamIds, toggleFavoriteTeam } = useUserRole();
  const { token } = useAuth();

  const [leagues, setLeagues] = useState<LeagueOption[]>([]);
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [globalElo, setGlobalElo] = useState<StandingRow[]>([]);
  const [selectedLeague, setSelectedLeague] = useState<number>(1);
  const [isEloExpanded, setIsEloExpanded] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [penaltyTeamId, setPenaltyTeamId] = useState<number>(0);
  const [penaltyValue, setPenaltyValue] = useState<string>('3');
  const [penaltyNote, setPenaltyNote] = useState<string>('Kara regulaminowa / walkower');

  const fetchStandings = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/api/standings`);
      if (!res.ok) return;
      const data = await res.json();
      setLeagues(data.leagues || []);
      setStandings(data.standings || []);
      setGlobalElo(data.globalElo || []);
      if ((data.leagues || []).length > 0) {
        setSelectedLeague((prev) =>
          data.leagues.some((l: LeagueOption) => l.id === prev) ? prev : data.leagues[0].id
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStandings();
  }, [fetchStandings]);

  const leagueTeams = standings
    .filter((t) => t.leagueId === selectedLeague)
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst);
    });

  useEffect(() => {
    if (leagueTeams.length > 0 && !leagueTeams.some((t) => t.id === penaltyTeamId)) {
      setPenaltyTeamId(leagueTeams[0].id);
    }
  }, [leagueTeams, penaltyTeamId]);

  const displayedEloTeams = isEloExpanded ? globalElo : globalElo.slice(0, 4);
  const activeLeagueName = leagues.find((l) => l.id === selectedLeague)?.name || 'Liga';

  const handleApplyPenalty = async () => {
    if (!token || !penaltyTeamId) return;
    const parsedPoints = Math.max(1, Number(penaltyValue) || 1);
    const res = await fetch(`${API_URL}/api/standings/${penaltyTeamId}/penalty`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ points: parsedPoints, reason: penaltyNote || 'Kara regulaminowa' }),
    });
    if (res.ok) {
      fetchStandings();
    }
  };

  const handleResetPenalties = async (teamId: number) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/standings/${teamId}/penalty`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      fetchStandings();
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie tabel ligowych i rankingu ELO...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-900">
              Tabele Ligowe i Ranking Siły ELO
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Oficjalna klasyfikacja punktowa z bazy danych z uwzględnieniem kar dyscyplinarnych i rankingu ELO.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 bg-gray-100 p-1 rounded-xl">
          {leagues.map((lg) => (
            <button
              key={lg.id}
              onClick={() => setSelectedLeague(lg.id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                selectedLeague === lg.id
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              {lg.name}
            </button>
          ))}
        </div>
      </div>

      {canEdit && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-amber-900 flex items-center">
            <Gavel className="w-4 h-4 mr-2 text-amber-600" />
            Panel Komisji Ligi: Kary Punktowe ({activeLeagueName})
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="block text-[10px] font-bold text-amber-800 uppercase mb-1">
                Drużyna z wybranej dywizji
              </label>
              <select
                value={penaltyTeamId}
                onChange={(e) => setPenaltyTeamId(Number(e.target.value))}
                className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs font-bold text-gray-800 outline-none"
              >
                {leagueTeams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-amber-800 uppercase mb-1">
                Liczba punktów do odjęcia
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={penaltyValue}
                onChange={(e) => setPenaltyValue(e.target.value)}
                className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs font-bold text-gray-800 outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-amber-800 uppercase mb-1">
                Uzasadnienie kary
              </label>
              <input
                type="text"
                value={penaltyNote}
                onChange={(e) => setPenaltyNote(e.target.value)}
                placeholder="Powód kary regulaminowej..."
                className="w-full bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-gray-800 outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={handleApplyPenalty}
                className="w-full bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg px-4 py-2 transition-colors cursor-pointer"
              >
                Odejmij punkty
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className={`${isEloExpanded ? 'lg:col-span-3' : 'lg:col-span-2'} bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden`}>
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h3 className="font-bold text-gray-800 text-sm">
              Tabela Punktowa – {activeLeagueName}
            </h3>
            <span className="text-xs text-gray-400">
              {currentRole === 'fan'
                ? 'Kliknij serce, aby dodać klub do ulubionych'
                : 'Kliknij klub, aby otworzyć profil'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 font-semibold">#</th>
                  <th className="px-4 py-3 font-semibold">Drużyna</th>
                  <th className="px-3 py-3 font-semibold text-center">M</th>
                  <th className="px-3 py-3 font-semibold text-center">W-R-P</th>
                  <th className="px-3 py-3 font-semibold text-center">Bramki</th>
                  <th className="px-3 py-3 font-semibold text-center">Forma</th>
                  <th className="px-4 py-3 font-semibold text-right">Pkt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {leagueTeams.map((team, idx) => {
                  const isTop = idx === 0;
                  const isRelegation = idx === leagueTeams.length - 1 && leagueTeams.length >= 4;
                  const isFav = currentRole === 'fan' && favoriteTeamIds.includes(team.id);

                  return (
                    <tr
                      key={team.id}
                      className={`hover:bg-gray-50/80 transition-colors ${
                        isTop ? 'bg-emerald-50/30' : isRelegation ? 'bg-red-50/30' : ''
                      }`}
                    >
                      <td className="px-4 py-3.5 font-bold">
                        <span
                          className={`w-6 h-6 rounded-full text-xs flex items-center justify-center ${
                            isTop
                              ? 'bg-emerald-600 text-white'
                              : isRelegation
                              ? 'bg-red-100 text-red-700'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {idx + 1}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div>
                          <div className="flex items-center space-x-2">
                            <Link
                              to={`/teams/${team.id}`}
                              className={`font-bold hover:underline flex items-center ${
                                isFav ? 'text-red-600' : 'text-gray-900 hover:text-emerald-600'
                              }`}
                            >
                              <Shield className={`w-3.5 h-3.5 mr-1.5 ${isFav ? 'text-red-500' : 'text-gray-400'}`} />
                              {team.name}
                            </Link>
                            {currentRole === 'fan' && (
                              <button
                                onClick={() => toggleFavoriteTeam(team.id)}
                                title={isFav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}
                                className="cursor-pointer"
                              >
                                <Heart
                                  className={`w-4 h-4 transition-colors ${
                                    isFav ? 'fill-red-500 text-red-500' : 'text-gray-300 hover:text-red-400'
                                  }`}
                                />
                              </button>
                            )}
                          </div>
                          {team.penaltyPoints > 0 && (
                            <div className="flex items-center space-x-2 mt-0.5">
                              <span className="inline-flex items-center text-[10px] font-bold text-red-600 bg-red-50 px-1.5 py-0.5 rounded">
                                <AlertCircle className="w-3 h-3 mr-1" /> -{team.penaltyPoints} pkt ({team.penaltyReason})
                              </span>
                              {canEdit && (
                                <button
                                  onClick={() => handleResetPenalties(team.id)}
                                  className="text-[10px] text-gray-400 hover:text-gray-700 underline cursor-pointer"
                                >
                                  Anuluj karę
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-center text-gray-600">{team.matches}</td>
                      <td className="px-3 py-3.5 text-center text-xs text-gray-600">
                        {team.w}-{team.d}-{team.l}
                      </td>
                      <td className="px-3 py-3.5 text-center text-xs font-medium text-gray-700">
                        {team.goalsFor}:{team.goalsAgainst}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center justify-center space-x-1">
                          {team.form.map((res, i) => (
                            <span
                              key={i}
                              className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center text-white ${
                                res === 'W' ? 'bg-emerald-500' : res === 'R' ? 'bg-gray-400' : 'bg-red-500'
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-base text-gray-900">
                        {team.points}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="px-6 py-3 bg-gray-50 border-t border-gray-100 flex flex-wrap items-center gap-4 text-[11px] text-gray-500">
            <span className="flex items-center">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 mr-1.5" /> 1. miejsce: Mistrzostwo / Awans
            </span>
            <span className="flex items-center">
              <span className="w-2.5 h-2.5 rounded-full bg-red-400 mr-1.5" /> Ostatnie miejsce: Strefa spadkowa
            </span>
          </div>
        </div>

        <div className={`${isEloExpanded ? 'lg:col-span-3' : 'lg:col-span-1'} bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden flex flex-col justify-between`}>
          <div>
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider flex items-center">
                <TrendingUp className="w-4 h-4 text-emerald-600 mr-1.5" />
                Globalny Ranking ELO ({globalElo.length})
              </h3>
              <button
                onClick={() => setIsEloExpanded(!isEloExpanded)}
                className="text-xs font-bold text-emerald-600 hover:text-emerald-700 flex items-center cursor-pointer"
              >
                {isEloExpanded ? (
                  <>
                    Zwiń <ChevronUp className="w-4 h-4 ml-1" />
                  </>
                ) : (
                  <>
                    Rozwiń <ChevronDown className="w-4 h-4 ml-1" />
                  </>
                )}
              </button>
            </div>

            {!isEloExpanded ? (
              <div className="divide-y divide-gray-100">
                {displayedEloTeams.map((team, i) => {
                  const isFav = currentRole === 'fan' && favoriteTeamIds.includes(team.id);
                  return (
                    <div key={team.id} className="px-5 py-3 flex items-center justify-between text-xs">
                      <Link
                        to={`/teams/${team.id}`}
                        className={`font-bold hover:underline flex items-center ${
                          isFav ? 'text-red-600' : 'text-gray-800 hover:text-emerald-600'
                        }`}
                      >
                        {i + 1}. {team.name}
                        {isFav && <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500 ml-1.5" />}
                      </Link>
                      <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded">
                        {team.elo} ELO
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Poz.</th>
                      <th className="px-5 py-3 font-semibold">Drużyna</th>
                      <th className="px-5 py-3 font-semibold">Dywizja</th>
                      <th className="px-4 py-3 font-semibold text-center">Bilans (W-R-P)</th>
                      <th className="px-5 py-3 font-semibold text-right">Punkty ELO</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {globalElo.map((team, i) => {
                      const isFav = currentRole === 'fan' && favoriteTeamIds.includes(team.id);
                      return (
                        <tr key={team.id} className="hover:bg-gray-50/80">
                          <td className="px-5 py-3 font-bold text-gray-500">{i + 1}.</td>
                          <td className="px-5 py-3">
                            <Link
                              to={`/teams/${team.id}`}
                              className={`font-bold hover:underline flex items-center ${
                                isFav ? 'text-red-600' : 'text-gray-900 hover:text-emerald-600'
                              }`}
                            >
                              {team.name}
                              {isFav && <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500 ml-1.5" />}
                            </Link>
                          </td>
                          <td className="px-5 py-3 text-xs text-gray-500">{team.leagueName}</td>
                          <td className="px-4 py-3 text-center text-xs text-gray-600">
                            {team.w}-{team.d}-{team.l}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded">
                              {team.elo} ELO
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="p-4 bg-gray-50 border-t border-gray-100 text-center">
            <button
              onClick={() => setIsEloExpanded(!isEloExpanded)}
              className="w-full py-2 rounded-lg bg-white border border-gray-200 hover:bg-gray-100 text-xs font-bold text-gray-700 cursor-pointer transition-colors"
            >
              {isEloExpanded ? 'Zwiń pełny ranking ELO' : `Pokaż wszystkie drużyny (${globalElo.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}