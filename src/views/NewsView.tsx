import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FileText,
  Sparkles,
  Edit3,
  Check,
  Calendar,
  Trophy,
  Star,
  ThumbsUp,
  Clock,
  Shield,
  Lock,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';
import { useAuth } from '../context/AuthContext';

import { API_URL } from '../config/api';

interface MatchReportItem {
  id: number;
  matchId: number;
  round: string;
  date: string;
  leagueName: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  score: string;
  refereeName: string;
  refereeNotes: string;
  title: string;
  lead: string;
  content: string;
  scorers: string[];
  cards: string[];
  mvpName: string;
  mvpPlayerId: number | null;
  fanVotes: number;
  generatedByAi?: boolean;
}

export function NewsView() {
  const { currentRole, canEdit } = useUserRole();
  const { token } = useAuth();

  const [reports, setReports] = useState<MatchReportItem[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [votedIds, setVotedIds] = useState<number[]>([]);

  const [editTitle, setEditTitle] = useState('');
  const [editLead, setEditLead] = useState('');
  const [editContent, setEditContent] = useState('');

  const fetchReports = useCallback(async () => {
    if (!token) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/news`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: MatchReportItem[] = data.reports || [];
      setReports(list);
      if (list.length > 0) {
        setSelectedId((prev) =>
          prev && list.some((r) => r.id === prev) ? prev : list[0].id
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  const activeReport =
    reports.find((r) => r.id === selectedId) || reports[0] || null;

  useEffect(() => {
    if (activeReport) {
      setEditTitle(activeReport.title);
      setEditLead(activeReport.lead);
      setEditContent(activeReport.content);
      setIsEditing(false);
    }
  }, [activeReport?.id]);

  if (currentRole === 'guest') {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-xs p-10 text-center max-w-lg mx-auto my-12 space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
          <Lock className="w-7 h-7 text-emerald-600" />
        </div>
        <h2 className="text-xl font-extrabold text-gray-900">
          Dostęp tylko dla zalogowanych użytkowników
        </h2>
        <p className="text-xs sm:text-sm text-gray-500 leading-relaxed">
          Musisz się zalogować, aby zobaczyć pełne relacje pomeczowe, szczegółowe
          opisy spotkań oraz głosować na zawodnika meczu (MVP).
        </p>
        <div className="pt-2">
          <Link
            to="/login"
            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2.5 rounded-xl inline-flex items-center transition-colors"
          >
            <LogIn className="w-4 h-4 mr-2" />
            Przejdź do logowania
          </Link>
        </div>
      </div>
    );
  }

  const handleSaveEdit = async () => {
    if (!token || !activeReport) return;
    const res = await fetch(`${API_URL}/api/news/${activeReport.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        title: editTitle,
        lead: editLead,
        content: editContent,
      }),
    });
    if (res.ok) {
      const updated: MatchReportItem = await res.json();
      setReports((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      setIsEditing(false);
    }
  };

  const handleRegenerateAi = async () => {
    if (!token || !activeReport) return;
    setIsRegenerating(true);
    try {
      const res = await fetch(
        `${API_URL}/api/news/${activeReport.id}/regenerate`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      if (res.ok) {
        const updated: MatchReportItem = await res.json();
        setReports((prev) =>
          prev.map((r) => (r.id === updated.id ? updated : r))
        );
        setEditTitle(updated.title);
        setEditLead(updated.lead);
        setEditContent(updated.content);
        setIsEditing(false);
      }
    } finally {
      setIsRegenerating(false);
    }
  };

  const handleVoteFanMvp = async (reportId: number) => {
    if (!token || votedIds.includes(reportId)) return;
    const res = await fetch(`${API_URL}/api/news/${reportId}/vote`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      const updated: MatchReportItem = await res.json();
      setVotedIds((prev) => [...prev, reportId]);
      setReports((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
    }
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        Ładowanie relacji pomeczowych...
      </div>
    );
  }

  if (!activeReport) {
    return (
      <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-sm text-gray-500">
        {currentRole === 'referee'
          ? 'Brak opublikowanych relacji ze spotkań, które sędziowałeś.'
          : 'Brak opublikowanych relacji meczowych w bazie.'}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div className="flex items-center space-x-2">
          <FileText className="w-5 h-5 text-emerald-600" />
          <h2 className="text-xl font-bold text-gray-900">
            {canEdit
              ? 'Redakcja Relacji Pomeczowych'
              : currentRole === 'referee'
              ? 'Relacje z Twoich Meczów'
              : 'Centrum Prasowe – Relacje Pomeczowe'}
          </h2>
        </div>
        <p className="text-xs text-gray-500 mt-1">
          {canEdit
            ? 'Weryfikuj, regeneruj przez AI i edytuj raporty wygenerowane na podstawie protokołu sędziowskiego.'
            : currentRole === 'referee'
            ? 'Podgląd opublikowanych relacji wyłącznie ze spotkań, które prowadziłeś.'
            : 'Przeglądaj podsumowania spotkań, strzelców bramek oraz oficjalne statystyki meczowe.'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-3">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">
            Opublikowane relacje ({reports.length})
          </h3>
          {reports.map((report) => {
            const isSelected = report.id === activeReport.id;
            return (
              <button
                key={report.id}
                onClick={() => setSelectedId(report.id)}
                className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white border-emerald-500 ring-2 ring-emerald-500/20 shadow-sm'
                    : 'bg-white border-gray-100 hover:border-gray-300'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-gray-400 mb-2">
                  <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                    {report.round}
                  </span>
                  <span className="flex items-center">
                    <Calendar className="w-3 h-3 mr-1" /> {report.date}
                  </span>
                </div>

                <div className="flex items-center justify-between bg-slate-900 text-white px-3.5 py-2.5 rounded-lg mb-2.5">
                  <span className="text-xs font-bold truncate max-w-[100px]">
                    {report.homeTeam}
                  </span>
                  <span className="text-sm font-extrabold text-emerald-400 px-2">
                    {report.score}
                  </span>
                  <span className="text-xs font-bold truncate max-w-[100px] text-right">
                    {report.awayTeam}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                  {report.title}
                </h4>
              </button>
            );
          })}
        </div>

        <div className="lg:col-span-2">
          <article className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 mb-4">
                <span className="font-semibold bg-white/10 px-3 py-1 rounded-full">
                  {activeReport.leagueName} • {activeReport.round}
                </span>
                <span className="flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                  {activeReport.date} • Sędzia: {activeReport.refereeName}
                </span>
              </div>

              <div className="grid grid-cols-3 items-center text-center bg-black/25 backdrop-blur-xs p-4 rounded-xl border border-white/10">
                <Link
                  to={`/teams/${activeReport.homeTeamId}`}
                  className="hover:text-emerald-300 transition-colors flex flex-col items-center space-y-1"
                >
                  <Shield className="w-7 h-7 text-emerald-400" />
                  <span className="text-sm sm:text-base font-extrabold">
                    {activeReport.homeTeam}
                  </span>
                  <span className="text-[10px] text-slate-400">Gospodarz</span>
                </Link>

                <div>
                  <span className="text-3xl sm:text-4xl font-black tracking-wider text-emerald-400">
                    {activeReport.score}
                  </span>
                  <p className="text-[10px] uppercase tracking-widest text-slate-300 mt-1">
                    Koniec meczu (50')
                  </p>
                </div>

                <Link
                  to={`/teams/${activeReport.awayTeamId}`}
                  className="hover:text-emerald-300 transition-colors flex flex-col items-center space-y-1"
                >
                  <Shield className="w-7 h-7 text-blue-400" />
                  <span className="text-sm sm:text-base font-extrabold">
                    {activeReport.awayTeam}
                  </span>
                  <span className="text-[10px] text-slate-400">Gość</span>
                </Link>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {canEdit && (
                <div className="bg-amber-50 border border-amber-200 px-4 py-3 rounded-xl space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center text-xs text-amber-900">
                      <Sparkles className="w-4 h-4 text-amber-600 mr-2 flex-shrink-0" />
                      <span>
                        <strong>Panel Organizatora:</strong>{' '}
                        {activeReport.generatedByAi
                          ? 'Wygenerowano przez Gemini AI'
                          : 'Wygenerowano szablonem lokalnym (podłącz GEMINI_API_KEY w backend/.env)'}
                      </span>
                    </div>

                    <div className="flex items-center space-x-2">
                      <button
                        onClick={handleRegenerateAi}
                        disabled={isRegenerating}
                        className="text-xs font-bold text-indigo-700 hover:text-indigo-800 bg-white px-3 py-1.5 rounded-lg border border-indigo-200 flex items-center cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 mr-1 ${
                            isRegenerating ? 'animate-spin' : ''
                          }`}
                        />
                        {isRegenerating
                          ? 'Generowanie...'
                          : 'Wygeneruj ponownie (AI)'}
                      </button>

                      {!isEditing ? (
                        <button
                          onClick={() => setIsEditing(true)}
                          className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-white px-3 py-1.5 rounded-lg border border-emerald-200 flex items-center cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5 mr-1" /> Edytuj tekst
                        </button>
                      ) : (
                        <button
                          onClick={handleSaveEdit}
                          className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg flex items-center cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" /> Zapisz zmiany
                        </button>
                      )}
                    </div>
                  </div>

                  {activeReport.refereeNotes && (
                    <div className="text-[11px] text-amber-950 bg-white/80 border border-amber-200/70 rounded-lg px-3 py-2">
                      <strong className="uppercase text-[10px] text-amber-700 block mb-0.5">
                        Prywatna notatka sędziego (niewidoczna dla kibiców):
                      </strong>
                      <span className="whitespace-pre-line">
                        {activeReport.refereeNotes}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {!isEditing ? (
                <div className="space-y-4">
                  <h1 className="text-xl sm:text-2xl font-extrabold text-gray-900 leading-tight">
                    {activeReport.title}
                  </h1>
                  <p className="text-sm sm:text-base font-semibold text-gray-700 leading-relaxed border-l-4 border-emerald-500 pl-4 py-1 bg-gray-50/60 rounded-r-lg">
                    {activeReport.lead}
                  </p>
                  <div className="space-y-3 text-sm text-gray-600 leading-relaxed whitespace-pre-line">
                    {activeReport.content}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Tytuł
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Lead
                    </label>
                    <textarea
                      rows={2}
                      value={editLead}
                      onChange={(e) => setEditLead(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Treść relacji
                    </label>
                    <textarea
                      rows={6}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-3 text-sm outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-gray-100">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100 space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2 flex items-center">
                      <Trophy className="w-4 h-4 text-emerald-600 mr-1.5" />
                      Strzelcy bramek ({activeReport.scorers.length})
                    </h4>
                    {activeReport.scorers.length === 0 ? (
                      <p className="text-xs text-gray-400">
                        Brak strzelców w protokole.
                      </p>
                    ) : (
                      <ul className="space-y-1.5 text-xs text-gray-700 font-medium">
                        {activeReport.scorers.map((scorer, i) => (
                          <li key={i} className="flex items-center">
                            <span className="w-2 h-2 rounded-full bg-emerald-500 mr-2 flex-shrink-0" />
                            {scorer}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {activeReport.cards.length > 0 && (
                    <div className="pt-2 border-t border-gray-200/70">
                      <h4 className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                        Kartki ({activeReport.cards.length})
                      </h4>
                      <ul className="space-y-1 text-xs text-gray-600">
                        {activeReport.cards.map((card, i) => (
                          <li key={i} className="flex items-center">
                            <span className="w-2 h-2 rounded-full bg-amber-500 mr-2 flex-shrink-0" />
                            {card}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2 flex items-center">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500 mr-1.5" />
                      Zawodnik Meczu (MVP)
                    </h4>
                    {activeReport.mvpPlayerId ? (
                      <Link
                        to={`/players/${activeReport.mvpPlayerId}`}
                        className="text-sm font-extrabold text-gray-900 hover:text-emerald-600 underline decoration-emerald-400/60"
                      >
                        {activeReport.mvpName}
                      </Link>
                    ) : (
                      <span className="text-sm font-extrabold text-gray-900">
                        {activeReport.mvpName}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-amber-200/60 flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-900">
                      Głosy kibiców: <strong>{activeReport.fanVotes}</strong>
                    </span>
                    {currentRole === 'fan' && (
                      <button
                        onClick={() => handleVoteFanMvp(activeReport.id)}
                        disabled={votedIds.includes(activeReport.id)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold flex items-center transition-colors ${
                          votedIds.includes(activeReport.id)
                            ? 'bg-emerald-100 text-emerald-800 cursor-default'
                            : 'bg-amber-500 hover:bg-amber-600 text-white cursor-pointer'
                        }`}
                      >
                        <ThumbsUp className="w-3.5 h-3.5 mr-1" />
                        {votedIds.includes(activeReport.id)
                          ? 'Oddano głos!'
                          : 'Poprzyj MVP (+1)'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}