import { useState, useEffect, useCallback, type FormEvent } from 'react';
import {
  Shield,
  Users,
  ClipboardCheck,
  CalendarClock,
  Settings,
  Plus,
  Trash2,
  Check,
  Ban,
  Crown,
  AlertCircle,
  CheckCircle2,
  UserCheck,
  Save,
  Unlock,
  Hash,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const API_URL = 'http://localhost:8000';

interface PlayerItem {
  id: number;
  team_id: number;
  user_id: number | null;
  first_name: string;
  last_name: string;
  nickname: string | null;
  position: string;
  jersey_number: number;
  birth_year: number;
  height_cm: number;
  weight_kg: number;
  preferred_foot: string;
  is_suspended: boolean;
  suspension_reason: string | null;
}

interface LineupEntry {
  player_id: number;
  is_starter: boolean;
  is_captain: boolean;
  is_approved?: boolean;
}

interface UpcomingMatch {
  id: number;
  matchday: number;
  league_name: string;
  opponent_name: string;
  is_home: boolean;
  match_date: string | null;
  time_slot: string | null;
  pitch_name: string | null;
  status: string;
  is_approved: boolean;
  lineup: LineupEntry[];
}

interface ClubDashboard {
  id: number;
  name: string;
  short_name: string;
  founded_year: number;
  primary_color: string;
  description: string;
  global_elo: number;
  league_name: string;
  availability_slots: Record<string, string>;
  availability_notes: string;
  is_owner_playing: boolean;
  players: PlayerItem[];
  upcoming_match: UpcomingMatch | null;
}

const TIME_SLOTS = [
  'Sobota 17:00-19:00',
  'Sobota 19:00-21:00',
  'Niedziela 17:00-19:00',
  'Niedziela 19:00-21:00',
  'Wtorek 19:00-21:00',
  'Czwartek 19:00-21:00',
];

const COLOR_THEMES = [
  { label: 'Szmaragdowy', value: 'from-emerald-600 to-teal-800' },
  { label: 'Królewski Niebieski', value: 'from-blue-600 to-indigo-900' },
  { label: 'Karmazynowy', value: 'from-red-600 to-rose-900' },
  { label: 'Bursztynowy', value: 'from-amber-500 to-orange-700' },
  { label: 'Grafitowy', value: 'from-slate-700 to-zinc-900' },
];

const POSITIONS = ['Bramkarz', 'Obrońca', 'Pomocnik', 'Napastnik'];

export function ClubOwnerView() {
  const { token, currentRole, user } = useAuth();
  const [club, setClub] = useState<ClubDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'squad' | 'lineup' | 'availability' | 'profile'>('squad');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [jerseyDrafts, setJerseyDrafts] = useState<Record<number, string>>({});
  const [showAddPlayer, setShowAddPlayer] = useState(false);
  const [newPlayer, setNewPlayer] = useState({
    first_name: '',
    last_name: '',
    nickname: '',
    position: 'Pomocnik',
    jersey_number: '',
    birth_year: '2000',
    height_cm: '180',
    weight_kg: '75',
    preferred_foot: 'Prawa',
  });

  const [playingOwnerPos, setPlayingOwnerPos] = useState('Pomocnik');
  const [playingOwnerNum, setPlayingOwnerNum] = useState('99');

  const [lineupMap, setLineupMap] = useState<Record<number, 'none' | 'starter' | 'bench'>>({});
  const [captainId, setCaptainId] = useState<number | null>(null);

  const [availabilitySlots, setAvailabilitySlots] = useState<Record<string, string>>({});
  const [availabilityNotes, setAvailabilityNotes] = useState('');

  const [profileForm, setProfileForm] = useState({
    name: '',
    short_name: '',
    founded_year: '2026',
    primary_color: 'from-emerald-600 to-teal-800',
    description: '',
  });

  const syncLocalStates = useCallback((teamData: ClubDashboard) => {
    setClub(teamData);

    const drafts: Record<number, string> = {};
    teamData.players.forEach((p) => {
      drafts[p.id] = String(p.jersey_number);
    });
    setJerseyDrafts(drafts);

    const nextLineup: Record<number, 'none' | 'starter' | 'bench'> = {};
    let nextCaptain: number | null = null;
    if (teamData.upcoming_match) {
      teamData.upcoming_match.lineup.forEach((entry) => {
        nextLineup[entry.player_id] = entry.is_starter ? 'starter' : 'bench';
        if (entry.is_captain) nextCaptain = entry.player_id;
      });
    }
    setLineupMap(nextLineup);
    setCaptainId(nextCaptain);

    const mergedSlots: Record<string, string> = {};
    TIME_SLOTS.forEach((slot) => {
      mergedSlots[slot] = teamData.availability_slots[slot] || 'neutral';
    });
    setAvailabilitySlots(mergedSlots);
    setAvailabilityNotes(teamData.availability_notes || '');

    setProfileForm({
      name: teamData.name,
      short_name: teamData.short_name,
      founded_year: String(teamData.founded_year),
      primary_color: teamData.primary_color,
      description: teamData.description,
    });
  }, []);

  const fetchClub = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/club/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Nie udało się pobrać danych klubu.');
      }
      if (data.team) {
        syncLocalStates(data.team);
      } else {
        setClub(null);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Błąd połączenia z API.',
      });
    } finally {
      setIsLoading(false);
    }
  }, [token, syncLocalStates]);

  useEffect(() => {
    fetchClub();
  }, [fetchClub]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
  };

  const handleCreateClub = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setFeedback(null);
    try {
      const res = await fetch(`${API_URL}/api/club/my`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: profileForm.name,
          short_name: profileForm.short_name,
          founded_year: Number(profileForm.founded_year) || 2026,
          primary_color: profileForm.primary_color,
          description: profileForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Błąd tworzenia klubu.');
      syncLocalStates(data.team);
      showToast('success', 'Klub został utworzony! Możesz teraz dodać zawodników do kadry.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd serwera.');
    }
  };

  const handleSaveJerseyNumber = async (player: PlayerItem) => {
    if (!token) return;
    const parsedNum = Number(jerseyDrafts[player.id]);
    if (!parsedNum || parsedNum < 1 || parsedNum > 99) {
      showToast('error', 'Numer na koszulce musi mieścić się w przedziale 1–99.');
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/club/my/players/${player.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ jersey_number: parsedNum }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Nie udało się zmienić numeru.');
      showToast('success', `Zmieniono numer koszulki zawodnika ${player.first_name} ${player.last_name} na #${parsedNum}.`);
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd aktualizacji numeru.');
      setJerseyDrafts((prev) => ({ ...prev, [player.id]: String(player.jersey_number) }));
    }
  };

  const handleChangePosition = async (player: PlayerItem, newPosition: string) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/club/my/players/${player.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ position: newPosition }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Błąd zmiany pozycji.');
      showToast('success', `Zaktualizowano pozycję zawodnika ${player.first_name} ${player.last_name}.`);
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd aktualizacji pozycji.');
    }
  };

  const handleAddPlayer = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/club/my/players`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          first_name: newPlayer.first_name,
          last_name: newPlayer.last_name,
          nickname: newPlayer.nickname || null,
          position: newPlayer.position,
          jersey_number: Number(newPlayer.jersey_number),
          birth_year: Number(newPlayer.birth_year),
          height_cm: Number(newPlayer.height_cm),
          weight_kg: Number(newPlayer.weight_kg),
          preferred_foot: newPlayer.preferred_foot,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Nie udało się dodać zawodnika.');
      setShowAddPlayer(false);
      setNewPlayer({
        first_name: '',
        last_name: '',
        nickname: '',
        position: 'Pomocnik',
        jersey_number: '',
        birth_year: '2000',
        height_cm: '180',
        weight_kg: '75',
        preferred_foot: 'Prawa',
      });
      showToast('success', 'Dodano nowego zawodnika do kadry klubu.');
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd dodawania zawodnika.');
    }
  };

  const handleDeletePlayer = async (player: PlayerItem) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/club/my/players/${player.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Nie udało się usunąć zawodnika.');
      }
      showToast('success', `Usunięto zawodnika ${player.first_name} ${player.last_name} z kadry.`);
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd usuwania zawodnika.');
    }
  };

  const handleTogglePlayingOwner = async () => {
    if (!token || !club) return;
    try {
      if (club.is_owner_playing) {
        const res = await fetch(`${API_URL}/api/club/my/playing-owner`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error('Nie udało się wypisać z kadry.');
        showToast('success', 'Wypisano właściciela ze składu meczowego.');
      } else {
        const res = await fetch(`${API_URL}/api/club/my/playing-owner`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            position: playingOwnerPos,
            jersey_number: Number(playingOwnerNum),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.detail || 'Nie udało się dopisać do kadry.');
        showToast('success', 'Dodano Cię do kadry jako grającego właściciela.');
      }
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd aktualizacji statusu.');
    }
  };

  const handleSetPlayerLineupRole = (playerId: number, role: 'none' | 'starter' | 'bench') => {
    if (club?.upcoming_match?.is_approved) return;
    setLineupMap((prev) => ({ ...prev, [playerId]: role }));
    if (role === 'none' && captainId === playerId) {
      setCaptainId(null);
    }
  };

  const handleSaveLineup = async (approve: boolean) => {
    if (!token || !club?.upcoming_match) return;
    const entries: LineupEntry[] = Object.entries(lineupMap)
      .filter(([, role]) => role === 'starter' || role === 'bench')
      .map(([pid, role]) => ({
        player_id: Number(pid),
        is_starter: role === 'starter',
        is_captain: Number(pid) === captainId,
      }));

    try {
      const res = await fetch(`${API_URL}/api/club/my/matches/${club.upcoming_match.id}/lineup`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ entries, approve }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Błąd zapisu składu.');
      syncLocalStates(data.team);
      showToast(
        'success',
        approve
          ? 'Skład meczowy został zatwierdzony i przesłany do protokołu sędziego.'
          : 'Zapisano wersję roboczą składu (edycja odblokowana).'
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd zapisu składu.');
    }
  };

  const handleCycleSlot = (slot: string) => {
    const order = ['preferred', 'neutral', 'unavailable'];
    const current = availabilitySlots[slot] || 'neutral';
    const next = order[(order.indexOf(current) + 1) % order.length];
    setAvailabilitySlots((prev) => ({ ...prev, [slot]: next }));
  };

  const handleSaveAvailability = async () => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/club/my/availability`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slots: availabilitySlots,
          notes: availabilityNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Błąd zapisu dyspozycyjności.');
      showToast('success', 'Zapisano dyspozycyjność zespołu — dane są gotowe dla solvera CSP.');
      fetchClub();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd zapisu dyspozycyjności.');
    }
  };

  const handleUpdateProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/club/my`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: profileForm.name,
          short_name: profileForm.short_name,
          founded_year: Number(profileForm.founded_year) || 2024,
          primary_color: profileForm.primary_color,
          description: profileForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || 'Błąd aktualizacji danych klubu.');
      syncLocalStates(data.team);
      showToast('success', 'Zaktualizowano wizytówkę klubu.');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Błąd zapisu wizytówki.');
    }
  };

  if (currentRole !== 'club_owner' && currentRole !== 'admin') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Brak dostępu</h2>
        <p className="text-xs text-gray-500 mt-1">
          Ten panel jest dostępny wyłącznie dla zalogowanych kont z rolą Właściciel Klubu.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center text-sm text-gray-500">
        Ładowanie danych Twojego klubu...
      </div>
    );
  }

  if (!club) {
    return (
      <div className="max-w-xl mx-auto bg-white rounded-2xl border border-gray-100 shadow-xs p-6 sm:p-8 space-y-6">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-gray-900">Utwórz swój klub</h2>
            <p className="text-xs text-gray-500">
              Zarejestruj drużynę, aby zarządzać kadrą, numerami i zgłaszać składy meczowe.
            </p>
          </div>
        </div>

        {feedback && (
          <div
            className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center space-x-2 border ${
              feedback.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-700'
            }`}
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        <form onSubmit={handleCreateClub} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Pełna nazwa klubu</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                placeholder="np. KS Wicher Białystok"
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Skrót</label>
              <input
                type="text"
                required
                value={profileForm.short_name}
                onChange={(e) => setProfileForm({ ...profileForm, short_name: e.target.value })}
                placeholder="np. Wicher"
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Rok założenia</label>
              <input
                type="number"
                value={profileForm.founded_year}
                onChange={(e) => setProfileForm({ ...profileForm, founded_year: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Barwy klubowe</label>
              <select
                value={profileForm.primary_color}
                onChange={(e) => setProfileForm({ ...profileForm, primary_color: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {COLOR_THEMES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Opis drużyny</label>
            <textarea
              rows={3}
              value={profileForm.description}
              onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
              placeholder="Krótka historia i styl gry Twojej drużyny..."
              className="w-full border border-gray-300 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm py-2.5 rounded-xl cursor-pointer transition-colors"
          >
            Utwórz klub i przejdź do panelu
          </button>
        </form>
      </div>
    );
  }

  const starterPlayers = club.players.filter((p) => lineupMap[p.id] === 'starter');
  const benchPlayers = club.players.filter((p) => lineupMap[p.id] === 'bench');
  const hasGoalkeeperInStarters = starterPlayers.some((p) => p.position === 'Bramkarz');
  const isLineupApproved = Boolean(club.upcoming_match?.is_approved);

  return (
    <div className="space-y-6">
      <div className={`bg-gradient-to-r ${club.primary_color} rounded-2xl p-6 text-white shadow-md relative overflow-hidden`}>
        <Shield className="w-40 h-40 text-white/10 absolute -right-4 -bottom-6 pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center space-x-4">
            <div className="w-16 h-16 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex flex-col items-center justify-center flex-shrink-0">
              <Shield className="w-8 h-8 text-white" />
              <span className="text-[10px] font-bold uppercase mt-0.5">{club.founded_year}</span>
            </div>
            <div>
              <span className="inline-block text-[11px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full mb-1">
                Panel Właściciela • {club.league_name}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold">{club.name}</h1>
              <p className="text-xs text-white/80 mt-0.5">
                Właściciel: {user?.first_name} {user?.last_name} • Rating ELO: <strong>{Math.round(club.global_elo)}</strong>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 bg-black/20 backdrop-blur-xs p-3 rounded-xl border border-white/15 text-center">
            <div className="px-2">
              <p className="text-[10px] uppercase text-white/70 font-semibold">Kadra</p>
              <p className="text-xl font-extrabold">{club.players.length}</p>
            </div>
            <div className="px-2 border-x border-white/15">
              <p className="text-[10px] uppercase text-white/70 font-semibold">Skład na mecz</p>
              <p className="text-xs font-extrabold mt-1.5">
                {isLineupApproved ? 'Zatwierdzony' : 'Roboczy'}
              </p>
            </div>
            <div className="px-2">
              <p className="text-[10px] uppercase text-white/70 font-semibold">Zawieszeni</p>
              <p className="text-xl font-extrabold text-amber-300">
                {club.players.filter((p) => p.is_suspended).length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <div className="flex items-center space-x-2">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            onClick={() => setFeedback(null)}
            className="text-xs underline ml-4 cursor-pointer"
          >
            Zamknij
          </button>
        </div>
      )}

      <div className="flex flex-wrap gap-2 bg-white p-2 rounded-xl border border-gray-100 shadow-xs">
        <button
          onClick={() => setActiveTab('squad')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center transition-colors cursor-pointer ${
            activeTab === 'squad'
              ? 'bg-emerald-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Users className="w-4 h-4 mr-1.5" />
          Kadra i Numery ({club.players.length})
        </button>

        <button
          onClick={() => setActiveTab('lineup')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center transition-colors cursor-pointer ${
            activeTab === 'lineup'
              ? 'bg-emerald-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <ClipboardCheck className="w-4 h-4 mr-1.5" />
          Skład Meczowy
          {isLineupApproved && (
            <span className="ml-1.5 w-2 h-2 rounded-full bg-emerald-300" />
          )}
        </button>

        <button
          onClick={() => setActiveTab('availability')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center transition-colors cursor-pointer ${
            activeTab === 'availability'
              ? 'bg-emerald-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <CalendarClock className="w-4 h-4 mr-1.5" />
          Dyspozycyjność (CSP)
        </button>

        <button
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center transition-colors cursor-pointer ${
            activeTab === 'profile'
              ? 'bg-emerald-600 text-white'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          <Settings className="w-4 h-4 mr-1.5" />
          Wizytówka Klubu
        </button>
      </div>

      {activeTab === 'squad' && (
        <div className="space-y-6">
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center space-x-3">
              <UserCheck className="w-5 h-5 text-indigo-600 flex-shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-indigo-950">Tryb: Grający Właściciel Klubu</p>
                <p className="text-indigo-800">
                  {club.is_owner_playing
                    ? 'Jesteś wpisany na listę zawodników swojego zespołu i możesz grać w meczach.'
                    : 'Chcesz występować na boisku? Dopisz swoje konto do kadry meczowej.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!club.is_owner_playing && (
                <>
                  <select
                    value={playingOwnerPos}
                    onChange={(e) => setPlayingOwnerPos(e.target.value)}
                    className="bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold outline-none"
                  >
                    {POSITIONS.map((pos) => (
                      <option key={pos} value={pos}>
                        {pos}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={99}
                    value={playingOwnerNum}
                    onChange={(e) => setPlayingOwnerNum(e.target.value)}
                    placeholder="Nr"
                    className="w-16 bg-white border border-indigo-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-center outline-none"
                  />
                </>
              )}
              <button
                onClick={handleTogglePlayingOwner}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  club.is_owner_playing
                    ? 'bg-white text-red-600 border border-red-200 hover:bg-red-50'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                {club.is_owner_playing ? 'Wypisz mnie z kadry' : 'Dopisz mnie jako zawodnika'}
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-gray-800 text-sm">Zarządzanie Kadrą i Numerami Koszulek</h3>
                <p className="text-xs text-gray-500">
                  Numery na koszulkach (1–99) muszą być unikalne w obrębie drużyny.
                </p>
              </div>
              <button
                onClick={() => setShowAddPlayer(!showAddPlayer)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2 rounded-xl text-xs font-bold flex items-center cursor-pointer transition-colors self-start sm:self-auto"
              >
                <Plus className="w-4 h-4 mr-1" />
                {showAddPlayer ? 'Anuluj dodawanie' : 'Dodaj zawodnika'}
              </button>
            </div>

            {showAddPlayer && (
              <form
                onSubmit={handleAddPlayer}
                className="p-5 bg-emerald-50/50 border-b border-emerald-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3"
              >
                <input
                  type="text"
                  required
                  placeholder="Imię"
                  value={newPlayer.first_name}
                  onChange={(e) => setNewPlayer({ ...newPlayer, first_name: e.target.value })}
                  className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="text"
                  required
                  placeholder="Nazwisko"
                  value={newPlayer.last_name}
                  onChange={(e) => setNewPlayer({ ...newPlayer, last_name: e.target.value })}
                  className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <input
                  type="number"
                  required
                  min={1}
                  max={99}
                  placeholder="Nr (1-99)"
                  value={newPlayer.jersey_number}
                  onChange={(e) => setNewPlayer({ ...newPlayer, jersey_number: e.target.value })}
                  className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <select
                  value={newPlayer.position}
                  onChange={(e) => setNewPlayer({ ...newPlayer, position: e.target.value })}
                  className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                >
                  {POSITIONS.map((pos) => (
                    <option key={pos} value={pos}>
                      {pos}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1960}
                  max={2012}
                  placeholder="Rocznik"
                  value={newPlayer.birth_year}
                  onChange={(e) => setNewPlayer({ ...newPlayer, birth_year: e.target.value })}
                  className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg px-4 py-1.5 text-xs font-bold cursor-pointer"
                >
                  Zapisz w kadrze
                </button>
              </form>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                  <tr>
                    <th className="px-5 py-3 font-semibold">Numer koszulki</th>
                    <th className="px-5 py-3 font-semibold">Zawodnik</th>
                    <th className="px-4 py-3 font-semibold">Pozycja</th>
                    <th className="px-4 py-3 font-semibold text-center">Rocznik / Warunki</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Akcje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {club.players.map((player) => {
                    const draftValue = jerseyDrafts[player.id] ?? String(player.jersey_number);
                    const isDirty = Number(draftValue) !== player.jersey_number;

                    return (
                      <tr key={player.id} className="hover:bg-gray-50/70">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center space-x-1.5">
                            <Hash className="w-3.5 h-3.5 text-gray-400" />
                            <input
                              type="number"
                              min={1}
                              max={99}
                              value={draftValue}
                              onChange={(e) =>
                                setJerseyDrafts((prev) => ({
                                  ...prev,
                                  [player.id]: e.target.value,
                                }))
                              }
                              className="w-16 border border-gray-300 rounded-lg px-2 py-1 text-xs font-extrabold text-center text-gray-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                            {isDirty && (
                              <button
                                onClick={() => handleSaveJerseyNumber(player)}
                                className="bg-emerald-600 hover:bg-emerald-700 text-white p-1.5 rounded-lg cursor-pointer"
                                title="Zapisz nowy numer"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-gray-900 flex items-center">
                            {player.first_name} {player.last_name}
                            {player.user_id === user?.id && (
                              <span className="ml-2 text-[10px] font-bold bg-indigo-100 text-indigo-700 px-1.5 py-0.5 rounded">
                                Właściciel
                              </span>
                            )}
                          </p>
                          {player.nickname && (
                            <p className="text-xs text-gray-400">"{player.nickname}"</p>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <select
                            value={player.position}
                            onChange={(e) => handleChangePosition(player, e.target.value)}
                            className="bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-gray-700 outline-none cursor-pointer"
                          >
                            {POSITIONS.map((pos) => (
                              <option key={pos} value={pos}>
                                {pos}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3.5 text-center text-xs text-gray-600">
                          <strong>{player.birth_year}</strong> ({player.height_cm} cm / {player.weight_kg} kg)
                        </td>
                        <td className="px-4 py-3.5">
                          {player.is_suspended ? (
                            <span
                              title={player.suspension_reason || 'Zawieszony'}
                              className="inline-flex items-center text-[11px] font-bold bg-red-100 text-red-700 px-2.5 py-1 rounded-full"
                            >
                              <Ban className="w-3 h-3 mr-1" />
                              {player.suspension_reason || 'Zawieszony'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-[11px] font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-1 rounded-full">
                              <CheckCircle2 className="w-3 h-3 mr-1" />
                              Uprawniony
                            </span>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() => handleDeletePlayer(player)}
                            className="text-gray-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            title="Usuń z kadry"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'lineup' && (
        <div className="space-y-6">
          {!club.upcoming_match ? (
            <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
              Brak zaplanowanych nadchodzących spotkań dla Twojej drużyny.
            </div>
          ) : (
            <>
              <div className="bg-white rounded-xl border border-gray-100 shadow-xs p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-xs font-bold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full">
                      {club.upcoming_match.matchday}. Kolejka • {club.upcoming_match.league_name}
                    </span>
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        isLineupApproved
                          ? 'bg-emerald-600 text-white'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {isLineupApproved ? 'Skład zatwierdzony' : 'Wersja robocza'}
                    </span>
                  </div>
                  <h3 className="text-lg font-extrabold text-gray-900">
                    {club.upcoming_match.is_home
                      ? `${club.name} vs ${club.upcoming_match.opponent_name}`
                      : `${club.upcoming_match.opponent_name} vs ${club.name}`}
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Termin: <strong>{club.upcoming_match.match_date}</strong>, godz.{' '}
                    <strong>{club.upcoming_match.time_slot}</strong> • {club.upcoming_match.pitch_name}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isLineupApproved ? (
                    <>
                      <button
                        onClick={() => handleSaveLineup(false)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-gray-100 hover:bg-gray-200 text-gray-800 flex items-center cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5 mr-1.5" />
                        Zapisz roboczy
                      </button>
                      <button
                        onClick={() => handleSaveLineup(true)}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 mr-1.5" />
                        Zatwierdź skład meczowy
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => handleSaveLineup(false)}
                      className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 flex items-center cursor-pointer"
                    >
                      <Unlock className="w-3.5 h-3.5 mr-1.5" />
                      Cofnij zatwierdzenie i edytuj
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div
                  className={`p-4 rounded-xl border text-xs ${
                    starterPlayers.length === 6
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p className="font-bold uppercase text-[10px]">Wyjściowa szóstka (6-a-side)</p>
                  <p className="text-lg font-extrabold mt-0.5">{starterPlayers.length} / 6 graczy</p>
                </div>

                <div
                  className={`p-4 rounded-xl border text-xs ${
                    hasGoalkeeperInStarters
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p className="font-bold uppercase text-[10px]">Bramkarz w pierwszym składzie</p>
                  <p className="text-lg font-extrabold mt-0.5">
                    {hasGoalkeeperInStarters ? 'Wybrany' : 'Wymagany min. 1'}
                  </p>
                </div>

                <div
                  className={`p-4 rounded-xl border text-xs ${
                    captainId
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-amber-50 border-amber-200 text-amber-900'
                  }`}
                >
                  <p className="font-bold uppercase text-[10px]">Ławka / Kapitan (C)</p>
                  <p className="text-lg font-extrabold mt-0.5">
                    Rezerwowi: {benchPlayers.length} • {captainId ? 'Kapitan wybrany' : 'Brak kapitana'}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100 text-gray-400 text-xs uppercase">
                      <tr>
                        <th className="px-5 py-3 font-semibold">Nr</th>
                        <th className="px-5 py-3 font-semibold">Zawodnik</th>
                        <th className="px-4 py-3 font-semibold">Pozycja</th>
                        <th className="px-4 py-3 font-semibold text-center">Przydział w meczu</th>
                        <th className="px-5 py-3 font-semibold text-right">Kapitan (C)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {club.players.map((player) => {
                        const role = lineupMap[player.id] || 'none';
                        const isCap = captainId === player.id;
                        const disabled = player.is_suspended || isLineupApproved;

                        return (
                          <tr
                            key={player.id}
                            className={player.is_suspended ? 'bg-red-50/40 opacity-65' : 'hover:bg-gray-50/60'}
                          >
                            <td className="px-5 py-3.5 font-extrabold text-gray-500">
                              #{player.jersey_number}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-bold text-gray-900">
                                {player.first_name} {player.last_name}
                              </p>
                              {player.is_suspended && (
                                <span className="text-[11px] font-bold text-red-600 flex items-center mt-0.5">
                                  <Ban className="w-3 h-3 mr-1" />
                                  {player.suspension_reason || 'Zawieszony – brak możliwości powołania'}
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
                                {player.position}
                              </span>
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="flex items-center justify-center space-x-1.5">
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => handleSetPlayerLineupRole(player.id, 'starter')}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    role === 'starter'
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                >
                                  Pierwsza 6
                                </button>
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => handleSetPlayerLineupRole(player.id, 'bench')}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    role === 'bench'
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                >
                                  Ławka
                                </button>
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() => handleSetPlayerLineupRole(player.id, 'none')}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                                    role === 'none'
                                      ? 'bg-slate-700 text-white'
                                      : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                  } ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
                                >
                                  Poza kadrą
                                </button>
                              </div>
                            </td>
                            <td className="px-5 py-3.5 text-right">
                              <button
                                type="button"
                                disabled={disabled || role === 'none'}
                                onClick={() => setCaptainId(player.id)}
                                className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                                  isCap
                                    ? 'bg-amber-400 text-amber-950'
                                    : 'bg-gray-100 text-gray-400 hover:text-amber-700'
                                } ${disabled || role === 'none' ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'}`}
                              >
                                <Crown className="w-3.5 h-3.5 mr-1" />
                                {isCap ? 'Kapitan' : 'Ustaw'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'availability' && (
        <div className="bg-white rounded-xl border border-gray-100 shadow-xs p-6 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-gray-900 text-base">
                Dyspozycyjność Zespołu (Dane wejściowe dla Solvera CSP)
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Kliknij okno czasowe, aby przełączyć preferencje drużyny. Organizator uwzględnia te dane przy układaniu terminarza.
              </p>
            </div>
            <button
              onClick={handleSaveAvailability}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center cursor-pointer self-start sm:self-auto"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              Zapisz dyspozycyjność
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {TIME_SLOTS.map((slot) => {
              const state = availabilitySlots[slot] || 'neutral';
              const styles =
                state === 'preferred'
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                  : state === 'unavailable'
                  ? 'bg-red-50 border-red-300 text-red-900'
                  : 'bg-gray-50 border-gray-200 text-gray-700';

              const label =
                state === 'preferred'
                  ? 'Preferowane'
                  : state === 'unavailable'
                  ? 'Niedostępni'
                  : 'Neutralne';

              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleCycleSlot(slot)}
                  className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${styles}`}
                >
                  <p className="text-xs font-extrabold">{slot}</p>
                  <p className="text-[11px] font-semibold mt-1 uppercase tracking-wider">{label}</p>
                </button>
              );
            })}
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1.5">
              Uwagi do najbliższej kolejki dla Organizatora
            </label>
            <textarea
              rows={3}
              value={availabilityNotes}
              onChange={(e) => setAvailabilityNotes(e.target.value)}
              placeholder="np. W najbliższą sobotę nasz bramkarz może grać dopiero od 19:00..."
              className="w-full border border-gray-300 rounded-xl p-3 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </div>
      )}

      {activeTab === 'profile' && (
        <form
          onSubmit={handleUpdateProfile}
          className="bg-white rounded-xl border border-gray-100 shadow-xs p-6 space-y-5 max-w-2xl"
        >
          <h3 className="font-bold text-gray-900 text-base">Edycja Wizytówki Klubu</h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nazwa klubu</label>
              <input
                type="text"
                required
                value={profileForm.name}
                onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Nazwa skrócona</label>
              <input
                type="text"
                required
                value={profileForm.short_name}
                onChange={(e) => setProfileForm({ ...profileForm, short_name: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Rok założenia</label>
              <input
                type="number"
                value={profileForm.founded_year}
                onChange={(e) => setProfileForm({ ...profileForm, founded_year: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Motyw barw klubowych</label>
              <select
                value={profileForm.primary_color}
                onChange={(e) => setProfileForm({ ...profileForm, primary_color: e.target.value })}
                className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
              >
                {COLOR_THEMES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 mb-1">Historia i opis klubu</label>
            <textarea
              rows={4}
              value={profileForm.description}
              onChange={(e) => setProfileForm({ ...profileForm, description: e.target.value })}
              className="w-full border border-gray-300 rounded-xl p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="submit"
            className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center cursor-pointer transition-colors"
          >
            <Save className="w-4 h-4 mr-1.5" />
            Zapisz zmiany wizytówki
          </button>
        </form>
      )}
    </div>
  );
}