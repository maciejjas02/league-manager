import { useState, useRef, useEffect, useCallback } from 'react';
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { 
  Flag,
  Trophy, 
  Calendar, 
  ShieldAlert, 
  Users, 
  FileText, 
  LayoutDashboard,
  Menu,
  X,
  Search,
  Shield,
  ChevronRight,
  Lock,
  LogIn,
  LogOut,
  UserPlus,
  Heart,
  ShieldCheck,
} from 'lucide-react';
import { ROLES_HIERARCHY, type UserRole } from '../data/mockDatabase';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

interface RoleContextType {
  currentRole: UserRole;
  canEdit: boolean;
  isPublicUser: boolean;
  favoriteTeamIds: number[];
  toggleFavoriteTeam: (teamId: number) => Promise<void>;
}

interface SearchTeamHit {
  id: number;
  name: string;
  leagueName: string;
  elo: number;
}

interface SearchPlayerHit {
  id: number;
  firstName: string;
  lastName: string;
  nickname: string | null;
  teamName: string;
  position: string;
  jerseyNumber: number;
}

export function useUserRole() {
  return useOutletContext<RoleContextType>();
}

export function DashboardLayout() {
  const { user, token, currentRole, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [matchedTeams, setMatchedTeams] = useState<SearchTeamHit[]>([]);
  const [matchedPlayers, setMatchedPlayers] = useState<SearchPlayerHit[]>([]);
  const [favoriteTeamIds, setFavoriteTeamIds] = useState<number[]>([]);
  const [privacyAccepted, setPrivacyAccepted] = useState(false);

  const location = useLocation();
  const navigate = useNavigate();
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const isPublicUser = currentRole === 'guest' || currentRole === 'fan';
  const canEdit = currentRole === 'organizer' || currentRole === 'admin';

  useEffect(() => {
    if (!token) {
      setFavoriteTeamIds([]);
      return;
    }
    fetch(`${API_URL}/api/favorites`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : { teamIds: [] }))
      .then((data) => setFavoriteTeamIds(data.teamIds || []))
      .catch(() => setFavoriteTeamIds([]));
  }, [token]);

  const toggleFavoriteTeam = useCallback(
    async (teamId: number) => {
      if (!token) return;
      try {
        const res = await fetch(`${API_URL}/api/favorites/${teamId}/toggle`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setFavoriteTeamIds(data.teamIds || []);
        }
      } catch {
        return;
      }
    },
    [token]
  );

  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (!trimmed) {
      setMatchedTeams([]);
      setMatchedPlayers([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`${API_URL}/api/search?q=${encodeURIComponent(trimmed)}`)
        .then((res) => (res.ok ? res.json() : { teams: [], players: [] }))
        .then((data) => {
          setMatchedTeams(data.teams || []);
          setMatchedPlayers(data.players || []);
        })
        .catch(() => {
          setMatchedTeams([]);
          setMatchedPlayers([]);
        });
    }, 200);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const allNavigation = [
    { 
      name: isPublicUser ? 'Strona Główna Ligi' : 'Podsumowanie', 
      href: '/', 
      icon: LayoutDashboard,
      allowedRoles: ['guest', 'fan', 'referee', 'club_owner', 'organizer', 'admin'] as UserRole[]
    },
    { 
   name: 'Tryb Meczu (Live)', 
   href: '/referee-live', 
   icon: Flag,
   allowedRoles: ['referee'] as UserRole[]
    },
    { 
      name: 'Mój Klub', 
      href: '/my-club', 
      icon: Shield,
      allowedRoles: ['club_owner'] as UserRole[]
    },
    { 
      name: isPublicUser ? 'Terminarz Rozgrywek' : 'Terminarz (CSP)', 
      href: '/schedule', 
      icon: Calendar,
      allowedRoles: ['guest', 'fan', 'referee', 'club_owner', 'organizer', 'admin'] as UserRole[]
    },
    { 
      name: 'Tabele i Rankingi', 
      href: '/rankings', 
      icon: Trophy,
      allowedRoles: ['guest', 'fan', 'referee', 'club_owner', 'organizer', 'admin'] as UserRole[]
    },
    { 
      name: 'Relacje z Meczów', 
      href: '/news', 
      icon: FileText,
      allowedRoles: ['guest', 'fan', 'referee', 'club_owner', 'organizer', 'admin'] as UserRole[]
    },
    { 
      name: 'Obsada Sędziowska', 
      href: '/referees', 
      icon: Users,
      allowedRoles: ['referee', 'organizer', 'admin'] as UserRole[]
    },
    { 
      name: 'Wykrywanie Anomalii', 
      href: '/anomalies', 
      icon: ShieldAlert,
      allowedRoles: ['organizer', 'admin'] as UserRole[]
    },
    { 
      name: 'Ulubione Drużyny', 
      href: '/favorites', 
      icon: Heart,
      allowedRoles: ['fan'] as UserRole[]
    },
    { 
      name: 'Panel Administratora', 
      href: '/admin', 
      icon: ShieldCheck,
      allowedRoles: ['admin'] as UserRole[]
    },
  ];

  const visibleNavigation = allNavigation.filter((item) =>
    item.allowedRoles.includes(currentRole)
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setIsSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const activeRoleObj = ROLES_HIERARCHY.find((r) => r.id === currentRole) || ROLES_HIERARCHY[0];

  const handleSelectTeam = (teamId: number) => {
    setIsSearchFocused(false);
    setSearchQuery('');
    navigate(`/teams/${teamId}`);
  };

  const handleSelectPlayer = (playerId: number) => {
    setIsSearchFocused(false);
    setSearchQuery('');
    navigate(`/players/${playerId}`);
  };

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {sidebarOpen && (
        <div 
          className="fixed inset-0 z-40 bg-gray-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <div className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-white transform transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:inset-0 flex flex-col ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center justify-between h-16 px-6 bg-slate-950">
          <Link to="/" className="flex items-center space-x-2">
            <Trophy className="w-6 h-6 text-emerald-400" />
            <span className="text-lg font-bold tracking-wider">League Manager</span>
          </Link>
          <button className="lg:hidden text-gray-400 hover:text-white" onClick={() => setSidebarOpen(false)}>
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="px-4 py-6 space-y-1">
          <p className="px-2 text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
            Nawigacja
          </p>
          {visibleNavigation.map((item) => {
            const isActive = location.pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                to={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                  isActive 
                    ? 'bg-emerald-600 text-white' 
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className={`w-5 h-5 mr-3 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                {item.name}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white shadow-xs border-b border-gray-200 z-30">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between px-4 sm:px-6 py-3 gap-3">
            
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <button 
                  className="text-gray-500 hover:text-gray-700 lg:hidden mr-3"
                  onClick={() => setSidebarOpen(true)}
                >
                  <Menu className="w-6 h-6" />
                </button>
                <h1 className="text-base sm:text-lg font-bold text-gray-800 truncate">
                  {isPublicUser ? 'League Manager' : 'League Manager – Panel Zarządzania'}
                </h1>
              </div>
            </div>

            <div ref={searchContainerRef} className="relative flex-1 max-w-md mx-auto md:mx-4 w-full">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setIsSearchFocused(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setIsSearchFocused(true);
                  }}
                  placeholder='Szukaj klubu (np. "Orły") lub zawodnika (np. "Kowalski")...'
                  className="w-full pl-9 pr-8 py-1.5 text-xs sm:text-sm bg-gray-50 border border-gray-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {isSearchFocused && searchQuery.trim().length > 0 && (
                <div className="absolute left-0 right-0 mt-2 bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden z-50 max-h-96 overflow-y-auto">
                  {matchedTeams.length === 0 && matchedPlayers.length === 0 ? (
                    <div className="p-4 text-center text-xs text-gray-500">
                      Brak drużyn lub zawodników pasujących do frazy <strong>"{searchQuery}"</strong>
                    </div>
                  ) : (
                    <div className="divide-y divide-gray-100">
                      {matchedTeams.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                            Drużyny ({matchedTeams.length})
                          </p>
                          {matchedTeams.map((team) => (
                            <button
                              key={team.id}
                              onClick={() => handleSelectTeam(team.id)}
                              className="w-full flex items-center justify-between px-3 py-2 hover:bg-emerald-50 rounded-lg text-left transition-colors cursor-pointer group"
                            >
                              <div className="flex items-center space-x-2.5">
                                <div className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                                  <Shield className="w-4 h-4" />
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-gray-900 group-hover:text-emerald-700">
                                    {team.name}
                                  </p>
                                  <p className="text-[11px] text-gray-500">
                                    {team.leagueName} • ELO: {team.elo}
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-emerald-600" />
                            </button>
                          ))}
                        </div>
                      )}

                      {matchedPlayers.length > 0 && (
                        <div className="p-2">
                          <p className="px-2 py-1 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                            Zawodnicy ({matchedPlayers.length})
                          </p>
                          {matchedPlayers.map((player) => (
                            <button
                              key={player.id}
                              onClick={() => handleSelectPlayer(player.id)}
                              className="w-full flex items-center justify-between px-3 py-2 hover:bg-blue-50 rounded-lg text-left transition-colors cursor-pointer group"
                            >
                              <div className="flex items-center space-x-2.5">
                                <div className="w-7 h-7 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                                  {player.firstName[0]}
                                  {player.lastName[0]}
                                </div>
                                <div>
                                  <p className="text-xs font-bold text-gray-900 group-hover:text-blue-700">
                                    {player.firstName} {player.lastName}{' '}
                                    {player.nickname && (
                                      <span className="text-gray-400 font-normal">"{player.nickname}"</span>
                                    )}
                                  </p>
                                  <p className="text-[11px] text-gray-500">
                                    {player.teamName} • {player.position} (#{player.jerseyNumber})
                                  </p>
                                </div>
                              </div>
                              <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-600" />
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end space-x-2">
              {user ? (
                <>
                  <div className="text-right hidden sm:block mr-1">
                    <p className="text-xs font-bold text-gray-900 leading-tight">
                      {user.first_name} {user.last_name}
                    </p>
                    <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border mt-0.5 ${activeRoleObj.badgeColor}`}>
                      {activeRoleObj.label}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-red-50 hover:text-red-700 border border-gray-200 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5 mr-1.5" />
                    Wyloguj
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-bold text-gray-700 bg-gray-100 hover:bg-gray-200 transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5 mr-1.5" />
                    Zaloguj
                  </Link>
                  <Link
                    to="/register"
                    className="inline-flex items-center px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors"
                  >
                    <UserPlus className="w-3.5 h-3.5 mr-1.5" />
                    Rejestracja
                  </Link>
                </>
              )}
            </div>

          </div>
        </header>

        <main className="flex-1 p-6 overflow-y-auto">
          <Outlet
            context={
              {
                currentRole,
                canEdit,
                isPublicUser,
                favoriteTeamIds,
                toggleFavoriteTeam,
              } satisfies RoleContextType
            }
          />
        </main>

        {currentRole === 'guest' && !privacyAccepted && (
          <div className="bg-slate-900 text-white px-6 py-3.5 border-t border-slate-700 flex flex-col sm:flex-row items-center justify-between gap-4 z-40">
            <div className="flex items-center space-x-3 text-xs">
              <Lock className="w-5 h-5 text-emerald-400 flex-shrink-0" />
              <p className="text-slate-200 leading-relaxed">
                <strong>Polityka Prywatności i RODO:</strong> Korzystasz z publicznego widoku rozgrywek jako niezalogowany Gość. Wrażliwe dane zawodników zostały zanonimizowane po stronie serwera.
              </p>
            </div>
            <button
              onClick={() => setPrivacyAccepted(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-4 py-2 rounded-lg whitespace-nowrap cursor-pointer transition-colors"
            >
              Akceptuję politykę
            </button>
          </div>
        )}
      </div>
    </div>
  );
}