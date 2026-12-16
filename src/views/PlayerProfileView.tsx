import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  User, 
  Shield, 
  Ruler, 
  Weight, 
  Calendar, 
  Footprints, 
  Trophy, 
  Clock, 
  Activity, 
  Watch, 
  Play, 
  Square, 
  RotateCcw,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Star,
  Lock,
  Ban
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

interface PlayerData {
  id: number;
  firstName: string;
  lastName: string;
  nickname: string | null;
  teamId: number;
  teamName: string;
  position: string;
  jerseyNumber: number;
  birthYear: number;
  heightCm: number;
  weightKg: number | null;
  preferredFoot: string;
  isSuspended: boolean;
  suspensionReason: string | null;
  isSuspectedAnomaly: boolean;
  stats: {
    matches: number;
    minutes: number;
    goals: number;
    assists: number;
    yellowCards: number;
    redCards: number;
    mvpCount: number;
    avgRating: number;
  };
  allPlayers: { id: number; label: string }[];
}

export function PlayerProfileView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canEdit } = useUserRole();
  const { token } = useAuth();
  const playerId = Number(id) || 1;

  const [player, setPlayer] = useState<PlayerData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const [stepsCount, setStepsCount] = useState(0);
  const [distanceMeters, setDistanceMeters] = useState(0);
  const [heartRate, setHeartRate] = useState(82);

  const fetchPlayer = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_URL}/api/players/${playerId}`, { headers });
      if (!res.ok) {
        setPlayer(null);
        return;
      }
      const data: PlayerData = await res.json();
      setPlayer(data);
    } finally {
      setIsLoading(false);
    }
  }, [playerId, token]);

  useEffect(() => {
    fetchPlayer();
  }, [fetchPlayer]);

  useEffect(() => {
    if (!isLiveTracking) return;
    const interval = setInterval(() => {
      setStepsCount((prev) => prev + 1);
      setDistanceMeters((prev) => Number((prev + 0.78).toFixed(2)));
      setHeartRate(Math.floor(132 + Math.random() * 18));
    }, 900);
    return () => clearInterval(interval);
  }, [isLiveTracking]);

  const handleUpdateSuspension = async (isSuspended: boolean, reason?: string) => {
    if (!token || !player) return;
    const res = await fetch(`${API_URL}/api/players/${player.id}/suspension`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        is_suspended: isSuspended,
        suspension_reason: reason || null,
      }),
    });
    if (res.ok) {
      fetchPlayer();
    }
  };

  const handleManualStep = () => {
    setStepsCount((prev) => prev + 1);
    setDistanceMeters((prev) => Number((prev + 0.78).toFixed(2)));
    setHeartRate(Math.floor(135 + Math.random() * 15));
  };

  const resetTracker = () => {
    setIsLiveTracking(false);
    setStepsCount(0);
    setDistanceMeters(0);
    setHeartRate(82);
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie profilu zawodnika...
      </div>
    );
  }

  if (!player) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Nie znaleziono zawodnika.
      </div>
    );
  }

  const age = 2026 - player.birthYear;
  const bmi =
    player.weightKg !== null
      ? (player.weightKg / Math.pow(player.heightCm / 100, 2)).toFixed(1)
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
        <div className="flex items-center space-x-2 text-xs text-gray-500">
          <Link to={`/teams/${player.teamId}`} className="hover:text-emerald-600 font-semibold flex items-center">
            <Shield className="w-3.5 h-3.5 mr-1 text-emerald-600" />
            {player.teamName}
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-bold text-gray-800">
            {player.firstName} {player.lastName} (#{player.jerseyNumber})
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-gray-500">Przełącz zawodnika:</span>
          <select
            value={player.id}
            onChange={(e) => navigate(`/players/${e.target.value}`)}
            className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none cursor-pointer focus:ring-2 focus:ring-emerald-500"
          >
            {player.allPlayers.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {player.isSuspended && (
        <div className="bg-red-50 border border-red-200 text-red-900 px-5 py-3.5 rounded-xl flex items-center justify-between">
          <div className="flex items-center space-x-3 text-xs">
            <Ban className="w-5 h-5 text-red-600 flex-shrink-0" />
            <div>
              <p className="font-extrabold uppercase tracking-wider text-red-700">
                Zawodnik zawieszony dyscyplinarnie
              </p>
              <p className="text-red-800 mt-0.5">
                Powód: {player.suspensionReason || 'Decyzja Komisji Ligi'}
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              onClick={() => handleUpdateSuspension(false)}
              className="bg-white hover:bg-red-100 text-red-700 border border-red-300 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer"
            >
              Zdejmij zawieszenie
            </button>
          )}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
        <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 sm:p-8 text-white">
          <div className="flex flex-col md:flex-row items-center md:items-start justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-start space-y-4 sm:space-y-0 sm:space-x-6 text-center sm:text-left">
              <div className="relative">
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl bg-slate-800 border-2 border-slate-600 flex flex-col items-center justify-center shadow-inner relative overflow-hidden">
                  <User className="w-14 h-14 text-slate-400 mb-1" />
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider bg-slate-900/80 px-2 py-0.5 rounded">
                    Profil Gracza
                  </span>
                </div>
                <span className="absolute -bottom-2 -right-2 bg-emerald-500 text-white font-extrabold text-sm w-9 h-9 rounded-xl flex items-center justify-center shadow-md border-2 border-slate-900">
                  #{player.jerseyNumber}
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="px-3 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                    {player.position}
                  </span>
                  <Link
                    to={`/teams/${player.teamId}`}
                    className="px-3 py-0.5 rounded-full text-xs font-semibold bg-white/10 hover:bg-white/20 text-white transition-colors"
                  >
                    Klub: {player.teamName}
                  </Link>
                  {canEdit && player.isSuspectedAnomaly ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-500/20 text-red-300 border border-red-400/30 flex items-center">
                      <AlertTriangle className="w-3.5 h-3.5 mr-1" /> Anomalia weryfikowana
                    </span>
                  ) : !player.isSuspended ? (
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30 flex items-center">
                      <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Uprawniony do gry
                    </span>
                  ) : null}
                </div>

                <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
                  {player.firstName} {player.lastName}
                  {player.nickname && (
                    <span className="text-emerald-400 font-normal text-xl sm:text-2xl ml-2">
                      "{player.nickname}"
                    </span>
                  )}
                </h1>

                <p className="text-slate-300 text-xs sm:text-sm">
                  ID Zawodnika: <strong>#{player.id}</strong> • Średnia nota:{' '}
                  <strong className="text-amber-400">{player.stats.avgRating.toFixed(1)} / 10</strong>
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full md:w-auto bg-white/5 p-4 rounded-xl border border-white/10">
              <div className="text-center px-2">
                <div className="flex items-center justify-center text-emerald-400 mb-1">
                  <Calendar className="w-4 h-4 mr-1" />
                  <span className="text-[10px] uppercase font-bold text-slate-300">Rocznik</span>
                </div>
                <p className="text-lg font-extrabold">{player.birthYear}</p>
                <p className="text-[11px] text-slate-400">{age} lat</p>
              </div>

              <div className="text-center px-2 border-l border-white/10">
                <div className="flex items-center justify-center text-emerald-400 mb-1">
                  <Ruler className="w-4 h-4 mr-1" />
                  <span className="text-[10px] uppercase font-bold text-slate-300">Wzrost</span>
                </div>
                <p className="text-lg font-extrabold">{player.heightCm} cm</p>
                <p className="text-[11px] text-slate-400">Warunki fiz.</p>
              </div>

              <div className="text-center px-2 border-l border-white/10">
                <div className="flex items-center justify-center text-emerald-400 mb-1">
                  <Weight className="w-4 h-4 mr-1" />
                  <span className="text-[10px] uppercase font-bold text-slate-300">Waga</span>
                </div>
                {player.weightKg === null ? (
                  <div className="flex flex-col items-center justify-center">
                    <span className="text-xs font-bold text-amber-300 flex items-center mt-1">
                      <Lock className="w-3 h-3 mr-1" /> RODO
                    </span>
                    <p className="text-[10px] text-slate-400 mt-0.5">Tylko zalogowani</p>
                  </div>
                ) : (
                  <>
                    <p className="text-lg font-extrabold">{player.weightKg} kg</p>
                    <p className="text-[11px] text-slate-400">BMI: {bmi}</p>
                  </>
                )}
              </div>

              <div className="text-center px-2 border-l border-white/10">
                <div className="flex items-center justify-center text-emerald-400 mb-1">
                  <Footprints className="w-4 h-4 mr-1" />
                  <span className="text-[10px] uppercase font-bold text-slate-300">Noga</span>
                </div>
                <p className="text-lg font-extrabold">{player.preferredFoot}</p>
                <p className="text-[11px] text-slate-400">Wiodąca</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {canEdit && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center space-x-2 text-xs text-gray-700">
            <Ban className="w-4 h-4 text-red-600" />
            <span className="font-bold">Zarządzanie statusem dyscyplinarnym (zapis w bazie):</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleUpdateSuspension(true, 'Pauza dyscyplinarna (1 mecz)')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 cursor-pointer"
            >
              Zawieś na 1 mecz
            </button>
            <button
              onClick={() => handleUpdateSuspension(true, 'Pauza dyscyplinarna (2 mecze)')}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 cursor-pointer"
            >
              Zawieś na 2 mecze
            </button>
            <button
              onClick={() => handleUpdateSuspension(false)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 cursor-pointer"
            >
              Przywróć pełne uprawnienia
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 p-6">
            <h3 className="font-bold text-gray-800 mb-4 flex items-center">
              <Trophy className="w-5 h-5 text-emerald-600 mr-2" />
              Statystyki Indywidualne w Sezonie
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                <p className="text-xs font-semibold text-gray-500 uppercase">Mecze</p>
                <p className="text-3xl font-extrabold text-gray-900 mt-1">{player.stats.matches}</p>
                <p className="text-xs text-gray-400 mt-1 flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1" /> {player.stats.minutes} min
                </p>
              </div>

              <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-100">
                <p className="text-xs font-semibold text-emerald-800 uppercase">Zdobyte Gole</p>
                <p className="text-3xl font-extrabold text-emerald-600 mt-1">{player.stats.goals}</p>
                <p className="text-xs text-emerald-700 mt-1">
                  Śr. {player.stats.matches > 0 ? (player.stats.goals / player.stats.matches).toFixed(2) : '0.00'} / mecz
                </p>
              </div>

              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-100">
                <p className="text-xs font-semibold text-blue-800 uppercase">Asysty</p>
                <p className="text-3xl font-extrabold text-blue-600 mt-1">{player.stats.assists}</p>
                <p className="text-xs text-blue-700 mt-1">
                  Kanadyjska: <strong>{player.stats.goals + player.stats.assists} pkt</strong>
                </p>
              </div>

              <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-100">
                <p className="text-xs font-semibold text-amber-900 uppercase">Nagrody MVP</p>
                <p className="text-3xl font-extrabold text-amber-600 mt-1 flex items-center">
                  {player.stats.mvpCount} <Star className="w-5 h-5 ml-1.5 fill-amber-400 text-amber-400" />
                </p>
                <p className="text-xs text-amber-800 mt-1">
                  Kartki: {player.stats.yellowCards} ŻK / {player.stats.redCards} CZK
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center">
                <Watch className="w-5 h-5 text-emerald-400 mr-2" />
                <h3 className="font-bold text-sm">Telemetria Live (IoT)</h3>
              </div>
              <span
                className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                  isLiveTracking
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 animate-pulse'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isLiveTracking ? '● Odbiór na żywo' : 'Offline'}
              </span>
            </div>

            <div className="p-5 space-y-4">
              <p className="text-xs text-gray-500 leading-relaxed">
                Moduł odbierający strumień kroków i dystansu w czasie rzeczywistym dla gracza <strong>#{player.id}</strong>.
              </p>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="p-3 rounded-xl bg-gray-50 border border-gray-100">
                  <p className="text-[10px] font-bold text-gray-400 uppercase">Kroki</p>
                  <p className="text-xl font-extrabold text-gray-900 mt-0.5">{stepsCount}</p>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                  <p className="text-[10px] font-bold text-emerald-700 uppercase">Dystans</p>
                  <p className="text-xl font-extrabold text-emerald-600 mt-0.5">
                    {distanceMeters.toFixed(1)} m
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-100">
                  <p className="text-[10px] font-bold text-rose-700 uppercase">Tętno</p>
                  <p className="text-xl font-extrabold text-rose-600 mt-0.5 flex items-center justify-center">
                    <Activity className="w-4 h-4 mr-0.5" /> {heartRate}
                  </p>
                </div>
              </div>

              <div className="flex flex-col space-y-2 pt-1">
                <div className="flex space-x-2">
                  <button
                    onClick={() => setIsLiveTracking(!isLiveTracking)}
                    className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center transition-colors cursor-pointer ${
                      isLiveTracking
                        ? 'bg-amber-500 hover:bg-amber-600 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                    }`}
                  >
                    {isLiveTracking ? (
                      <>
                        <Square className="w-3.5 h-3.5 mr-1.5" /> Zatrzymaj
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5 mr-1.5" /> Symuluj na żywo
                      </>
                    )}
                  </button>

                  <button
                    onClick={resetTracker}
                    className="p-2 text-gray-500 hover:text-gray-800 bg-gray-100 hover:bg-gray-200 rounded-lg cursor-pointer"
                    title="Wyzeruj licznik"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={handleManualStep}
                  className="w-full py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors cursor-pointer border border-slate-200"
                >
                  +1 Krok testowy (+0.78 m)
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}