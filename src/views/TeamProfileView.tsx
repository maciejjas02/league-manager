import { useState, useEffect, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { 
  Shield, 
  Trophy, 
  Users, 
  Calendar, 
  Edit3, 
  Check, 
  Plus, 
  Trash2, 
  ChevronRight, 
  TrendingUp,
  Award,
  AlertTriangle,
  Ban
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

interface SquadPlayer {
  id: number;
  firstName: string;
  lastName: string;
  nickname: string | null;
  position: string;
  jerseyNumber: number;
  birthYear: number;
  heightCm: number;
  weightKg: number | null;
  isSuspended: boolean;
  suspensionReason: string | null;
  isSuspectedAnomaly: boolean;
  stats: {
    matches: number;
    goals: number;
    assists: number;
  };
}

interface TeamData {
  id: number;
  name: string;
  shortName: string;
  leagueName: string;
  foundedYear: number;
  primaryColor: string;
  description: string;
  achievements: string[];
  elo: number;
  w: number;
  d: number;
  l: number;
  goalsFor: number;
  goalsAgainst: number;
  penaltyPoints: number;
  form: ('W' | 'R' | 'P')[];
  squad: SquadPlayer[];
  allTeams: { id: number; name: string }[];
}

export function TeamProfileView() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { canEdit } = useUserRole();
  const { token } = useAuth();
  const teamId = Number(id) || 1;

  const [team, setTeam] = useState<TeamData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditingManager, setIsEditingManager] = useState(false);
  const [description, setDescription] = useState('');
  const [achievements, setAchievements] = useState<string[]>([]);
  const [newAchievement, setNewAchievement] = useState('');

  const fetchTeam = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`${API_URL}/api/teams/${teamId}`, { headers });
      if (!res.ok) {
        setTeam(null);
        return;
      }
      const data: TeamData = await res.json();
      setTeam(data);
      setDescription(data.description);
      setAchievements(data.achievements);
      setIsEditingManager(false);
    } finally {
      setIsLoading(false);
    }
  }, [teamId, token]);

  useEffect(() => {
    fetchTeam();
  }, [fetchTeam]);

  useEffect(() => {
    if (!canEdit) setIsEditingManager(false);
  }, [canEdit]);

  const handleSaveManagerProfile = async () => {
    if (!token || !team) return;
    const res = await fetch(`${API_URL}/api/teams/${team.id}/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ description, achievements }),
    });
    if (res.ok) {
      setIsEditingManager(false);
      fetchTeam();
    }
  };

  const handleAddAchievement = () => {
    if (!newAchievement.trim()) return;
    setAchievements([...achievements, newAchievement.trim()]);
    setNewAchievement('');
  };

  const handleRemoveAchievement = (index: number) => {
    setAchievements(achievements.filter((_, idx) => idx !== index));
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie profilu klubu...
      </div>
    );
  }

  if (!team) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Nie znaleziono wybranego klubu.
      </div>
    );
  }

  const points = team.w * 3 + team.d - team.penaltyPoints;
  const goalDiff = team.goalsFor - team.goalsAgainst;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
        <div className="flex items-center space-x-2 text-xs text-gray-500">
          <Link to="/rankings" className="hover:text-emerald-600 font-medium">
            Tabele i Rankingi
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="font-bold text-gray-800">{team.name}</span>
        </div>

        <div className="flex items-center space-x-2">
          <span className="text-xs font-semibold text-gray-500">Przełącz klub:</span>
          <select
            value={team.id}
            onChange={(e) => navigate(`/teams/${e.target.value}`)}
            className="text-xs font-bold text-gray-800 bg-gray-50 border border-gray-200 rounded-lg px-3 py-1.5 outline-none cursor-pointer focus:ring-2 focus:ring-emerald-500"
          >
            {team.allTeams.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className={`bg-gradient-to-r ${team.primaryColor} rounded-2xl p-6 sm:p-8 text-white shadow-md relative overflow-hidden`}>
        <Shield className="w-48 h-48 text-white/10 absolute -right-6 -bottom-8 pointer-events-none" />
        
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex items-center space-x-5">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl bg-white/15 backdrop-blur-md border border-white/30 flex flex-col items-center justify-center shadow-inner flex-shrink-0">
              <Shield className="w-10 h-10 text-white mb-1" />
              <span className="text-[10px] font-extrabold tracking-widest uppercase">
                EST. {team.foundedYear}
              </span>
            </div>

            <div>
              <span className="inline-block text-xs font-bold uppercase tracking-wider bg-black/25 px-3 py-1 rounded-full mb-2">
                {team.leagueName}
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {team.name}
              </h1>
              <p className="text-white/80 text-xs sm:text-sm mt-1 flex items-center">
                <Calendar className="w-4 h-4 mr-1.5" /> Rok założenia: {team.foundedYear} • Liczba graczy w kadrze: {team.squad.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 bg-black/20 backdrop-blur-xs p-3.5 rounded-xl border border-white/15 text-center">
            <div className="px-3">
              <p className="text-[11px] text-white/70 uppercase font-semibold">Punkty</p>
              <p className="text-2xl font-extrabold">{points}</p>
              <p className="text-[10px] text-white/80">{team.w}W - {team.d}R - {team.l}P</p>
            </div>
            <div className="px-3 border-x border-white/15">
              <p className="text-[11px] text-white/70 uppercase font-semibold">Rating ELO</p>
              <p className="text-2xl font-extrabold text-emerald-300">{team.elo}</p>
              <p className="text-[10px] text-white/80 flex items-center justify-center">
                <TrendingUp className="w-3 h-3 mr-0.5" /> Globalny
              </p>
            </div>
            <div className="px-3">
              <p className="text-[11px] text-white/70 uppercase font-semibold">Bramki</p>
              <p className="text-2xl font-extrabold">{team.goalsFor}:{team.goalsAgainst}</p>
              <p className="text-[10px] text-white/80">
                Bilans: {goalDiff > 0 ? `+${goalDiff}` : goalDiff}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <div className="flex items-center">
                <Trophy className="w-5 h-5 text-amber-500 mr-2" />
                <h3 className="font-bold text-gray-800 text-sm">Profil i Sukcesy Klubu</h3>
              </div>

              {canEdit && (
                !isEditingManager ? (
                  <button
                    onClick={() => setIsEditingManager(true)}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1" /> Edytuj
                  </button>
                ) : (
                  <button
                    onClick={handleSaveManagerProfile}
                    className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 flex items-center cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 mr-0.5" /> Zapisz
                  </button>
                )
              )}
            </div>

            <div className="p-5 space-y-5">
              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Charakterystyka i Historia Klubu
                </h4>
                {!isEditingManager ? (
                  <p className="text-sm text-gray-700 leading-relaxed bg-gray-50/70 p-3.5 rounded-lg border border-gray-100">
                    {description || 'Brak opisu drużyny.'}
                  </p>
                ) : (
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg p-2.5 text-xs focus:ring-2 focus:ring-emerald-500 outline-none leading-relaxed"
                  />
                )}
              </div>

              <div>
                <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                  Gablota Trofeów ({achievements.length})
                </h4>
                <div className="space-y-2">
                  {achievements.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between bg-amber-50/60 border border-amber-200/80 px-3 py-2 rounded-lg text-xs font-semibold text-amber-900"
                    >
                      <span className="flex items-center">
                        <Award className="w-4 h-4 text-amber-500 mr-2 flex-shrink-0" />
                        {item}
                      </span>
                      {isEditingManager && (
                        <button
                          onClick={() => handleRemoveAchievement(idx)}
                          className="text-red-500 hover:text-red-700 ml-2 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {isEditingManager && (
                  <div className="mt-3 flex space-x-2">
                    <input
                      type="text"
                      value={newAchievement}
                      onChange={(e) => setNewAchievement(e.target.value)}
                      placeholder="Dodaj nowe osiągnięcie..."
                      className="flex-1 border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                    <button
                      onClick={handleAddAchievement}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 mr-1" /> Dodaj
                    </button>
                  </div>
                )}
              </div>

              {team.form.length > 0 && (
                <div className="pt-3 border-t border-gray-100 flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500">Forma (5 ostatnich gier):</span>
                  <div className="flex space-x-1">
                    {team.form.map((res, i) => (
                      <span
                        key={i}
                        className={`w-6 h-6 rounded text-xs font-bold flex items-center justify-center text-white ${
                          res === 'W' ? 'bg-emerald-500' : res === 'R' ? 'bg-gray-400' : 'bg-red-500'
                        }`}
                      >
                        {res}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50 flex items-center justify-between">
              <div className="flex items-center">
                <Users className="w-5 h-5 text-emerald-600 mr-2" />
                <h3 className="font-bold text-gray-800">Kadra Zespołu ({team.squad.length} zawodników)</h3>
              </div>
              <span className="text-xs text-gray-500">
                Kliknij zawodnika, aby otworzyć pełny profil
              </span>
            </div>

            {team.squad.length === 0 ? (
              <div className="p-8 text-center text-sm text-gray-500">
                Brak przypisanych zawodników w bazie dla tego klubu.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
                    <tr>
                      <th className="px-5 py-3 font-semibold">Nr</th>
                      <th className="px-5 py-3 font-semibold">Zawodnik</th>
                      <th className="px-4 py-3 font-semibold">Pozycja</th>
                      <th className="px-4 py-3 font-semibold text-center">Rocznik / Warunki</th>
                      <th className="px-4 py-3 font-semibold text-center">Mecze</th>
                      <th className="px-4 py-3 font-semibold text-center">Gole / Asysty</th>
                      <th className="px-5 py-3 font-semibold text-right">Profil</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {team.squad.map((player) => (
                      <tr
                        key={player.id}
                        onClick={() => navigate(`/players/${player.id}`)}
                        className="hover:bg-emerald-50/50 transition-colors cursor-pointer group"
                      >
                        <td className="px-5 py-3.5 font-extrabold text-gray-400 group-hover:text-emerald-600">
                          #{player.jerseyNumber}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center space-x-3">
                            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-100 group-hover:text-emerald-800">
                              {player.firstName[0]}
                              {player.lastName[0]}
                            </div>
                            <div>
                              <p className="font-bold text-gray-900 group-hover:text-emerald-700 flex items-center flex-wrap gap-1.5">
                                <span>{player.firstName} {player.lastName}</span>
                                {player.isSuspended && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
                                    <Ban className="w-3 h-3 mr-0.5" /> Zawieszony
                                  </span>
                                )}
                                {canEdit && player.isSuspectedAnomaly && (
                                  <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                                    <AlertTriangle className="w-3 h-3 mr-0.5" /> Anomalia
                                  </span>
                                )}
                              </p>
                              {player.nickname && (
                                <p className="text-xs text-gray-400">"{player.nickname}"</p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
                            {player.position}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center text-xs text-gray-600">
                          <strong>{player.birthYear}</strong> ({player.heightCm} cm
                          {player.weightKg !== null ? ` / ${player.weightKg} kg` : ''})
                        </td>
                        <td className="px-4 py-3.5 text-center font-medium text-gray-700">
                          {player.stats.matches}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="font-bold text-emerald-600">{player.stats.goals} G</span>
                          <span className="text-gray-300 mx-1">/</span>
                          <span className="font-semibold text-blue-600">{player.stats.assists} A</span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <span className="inline-flex items-center text-xs font-bold text-emerald-600 group-hover:translate-x-1 transition-transform">
                            Karta <ChevronRight className="w-4 h-4 ml-0.5" />
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}