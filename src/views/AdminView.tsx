import { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  Users,
  Search,
  Save,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Trophy,
  Calendar,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../data/mockDatabase';

import { API_URL } from '../config/api';

type AccountRole = Exclude<UserRole, 'guest'>;

interface AdminUserRow {
  id: number;
  email: string;
  firstName: string;
  lastName: string;
  role: AccountRole;
  ownedTeamId: number | null;
  ownedTeamName: string | null;
  refereeLicense: string;
  refereeExperience: number;
}

interface AdminTeamOption {
  id: number;
  name: string;
  ownerId: number | null;
}

interface AdminStats {
  totalUsers: number;
  totalTeams: number;
  totalMatches: number;
  roleCounts: Record<AccountRole, number>;
}

interface RowDraft {
  role: AccountRole;
  licenseLevel: string;
  experiencePoints: number;
  assignTeamId: number;
}

const ROLE_OPTIONS: { value: AccountRole; label: string; badge: string }[] = [
  { value: 'fan', label: 'Kibic', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  { value: 'referee', label: 'Sędzia', badge: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'club_owner', label: 'Właściciel Klubu', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200' },
  { value: 'organizer', label: 'Organizator Ligi', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { value: 'admin', label: 'Administrator', badge: 'bg-purple-50 text-purple-700 border-purple-200' },
];

export function AdminView() {
  const { token, user, currentRole } = useAuth();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [teams, setTeams] = useState<AdminTeamOption[]>([]);
  const [drafts, setDrafts] = useState<Record<number, RowDraft>>({});

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [savingUserId, setSavingUserId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const loadedUsers: AdminUserRow[] = data.users || [];
      setStats(data.stats || null);
      setUsers(loadedUsers);
      setTeams(data.teams || []);

      const initialDrafts: Record<number, RowDraft> = {};
      loadedUsers.forEach((u) => {
        initialDrafts[u.id] = {
          role: u.role,
          licenseLevel: u.refereeLicense || 'Amator',
          experiencePoints: u.refereeExperience || 40,
          assignTeamId: u.ownedTeamId ?? 0,
        };
      });
      setDrafts(initialDrafts);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const updateDraft = (userId: number, patch: Partial<RowDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [userId]: { ...prev[userId], ...patch },
    }));
  };

  const handleSaveUser = async (target: AdminUserRow) => {
    if (!token) return;
    const draft = drafts[target.id];
    if (!draft) return;

    setSavingUserId(target.id);
    setFeedback(null);
    try {
      const body: Record<string, unknown> = {
        role: draft.role,
      };
      if (draft.role === 'referee') {
        body.license_level = draft.licenseLevel;
        body.experience_points = Math.max(1, Math.min(100, Number(draft.experiencePoints) || 40));
      }
      if (draft.role === 'club_owner') {
        body.assign_team_id = draft.assignTeamId;
      }

      const res = await fetch(`${API_URL}/api/admin/users/${target.id}/manage`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Nie udało się zaktualizować uprawnień użytkownika.');
      }

      setFeedback({
        type: 'success',
        text: `Zaktualizowano uprawnienia konta ${target.firstName} ${target.lastName} (${target.email}).`,
      });
      await fetchOverview();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Błąd połączenia z serwerem.',
      });
    } finally {
      setSavingUserId(null);
    }
  };

  const handleDeleteUser = async (target: AdminUserRow) => {
    if (!token) return;
    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć konto ${target.firstName} ${target.lastName} (${target.email})?`
    );
    if (!confirmed) return;

    setFeedback(null);
    try {
      const res = await fetch(`${API_URL}/api/admin/users/${target.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.detail || 'Nie udało się usunąć konta.');
      }
      setFeedback({
        type: 'success',
        text: `Usunięto konto użytkownika ${target.email}.`,
      });
      await fetchOverview();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Błąd podczas usuwania użytkownika.',
      });
    }
  };

  if (currentRole !== 'admin') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <AlertCircle className="w-10 h-10 text-red-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Dostęp zastrzeżony</h2>
        <p className="text-xs text-gray-500 mt-1">
          Panel Administratora jest dostępny wyłącznie dla konta z uprawnieniami Administratora.
        </p>
      </div>
    );
  }

  const normalized = searchQuery.trim().toLowerCase();
  const filteredUsers = users.filter((u) => {
    const roleMatch = roleFilter === 'ALL' || u.role === roleFilter;
    const textMatch =
      !normalized ||
      u.email.toLowerCase().includes(normalized) ||
      `${u.firstName} ${u.lastName}`.toLowerCase().includes(normalized);
    return roleMatch && textMatch;
  });

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie panelu administratora...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-purple-600" />
            <h2 className="text-xl font-bold text-gray-900">
              Panel Administratora - Zarządzanie Rolami (RBAC)
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Nadawaj uprawnienia Sędziego, Właściciela Klubu i Organizatora nowo zarejestrowanym użytkownikom oraz przypisuj im kluby lub licencje.
          </p>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span className="font-semibold">Konta w systemie</span>
              <Users className="w-4 h-4 text-purple-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{stats.totalUsers}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Kibice: {stats.roleCounts.fan} • Organizatorzy: {stats.roleCounts.organizer}
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span className="font-semibold">Kadra Sędziowska</span>
              <ShieldCheck className="w-4 h-4 text-amber-500" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{stats.roleCounts.referee}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Aktywne konta arbitra</p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span className="font-semibold">Kluby w bazie</span>
              <Trophy className="w-4 h-4 text-emerald-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{stats.totalTeams}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">
              Właściciele klubów: {stats.roleCounts.club_owner}
            </p>
          </div>

          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-xs">
            <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
              <span className="font-semibold">Mecze w bazie</span>
              <Calendar className="w-4 h-4 text-blue-600" />
            </div>
            <p className="text-2xl font-extrabold text-gray-900">{stats.totalMatches}</p>
            <p className="text-[11px] text-gray-400 mt-0.5">Zaplanowane i rozegrane</p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-700'
          }`}
        >
          <span className="flex items-center">
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mr-2 flex-shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 mr-2 flex-shrink-0" />
            )}
            {feedback.text}
          </span>
          <button onClick={() => setFeedback(null)} className="underline ml-3 cursor-pointer">
            OK
          </button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-100 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-gray-100 bg-gray-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Szukaj po imieniu, nazwisku lub e-mailu..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-white border border-gray-300 rounded-lg outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div className="flex items-center space-x-2">
            <span className="text-xs font-semibold text-gray-500">Filtr roli:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="text-xs font-bold bg-white border border-gray-300 rounded-lg px-3 py-1.5 outline-none cursor-pointer"
            >
              <option value="ALL">Wszystkie ({users.length})</option>
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-white border-b border-gray-100 text-gray-400 text-xs uppercase">
              <tr>
                <th className="px-4 py-3 font-semibold">Użytkownik</th>
                <th className="px-4 py-3 font-semibold">Rola w systemie</th>
                <th className="px-4 py-3 font-semibold">Ustawienia roli (Klub / Licencja)</th>
                <th className="px-4 py-3 font-semibold text-right">Akcje</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredUsers.map((u) => {
                const draft = drafts[u.id] || {
                  role: u.role,
                  licenseLevel: u.refereeLicense,
                  experiencePoints: u.refereeExperience,
                  assignTeamId: u.ownedTeamId ?? 0,
                };
                const isSelf = u.id === user?.id;
                const isChanged =
                  draft.role !== u.role ||
                  (draft.role === 'referee' &&
                    (draft.licenseLevel !== u.refereeLicense ||
                      Number(draft.experiencePoints) !== u.refereeExperience)) ||
                  (draft.role === 'club_owner' && draft.assignTeamId !== (u.ownedTeamId ?? 0));

                const availableTeamsForUser = teams.filter(
                  (t) => t.ownerId === null || t.ownerId === u.id
                );

                return (
                  <tr key={u.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-3.5">
                      <p className="text-xs sm:text-sm font-bold text-gray-900">
                        {u.firstName} {u.lastName}
                        {isSelf && (
                          <span className="ml-1.5 text-[10px] font-bold bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                            Ty
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-gray-500">{u.email}</p>
                    </td>

                    <td className="px-4 py-3.5">
                      <select
                        value={draft.role}
                        disabled={isSelf}
                        onChange={(e) =>
                          updateDraft(u.id, { role: e.target.value as AccountRole })
                        }
                        className="bg-white border border-gray-300 rounded-lg px-2.5 py-1.5 text-xs font-bold text-gray-800 outline-none focus:ring-2 focus:ring-purple-500 disabled:bg-gray-100 disabled:text-gray-500"
                      >
                        {ROLE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </td>

                    <td className="px-4 py-3.5">
                      {draft.role === 'referee' ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={draft.licenseLevel}
                            onChange={(e) =>
                              updateDraft(u.id, { licenseLevel: e.target.value })
                            }
                            className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 text-xs font-semibold text-amber-900 outline-none"
                          >
                            <option value="Amator">Licencja: Amator</option>
                            <option value="Elite">Licencja: Elite</option>
                            <option value="PRO">Licencja: PRO</option>
                          </select>
                          <div className="flex items-center space-x-1 text-xs text-gray-600">
                            <span>Dośw.:</span>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={draft.experiencePoints}
                              onChange={(e) =>
                                updateDraft(u.id, {
                                  experiencePoints: Number(e.target.value),
                                })
                              }
                              className="w-14 bg-white border border-gray-300 rounded-lg px-2 py-1 text-xs font-bold text-center outline-none"
                            />
                          </div>
                        </div>
                      ) : draft.role === 'club_owner' ? (
                        <select
                          value={draft.assignTeamId}
                          onChange={(e) =>
                            updateDraft(u.id, { assignTeamId: Number(e.target.value) })
                          }
                          className="bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-indigo-900 outline-none max-w-xs"
                        >
                          <option value={0}>Brak (utworzy nowy klub w /my-club)</option>
                          {availableTeamsForUser.map((t) => (
                            <option key={t.id} value={t.id}>
                              Przypisany klub: {t.name}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-[11px] text-gray-400">
                          Brak dodatkowych parametrów
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center space-x-2">
                        <button
                          onClick={() => handleSaveUser(u)}
                          disabled={!isChanged || savingUserId === u.id}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center transition-colors ${
                            isChanged
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                              : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                          }`}
                        >
                          <Save className="w-3.5 h-3.5 mr-1" />
                          {savingUserId === u.id ? 'Zapis...' : 'Zapisz'}
                        </button>

                        {!isSelf && (
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                            title="Usuń konto"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}