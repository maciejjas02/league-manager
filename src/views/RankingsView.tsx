import { useState } from 'react';
import { Link } from 'react-router-dom';
import { 
  Trophy, 
  TrendingUp, 
  Calculator, 
  Gavel, 
  AlertCircle,
  Shield
} from 'lucide-react';
import { TEAMS_DB, type TeamProfile } from '../data/mockDatabase';
import { useUserRole } from '../components/DashboardLayout';

export function RankingsView() {
  const { canEdit } = useUserRole();
  const [teams, setTeams] = useState<TeamProfile[]>(TEAMS_DB);
  const [selectedLeague, setSelectedLeague] = useState<number>(1);
  const [teamAId, setTeamAId] = useState<number>(1);
  const [teamBId, setTeamBId] = useState<number>(2);

  const [penaltyTeamId, setPenaltyTeamId] = useState<number>(5);
  const [penaltyValue, setPenaltyValue] = useState<number>(3);
  const [penaltyNote, setPenaltyNote] = useState<string>('Walkower lub brak opłaty licencyjnej');

  const leagueTeams = teams
    .filter((t) => t.leagueId === selectedLeague)
    .sort((a, b) => {
      const ptsA = a.w * 3 + a.d - (a.penaltyPoints || 0);
      const ptsB = b.w * 3 + b.d - (b.penaltyPoints || 0);
      if (ptsB !== ptsA) return ptsB - ptsA;
      return b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst);
    });

  const globalEloTeams = [...teams].sort((a, b) => b.elo - a.elo);

  const teamA = teams.find((t) => t.id === teamAId) || teams[0];
  const teamB = teams.find((t) => t.id === teamBId) || teams[1];

  const expectedA = 1 / (1 + Math.pow(10, (teamB.elo - teamA.elo) / 400));
  const winProbA = Math.round(expectedA * 78);
  const drawProb = 18;
  const winProbB = 100 - winProbA - drawProb;

  const handleApplyPenalty = () => {
    setTeams(
      teams.map((t) =>
        t.id === penaltyTeamId
          ? {
              ...t,
              penaltyPoints: (t.penaltyPoints || 0) + penaltyValue,
              penaltyReason: penaltyNote,
              elo: t.elo - penaltyValue * 8,
            }
          : t
      )
    );
  };

  const handleResetPenalties = (teamId: number) => {
    setTeams(
      teams.map((t) =>
        t.id === teamId ? { ...t, penaltyPoints: 0, penaltyReason: undefined } : t
      )
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-900">
              Tabele Ligowe, Ranking Siły ELO i Symulator Szans
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Oficjalna klasyfikacja punktowa z uwzględnieniem bilansu bramkowego oraz kar dyscyplinarnych.
          </p>
        </div>

        <div className="flex space-x-2 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setSelectedLeague(1)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedLeague === 1
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            I Liga (Dywizja A)
          </button>
          <button
            onClick={() => setSelectedLeague(2)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              selectedLeague === 2
                ? 'bg-white text-emerald-700 shadow-xs'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            II Liga (Dywizja B)
          </button>
        </div>
      </div>

      {canEdit && (
        <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-900 flex items-center">
              <Gavel className="w-4 h-4 mr-2 text-amber-600" />
              Panel Komisji Ligi (Organizator): Kary Punktowe i Walkowery
            </h3>
            <span className="text-[11px] text-amber-700 font-semibold">
              Widoczne wyłącznie dla Organizatora i Administratora
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <select
              value={penaltyTeamId}
              onChange={(e) => setPenaltyTeamId(Number(e.target.value))}
              className="bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs font-bold text-gray-800 outline-none"
            >
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.leagueName})
                </option>
              ))}
            </select>

            <select
              value={penaltyValue}
              onChange={(e) => setPenaltyValue(Number(e.target.value))}
              className="bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs font-bold text-gray-800 outline-none"
            >
              <option value={1}>Odejmij -1 pkt</option>
              <option value={2}>Odejmij -2 pkt</option>
              <option value={3}>Odejmij -3 pkt (Walkower)</option>
              <option value={5}>Odejmij -5 pkt (Kara dyscyplinarna)</option>
            </select>

            <input
              type="text"
              value={penaltyNote}
              onChange={(e) => setPenaltyNote(e.target.value)}
              placeholder="Powód kary regulaminowej..."
              className="bg-white border border-amber-300 rounded-lg px-3 py-2 text-xs text-gray-800 outline-none"
            />

            <button
              onClick={handleApplyPenalty}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg px-4 py-2 transition-colors cursor-pointer"
            >
              Nałóż karę punktową
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
            <h3 className="font-bold text-gray-800 text-sm">
              Tabela Punktowa – {selectedLeague === 1 ? 'I Liga Orlikowa' : 'II Liga Orlikowa'}
            </h3>
            <span className="text-xs text-gray-400">Kliknij klub, aby otworzyć profil</span>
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
                  const totalPts = team.w * 3 + team.d - (team.penaltyPoints || 0);
                  const isTop = idx === 0;
                  const isRelegation = idx === leagueTeams.length - 1 && leagueTeams.length >= 4;

                  return (
                    <tr
                      key={team.id}
                      className={`hover:bg-gray-50/80 transition-colors ${
                        isTop
                          ? 'bg-emerald-50/30'
                          : isRelegation
                          ? 'bg-red-50/30'
                          : ''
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
                          <Link
                            to={`/teams/${team.id}`}
                            className="font-bold text-gray-900 hover:text-emerald-600 hover:underline flex items-center"
                          >
                            <Shield className="w-3.5 h-3.5 mr-1.5 text-gray-400" />
                            {team.name}
                          </Link>
                          {(team.penaltyPoints || 0) > 0 && (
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
                                res === 'W'
                                  ? 'bg-emerald-500'
                                  : res === 'R'
                                  ? 'bg-gray-400'
                                  : 'bg-red-500'
                              }`}
                            >
                              {res}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-base text-gray-900">
                        {totalPts}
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

        <div className="space-y-6">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-5">
            <h3 className="font-bold text-gray-800 text-sm mb-3 flex items-center">
              <Calculator className="w-4 h-4 text-emerald-600 mr-2" />
              Symulator Szans Meczowych (ELO)
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Gospodarz</label>
                <select
                  value={teamAId}
                  onChange={(e) => setTeamAId(Number(e.target.value))}
                  className="w-full mt-1 text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (ELO: {t.elo})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] font-bold text-gray-400 uppercase">Gość</label>
                <select
                  value={teamBId}
                  onChange={(e) => setTeamBId(Number(e.target.value))}
                  className="w-full mt-1 text-xs font-bold bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 outline-none"
                >
                  {teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} (ELO: {t.elo})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2">
                <div className="flex justify-between text-xs font-bold mb-1">
                  <span className="text-emerald-600">{ winProbA }% ({teamA.shortName})</span>
                  <span className="text-gray-400">{ drawProb }% Remis</span>
                  <span className="text-blue-600">{ winProbB }% ({teamB.shortName})</span>
                </div>
                <div className="w-full h-3 rounded-full overflow-hidden flex bg-gray-100">
                  <div style={{ width: `${winProbA}%` }} className="bg-emerald-500" />
                  <div style={{ width: `${drawProb}%` }} className="bg-gray-300" />
                  <div style={{ width: `${winProbB}%` }} className="bg-blue-500" />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-xs uppercase tracking-wider flex items-center">
                <TrendingUp className="w-4 h-4 text-emerald-600 mr-1.5" />
                Globalny Ranking ELO (Wszystkie Ligi)
              </h3>
            </div>
            <div className="divide-y divide-gray-100">
              {globalEloTeams.map((team, i) => (
                <div key={team.id} className="px-5 py-2.5 flex items-center justify-between text-xs">
                  <Link to={`/teams/${team.id}`} className="font-bold text-gray-800 hover:text-emerald-600">
                    {i + 1}. {team.name}
                  </Link>
                  <span className="font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    {team.elo} ELO
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}