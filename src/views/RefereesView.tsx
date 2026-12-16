import { useState, useEffect, useCallback } from 'react';
import {
  UserCheck,
  Flame,
  Scale,
  CheckCircle2,
  XCircle,
  Send,
  Sparkles,
  Calendar,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useUserRole } from '../components/DashboardLayout';

import { API_URL } from '../config/api';

interface RefereeCardItem {
  id: number;
  userId: number;
  name: string;
  licenseLevel: string;
  experiencePoints: number;
  isAvailable: boolean;
  assignedCount: number;
}

interface RefereeApplicationItem {
  id: number;
  refereeId: number;
  refereeName: string;
  licenseLevel: string;
  experiencePoints: number;
  status: 'Oczekuje' | 'Zaakceptowana' | 'Odrzucona';
  note: string;
}

interface RefereeMatchCard {
  id: number;
  matchday: number;
  leagueName: string;
  homeTeam: string;
  awayTeam: string;
  matchDate: string;
  timeSlot: string;
  pitchName: string;
  temperature: number;
  riskFactors: string[];
  suggestedRefereeId: number | null;
  suggestedRefereeName: string;
  reasoning: string;
  assignedRefereeId: number | null;
  assignedRefereeName: string | null;
  myApplication: { id: number; status: string; note: string } | null;
  applications: RefereeApplicationItem[];
}

export function RefereesView() {
  const { token, currentRole } = useAuth();
  const { canEdit } = useUserRole();

  const [referees, setReferees] = useState<RefereeCardItem[]>([]);
  const [matches, setMatches] = useState<RefereeMatchCard[]>([]);
  const [myRefereeId, setMyRefereeId] = useState<number | null>(null);
  const [myAvailability, setMyAvailability] = useState<boolean>(true);
  const [applyNotes, setApplyNotes] = useState<Record<number, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/referees/overview`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setReferees(data.referees || []);
      setMatches(data.matches || []);
      setMyRefereeId(data.myRefereeId ?? null);
      setMyAvailability(Boolean(data.myAvailability));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const handleToggleMyAvailability = async () => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/referees/me/availability`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ is_available: !myAvailability }),
    });
    if (res.ok) {
      setFeedback(!myAvailability ? 'Ustawiono status: Dostępny do obsady.' : 'Ustawiono status: Niedostępny.');
      fetchOverview();
    }
  };

  const handleApply = async (matchId: number) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/referees/matches/${matchId}/apply`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ note: applyNotes[matchId] || '' }),
    });
    if (res.ok) {
      setFeedback('Zgłoszono Twoją kandydaturę do prowadzenia tego meczu.');
      fetchOverview();
    }
  };

  const handleWithdraw = async (matchId: number) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/referees/matches/${matchId}/apply`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setFeedback('Wycofano kandydaturę z tego spotkania.');
      fetchOverview();
    }
  };

  const handleDecideApplication = async (
    appId: number,
    decision: 'Zaakceptowana' | 'Odrzucona'
  ) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/referees/applications/${appId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ status: decision }),
    });
    if (res.ok) {
      setFeedback(
        decision === 'Zaakceptowana'
          ? 'Kandydatura zaakceptowana - arbiter został przypisany do spotkania.'
          : 'Kandydatura została odrzucona.'
      );
      fetchOverview();
    }
  };

  const handleManualAssign = async (matchId: number, refereeId: number | null) => {
    if (!token) return;
    const res = await fetch(`${API_URL}/api/referees/matches/${matchId}/assign`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ referee_id: refereeId }),
    });
    if (res.ok) {
      setFeedback('Zaktualizowano obsadę sędziowską meczu.');
      fetchOverview();
    }
  };

  if (currentRole !== 'referee' && !canEdit) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-8 text-center max-w-md mx-auto my-10">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
        <p className="font-bold text-gray-900">Brak dostępu do modułu Obsady Sędziowskiej.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie kadry sędziowskiej i nadchodzących spotkań...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            Obsada Sędziowska i System Ekspercki
          </h2>
          <p className="text-xs text-gray-500 mt-1">
            {canEdit
              ? 'AI sugeruje arbitra na podstawie temperatury meczu i doświadczenia, ale ostateczny wybór należy do Organizatora.'
              : 'Przeglądaj nadchodzące mecze, zgłaszaj swoją kandydaturę i zarządzaj własną dostępnością.'}
          </p>
        </div>

        {currentRole === 'referee' && (
          <button
            onClick={handleToggleMyAvailability}
            className={`px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
              myAvailability
                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                : 'bg-red-100 text-red-800 border border-red-300 hover:bg-red-200'
            }`}
          >
            Twój status: {myAvailability ? 'Dostępny' : 'Niedostępny'} (Kliknij, aby zmienić)
          </button>
        )}
      </div>

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 px-4 py-3 rounded-xl text-xs font-semibold flex items-center justify-between">
          <span className="flex items-center">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 mr-2" />
            {feedback}
          </span>
          <button onClick={() => setFeedback(null)} className="underline text-xs cursor-pointer">
            OK
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100 bg-gray-50 flex items-center">
              <UserCheck className="w-5 h-5 text-emerald-600 mr-2" />
              <h3 className="font-bold text-gray-800 text-sm">Kadra Sędziowska ({referees.length})</h3>
            </div>

            <div className="divide-y divide-gray-100">
              {referees.map((ref) => (
                <div key={ref.id} className="p-4 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {ref.name}
                      {ref.id === myRefereeId && (
                        <span className="ml-1.5 text-[10px] font-bold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                          Ty
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-gray-500">
                      Licencja: <strong>{ref.licenseLevel}</strong> • Doświadczenie: {ref.experiencePoints}/100
                    </p>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        ref.isAvailable
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {ref.isAvailable ? 'Dostępny' : 'Niedostępny'}
                    </span>
                    <p className="text-[11px] text-gray-400 mt-1">Mecze: {ref.assignedCount}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-4">
          {matches.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-100 p-8 text-center text-sm text-gray-500">
              Brak zaplanowanych meczów do obsadzenia. Wygeneruj nową kolejkę w zakładce Terminarz.
            </div>
          ) : (
            matches.map((match) => {
              const tempBadge =
                match.temperature >= 75
                  ? 'bg-red-100 text-red-700 border-red-200'
                  : match.temperature >= 50
                  ? 'bg-amber-100 text-amber-800 border-amber-200'
                  : 'bg-emerald-100 text-emerald-800 border-emerald-200';

              return (
                <div
                  key={match.id}
                  className="bg-white rounded-xl shadow-xs border border-gray-100 overflow-hidden"
                >
                  <div className="px-5 py-4 bg-slate-50 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {match.matchday}. Kolejka • {match.leagueName}
                      </span>
                      <h4 className="text-base font-extrabold text-gray-900 mt-1">
                        {match.homeTeam} vs {match.awayTeam}
                      </h4>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500 mt-0.5">
                        <span className="flex items-center">
                          <Calendar className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          {match.matchDate}, {match.timeSlot}
                        </span>
                        <span className="flex items-center">
                          <MapPin className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                          {match.pitchName}
                        </span>
                      </div>
                    </div>

                    <div className={`px-3 py-1.5 rounded-xl border text-xs font-extrabold flex items-center ${tempBadge}`}>
                      <Flame className="w-4 h-4 mr-1.5" />
                      Temperatura: {match.temperature}/100
                    </div>
                  </div>

                  <div className="p-5 space-y-4">
                    <div className="bg-indigo-50/60 border border-indigo-100 rounded-xl p-3.5 text-xs space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-indigo-950 flex items-center">
                          <Sparkles className="w-4 h-4 text-indigo-600 mr-1.5" />
                          Propozycja AI: {match.suggestedRefereeName}
                        </span>
                        {canEdit && match.suggestedRefereeId && match.assignedRefereeId !== match.suggestedRefereeId && (
                          <button
                            onClick={() => handleManualAssign(match.id, match.suggestedRefereeId)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer"
                          >
                            Zastosuj wybór AI
                          </button>
                        )}
                      </div>
                      <p className="text-indigo-900/80">{match.reasoning}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {match.riskFactors.map((rf, idx) => (
                          <span
                            key={idx}
                            className="bg-white text-indigo-800 border border-indigo-200 px-2 py-0.5 rounded text-[10px] font-semibold"
                          >
                            {rf}
                          </span>
                        ))}
                      </div>
                    </div>

                    {canEdit ? (
                      <div className="space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-gray-50 p-3 rounded-xl border border-gray-200">
                          <span className="text-xs font-bold text-gray-700 flex items-center">
                            <Scale className="w-4 h-4 text-emerald-600 mr-1.5" />
                            Wybrany arbiter meczu (decyzja Organizatora):
                          </span>
                          <select
                            value={match.assignedRefereeId ?? ''}
                            onChange={(e) =>
                              handleManualAssign(
                                match.id,
                                e.target.value ? Number(e.target.value) : null
                              )
                            }
                            className="bg-white border border-gray-300 rounded-lg px-3 py-1.5 text-xs font-bold text-gray-900 outline-none cursor-pointer"
                          >
                            <option value="">-- Nieprzypisany --</option>
                            {referees.map((ref) => (
                              <option key={ref.id} value={ref.id}>
                                {ref.name} ({ref.licenseLevel}, {ref.experiencePoints} pkt)
                                {!ref.isAvailable ? ' [Niedostępny]' : ''}
                              </option>
                            ))}
                          </select>
                        </div>

                        {match.applications.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[11px] font-bold uppercase text-gray-400">
                              Kandydatury zgłoszone przez sędziów ({match.applications.length})
                            </p>
                            {match.applications.map((app) => (
                              <div
                                key={app.id}
                                className="flex flex-wrap items-center justify-between gap-2 bg-amber-50/50 border border-amber-200/80 px-3.5 py-2.5 rounded-xl text-xs"
                              >
                                <div>
                                  <p className="font-bold text-gray-900">
                                    {app.refereeName}{' '}
                                    <span className="text-gray-500 font-normal">
                                      ({app.licenseLevel}, {app.experiencePoints} pkt)
                                    </span>
                                  </p>
                                  {app.note && (
                                    <p className="text-[11px] text-gray-600 mt-0.5">Uwaga: {app.note}</p>
                                  )}
                                </div>

                                <div className="flex items-center space-x-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      app.status === 'Zaakceptowana'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : app.status === 'Odrzucona'
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-amber-100 text-amber-800'
                                    }`}
                                  >
                                    {app.status}
                                  </span>

                                  {app.status === 'Oczekuje' && (
                                    <>
                                      <button
                                        onClick={() => handleDecideApplication(app.id, 'Zaakceptowana')}
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center cursor-pointer"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Akceptuj
                                      </button>
                                      <button
                                        onClick={() => handleDecideApplication(app.id, 'Odrzucona')}
                                        className="bg-white hover:bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center cursor-pointer"
                                      >
                                        <XCircle className="w-3.5 h-3.5 mr-1" /> Odrzuć
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="pt-2 border-t border-gray-100 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-gray-600">
                            Aktualny arbiter:{' '}
                            <strong className="text-gray-900">
                              {match.assignedRefereeName || 'Nieprzypisany'}
                            </strong>
                          </span>

                          {match.assignedRefereeId === myRefereeId ? (
                            <span className="bg-emerald-100 text-emerald-800 font-bold px-3 py-1 rounded-lg flex items-center">
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Przypisano Cię do tego meczu
                            </span>
                          ) : match.myApplication ? (
                            <div className="flex items-center space-x-2">
                              <span
                                className={`px-2.5 py-1 rounded-lg font-bold ${
                                  match.myApplication.status === 'Zaakceptowana'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : match.myApplication.status === 'Odrzucona'
                                    ? 'bg-red-100 text-red-700'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                Twoja kandydatura: {match.myApplication.status}
                              </span>
                              {match.myApplication.status === 'Oczekuje' && (
                                <button
                                  onClick={() => handleWithdraw(match.id)}
                                  className="text-red-600 hover:underline font-bold cursor-pointer"
                                >
                                  Wycofaj
                                </button>
                              )}
                            </div>
                          ) : null}
                        </div>

                        {match.assignedRefereeId !== myRefereeId && !match.myApplication && (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={applyNotes[match.id] || ''}
                              onChange={(e) =>
                                setApplyNotes((prev) => ({ ...prev, [match.id]: e.target.value }))
                              }
                              placeholder="Opcjonalna uwaga do Organizatora (np. mogę dojechać od 17:30)..."
                              className="flex-1 bg-gray-50 border border-gray-300 rounded-xl px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                            <button
                              onClick={() => handleApply(match.id)}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center cursor-pointer whitespace-nowrap"
                            >
                              <Send className="w-3.5 h-3.5 mr-1.5" />
                              Zgłoś kandydaturę
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}