import { useState, useEffect, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Clock,
  MapPin,
  Shield,
  Star,
  Flag,
  Sparkles,
  FileText,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

interface MatchSquadPlayer {
  id: number;
  firstName: string;
  lastName: string;
  jerseyNumber: number;
  position: string;
  isSuspended: boolean;
  lineupRole: 'starter' | 'bench' | 'unlisted';
  isCaptain: boolean;
  isLineupApproved: boolean;
}

interface RefereeTeamBlock {
  id: number;
  name: string;
  shortName: string;
  hasApprovedLineup: boolean;
  squad: MatchSquadPlayer[];
}

interface RefereeMatchItem {
  id: number;
  matchday: number;
  leagueName: string;
  matchDate: string;
  timeSlot: string;
  pitchName: string;
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  refereeName: string;
  homeTeam: RefereeTeamBlock | null;
  awayTeam: RefereeTeamBlock | null;
}

interface LiveEvent {
  localId: string;
  minute: number;
  type: 'goal' | 'yellow_card' | 'red_card';
  isSecondYellowRed?: boolean;
  teamId: number;
  teamShort: string;
  playerId: number;
  playerLabel: string;
  assistPlayerId: number | null;
  assistLabel: string | null;
  note: string;
}

interface FinishSummary {
  reportId: number;
  eloChanges: {
    homeDelta: number;
    awayDelta: number;
    homeNewElo: number;
    awayNewElo: number;
  };
  anomaliesDetected: number;
  autoSuspended: string[];
}

export function RefereeLiveView() {
  const { token, currentRole } = useAuth();
  const [matches, setMatches] = useState<RefereeMatchItem[]>([]);
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const [events, setEvents] = useState<LiveEvent[]>([]);
  const [eventTeamSide, setEventTeamSide] = useState<'home' | 'away'>('home');
  const [eventType, setEventType] = useState<'goal' | 'yellow_card' | 'red_card'>('goal');
  const [eventPlayerId, setEventPlayerId] = useState<number>(0);
  const [eventAssistId, setEventAssistId] = useState<number>(0);
  const [eventMinute, setEventMinute] = useState<number>(1);
  const [eventNote, setEventNote] = useState<string>('');

  const [mvpPlayerId, setMvpPlayerId] = useState<number>(0);
  const [refereeNotes, setRefereeNotes] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cardAlert, setCardAlert] = useState<string | null>(null);
  const [finishSummary, setFinishSummary] = useState<FinishSummary | null>(null);

  const fetchMatches = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/referee/matches`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: RefereeMatchItem[] = data.matches || [];
      setMatches(list);
      const firstScheduled = list.find((m) => m.status === 'Zaplanowany') || list[0];
      setSelectedMatchId((prev) =>
        prev && list.some((m) => m.id === prev) ? prev : firstScheduled?.id ?? null
      );
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchMatches();
  }, [fetchMatches]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        setEventMinute(Math.max(1, Math.min(50, Math.floor(next / 60) + 1)));
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [isRunning]);

  const { yellowCountByPlayer, expelledPlayerIds } = useMemo(() => {
    const yellows: Record<number, number> = {};
    const expelled = new Set<number>();

    for (const ev of events) {
      if (ev.type === 'yellow_card') {
        yellows[ev.playerId] = (yellows[ev.playerId] || 0) + 1;
        if (yellows[ev.playerId] >= 2) {
          expelled.add(ev.playerId);
        }
      } else if (ev.type === 'red_card') {
        expelled.add(ev.playerId);
      }
    }
    return { yellowCountByPlayer: yellows, expelledPlayerIds: expelled };
  }, [events]);

  const activeMatch = matches.find((m) => m.id === selectedMatchId) || null;
  const activeSideTeam =
    eventTeamSide === 'home' ? activeMatch?.homeTeam : activeMatch?.awayTeam;
  const eligibleSidePlayers = useMemo(
    () => (activeSideTeam?.squad || []).filter((p) => !p.isSuspended),
    [activeSideTeam]
  );
  const availableSidePlayers = useMemo(
    () => eligibleSidePlayers.filter((p) => !expelledPlayerIds.has(p.id)),
    [eligibleSidePlayers, expelledPlayerIds]
  );

  useEffect(() => {
    if (!availableSidePlayers.some((p) => p.id === eventPlayerId)) {
      setEventPlayerId(availableSidePlayers[0]?.id ?? 0);
    }
    if (eventAssistId && !availableSidePlayers.some((p) => p.id === eventAssistId)) {
      setEventAssistId(0);
    }
  }, [availableSidePlayers, eventPlayerId, eventAssistId]);

  const allEligiblePlayers = [
    ...(activeMatch?.homeTeam?.squad || [])
      .filter((p) => !p.isSuspended)
      .map((p) => ({ ...p, teamShort: activeMatch?.homeTeam?.shortName || '' })),
    ...(activeMatch?.awayTeam?.squad || [])
      .filter((p) => !p.isSuspended)
      .map((p) => ({ ...p, teamShort: activeMatch?.awayTeam?.shortName || '' })),
  ];

  const homeScore = events.filter(
    (e) => e.type === 'goal' && e.teamId === activeMatch?.homeTeam?.id
  ).length;
  const awayScore = events.filter(
    (e) => e.type === 'goal' && e.teamId === activeMatch?.awayTeam?.id
  ).length;

  const formatClock = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleAddEvent = () => {
    setError(null);
    setCardAlert(null);
    if (!activeSideTeam || !eventPlayerId) return;

    if (expelledPlayerIds.has(eventPlayerId)) {
      setError('Ten zawodnik został już wykluczony czerwoną kartką i nie może brać udziału w dalszej grze.');
      return;
    }

    const player = eligibleSidePlayers.find((p) => p.id === eventPlayerId);
    if (!player) return;

    const currentYellows = yellowCountByPlayer[player.id] || 0;
    const isSecondYellowRed = eventType === 'yellow_card' && currentYellows === 1;

    const assistPlayer =
      eventType === 'goal' &&
      eventAssistId &&
      eventAssistId !== eventPlayerId &&
      !expelledPlayerIds.has(eventAssistId)
        ? eligibleSidePlayers.find((p) => p.id === eventAssistId)
        : null;

    const newEvent: LiveEvent = {
      localId: `${Date.now()}-${Math.random()}`,
      minute: Math.max(1, Math.min(55, Number(eventMinute) || 1)),
      type: eventType,
      isSecondYellowRed,
      teamId: activeSideTeam.id,
      teamShort: activeSideTeam.shortName,
      playerId: player.id,
      playerLabel: `#${player.jerseyNumber} ${player.firstName} ${player.lastName}`,
      assistPlayerId: assistPlayer ? assistPlayer.id : null,
      assistLabel: assistPlayer ? `${assistPlayer.firstName[0]}. ${assistPlayer.lastName}` : null,
      note: eventNote.trim(),
    };

    setEvents((prev) => [newEvent, ...prev]);
    setEventAssistId(0);
    setEventNote('');

    if (isSecondYellowRed) {
      setCardAlert(
        `Druga żółta kartka dla ${player.firstName} ${player.lastName} = automatyczna CZERWONA KARTKA! Zawodnik został wykluczony z dalszej gry.`
      );
    } else if (eventType === 'red_card') {
      setCardAlert(
        `Bezpośrednia czerwona kartka dla ${player.firstName} ${player.lastName}. Zawodnik został wykluczony z dalszej gry.`
      );
    }
  };

  const handleRemoveEvent = (localId: string) => {
    setEvents((prev) => prev.filter((e) => e.localId !== localId));
    setCardAlert(null);
  };

  const handleFinishMatch = async () => {
    if (!token || !activeMatch) return;
    setError(null);
    setIsSubmitting(true);
    try {
      const chronologicalEvents = [...events].reverse();
      const res = await fetch(`${API_URL}/api/referee/matches/${activeMatch.id}/finish`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          home_score: homeScore,
          away_score: awayScore,
          events: chronologicalEvents.map((e) => ({
            minute: e.minute,
            type: e.type,
            team_id: e.teamId,
            player_id: e.playerId,
            assist_player_id: e.assistPlayerId,
            note: e.note || null,
          })),
          mvp_player_id: mvpPlayerId || null,
          referee_notes: refereeNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Nie udało się zapisać protokołu meczu.');
      }
      setIsRunning(false);
      setFinishSummary(data);
      fetchMatches();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Błąd połączenia z serwerem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (currentRole !== 'referee' && currentRole !== 'organizer' && currentRole !== 'admin') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Moduł tylko dla Sędziów</h2>
        <p className="text-xs text-gray-500 mt-1">
          Zaloguj się jako Sędzia (np. sedzia@liga.pl), aby prowadzić protokół meczu na żywo.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie przypisanych meczów...
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <Flag className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg sm:text-xl font-bold text-gray-900">
              Tryb Meczu Live - Protokół Mobilny Sędziego
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-0.5">
            Rejestruj gole, kartki (2 żółte = czerwona) i opisy akcji. Zakończenie meczu automatycznie aktualizuje tabelę, ELO, anomalie i relację.
          </p>
        </div>

        <select
          value={selectedMatchId ?? ''}
          onChange={(e) => {
            setSelectedMatchId(Number(e.target.value));
            setEvents([]);
            setFinishSummary(null);
            setError(null);
            setCardAlert(null);
            setElapsedSeconds(0);
            setIsRunning(false);
          }}
          className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 outline-none cursor-pointer"
        >
          {matches.map((m) => (
            <option key={m.id} value={m.id}>
              [{m.status}] Kol. {m.matchday}: {m.homeTeam?.shortName} vs {m.awayTeam?.shortName}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {cardAlert && (
        <div className="bg-red-600 text-white px-4 py-3 rounded-xl text-xs font-bold flex items-center justify-between shadow-xs">
          <div className="flex items-center space-x-2">
            <Ban className="w-4 h-4 flex-shrink-0" />
            <span>{cardAlert}</span>
          </div>
          <button
            onClick={() => setCardAlert(null)}
            className="text-white/80 hover:text-white underline ml-3 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {finishSummary && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center space-x-2 text-emerald-900 font-extrabold text-sm">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
            <span>Mecz zakończony! Automatyka League Manager przetworzyła protokół:</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="bg-white p-3 rounded-xl border border-emerald-100">
              <p className="text-[10px] font-bold uppercase text-gray-400">Nowy Ranking ELO</p>
              <p className="font-bold text-gray-900 mt-1">
                Gospodarz: {finishSummary.eloChanges.homeNewElo} ({finishSummary.eloChanges.homeDelta >= 0 ? '+' : ''}
                {finishSummary.eloChanges.homeDelta})
              </p>
              <p className="font-bold text-gray-900">
                Gość: {finishSummary.eloChanges.awayNewElo} ({finishSummary.eloChanges.awayDelta >= 0 ? '+' : ''}
                {finishSummary.eloChanges.awayDelta})
              </p>
            </div>
            <div className="bg-white p-3 rounded-xl border border-emerald-100">
              <p className="text-[10px] font-bold uppercase text-gray-400">Isolation Forest (ML)</p>
              <p className="font-bold text-gray-900 mt-1">
                Wykryte anomalie: <span className="text-red-600">{finishSummary.anomaliesDetected}</span>
              </p>
              <p className="text-gray-500 mt-0.5">
                {finishSummary.autoSuspended.length > 0
                  ? `Zawieszeni za cz.k.: ${finishSummary.autoSuspended.join(', ')}`
                  : 'Brak automatycznych zawieszeń'}
              </p>
            </div>
            <div className="bg-white p-3 rounded-xl border border-emerald-100 flex flex-col justify-between">
              <p className="text-[10px] font-bold uppercase text-gray-400">Relacja pomeczowa</p>
              <Link
                to="/news"
                className="mt-2 inline-flex items-center justify-center bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 py-1.5 rounded-lg text-xs"
              >
                <FileText className="w-3.5 h-3.5 mr-1.5" /> Zobacz wygenerowaną relację
              </Link>
            </div>
          </div>
        </div>
      )}

      {!activeMatch ? (
        <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
          Brak meczów przypisanych do Twojego konta sędziowskiego.
        </div>
      ) : (
        <>
          <div className="bg-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
              <span className="font-bold bg-white/10 px-2.5 py-1 rounded-full">
                {activeMatch.leagueName} • {activeMatch.matchday}. Kolejka
              </span>
              <span className="flex items-center">
                <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                {activeMatch.pitchName} • {activeMatch.matchDate} {activeMatch.timeSlot}
              </span>
            </div>

            <div className="grid grid-cols-3 items-center text-center py-2">
              <div>
                <p className="text-sm sm:text-lg font-extrabold">{activeMatch.homeTeam?.name}</p>
                <span
                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 ${
                    activeMatch.homeTeam?.hasApprovedLineup
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {activeMatch.homeTeam?.hasApprovedLineup
                    ? 'Skład zatwierdzony przez klub'
                    : 'Pełna kadra klubu'}
                </span>
              </div>

              <div className="space-y-1">
                <p className="text-3xl sm:text-5xl font-black text-emerald-400 tracking-wider">
                  {activeMatch.status === 'Zakończony'
                    ? `${activeMatch.homeScore ?? 0} : ${activeMatch.awayScore ?? 0}`
                    : `${homeScore} : ${awayScore}`}
                </p>
                <div className="inline-flex items-center space-x-1.5 bg-white/10 px-3 py-1 rounded-full text-xs font-mono font-bold">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{formatClock(elapsedSeconds)} / 50:00</span>
                </div>
              </div>

              <div>
                <p className="text-sm sm:text-lg font-extrabold">{activeMatch.awayTeam?.name}</p>
                <span
                  className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full mt-1 ${
                    activeMatch.awayTeam?.hasApprovedLineup
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'bg-slate-700 text-slate-300'
                  }`}
                >
                  {activeMatch.awayTeam?.hasApprovedLineup
                    ? 'Skład zatwierdzony przez klub'
                    : 'Pełna kadra klubu'}
                </span>
              </div>
            </div>

            {activeMatch.status !== 'Zakończony' && (
              <div className="flex items-center justify-center space-x-2 pt-2 border-t border-white/10">
                <button
                  onClick={() => setIsRunning(!isRunning)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center cursor-pointer transition-colors ${
                    isRunning
                      ? 'bg-amber-500 hover:bg-amber-600 text-white'
                      : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  }`}
                >
                  {isRunning ? (
                    <>
                      <Pause className="w-4 h-4 mr-1.5" /> Pauza zegara
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-1.5" /> Start meczu (50')
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setIsRunning(false);
                    setElapsedSeconds(0);
                    setEventMinute(1);
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 mr-1" /> Reset
                </button>
              </div>
            )}
          </div>

          {activeMatch.status === 'Zakończony' ? (
            <div className="bg-white rounded-xl border border-gray-100 p-6 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
              <p className="font-bold text-gray-900">To spotkanie jest już zakończone i rozliczone.</p>
              <p className="text-xs text-gray-500">
                Wybierz z listy u góry inny zaplanowany mecz lub przejdź do zakładki Relacje z Meczów.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="bg-white rounded-xl border border-gray-100 shadow-xs p-5 space-y-4">
                <h3 className="font-bold text-gray-900 text-sm flex items-center">
                  <Plus className="w-4 h-4 text-emerald-600 mr-1.5" />
                  Dodaj zdarzenie meczowe
                </h3>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setEventTeamSide('home')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      eventTeamSide === 'home'
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 inline mr-1" />
                    {activeMatch.homeTeam?.shortName}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventTeamSide('away')}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      eventTeamSide === 'away'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-gray-50 text-gray-700 border-gray-200'
                    }`}
                  >
                    <Shield className="w-3.5 h-3.5 inline mr-1" />
                    {activeMatch.awayTeam?.shortName}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEventType('goal')}
                    className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      eventType === 'goal'
                        ? 'bg-emerald-50 border-emerald-500 text-emerald-800'
                        : 'bg-white border-gray-200 text-gray-600'
                    }`}
                  >
                    ⚽ Gol
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('yellow_card')}
                    className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      eventType === 'yellow_card'
                        ? 'bg-amber-50 border-amber-500 text-amber-900'
                        : 'bg-white border-gray-200 text-gray-600'
                    }`}
                  >
                    🟨 Żółta
                  </button>
                  <button
                    type="button"
                    onClick={() => setEventType('red_card')}
                    className={`py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${
                      eventType === 'red_card'
                        ? 'bg-red-50 border-red-500 text-red-800'
                        : 'bg-white border-gray-200 text-gray-600'
                    }`}
                  >
                    🟥 Czerwona
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Zawodnik
                    </label>
                    <select
                      value={eventPlayerId}
                      onChange={(e) => setEventPlayerId(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-900 outline-none"
                    >
                      {eligibleSidePlayers.map((p) => {
                        const isExpelled = expelledPlayerIds.has(p.id);
                        const yellows = yellowCountByPlayer[p.id] || 0;
                        return (
                          <option key={p.id} value={p.id} disabled={isExpelled}>
                            #{p.jerseyNumber} {p.firstName} {p.lastName}
                            {p.lineupRole === 'starter' ? ' [I skład]' : p.lineupRole === 'bench' ? ' [Ławka]' : ''}
                            {p.isCaptain ? ' (C)' : ''}
                            {isExpelled ? ' [WYKLUCZONY 🟥]' : yellows === 1 ? ' [🟨 1 ŻK]' : ''}
                          </option>
                        );
                      })}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Minuta
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={55}
                      value={eventMinute}
                      onChange={(e) => setEventMinute(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-extrabold text-center outline-none"
                    />
                  </div>
                </div>

                {eventType === 'goal' && (
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Asysta (opcjonalnie)
                    </label>
                    <select
                      value={eventAssistId}
                      onChange={(e) => setEventAssistId(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800 outline-none"
                    >
                      <option value={0}>Brak asysty</option>
                      {availableSidePlayers
                        .filter((p) => p.id !== eventPlayerId)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            #{p.jerseyNumber} {p.firstName} {p.lastName}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                    Szczegóły zdarzenia do relacji AI (opcjonalnie)
                  </label>
                  <input
                    type="text"
                    value={eventNote}
                    onChange={(e) => setEventNote(e.target.value)}
                    placeholder={
                      eventType === 'goal'
                        ? 'np. lewą nogą z woleja po dośrodkowaniu z rożnego'
                        : 'np. ostry faul taktyczny / dyskusje z arbitrem'
                    }
                    className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <button
                  type="button"
                  disabled={!eventPlayerId || expelledPlayerIds.has(eventPlayerId)}
                  onClick={handleAddEvent}
                  className="w-full bg-slate-900 hover:bg-slate-800 disabled:bg-gray-300 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center cursor-pointer transition-colors"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  {eventType === 'yellow_card' && (yellowCountByPlayer[eventPlayerId] || 0) === 1
                    ? 'Wpisz 2. żółtą kartkę (= Czerwona)'
                    : 'Wpisz zdarzenie do protokołu'}
                </button>
              </div>

              <div className="bg-white rounded-xl border border-gray-100 shadow-xs p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <h3 className="font-bold text-gray-900 text-sm flex items-center justify-between">
                    <span>Oś czasu zdarzeń ({events.length})</span>
                    <span className="text-[11px] text-gray-400 font-normal">
                      2 żółte = 1 czerwona (wykluczenie)
                    </span>
                  </h3>

                  {events.length === 0 ? (
                    <p className="text-xs text-gray-400 bg-gray-50 p-4 rounded-xl text-center">
                      Brak wpisanych zdarzeń. Dodaj bramki lub kartki po lewej stronie.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {events.map((ev) => (
                        <div
                          key={ev.localId}
                          className={`flex items-center justify-between border px-3 py-2 rounded-xl text-xs ${
                            ev.type === 'red_card' || ev.isSecondYellowRed
                              ? 'bg-red-50/70 border-red-200'
                              : 'bg-gray-50 border-gray-100'
                          }`}
                        >
                          <div className="flex items-center space-x-2">
                            <span className="font-mono font-extrabold text-slate-600">{ev.minute}'</span>
                            <span>
                              {ev.type === 'goal'
                                ? '⚽'
                                : ev.isSecondYellowRed
                                ? '🟨🟥'
                                : ev.type === 'yellow_card'
                                ? '🟨'
                                : '🟥'}
                            </span>
                            <div>
                              <p className="font-bold text-gray-900">
                                {ev.playerLabel}{' '}
                                <span className="text-gray-400 font-normal">({ev.teamShort})</span>
                              </p>
                              {ev.isSecondYellowRed && (
                                <p className="text-[10px] font-bold text-red-600">
                                  2. żółta kartka = Czerwona (wykluczenie)
                                </p>
                              )}
                              {ev.assistLabel && (
                                <p className="text-[10px] text-emerald-700">Asysta: {ev.assistLabel}</p>
                              )}
                              {ev.note && (
                                <p className="text-[10px] text-gray-500 italic">{ev.note}</p>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={() => handleRemoveEvent(ev.localId)}
                            className="text-gray-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-3 pt-3 border-t border-gray-100">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1 flex items-center">
                      <Star className="w-3.5 h-3.5 text-amber-500 mr-1" />
                      Zawodnik Meczu (MVP)
                    </label>
                    <select
                      value={mvpPlayerId}
                      onChange={(e) => setMvpPlayerId(Number(e.target.value))}
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs font-bold text-gray-800 outline-none"
                    >
                      <option value={0}>Wybierz MVP spotkania...</option>
                      {allEligiblePlayers.map((p) => (
                        <option key={p.id} value={p.id}>
                          #{p.jerseyNumber} {p.firstName} {p.lastName} ({p.teamShort})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 uppercase mb-1">
                      Ogólna notatka sędziego (wejście dla generatora relacji)
                    </label>
                    <textarea
                      rows={2}
                      value={refereeNotes}
                      onChange={(e) => setRefereeNotes(e.target.value)}
                      placeholder="np. Bardzo szybki mecz, świetne parady bramkarza w końcówce..."
                      className="w-full bg-gray-50 border border-gray-300 rounded-xl p-2.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleFinishMatch}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-extrabold text-xs py-3 rounded-xl flex items-center justify-center cursor-pointer transition-colors shadow-xs"
                  >
                    <Sparkles className="w-4 h-4 mr-1.5" />
                    {isSubmitting
                      ? 'Przeliczanie ELO, ML i generowanie relacji...'
                      : `Zakończ mecz (${homeScore}:${awayScore}) i wyślij protokół`}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-gray-100 p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
            <span className="flex items-center">
              <Trophy className="w-4 h-4 text-emerald-600 mr-1.5" />
              Zawodnicy zawieszeni oraz wykluczeni czerwoną kartką są automatycznie blokowani.
            </span>
            <span className="flex items-center text-red-600 font-semibold">
              <Ban className="w-3.5 h-3.5 mr-1" />
              2 żółte kartki automatycznie kończą występ czerwoną kartką i pauzą w kolejnym meczu.
            </span>
          </div>
        </>
      )}
    </div>
  );
}