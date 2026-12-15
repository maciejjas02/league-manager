import { useState } from 'react';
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
  Check
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';

interface MatchItem {
  id: number;
  round: string;
  date: string;
  league: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  pitch: string;
  address: string;
  time: string;
  referee: string;
}

interface HistoricalMatchItem {
  id: number;
  round: string;
  date: string;
  league: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  pitch: string;
  referee: string;
  scorers: string[];
  mvp: string;
  hasNewsReport: boolean;
}

const INITIAL_UPCOMING: MatchItem[] = [
  {
    id: 1,
    round: '13. Kolejka',
    date: 'Sobota, 14.11.2026',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 1,
    homeTeam: 'FC Orły Warszawa',
    awayTeamId: 3,
    awayTeam: 'KS Tygrysy',
    pitch: 'Boisko nr 1 (Orlik Mokotów)',
    address: 'ul. Kazimierzowska 58',
    time: '18:00',
    referee: 'Piotr Sędziowski',
  },
  {
    id: 2,
    round: '13. Kolejka',
    date: 'Sobota, 14.11.2026',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 2,
    homeTeam: 'Sparta Wwa',
    awayTeamId: 4,
    awayTeam: 'Orły Sokoły',
    pitch: 'Boisko nr 1 (Orlik Mokotów)',
    address: 'ul. Kazimierzowska 58',
    time: '19:00',
    referee: 'Piotr Sędziowski',
  },
  {
    id: 3,
    round: '13. Kolejka',
    date: 'Sobota, 14.11.2026',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 5,
    homeTeam: 'Błyskawica',
    awayTeamId: 1,
    awayTeam: 'FC Orły Warszawa',
    pitch: 'Boisko nr 2 (Orlik Ursynów)',
    address: 'al. Komisji Edukacji Narodowej 20',
    time: '20:00',
    referee: 'Marek Gwizdek',
  },
  {
    id: 4,
    round: '13. Kolejka',
    date: 'Niedziela, 15.11.2026',
    league: 'II Liga Orlikowa (Dywizja B)',
    homeTeamId: 6,
    homeTeam: 'KS Orły Mokotów',
    awayTeamId: 7,
    awayTeam: 'Młode Wilki',
    pitch: 'Boisko nr 2 (Orlik Ursynów)',
    address: 'al. Komisji Edukacji Narodowej 20',
    time: '18:30',
    referee: 'Tomasz Sprawiedliwy',
  },
];

const INITIAL_HISTORY: HistoricalMatchItem[] = [
  {
    id: 101,
    round: '12. Kolejka',
    date: '06.11.2026, 20:00',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 1,
    homeTeam: 'FC Orły Warszawa',
    awayTeamId: 2,
    awayTeam: 'Sparta Wwa',
    homeScore: 4,
    awayScore: 2,
    pitch: 'Boisko nr 1 (Orlik Mokotów)',
    referee: 'Piotr Sędziowski',
    scorers: ["12' J. Kowalski", "19' A. Lewandowski", "28' P. Wiśniewski", "37' J. Kowalski", "44' A. Lewandowski", "49' J. Kowalski"],
    mvp: 'Jan Kowalski (FC Orły)',
    hasNewsReport: true,
  },
  {
    id: 102,
    round: '12. Kolejka',
    date: '06.11.2026, 19:00',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 3,
    homeTeam: 'KS Tygrysy',
    awayTeamId: 4,
    awayTeam: 'Orły Sokoły',
    homeScore: 3,
    awayScore: 3,
    pitch: 'Boisko nr 1 (Orlik Mokotów)',
    referee: 'Marek Gwizdek',
    scorers: ["8' M. Zieliński", "15' M. Zieliński", "24' K. Mazur", "35' B. Król", "42' T. Wójcik", "50' M. Zieliński"],
    mvp: 'Mateusz Zieliński (Orły Sokoły)',
    hasNewsReport: true,
  },
  {
    id: 103,
    round: '12. Kolejka',
    date: '05.11.2026, 20:30',
    league: 'II Liga Orlikowa (Dywizja B)',
    homeTeamId: 6,
    homeTeam: 'KS Orły Mokotów',
    awayTeamId: 7,
    awayTeam: 'Młode Wilki',
    homeScore: 2,
    awayScore: 3,
    pitch: 'Boisko nr 2 (Orlik Ursynów)',
    referee: 'Tomasz Sprawiedliwy',
    scorers: ["10' D. Szymański", "22' J. Kamiński", "30' J. Kamiński", "41' D. Szymański", "47' F. Dąbrowski"],
    mvp: 'Dawid Szymański (KS Orły Mokotów)',
    hasNewsReport: true,
  },
  {
    id: 104,
    round: '11. Kolejka',
    date: '30.10.2026, 19:30',
    league: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 5,
    homeTeam: 'Błyskawica',
    awayTeamId: 3,
    awayTeam: 'KS Tygrysy',
    homeScore: 1,
    awayScore: 4,
    pitch: 'Boisko nr 3 (Arena Praga)',
    referee: 'Piotr Sędziowski',
    scorers: ["14' K. Bąk", "20' B. Król", "29' B. Król", "38' K. Mazur", "48' T. Wójcik"],
    mvp: 'Bartosz Król (KS Tygrysy)',
    hasNewsReport: false,
  },
];

const PITCHES = [
  { name: 'Boisko nr 1 (Orlik Mokotów)', address: 'ul. Kazimierzowska 58' },
  { name: 'Boisko nr 2 (Orlik Ursynów)', address: 'al. Komisji Edukacji Narodowej 20' },
  { name: 'Boisko nr 3 (Arena Praga)', address: 'ul. Targowa 15' },
];

export function ScheduleView() {
  const { currentRole, canEdit, isPublicUser } = useUserRole();
  const [activeTab, setActiveTab] = useState<'upcoming' | 'history'>('upcoming');
  const [matches, setMatches] = useState<MatchItem[]>(INITIAL_UPCOMING);
  const [historyMatches, setHistoryMatches] = useState<HistoricalMatchItem[]>(INITIAL_HISTORY);
  const [selectedLeague, setSelectedLeague] = useState<string>('ALL');
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [editingHistoryId, setEditingHistoryId] = useState<number | null>(null);

  const canManageProtocols = canEdit || currentRole === 'referee';

  const timeToMinutes = (timeStr: string) => {
    const [hours, minutes] = timeStr.split(':').map(Number);
    return hours * 60 + minutes;
  };

  const collisions: string[] = [];
  for (let i = 0; i < matches.length; i++) {
    for (let j = i + 1; j < matches.length; j++) {
      const m1 = matches[i];
      const m2 = matches[j];
      if (m1.date === m2.date && m1.pitch === m2.pitch) {
        const diff = Math.abs(timeToMinutes(m1.time) - timeToMinutes(m2.time));
        if (diff < 60) {
          collisions.push(
            `Kolizja na "${m1.pitch}" (${m1.date}): mecz ${m1.homeTeam} vs ${m1.awayTeam} (${m1.time}) nakłada się z meczem ${m2.homeTeam} vs ${m2.awayTeam} (${m2.time}). Wymagany odstęp min. 60 minut.`
          );
        }
      }
    }
  }

  const handleTimeChange = (id: number, newTime: string) => {
    setMatches(matches.map((m) => (m.id === id ? { ...m, time: newTime } : m)));
  };

  const handlePitchChange = (id: number, newPitchName: string) => {
    const foundPitch = PITCHES.find((p) => p.name === newPitchName);
    setMatches(
      matches.map((m) =>
        m.id === id
          ? { ...m, pitch: newPitchName, address: foundPitch?.address || m.address }
          : m
      )
    );
  };

  const handleScoreChange = (id: number, field: 'homeScore' | 'awayScore', value: number) => {
    setHistoryMatches(
      historyMatches.map((m) =>
        m.id === id ? { ...m, [field]: Math.max(0, value) } : m
      )
    );
  };

  const handleRunSolver = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setMatches([
        { ...matches[0], time: '18:00', pitch: PITCHES[0].name, address: PITCHES[0].address },
        { ...matches[1], time: '19:15', pitch: PITCHES[0].name, address: PITCHES[0].address },
        { ...matches[2], time: '20:30', pitch: PITCHES[1].name, address: PITCHES[1].address },
        { ...matches[3], time: '18:30', pitch: PITCHES[2].name, address: PITCHES[2].address },
      ]);
      setIsGenerating(false);
    }, 600);
  };

  const filteredUpcoming = matches.filter((m) => {
    const leagueMatch = selectedLeague === 'ALL' || m.league === selectedLeague;
    const teamMatch =
      !teamFilter.trim() ||
      m.homeTeam.toLowerCase().includes(teamFilter.toLowerCase()) ||
      m.awayTeam.toLowerCase().includes(teamFilter.toLowerCase());
    return leagueMatch && teamMatch;
  });

  const filteredHistory = historyMatches.filter((m) => {
    const leagueMatch = selectedLeague === 'ALL' || m.league === selectedLeague;
    const teamMatch =
      !teamFilter.trim() ||
      m.homeTeam.toLowerCase().includes(teamFilter.toLowerCase()) ||
      m.awayTeam.toLowerCase().includes(teamFilter.toLowerCase());
    return leagueMatch && teamMatch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-900">
              {canEdit
                ? 'Zarządzanie Terminarzem (CSP) i Archiwum Wyników'
                : 'Centrum Meczowe – Terminarz i Wyniki Historyczne'}
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {canEdit
              ? 'Optymalizuj harmonogram gier przy użyciu Google OR-Tools lub koryguj protokoły z rozegranych kolejek.'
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

      <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-gray-400" />
          <span className="text-xs font-semibold text-gray-500">Liga:</span>
          <select
            value={selectedLeague}
            onChange={(e) => setSelectedLeague(e.target.value)}
            className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none cursor-pointer"
          >
            <option value="ALL">Wszystkie ligi</option>
            <option value="I Liga Orlikowa (Dywizja A)">I Liga Orlikowa (Dywizja A)</option>
            <option value="II Liga Orlikowa (Dywizja B)">II Liga Orlikowa (Dywizja B)</option>
          </select>
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <input
            type="text"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            placeholder="Filtruj po nazwie drużyny..."
            className="w-full sm:w-64 text-xs bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none focus:ring-2 focus:ring-emerald-500"
          />

          {canEdit && activeTab === 'upcoming' && (
            <button
              onClick={handleRunSolver}
              disabled={isGenerating}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center shadow-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 mr-1.5" />
              {isGenerating ? 'Optymalizacja...' : 'Uruchom Solver CSP'}
            </button>
          )}
        </div>
      </div>

      {activeTab === 'upcoming' ? (
        <>
          {canEdit && (
            <div
              className={`p-4 rounded-xl border flex items-start space-x-3 ${
                collisions.length > 0
                  ? 'bg-red-50 border-red-200 text-red-900'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-900'
              }`}
            >
              {collisions.length > 0 ? (
                <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
              )}
              <div className="text-xs space-y-1">
                <p className="font-bold">
                  {collisions.length > 0
                    ? `Wykryto konflikty w terminarzu (${collisions.length})!`
                    : 'Harmonogram spełnia wszystkie więzy twarde (brak nakładania się meczów na boiskach).'}
                </p>
                {collisions.map((col, idx) => (
                  <p key={idx} className="text-red-700">
                    • {col}
                  </p>
                ))}
              </div>
            </div>
          )}

          {!canEdit ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredUpcoming.map((match) => {
                const isAssignedReferee =
                  currentRole === 'referee' && match.referee === 'Piotr Sędziowski';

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
                        {match.round} • {match.league}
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
                          {match.time}
                        </span>
                        <span className="text-[11px] text-gray-400 font-semibold mt-1">
                          {match.date}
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
                        <span>
                          <strong>{match.pitch}</strong> ({match.address})
                        </span>
                      </div>
                      {!isPublicUser && (
                        <span className="text-gray-500">
                          Sędzia: <strong>{match.referee}</strong>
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
                  Edytor Harmonogramu Organizatora (Human-in-the-loop)
                </span>
                <span className="text-xs text-gray-500">
                  Zmień godzinę lub boisko, aby przetestować detektor kolizji
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Data i Kolejka</th>
                      <th className="px-5 py-3 font-semibold">Mecz</th>
                      <th className="px-5 py-3 font-semibold">Godzina (Edycja)</th>
                      <th className="px-5 py-3 font-semibold">Boisko (Edycja)</th>
                      <th className="px-5 py-3 font-semibold">Sędzia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {filteredUpcoming.map((match) => (
                      <tr key={match.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-4 text-xs">
                          <p className="font-bold text-gray-900">{match.date}</p>
                          <p className="text-gray-500">{match.league}</p>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center space-x-2 font-bold text-gray-900">
                            <Link to={`/teams/${match.homeTeamId}`} className="hover:text-emerald-600">
                              {match.homeTeam}
                            </Link>
                            <span className="text-gray-400 font-normal">vs</span>
                            <Link to={`/teams/${match.awayTeamId}`} className="hover:text-emerald-600">
                              {match.awayTeam}
                            </Link>
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex items-center space-x-1.5">
                            <Clock className="w-4 h-4 text-emerald-600" />
                            <input
                              type="time"
                              value={match.time}
                              onChange={(e) => handleTimeChange(match.id, e.target.value)}
                              className="border border-gray-300 rounded-lg px-2.5 py-1 text-xs font-bold text-gray-800 focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                          </div>
                        </td>
                        <td className="px-5 py-4">
                          <select
                            value={match.pitch}
                            onChange={(e) => handlePitchChange(match.id, e.target.value)}
                            className="border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-gray-800 focus:ring-2 focus:ring-emerald-500 outline-none"
                          >
                            {PITCHES.map((p) => (
                              <option key={p.name} value={p.name}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-gray-700">
                          {match.referee}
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
          {filteredHistory.map((item) => {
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
                    <span>{item.league}</span>
                    <span>• {item.date}</span>
                  </div>

                  <div className="flex items-center space-x-2">
                    {item.hasNewsReport && (
                      <Link
                        to="/news"
                        className="text-xs font-bold text-emerald-600 hover:text-emerald-700 bg-emerald-50 px-3 py-1 rounded-lg flex items-center"
                      >
                        <FileText className="w-3.5 h-3.5 mr-1" /> Czytaj relację z meczu
                      </Link>
                    )}

                    {canManageProtocols && (
                      !isEditingThis ? (
                        <button
                          onClick={() => setEditingHistoryId(item.id)}
                          className="text-xs font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 px-3 py-1 rounded-lg flex items-center cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" /> Koryguj wynik
                        </button>
                      ) : (
                        <button
                          onClick={() => setEditingHistoryId(null)}
                          className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1 rounded-lg flex items-center cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" /> Zapisz protokół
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
                        {item.homeScore} : {item.awayScore}
                      </span>
                    ) : (
                      <div className="flex items-center space-x-2">
                        <input
                          type="number"
                          value={item.homeScore}
                          onChange={(e) => handleScoreChange(item.id, 'homeScore', Number(e.target.value))}
                          className="w-14 text-center font-black text-lg border border-amber-400 rounded-lg py-1"
                        />
                        <span className="font-bold">:</span>
                        <input
                          type="number"
                          value={item.awayScore}
                          onChange={(e) => handleScoreChange(item.id, 'awayScore', Number(e.target.value))}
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
                    {item.scorers.map((s, idx) => (
                      <span key={idx} className="bg-gray-100 px-2 py-0.5 rounded text-[11px] font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center text-amber-700 font-semibold whitespace-nowrap">
                    <Trophy className="w-3.5 h-3.5 mr-1 text-amber-500" />
                    MVP: {item.mvp}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}