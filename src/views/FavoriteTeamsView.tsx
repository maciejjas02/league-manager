import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Heart,
  Calendar,
  Clock,
  MapPin,
  Shield,
  Plus,
  Check,
  History,
  FileText,
  AlertCircle,
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

interface FavoriteTeamOption {
  id: number;
  name: string;
  shortName: string;
  leagueName: string;
  elo: number;
  points: number;
}

interface FavoriteUpcomingMatch {
  id: number;
  round: string;
  leagueName: string;
  matchDate: string;
  timeSlot: string;
  pitchName: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
}

interface FavoriteRecentMatch {
  id: number;
  round: string;
  leagueName: string;
  matchDate: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  homeScore: number;
  awayScore: number;
  hasNewsReport: boolean;
}

export function FavoriteTeamsView() {
  const { currentRole, favoriteTeamIds, toggleFavoriteTeam } = useUserRole();
  const { token } = useAuth();

  const [teams, setTeams] = useState<FavoriteTeamOption[]>([]);
  const [upcomingMatches, setUpcomingMatches] = useState<FavoriteUpcomingMatch[]>([]);
  const [recentMatches, setRecentMatches] = useState<FavoriteRecentMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDashboard = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const res = await fetch(`${API_URL}/api/favorites/dashboard`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setTeams(data.teams || []);
      setUpcomingMatches(data.upcomingMatches || []);
      setRecentMatches(data.recentMatches || []);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard, favoriteTeamIds]);

  const handleToggle = async (teamId: number) => {
    await toggleFavoriteTeam(teamId);
  };

  if (currentRole !== 'fan') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Zakładka Strefy Kibica</h2>
        <p className="text-xs text-gray-500 mt-1">
          Obserwowanie ulubionych drużyn jest dostępne dla zalogowanych kont z rolą Kibic.
        </p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie Twoich ulubionych drużyn...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2">
            <Heart className="w-5 h-5 fill-red-500 text-red-500" />
            <h2 className="text-xl font-bold text-gray-900">Ulubione Drużyny</h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            Wybierz kluby, które chcesz śledzić. Zostaną wyróżnione na czerwono z serduszkiem w tabelach ligowych, a poniżej zobaczysz ich mecze.
          </p>
        </div>
        <span className="text-xs font-bold text-red-600 bg-red-50 px-3 py-1.5 rounded-lg border border-red-100 whitespace-nowrap">
          Obserwowane kluby: {favoriteTeamIds.length}
        </span>
      </div>

      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">
          Wybierz kluby do obserwowania ({teams.length})
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {teams.map((team) => {
            const isFav = favoriteTeamIds.includes(team.id);
            return (
              <div
                key={team.id}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition-all ${
                  isFav
                    ? 'bg-red-50/60 border-red-300'
                    : 'bg-gray-50/60 border-gray-200 hover:border-gray-300'
                }`}
              >
                <Link to={`/teams/${team.id}`} className="flex items-center space-x-2.5 min-w-0">
                  <Heart
                    className={`w-4 h-4 flex-shrink-0 ${
                      isFav ? 'fill-red-500 text-red-500' : 'text-gray-400'
                    }`}
                  />
                  <div className="truncate">
                    <p className={`text-xs font-bold truncate ${isFav ? 'text-red-600' : 'text-gray-900'}`}>
                      {team.name}
                    </p>
                    <p className="text-[10px] text-gray-500 truncate">
                      {team.leagueName} • {team.points} pkt
                    </p>
                  </div>
                </Link>

                <button
                  onClick={() => handleToggle(team.id)}
                  className={`ml-2 px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center cursor-pointer transition-colors flex-shrink-0 ${
                    isFav
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-white text-gray-700 border border-gray-300 hover:bg-gray-100'
                  }`}
                >
                  {isFav ? (
                    <>
                      <Check className="w-3 h-3 mr-1" /> Obserwujesz
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3 mr-1" /> Obserwuj
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-bold text-gray-800 flex items-center">
          <Calendar className="w-4 h-4 text-emerald-600 mr-2" />
          Nadchodzące mecze Twoich ulubionych drużyn ({upcomingMatches.length})
        </h3>

        {favoriteTeamIds.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
            Nie wybrałeś jeszcze żadnej ulubionej drużyny. Kliknij <strong>Obserwuj</strong> przy wybranym klubie powyżej.
          </div>
        ) : upcomingMatches.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
            Twoje obserwowane drużyny nie mają obecnie zaplanowanych nadchodzących spotkań.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {upcomingMatches.map((match) => {
              const isHomeFav = favoriteTeamIds.includes(match.homeTeamId);
              const isAwayFav = favoriteTeamIds.includes(match.awayTeamId);

              return (
                <div
                  key={match.id}
                  className="bg-white rounded-xl border border-gray-100 p-5 shadow-xs"
                >
                  <div className="flex items-center justify-between text-xs text-gray-500 pb-3 mb-4 border-b border-gray-100">
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                      {match.round} • {match.leagueName}
                    </span>
                    <span className="flex items-center font-semibold">
                      <Clock className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                      {match.matchDate}, {match.timeSlot}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 items-center text-center my-4">
                    <Link
                      to={`/teams/${match.homeTeamId}`}
                      className="flex flex-col items-center space-y-1.5 group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                        <Shield className={`w-5 h-5 ${isHomeFav ? 'text-red-500' : ''}`} />
                      </div>
                      <span
                        className={`text-xs sm:text-sm font-extrabold flex items-center justify-center ${
                          isHomeFav ? 'text-red-600' : 'text-gray-900'
                        }`}
                      >
                        {isHomeFav && <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500 mr-1 flex-shrink-0" />}
                        {match.homeTeam}
                      </span>
                    </Link>

                    <div>
                      <span className="text-base font-black text-slate-800 bg-gray-100 px-3 py-1 rounded-lg border border-gray-200">
                        VS
                      </span>
                    </div>

                    <Link
                      to={`/teams/${match.awayTeamId}`}
                      className="flex flex-col items-center space-y-1.5 group"
                    >
                      <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                        <Shield className={`w-5 h-5 ${isAwayFav ? 'text-red-500' : ''}`} />
                      </div>
                      <span
                        className={`text-xs sm:text-sm font-extrabold flex items-center justify-center ${
                          isAwayFav ? 'text-red-600' : 'text-gray-900'
                        }`}
                      >
                        {isAwayFav && <Heart className="w-3.5 h-3.5 fill-red-500 text-red-500 mr-1 flex-shrink-0" />}
                        {match.awayTeam}
                      </span>
                    </Link>
                  </div>

                  <div className="pt-3 mt-4 border-t border-gray-100 flex items-center text-xs text-gray-600">
                    <MapPin className="w-4 h-4 text-emerald-600 mr-1.5" />
                    <span>{match.pitchName}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {recentMatches.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-gray-800 flex items-center">
            <History className="w-4 h-4 text-slate-600 mr-2" />
            Ostatnie wyniki Twoich drużyn ({recentMatches.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {recentMatches.map((m) => {
              const isHomeFav = favoriteTeamIds.includes(m.homeTeamId);
              const isAwayFav = favoriteTeamIds.includes(m.awayTeamId);
              return (
                <div
                  key={m.id}
                  className="bg-white rounded-xl border border-gray-100 p-4 shadow-xs flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] text-gray-400 font-semibold mb-1">
                      {m.round} • {m.matchDate}
                    </p>
                    <p className="text-xs sm:text-sm font-bold text-gray-900 truncate">
                      <span className={isHomeFav ? 'text-red-600' : ''}>{m.homeTeam}</span>
                      {' vs '}
                      <span className={isAwayFav ? 'text-red-600' : ''}>{m.awayTeam}</span>
                    </p>
                  </div>

                  <div className="flex items-center space-x-2 flex-shrink-0">
                    <span className="text-sm font-black bg-slate-900 text-emerald-400 px-3 py-1 rounded-lg">
                      {m.homeScore} : {m.awayScore}
                    </span>
                    {m.hasNewsReport && (
                      <Link
                        to="/news"
                        className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                        title="Przeczytaj relację"
                      >
                        <FileText className="w-4 h-4" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}