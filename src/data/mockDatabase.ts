export type UserRole = 'guest' | 'fan' | 'referee' | 'club_owner' | 'organizer' | 'admin';

export interface RoleDefinition {
  id: UserRole;
  level: number;
  label: string;
  badgeColor: string;
  description: string;
}

export const ROLES_HIERARCHY: RoleDefinition[] = [
  {
    id: 'guest',
    level: 1,
    label: 'Gość (Niezalogowany)',
    badgeColor: 'bg-gray-100 text-gray-700 border-gray-200',
    description: 'Przeglądanie tabel, terminarza i wyników (z anonimizacją danych wrażliwych RODO).',
  },
  {
    id: 'fan',
    level: 2,
    label: 'Kibic',
    badgeColor: 'bg-blue-50 text-blue-700 border-blue-200',
    description: 'Śledzenie ulubionego klubu, pełny wgląd w statystyki graczy oraz głosowanie na MVP.',
  },
  {
    id: 'referee',
    level: 3,
    label: 'Sędzia',
    badgeColor: 'bg-amber-50 text-amber-800 border-amber-200',
    description: 'Wprowadzanie wyników, strzelców, kartek oraz notatek boiskowych do generatora AI.',
  },
  {
    id: 'club_owner',
    level: 4,
    label: 'Właściciel Klubu',
    badgeColor: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    description: 'Zarządzanie kadrą klubu oraz dyspozycyjnością drużyny.',
  },
  {
    id: 'organizer',
    level: 4,
    label: 'Organizator Ligi',
    badgeColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    description: 'Zarządzanie terminarzem CSP, kary punktowe, walkowery, zawieszenia graczy i redakcja AI.',
  },
  {
    id: 'admin',
    level: 5,
    label: 'Administrator',
    badgeColor: 'bg-purple-50 text-purple-700 border-purple-200',
    description: 'Pełny dostęp do konfiguracji modeli ML/AI, zarządzania rolami użytkowników i bazy obiektów.',
  },
];

export interface TeamProfile {
  id: number;
  name: string;
  shortName: string;
  leagueId: number;
  leagueName: string;
  foundedYear: number;
  elo: number;
  matches: number;
  w: number;
  d: number;
  l: number;
  goalsFor: number;
  goalsAgainst: number;
  penaltyPoints?: number;
  penaltyReason?: string;
  form: ('W' | 'R' | 'P')[];
  managerDescription: string;
  achievements: string[];
  primaryColor: string;
}

export interface PlayerProfile {
  id: number;
  firstName: string;
  lastName: string;
  nickname?: string;
  teamId: number;
  teamName: string;
  position: 'Bramkarz' | 'Obrońca' | 'Pomocnik' | 'Napastnik';
  jerseyNumber: number;
  birthYear: number;
  heightCm: number;
  weightKg: number;
  preferredFoot: 'Prawa' | 'Lewa' | 'Obunożny';
  photoUrl?: string;
  suspendedMatches: number;
  suspensionReason?: string;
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
  isSuspectedAnomaly?: boolean;
}

export const TEAMS_DB: TeamProfile[] = [
  {
    id: 1,
    name: 'FC Orły Warszawa',
    shortName: 'FC Orły',
    leagueId: 1,
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    foundedYear: 2019,
    elo: 1650,
    matches: 12,
    w: 9,
    d: 2,
    l: 1,
    goalsFor: 34,
    goalsAgainst: 12,
    penaltyPoints: 0,
    form: ['W', 'W', 'R', 'W', 'W'],
    managerDescription:
      'Jeden z najbardziej utytułowanych zespołów w historii rozgrywek. Drużyna słynie z wysokiego pressingu, świetnej organizacji gry w defensywie oraz zabójczych stałych fragmentów gry.',
    achievements: [
      'Mistrz I Ligi Orlikowej (Jesień 2025)',
      'Zdobywca Pucharu Ligi (2024)',
      'Nagroda Fair Play Sezonu (Wiosna 2024)',
    ],
    primaryColor: 'from-emerald-600 to-teal-800',
  },
  {
    id: 2,
    name: 'Sparta Wwa',
    shortName: 'Sparta Wwa',
    leagueId: 1,
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    foundedYear: 2020,
    elo: 1580,
    matches: 12,
    w: 8,
    d: 3,
    l: 1,
    goalsFor: 28,
    goalsAgainst: 14,
    penaltyPoints: 0,
    form: ['R', 'W', 'W', 'P', 'W'],
    managerDescription:
      'Zespół o niezwykle walecznym charakterze, regularnie bijący się o podium I Ligi. Ich mecze z FC Orłami to tradycyjne derby elektryzujące całą ligę.',
    achievements: [
      'Wicemistrz I Ligi Orlikowej (2025)',
      'Finalista Pucharu Ligi (2025)',
    ],
    primaryColor: 'from-red-600 to-rose-900',
  },
  {
    id: 3,
    name: 'KS Tygrysy',
    shortName: 'KS Tygrysy',
    leagueId: 1,
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    foundedYear: 2021,
    elo: 1510,
    matches: 12,
    w: 6,
    d: 2,
    l: 4,
    goalsFor: 22,
    goalsAgainst: 19,
    penaltyPoints: 0,
    form: ['W', 'W', 'P', 'W', 'R'],
    managerDescription:
      'Drużyna oparta na szybkich skrzydłowych i grze z kontrataku. W obecnym sezonie zanotowali największy skok w rankingu ELO wśród zespołów środka tabeli.',
    achievements: ['Mistrz II Ligi i awans do elity (2023)'],
    primaryColor: 'from-amber-500 to-orange-700',
  },
  {
    id: 4,
    name: 'Orły Sokoły',
    shortName: 'Orły Sokoły',
    leagueId: 1,
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    foundedYear: 2022,
    elo: 1465,
    matches: 12,
    w: 5,
    d: 2,
    l: 5,
    goalsFor: 20,
    goalsAgainst: 21,
    penaltyPoints: 0,
    form: ['W', 'P', 'R', 'W', 'P'],
    managerDescription:
      'Połączenie dwóch dawnych ekip osiedlowych. Zespół stawia na techniczną piłkę i duży udział zawodników poniżej 23. roku życia.',
    achievements: ['Półfinalista Pucharu Ligi (2025)'],
    primaryColor: 'from-sky-600 to-blue-800',
  },
  {
    id: 5,
    name: 'Błyskawica',
    shortName: 'Błyskawica',
    leagueId: 1,
    leagueName: 'I Liga Orlikowa (Dywizja A)',
    foundedYear: 2020,
    elo: 1420,
    matches: 12,
    w: 3,
    d: 1,
    l: 8,
    goalsFor: 14,
    goalsAgainst: 27,
    penaltyPoints: 2,
    penaltyReason: 'Kara regulaminowa (-2 pkt za nieterminowe zgłoszenie kadry)',
    form: ['P', 'W', 'P', 'P', 'P'],
    managerDescription:
      'Walcząca o utrzymanie w najwyższej klasie rozgrywkowej ekipa z Południa. Słynie z nieprzewidywalnych wyników i częstych rotacji w składzie.',
    achievements: ['Awans do I Ligi (2024)'],
    primaryColor: 'from-yellow-500 to-amber-700',
  },
  {
    id: 6,
    name: 'KS Orły Mokotów',
    shortName: 'KS Orły',
    leagueId: 2,
    leagueName: 'II Liga Orlikowa (Dywizja B)',
    foundedYear: 2023,
    elo: 1490,
    matches: 12,
    w: 8,
    d: 2,
    l: 2,
    goalsFor: 31,
    goalsAgainst: 15,
    penaltyPoints: 0,
    form: ['W', 'W', 'R', 'W', 'P'],
    managerDescription:
      'Ambitny projekt z II Ligi, którego głównym celem menedżerskim na ten sezon jest bezpośredni awans do I Ligi Orlikowej.',
    achievements: ['Zwycięzca Turnieju Zimowego pod Balonem (2025)'],
    primaryColor: 'from-indigo-600 to-slate-800',
  },
  {
    id: 7,
    name: 'Młode Wilki',
    shortName: 'Młode Wilki',
    leagueId: 2,
    leagueName: 'II Liga Orlikowa (Dywizja B)',
    foundedYear: 2024,
    elo: 1535,
    matches: 12,
    w: 10,
    d: 1,
    l: 1,
    goalsFor: 38,
    goalsAgainst: 11,
    penaltyPoints: 0,
    form: ['W', 'W', 'W', 'W', 'R'],
    managerDescription:
      'Dominatorzy rozgrywek II Ligi. Najbardziej bramkostrzelna ofensywa całych rozgrywek oparta na zgranej grupie znajomych ze studiów.',
    achievements: ['Lider II Ligi Orlikowej (2026)'],
    primaryColor: 'from-slate-700 to-zinc-900',
  },
];

export const PLAYERS_DB: PlayerProfile[] = [
  {
    id: 101,
    firstName: 'Jan',
    lastName: 'Kowalski',
    nickname: 'Kowal',
    teamId: 1,
    teamName: 'FC Orły Warszawa',
    position: 'Napastnik',
    jerseyNumber: 9,
    birthYear: 1998,
    heightCm: 184,
    weightKg: 79,
    preferredFoot: 'Prawa',
    suspendedMatches: 0,
    stats: {
      matches: 12,
      minutes: 560,
      goals: 18,
      assists: 7,
      yellowCards: 1,
      redCards: 0,
      mvpCount: 5,
      avgRating: 8.7,
    },
  },
  {
    id: 102,
    firstName: 'Piotr',
    lastName: 'Wiśniewski',
    teamId: 1,
    teamName: 'FC Orły Warszawa',
    position: 'Pomocnik',
    jerseyNumber: 10,
    birthYear: 2000,
    heightCm: 177,
    weightKg: 72,
    preferredFoot: 'Lewa',
    suspendedMatches: 0,
    stats: {
      matches: 12,
      minutes: 540,
      goals: 8,
      assists: 14,
      yellowCards: 2,
      redCards: 0,
      mvpCount: 3,
      avgRating: 8.2,
    },
  },
  {
    id: 103,
    firstName: 'Łukasz',
    lastName: 'Orłowski',
    teamId: 1,
    teamName: 'FC Orły Warszawa',
    position: 'Bramkarz',
    jerseyNumber: 1,
    birthYear: 1995,
    heightCm: 191,
    weightKg: 86,
    preferredFoot: 'Prawa',
    suspendedMatches: 0,
    stats: {
      matches: 12,
      minutes: 600,
      goals: 0,
      assists: 2,
      yellowCards: 0,
      redCards: 0,
      mvpCount: 2,
      avgRating: 7.9,
    },
  },
  {
    id: 201,
    firstName: 'Adam',
    lastName: 'Lewandowski',
    teamId: 2,
    teamName: 'Sparta Wwa',
    position: 'Napastnik',
    jerseyNumber: 11,
    birthYear: 1999,
    heightCm: 182,
    weightKg: 78,
    preferredFoot: 'Obunożny',
    suspendedMatches: 0,
    stats: {
      matches: 11,
      minutes: 510,
      goals: 14,
      assists: 5,
      yellowCards: 3,
      redCards: 0,
      mvpCount: 4,
      avgRating: 8.4,
    },
  },
  {
    id: 202,
    firstName: 'Michał',
    lastName: 'Nowak',
    teamId: 2,
    teamName: 'Sparta Wwa',
    position: 'Obrońca',
    jerseyNumber: 4,
    birthYear: 1996,
    heightCm: 188,
    weightKg: 85,
    preferredFoot: 'Prawa',
    suspendedMatches: 1,
    suspensionReason: 'Pauza za czerwoną kartkę (1 mecz)',
    stats: {
      matches: 10,
      minutes: 450,
      goals: 2,
      assists: 1,
      yellowCards: 5,
      redCards: 1,
      mvpCount: 0,
      avgRating: 6.8,
    },
  },
  {
    id: 401,
    firstName: 'Mateusz',
    lastName: 'Zieliński',
    teamId: 4,
    teamName: 'Orły Sokoły',
    position: 'Pomocnik',
    jerseyNumber: 8,
    birthYear: 2002,
    heightCm: 179,
    weightKg: 74,
    preferredFoot: 'Prawa',
    suspendedMatches: 0,
    stats: {
      matches: 12,
      minutes: 550,
      goals: 9,
      assists: 8,
      yellowCards: 1,
      redCards: 0,
      mvpCount: 2,
      avgRating: 7.8,
    },
  },
  {
    id: 501,
    firstName: 'Kamil',
    lastName: 'Bąk',
    nickname: 'Snajper',
    teamId: 5,
    teamName: 'Błyskawica',
    position: 'Napastnik',
    jerseyNumber: 99,
    birthYear: 2001,
    heightCm: 180,
    weightKg: 75,
    preferredFoot: 'Prawa',
    suspendedMatches: 0,
    isSuspectedAnomaly: true,
    stats: {
      matches: 6,
      minutes: 185,
      goals: 7,
      assists: 3,
      yellowCards: 0,
      redCards: 0,
      mvpCount: 1,
      avgRating: 8.9,
    },
  },
  {
    id: 601,
    firstName: 'Dawid',
    lastName: 'Szymański',
    teamId: 6,
    teamName: 'KS Orły Mokotów',
    position: 'Napastnik',
    jerseyNumber: 7,
    birthYear: 2003,
    heightCm: 176,
    weightKg: 70,
    preferredFoot: 'Lewa',
    suspendedMatches: 0,
    stats: {
      matches: 12,
      minutes: 580,
      goals: 16,
      assists: 6,
      yellowCards: 2,
      redCards: 0,
      mvpCount: 4,
      avgRating: 8.5,
    },
  },
];