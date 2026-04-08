
import type { User } from '../types';
import { fetchUsers, updateUser } from './userService';
import { mockUsers } from './mockData';

// Simule une authentification en vérifiant contre la collection 'users' (ou mock)
export const login = async (email: string, password: string): Promise<{ success: boolean; user?: User; error?: string }> => {
    try {
        // Dans un vrai cas, on utiliserait firebase/auth ici.
        // Pour la démo et l'intégration actuelle, on check la collection Users
        const users = await fetchUsers();
        
        const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());

        if (!user) {
            return { success: false, error: "Utilisateur non trouvé." };
        }

        if (user.status !== 'actif') {
            return { success: false, error: "Ce compte est désactivé." };
        }

        // --- LOGIQUE DE MIGRATION / FALLBACK ---
        // Si l'utilisateur vient de la BDD mais n'a pas de mot de passe (ancienne donnée),
        // on regarde dans les données mock pour récupérer le mot de passe par défaut associé à cet email.
        let storedPassword = user.password;
        
        if (!storedPassword) {
            const mockUser = mockUsers.find(u => u.email.toLowerCase() === email.toLowerCase());
            if (mockUser && mockUser.password) {
                storedPassword = mockUser.password;
                
                // Optionnel : On met à jour la BDD pour la prochaine fois
                // Note: On ne bloque pas l'auth si l'update échoue
                try {
                    await updateUser(user.id, { password: storedPassword });
                } catch (e) {
                    console.warn("Impossible de migrer le mot de passe vers la BDD", e);
                }
            }
        }

        // Vérification mot de passe
        if (storedPassword !== password) {
            return { success: false, error: "Mot de passe incorrect." };
        }

        return { success: true, user: { ...user, password: storedPassword } };
    } catch (error) {
        console.error("Login error:", error);
        return { success: false, error: "Erreur lors de la connexion." };
    }
};

export const logout = () => {
    // Clear local storage or session state if implemented
    localStorage.removeItem('currentUser');
};
