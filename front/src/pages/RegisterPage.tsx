import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Button } from '../components/button';
import { Input } from '../components/input';
import { Label } from '../components/label';
import { RadioGroup, RadioGroupItem } from '../components/radio-group';
import { Zap, Crown, Users } from 'lucide-react';
import { register } from '../api/auth';
import { useAuth } from '../hooks/useAuth';

export function RegisterPage() {
  const navigate = useNavigate();
  const { setUserRole, login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'organizer' | 'player'>('organizer');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      const data = await register(email, password, role);
      const responseRole = data.user?.role || role;
      if (responseRole) {
        setUserRole(responseRole);
      }
      await login(email, password);
      if (role === 'organizer') {
        navigate('/organizer/dashboard');
      } else {
        navigate('/player/join');
      }
    } catch (err) {
      setError('Registration failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-100 via-pink-50 to-blue-100">
      <div className="w-full max-w-md px-6">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-[var(--quiz-purple)] to-[var(--quiz-pink)] mb-4 shadow-lg">
            <Zap className="w-8 h-8 text-white" fill="white" />
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] bg-clip-text text-transparent">
            QuizMaster
          </h1>
          <p className="text-gray-600 mt-2">Create your account to get started</p>
        </div>

        {/* Register Form */}
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="your@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-12 rounded-xl border-2 focus:border-[var(--quiz-purple)] transition-colors"
                required
              />
            </div>

            <div className="space-y-3">
              <Label>I want to be an...</Label>
              <RadioGroup value={role} onValueChange={(val) => setRole(val as 'organizer' | 'player')}>
                <div
                  className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    role === 'organizer'
                      ? 'border-[var(--quiz-purple)] bg-purple-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setRole('organizer')}
                >
                  <RadioGroupItem value="organizer" id="organizer" />
                  <Label htmlFor="organizer" className="flex items-center gap-2 cursor-pointer flex-1">
                    <Crown className="w-5 h-5 text-[var(--quiz-purple)]" />
                    <div>
                      <div className="font-semibold">Organizer</div>
                      <div className="text-sm text-gray-500">Create and host quizzes</div>
                    </div>
                  </Label>
                </div>

                <div
                  className={`flex items-center space-x-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                    role === 'player'
                      ? 'border-[var(--quiz-blue)] bg-blue-50'
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                  onClick={() => setRole('player')}
                >
                  <RadioGroupItem value="player" id="player" />
                  <Label htmlFor="player" className="flex items-center gap-2 cursor-pointer flex-1">
                    <Users className="w-5 h-5 text-[var(--quiz-blue)]" />
                    <div>
                      <div className="font-semibold">Player</div>
                      <div className="text-sm text-gray-500">Join and play quizzes</div>
                    </div>
                  </Label>
                </div>
              </RadioGroup>
            </div>

            {error && (
              <div className="text-sm text-red-600">{error}</div>
            )}

            <Button
              type="submit"
              disabled={isSubmitting}
              className="w-full h-12 rounded-xl bg-gradient-to-r from-[var(--quiz-purple)] to-[var(--quiz-pink)] hover:opacity-90 transition-opacity text-white"
            >
              {isSubmitting ? 'Creating...' : 'Create Account'}
            </Button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Already have an account?{' '}
              <Link
                to="/"
                className="text-[var(--quiz-purple)] hover:underline"
              >
                Login here
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
