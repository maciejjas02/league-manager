import { useState } from 'react';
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
  Eye,
  Clock,
  Shield
} from 'lucide-react';
import { useUserRole } from '../components/DashboardLayout';

interface MatchReport {
  id: number;
  round: string;
  date: string;
  leagueName: string;
  homeTeamId: number;
  homeTeam: string;
  awayTeamId: number;
  awayTeam: string;
  score: string;
  mvpPlayerId: number;
  mvpName: string;
  scorers: string[];
  cards: string[];
  title: string;
  lead: string;
  content: string;
  readingTime: string;
  fanVotes: number;
  refereeNotes: string;
}

const INITIAL_REPORTS: MatchReport[] = [
  {
    id: 1,
    round: '12. Kolejka',
    date: '06.11.2026, 20:00',
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 1,
    homeTeam: 'FC Orły Warszawa',
    awayTeamId: 2,
    awayTeam: 'Sparta Wwa',
    score: '4 : 2',
    mvpPlayerId: 101,
    mvpName: 'Jan Kowalski (FC Orły)',
    scorers: [
      "12' Jan Kowalski (1:0)",
      "19' Adam Lewandowski (1:1)",
      "28' Piotr Wiśniewski (2:1)",
      "37' Jan Kowalski (3:1)",
      "44' Adam Lewandowski (3:2)",
      "49' Jan Kowalski (4:2)",
    ],
    cards: ["31' Michał Nowak (Sparta Wwa) - Żółta kartka"],
    title: 'Hat-trick Kowalskiego w hicie kolejki! FC Orły umacniają się na fotelu lidera',
    lead: 'Elektryzujące derby Warszawy nie zawiodły kibiców zgromadzonych wokół boiska nr 1. FC Orły Warszawa pokonały bezpośredniego rywala do tytułu – Spartę Wwa – 4:2 po popisowym występie Jana Kowalskiego.',
    content:
      'Od pierwszego gwizdka sędziego oba zespoły narzuciły niezwykle wysokie tempo. Wynik spotkania otworzył w 12. minucie niezawodny Jan Kowalski, wykorzystując prostopadłe podanie Piotra Wiśniewskiego. Sparta odpowiedziała jeszcze przed przerwą za sprawą silnego uderzenia Adama Lewandowskiego.\n\nW drugiej połowie kluczowy okazał się wysoki pressing gospodarzy. Choć w 44. minucie Sparta złapała kontakt na 3:2, ostatnie słowo należało do napastnika Orłów, który w 49. minucie skompletował hat-tricka i zamknął losy rywalizacji.',
    readingTime: '2 min czytania',
    fanVotes: 48,
    refereeNotes: 'Mecz bardzo intensywny, hat-trick Kowalskiego (#9 Orły), dwie bramki Lewandowskiego dla Sparty. Jedna żółta kartka dla Nowaka za faul taktyczny.',
  },
  {
    id: 2,
    round: '12. Kolejka',
    date: '06.11.2026, 19:00',
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    homeTeamId: 3,
    homeTeam: 'KS Tygrysy',
    awayTeamId: 4,
    awayTeam: 'Orły Sokoły',
    score: '3 : 3',
    mvpPlayerId: 401,
    mvpName: 'Mateusz Zieliński (Orły Sokoły)',
    scorers: [
      "8' Mateusz Zieliński (0:1)",
      "15' Mateusz Zieliński (0:2)",
      "24' Kamil Mazur (1:2)",
      "35' Bartosz Król (2:2)",
      "42' Tomasz Wójcik (3:2)",
      "50' Mateusz Zieliński (3:3)",
    ],
    cards: ["40' Mateusz Zieliński (Orły Sokoły) - Żółta kartka"],
    title: 'Szalony pościg i gol w ostatniej sekundzie! Podział punktów w starciu Tygrysów z Sokołami',
    lead: 'Sześć bramek, zwroty akcji i wyrównujące trafienie równo z końcową syreną. KS Tygrysy zremisowały z Orłami Sokołami 3:3 w jednym z najbardziej widowiskowych spotkań tej jesieni.',
    content:
      'Goście z zespołu Orły Sokoły rozpoczęli mecz od mocnego uderzenia – już po kwadransie prowadzili 2:0 po dublecie świetnie dysponowanego Mateusza Zielińskiego. KS Tygrysy zdołały jednak odwrócić losy spotkania po przerwie, wychodząc na prowadzenie 3:2 w 42. minucie gry.\n\nKiedy wydawało się, że komplet punktów zostanie u gospodarzy, w 50. minucie Zieliński zdecydował się na uderzenie z dystansu, zapewniając swojej drużynie cenny remis.',
    readingTime: '2 min czytania',
    fanVotes: 31,
    refereeNotes: 'Remis 3:3, gol na remis w 50 minucie. Zieliński z Orłów Sokołów strzelił 3 gole i dostał żółtą kartkę.',
  },
  {
    id: 3,
    round: '12. Kolejka',
    date: '05.11.2026, 20:30',
    leagueName: 'II Liga Orlikowa (Dywizja B)',
    homeTeamId: 6,
    homeTeam: 'KS Orły Mokotów',
    awayTeamId: 7,
    awayTeam: 'Młode Wilki',
    score: '2 : 3',
    mvpPlayerId: 601,
    mvpName: 'Dawid Szymański (KS Orły Mokotów)',
    scorers: [
      "10' Dawid Szymański (1:0)",
      "22' Jakub Kamiński (1:1)",
      "30' Jakub Kamiński (1:2)",
      "41' Dawid Szymański (2:2)",
      "47' Filip Dąbrowski (2:3)",
    ],
    cards: [],
    title: 'Młode Wilki wygrywają na Mokotowie w meczu na szczycie II Ligi!',
    lead: 'Liderzy II Ligi Orlikowej potwierdzili swoją wysoką formę. Mimo dwóch trafień Dawida Szymańskiego dla KS Orłów Mokotów, Młode Wilki wywiozły zwycięstwo 3:2.',
    content:
      'Spotkanie na szczycie zapowiadało się jako pojedynek najlepszej ofensywy z najszczelniejszą obroną II Ligi. KS Orły Mokotów dwukrotnie stawiały twarde warunki dzięki bramkom lewonożnego Dawida Szymańskiego.\n\nOstatecznie jednak szeroka kadra Młodych Wilków przeważyła szalę zwycięstwa na trzy minuty przed końcem regulaminowego czasu gry. Mecz przebiegł w niezwykle czystej atmosferze bez ani jednego napomnienia kartkowego.',
    readingTime: '1.5 min czytania',
    fanVotes: 24,
    refereeNotes: 'Mecz na szczycie 2 ligi, czysty mecz bez kartek, wynik 2:3 dla Młodych Wilków.',
  },
];

export function NewsView() {
  const { currentRole, canEdit, isPublicUser } = useUserRole();
  const [reports, setReports] = useState<MatchReport[]>(INITIAL_REPORTS);
  const [selectedId, setSelectedId] = useState<number>(1);
  const [isEditing, setIsEditing] = useState(false);
  const [votedIds, setVotedIds] = useState<number[]>([]);

  // Stany edycji (tylko dla Organizatora / Admina)
  const activeReport = reports.find((r) => r.id === selectedId) || reports[0];
  const [editTitle, setEditTitle] = useState(activeReport.title);
  const [editLead, setEditLead] = useState(activeReport.lead);
  const [editContent, setEditContent] = useState(activeReport.content);

  const handleSelectReport = (report: MatchReport) => {
    setSelectedId(report.id);
    setIsEditing(false);
    setEditTitle(report.title);
    setEditLead(report.lead);
    setEditContent(report.content);
  };

  const handleSaveEdit = () => {
    setReports(
      reports.map((r) =>
        r.id === activeReport.id
          ? { ...r, title: editTitle, lead: editLead, content: editContent }
          : r
      )
    );
    setIsEditing(false);
  };

  const handleVoteFanMvp = (reportId: number) => {
    if (votedIds.includes(reportId)) return;
    setVotedIds([...votedIds, reportId]);
    setReports(
      reports.map((r) =>
        r.id === reportId ? { ...r, fanVotes: r.fanVotes + 1 } : r
      )
    );
  };

  return (
    <div className="space-y-6">
      {/* Nagłówek dostosowany do roli */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-xl border border-gray-100 shadow-xs">
        <div>
          <div className="flex items-center space-x-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-bold text-gray-900">
              {isPublicUser
                ? 'Centrum Prasowe – Relacje Pomeczowe'
                : 'Generator i Redakcja Relacji Pomeczowych (LLM)'}
            </h2>
          </div>
          <p className="text-xs text-gray-500 mt-1">
            {isPublicUser
              ? 'Przeglądaj podsumowania spotkań, strzelców bramek oraz oficjalne statystyki meczowe.'
              : 'Weryfikuj i edytuj raporty wygenerowane przez model językowy na podstawie notatek sędziego.'}
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <span className="inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-semibold bg-gray-100 text-gray-700">
            <Eye className="w-3.5 h-3.5 mr-1.5 text-emerald-600" />
            {isPublicUser ? 'Tryb czytelnika (Tylko odczyt)' : 'Tryb redakcyjny (Edycja aktywna)'}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* LEWA KOLUMNA (1/3): Lista opublikowanych raportów */}
        <div className="lg:col-span-1 space-y-3">
          <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider px-1">
            Ostatnie mecze ({reports.length})
          </h3>
          {reports.map((report) => {
            const isSelected = report.id === activeReport.id;
            return (
              <button
                key={report.id}
                onClick={() => handleSelectReport(report)}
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

                {/* Wynik meczu */}
                <div className="flex items-center justify-between bg-slate-900 text-white px-3.5 py-2.5 rounded-lg mb-2.5">
                  <span className="text-xs font-bold truncate max-w-[100px]">{report.homeTeam}</span>
                  <span className="text-sm font-extrabold text-emerald-400 px-2">{report.score}</span>
                  <span className="text-xs font-bold truncate max-w-[100px] text-right">{report.awayTeam}</span>
                </div>

                <h4 className="text-sm font-bold text-gray-900 line-clamp-2 leading-snug">
                  {report.title}
                </h4>
              </button>
            );
          })}
        </div>

        {/* PRAWA KOLUMNA (2/3): Pełny widok artykułu i protokołu pomeczowego */}
        <div className="lg:col-span-2">
          <article className="bg-white rounded-2xl shadow-xs border border-gray-100 overflow-hidden">
            
            {/* Baner z wynikiem i linkami do obu klubów */}
            <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-emerald-950 p-6 text-white">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 mb-4">
                <span className="font-semibold bg-white/10 px-3 py-1 rounded-full">
                  {activeReport.leagueName} • {activeReport.round}
                </span>
                <span className="flex items-center">
                  <Clock className="w-3.5 h-3.5 mr-1 text-emerald-400" />
                  {activeReport.date} • {activeReport.readingTime}
                </span>
              </div>

              {/* Tablica wyniku (klikalne drużyny!) */}
              <div className="grid grid-cols-3 items-center text-center bg-black/25 backdrop-blur-xs p-4 rounded-xl border border-white/10">
                <Link
                  to={`/teams/${activeReport.homeTeamId}`}
                  className="hover:text-emerald-300 transition-colors flex flex-col items-center space-y-1"
                >
                  <Shield className="w-7 h-7 text-emerald-400" />
                  <span className="text-sm sm:text-base font-extrabold">{activeReport.homeTeam}</span>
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
                  <span className="text-sm sm:text-base font-extrabold">{activeReport.awayTeam}</span>
                  <span className="text-[10px] text-slate-400">Gość</span>
                </Link>
              </div>
            </div>

            {/* Treść raportu pomeczowego */}
            <div className="p-6 sm:p-8 space-y-6">
              
              {/* Pasek narzędzi redakcyjnych – TYLKO DLA ORGANIZATORA I ADMINA */}
              {canEdit && (
                <div className="flex items-center justify-between bg-amber-50 border border-amber-200 px-4 py-2.5 rounded-xl">
                  <div className="flex items-center text-xs text-amber-900">
                    <Sparkles className="w-4 h-4 text-amber-600 mr-2 flex-shrink-0" />
                    <span>
                      <strong>Panel Organizatora:</strong> Możesz ręcznie skorygować treść wygenerowaną przez AI przed publikacją.
                    </span>
                  </div>
                  {!isEditing ? (
                    <button
                      onClick={() => setIsEditing(true)}
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-800 bg-white px-3 py-1.5 rounded-lg border border-emerald-200 flex items-center cursor-pointer ml-3 whitespace-nowrap"
                    >
                      <Edit3 className="w-3.5 h-3.5 mr-1" /> Edytuj tekst
                    </button>
                  ) : (
                    <button
                      onClick={handleSaveEdit}
                      className="text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg flex items-center cursor-pointer ml-3 whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 mr-1" /> Zapisz zmiany
                    </button>
                  )}
                </div>
              )}

              {/* Tytuł, lead i akapity artykułu */}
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
                      Tytuł artykułu
                    </label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Lead (Wstęp)
                    </label>
                    <textarea
                      rows={2}
                      value={editLead}
                      onChange={(e) => setEditLead(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                      Treść główna relacji
                    </label>
                    <textarea
                      rows={6}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full border border-gray-300 rounded-lg p-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none leading-relaxed"
                    />
                  </div>
                </div>
              )}

              {/* Protokół meczowy: Strzelcy, Kartki i MVP (z klikalnym linkiem do profilu gracza!) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-6 border-t border-gray-100">
                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2.5 flex items-center">
                    <Trophy className="w-4 h-4 text-emerald-600 mr-1.5" />
                    Strzelcy bramek
                  </h4>
                  <ul className="space-y-1.5 text-xs text-gray-700 font-medium">
                    {activeReport.scorers.map((scorer, i) => (
                      <li key={i} className="flex items-center">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 mr-2" />
                        {scorer}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-100 flex flex-col justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2 flex items-center">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-500 mr-1.5" />
                      Zawodnik Meczu (MVP)
                    </h4>
                    <Link
                      to={`/players/${activeReport.mvpPlayerId}`}
                      className="text-sm font-extrabold text-gray-900 hover:text-emerald-600 underline decoration-emerald-400/60 transition-colors"
                    >
                      {activeReport.mvpName}
                    </Link>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Kliknij nazwisko, aby zobaczyć pełny profil i statystyki zawodnika.
                    </p>
                  </div>

                  {/* Interakcja dla Kibica: Głosowanie na MVP */}
                  <div className="mt-4 pt-3 border-t border-amber-200/60 flex items-center justify-between">
                    <span className="text-xs font-semibold text-amber-900">
                      Głosy kibiców: <strong>{activeReport.fanVotes}</strong>
                    </span>
                    {currentRole === 'fan' ? (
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
                        {votedIds.includes(activeReport.id) ? 'Oddano głos!' : 'Poprzyj MVP (+1)'}
                      </button>
                    ) : currentRole === 'guest' ? (
                      <span className="text-[11px] text-gray-400 italic">
                        Przełącz na rolę "Kibic", aby głosować
                      </span>
                    ) : null}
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