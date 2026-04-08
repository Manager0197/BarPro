
import React, { useState } from 'react';
import { login } from '../services/authService';
import type { User } from '../types';

interface LoginProps {
    onLoginSuccess: (user: User) => void;
}

const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [isLoading, setIsLoading] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsLoading(true);

        // Simulate minimal network delay for UX
        await new Promise(resolve => setTimeout(resolve, 800));

        const result = await login(email, password);

        if (result.success && result.user) {
            onLoginSuccess(result.user);
        } else {
            setError(result.error || "Échec de la connexion");
        }
        setIsLoading(false);
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-base-200 p-4 relative overflow-hidden">
             {/* Background Elements */}
             <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0">
                <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-primary/20 rounded-full blur-3xl"></div>
                <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-secondary/20 rounded-full blur-3xl"></div>
            </div>

            <div className="card w-full max-w-md bg-base-100 shadow-2xl z-10 border border-base-300">
                <div className="card-body p-8">
                    <div className="text-center mb-8">
                        <div className="inline-flex items-center justify-center w-20 h-20 rounded-full bg-primary/10 text-primary mb-4">
                             <i className="fas fa-martini-glass-citrus text-4xl"></i>
                        </div>
                        <h2 className="text-3xl font-bold text-base-content">BarPro</h2>
                        <p className="text-gray-400 mt-2">Espace Membre</p>
                    </div>

                    {error && (
                        <div className="alert alert-error shadow-lg mb-6 text-sm py-2">
                            <div>
                                <i className="fas fa-exclamation-circle"></i>
                                <span>{error}</span>
                            </div>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        <div>
                            <label className="label">
                                <span className="label-text font-semibold">Email</span>
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <i className="fas fa-envelope text-gray-400"></i>
                                </div>
                                <input 
                                    type="email" 
                                    className="input input-bordered w-full pl-10 focus:input-primary bg-base-200" 
                                    placeholder="nom@exemple.com" 
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div>
                            <label className="label">
                                <span className="label-text font-semibold">Mot de passe</span>
                            </label>
                            <div className="relative">
                                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                    <i className="fas fa-lock text-gray-400"></i>
                                </div>
                                <input 
                                    type="password" 
                                    className="input input-bordered w-full pl-10 focus:input-primary bg-base-200" 
                                    placeholder="••••••••" 
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <button 
                            type="submit" 
                            disabled={isLoading}
                            className={`btn btn-primary w-full font-bold text-lg shadow-lg hover:shadow-primary/50 transition-all duration-300 ${isLoading ? 'loading' : ''}`}
                        >
                            {isLoading ? 'Connexion...' : 'Se connecter'}
                        </button>
                    </form>

                    <div className="mt-6 text-center text-sm text-gray-500">
                        <p>Identifiants de démo :</p>
                        <div className="flex justify-center gap-4 mt-2">
                            <button onClick={() => {setEmail('alice@bar.com'); setPassword('admin123')}} className="link link-hover text-xs">Admin</button>
                            <button onClick={() => {setEmail('bob@bar.com'); setPassword('manager123')}} className="link link-hover text-xs">Gérant</button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Login;
