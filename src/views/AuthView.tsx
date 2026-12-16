import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trophy, Mail, Lock, User, AlertCircle, ArrowLeft, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';

interface AuthViewProps {
  mode: 'login' | 'register';
}

const DEMO_ACCOUNTS = [
  { label: 'Kibic', email: 'kibic@liga.pl', role: 'fan', color: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-100' },
  { label: 'Właściciel Klubu', email: 'wlasciciel@liga.pl', role: 'club_owner', color: 'bg-indigo-50 text-indigo-700 border-indigo-200 hover:bg-indigo-100' },
  { label: 'Sędzia', email: 'sedzia@liga.pl', role: 'referee', color: 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100' },
  { label: 'Organizator', email: 'organizator@liga.pl', role: 'organizer', color: 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100' },
  { label: 'Administrator', email: 'admin@liga.pl', role: 'admin', color: 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100' },
];

export function AuthView({ mode }: AuthViewProps) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { login, register } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isRegister && password !== confirmPassword) {
      setError('Hasła nie są identyczne.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        await register({
          email,
          password,
          first_name: firstName,
          last_name: lastName,
        });
        trackEvent('sign_up', { method: 'email' });
      } else {
        await login(email, password);
        trackEvent('login', { method: 'email' });
      }
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wystąpił błąd połączenia z serwerem.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, role: string) => {
    setError(null);
    setIsSubmitting(true);
    try {
      await login(demoEmail, 'haslo123');
      trackEvent('demo_login', { demo_role: role });
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się zalogować na konto testowe.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-10">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center space-x-2 text-white">
            <Trophy className="w-8 h-8 text-emerald-400" />
            <span className="text-2xl font-extrabold tracking-wider">League Manager</span>
          </Link>
          <p className="text-xs text-slate-400">
            System Zarządzania Amatorskimi Ligami Piłkarskimi
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
          <div className="flex bg-gray-100 p-1 rounded-xl">
            <Link
              to="/login"
              className={`flex-1 text-center py-2 text-xs font-bold rounded-lg transition-colors ${
                !isRegister ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Logowanie
            </Link>
            <Link
              to="/register"
              className={`flex-1 text-center py-2 text-xs font-bold rounded-lg transition-colors ${
                isRegister ? 'bg-white text-emerald-700 shadow-xs' : 'text-gray-500 hover:text-gray-800'
              }`}
            >
              Rejestracja
            </Link>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl text-xs font-medium flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Imię</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      placeholder="Jan"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Nazwisko</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Kowalski"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Adres e-mail</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="jan.kowalski@liga.pl"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-700 mb-1">Hasło</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 znaków"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                />
              </div>
            </div>

            {isRegister && (
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Powtórz hasło</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Powtórz hasło"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 rounded-xl focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white font-bold text-sm py-2.5 rounded-xl transition-colors cursor-pointer"
            >
              {isSubmitting
                ? 'Przetwarzanie...'
                : isRegister
                ? 'Załóż konto Kibica'
                : 'Zaloguj się'}
            </button>
          </form>

          {!isRegister ? (
            <div className="pt-4 border-t border-gray-100 space-y-2.5">
              <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider flex items-center justify-center">
                <Sparkles className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                Szybki dostęp dla testerów (1 klik)
              </p>
              <div className="flex flex-wrap justify-center gap-1.5">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => handleDemoLogin(acc.email, acc.role)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer disabled:opacity-50 ${acc.color}`}
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-[11px] text-gray-400 text-center leading-relaxed">
              Nowe konta otrzymują domyślnie uprawnienia roli <strong>Kibic</strong>. Uprawnienia Sędziego, Właściciela Klubu lub Organizatora nadaje Administrator.
            </p>
          )}
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center text-xs font-semibold text-slate-400 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
            Wróć do portalu jako Gość
          </Link>
        </div>
      </div>
    </div>
  );
}