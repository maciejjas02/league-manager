import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, UserX, CheckCircle2, Ban, ShieldAlert } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

interface AnomalyItem {
  id: number;
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;
  matchLabel: string;
  matchDate: string;
  confidence: number;
  reason: string;
  goals: number;
  assists: number;
  minutesPlayed: number;
  rating: number;
  adminStatus: string;
  isPlayerSuspended: boolean;
}

export function AnomaliesView() {
  const { token, currentRole } = useAuth();
  const [anomalies, setAnomalies] = useState<AnomalyItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchAnomalies = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/anomalies`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setAnomalies(data.anomalies || []);
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchAnomalies();
  }, [fetchAnomalies]);

  const handleDecision = async (statId: number, decision: 'Zatwierdzony' | 'Gracz na lewo') => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/anomalies/${statId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ decision }),
    });
    if (res.ok) {
      fetchAnomalies();
    }
  };

  if (currentRole !== 'organizer' && currentRole !== 'admin') {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <ShieldAlert className="w-10 h-10 text-red-500 mx-auto mb-2" />
        <p className="font-bold text-gray-900">Moduł dostępny wyłącznie dla Organizatora i Administratora.</p>
      </div>
    );
  }

  const pendingCount = anomalies.filter((a) => a.adminStatus === 'Oczekuje').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Wykrywanie Anomalii (Isolation Forest)</h2>
          <p className="text-xs text-gray-500 mt-1">
            Model scikit-learn analizuje statystyki meczowe po każdym gwizdku, aby wyłapać podejrzane skoki formy („gracze na lewo”).
          </p>
        </div>
        <div className="bg-red-50 text-red-700 px-4 py-2 rounded-xl flex items-center text-xs font-bold border border-red-100">
          <AlertTriangle className="w-4 h-4 mr-2" />
          Oczekujące na decyzję: {pendingCount}
        </div>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
          Ładowanie alertów z bazy danych...
        </div>
      ) : anomalies.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
          Brak wykrytych anomalii w bazie.
        </div>
      ) : (
        <div className="grid gap-5">
          {anomalies.map((item) => (
            <div key={item.id} className="bg-white rounded-xl shadow-xs border border-gray-200 overflow-hidden">
              <div className="bg-slate-50 border-b border-gray-200 px-6 py-4 flex flex-wrap justify-between items-center gap-3">
                <div className="flex items-center space-x-3">
                  <div className="bg-red-100 p-2 rounded-full">
                    <UserX className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <Link
                      to={`/players/${item.playerId}`}
                      className="font-bold text-gray-900 hover:text-emerald-600 hover:underline"
                    >
                      {item.playerName}
                    </Link>
                    <p className="text-xs text-gray-500">
                      {item.teamName} • {item.matchLabel} • {item.matchDate}
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-4">
                  <div className="text-right">
                    <span className="text-[10px] uppercase font-bold text-gray-400 block">
                      Pewność Isolation Forest
                    </span>
                    <span className={`text-sm font-extrabold ${item.confidence >= 90 ? 'text-red-600' : 'text-amber-600'}`}>
                      {item.confidence}%
                    </span>
                  </div>

                  <span
                    className={`px-3 py-1 rounded-full text-xs font-bold ${
                      item.adminStatus === 'Oczekuje'
                        ? 'bg-amber-100 text-amber-800'
                        : item.adminStatus === 'Zatwierdzony'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {item.adminStatus}
                  </span>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs text-gray-700 bg-gray-50 p-3 rounded-lg border border-gray-100">
                  <strong>Diagnoza algorytmu:</strong> {item.reason}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                  <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-100">
                    <p className="text-[10px] uppercase font-bold text-emerald-700">Bramki</p>
                    <p className="text-xl font-extrabold text-emerald-700">{item.goals}</p>
                  </div>
                  <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-100">
                    <p className="text-[10px] uppercase font-bold text-blue-700">Asysty</p>
                    <p className="text-xl font-extrabold text-blue-700">{item.assists}</p>
                  </div>
                  <div className="bg-gray-50 p-3 rounded-xl border border-gray-100">
                    <p className="text-[10px] uppercase font-bold text-gray-500">Minuty</p>
                    <p className="text-xl font-extrabold text-gray-800">{item.minutesPlayed}'</p>
                  </div>
                  <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-100">
                    <p className="text-[10px] uppercase font-bold text-amber-800">Nota</p>
                    <p className="text-xl font-extrabold text-amber-700">{item.rating.toFixed(1)}</p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-gray-100">
                  <button
                    onClick={() => handleDecision(item.id, 'Zatwierdzony')}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4 mr-1.5" />
                    Zatwierdź (czysty występ)
                  </button>
                  <button
                    onClick={() => handleDecision(item.id, 'Gracz na lewo')}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 hover:bg-red-700 text-white flex items-center cursor-pointer"
                  >
                    <Ban className="w-4 h-4 mr-1.5" />
                    Gracz na lewo (Zawieś w bazie)
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}