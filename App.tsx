
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import Sidebar from './components/layout/Sidebar';
import BottomNav from './components/layout/BottomNav';
import Header from './components/layout/Header';
import Login from './pages/Login'; // Import Login
import Dashboard from './pages/Dashboard';
import Sales from './pages/Sales';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import Users from './pages/Users';
import Settings from './pages/Settings';
import Approvals from './pages/Approvals';
import Expenses from './pages/Expenses';
import Categories from './pages/Categories';
import { Page, UserRole, User } from './types';
import { NAV_ITEMS, BOTTOM_NAV_PAGES } from './constants';

const MORE_NAV_ITEMS = NAV_ITEMS.filter(item => !BOTTOM_NAV_PAGES.includes(item.name));

const App: React.FC = () => {
  const [activePage, setActivePage] = useState<Page>('Accueil');
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [currentUser, setCurrentUser] = useState<User | null>(null); // Null initialement = non connecté

  // Initialisation du thème depuis le localStorage
  useEffect(() => {
    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark' | null;
    if (savedTheme) {
        setTheme(savedTheme);
        document.documentElement.setAttribute('data-theme', savedTheme);
    } else {
        // Défaut dark
        document.documentElement.setAttribute('data-theme', 'dark');
    }
    
    // Check session (simulation)
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            setCurrentUser(JSON.parse(savedUser));
        } catch (e) {
            console.error("Erreur lors de la lecture de l'utilisateur sauvegardé", e);
            localStorage.removeItem('currentUser');
        }
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('theme', newTheme);
  };

  const handleLogin = (user: User) => {
      setCurrentUser(user);
      try {
          // Sécurisation contre les structures circulaires et propriétés inutiles
          // On recrée un objet simple pour le stockage
          const safeUser = {
              id: user.id,
              name: user.name,
              email: user.email,
              role: user.role,
              status: user.status,
              avatarUrl: user.avatarUrl,
              password: user.password
          };
          localStorage.setItem('currentUser', JSON.stringify(safeUser));
      } catch (error) {
          console.error("Impossible de sauvegarder la session utilisateur localement:", error);
      }
      setActivePage('Accueil');
  };

  const handleLogout = () => {
      setCurrentUser(null);
      localStorage.removeItem('currentUser');
  };

  // Définition des pages autorisées selon le rôle
  const authorizedPages = useMemo(() => {
      if (!currentUser) return [];
      
      if (currentUser.role === UserRole.Admin) {
          return NAV_ITEMS.map(i => i.name);
      }
      // Rôle Gérant strict : Dashboard (Accueil), Ventes, Produits, Dépenses
      if (currentUser.role === UserRole.Manager) {
          return ['Accueil', 'Ventes', 'Produits', 'Dépenses'];
      }
      // Autres rôles (Serveur/Barman) - accès minimal pour l'instant
      return ['Accueil'];
  }, [currentUser]);

  // Vérification de sécurité lors du rendu de la page
  const renderPage = useCallback(() => {
    if (!currentUser) return null;

    if (!authorizedPages.includes(activePage)) {
        return (
            <div className="flex flex-col items-center justify-center h-full text-center animate-fade-in">
                <i className="fas fa-lock text-6xl text-error mb-4"></i>
                <h2 className="text-2xl font-bold">Accès Interdit</h2>
                <p className="text-gray-400 mt-2">Votre rôle de {currentUser.role} ne vous permet pas d'accéder à cette page.</p>
                <button onClick={() => setActivePage('Accueil')} className="btn btn-primary mt-6">Retour à l'accueil</button>
            </div>
        );
    }

    switch (activePage) {
      case 'Accueil':
        return <Dashboard setActivePage={setActivePage} />;
      case 'Ventes':
        return <Sales />;
      case 'Produits':
        return <Products currentUser={currentUser} />;
      case 'Approbations':
        return <Approvals />;
      case 'Inventaire':
        return <Inventory />;
      case 'Dépenses':
        return <Expenses setActivePage={setActivePage} />;
      case 'Catégories':
        return <Categories />;
      case 'Utilisateurs':
        return <Users />;
      case 'Paramètres':
        return <Settings />;
      default:
        return <Dashboard setActivePage={setActivePage} />;
    }
  }, [activePage, currentUser, authorizedPages]);

  // Si pas connecté, afficher Login
  if (!currentUser) {
      return <Login onLoginSuccess={handleLogin} />;
  }

  const activePageTitle = NAV_ITEMS.find(item => item.name === activePage)?.name || 'Dashboard';

  return (
    <div className="flex h-screen bg-base-200 font-sans transition-colors duration-300">
      <Sidebar 
        activePage={activePage} 
        setActivePage={setActivePage} 
        currentUser={currentUser}
      />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header 
          activePageTitle={activePageTitle}
          setActivePage={setActivePage}
          moreNavItems={MORE_NAV_ITEMS.filter(item => authorizedPages.includes(item.name))}
          theme={theme}
          toggleTheme={toggleTheme}
          currentUser={currentUser}
          onLogout={handleLogout}
        />
        <main className="flex-1 overflow-x-hidden overflow-y-auto bg-base-100 pb-20 md:pb-0 transition-colors duration-300">
          <div className="container mx-auto px-6 py-8">
            {renderPage()}
          </div>
        </main>
      </div>
      
      <BottomNav 
        activePage={activePage} 
        setActivePage={setActivePage} 
        authorizedPages={authorizedPages}
      />
    </div>
  );
};

export default App;
