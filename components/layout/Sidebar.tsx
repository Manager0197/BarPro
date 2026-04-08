
import React from 'react';
import { NAV_ITEMS } from '../../constants';
import type { Page, User } from '../../types';
import { UserRole } from '../../types';

interface SidebarProps {
  activePage: Page;
  setActivePage: (page: Page) => void;
  currentUser: User;
}

const Sidebar: React.FC<SidebarProps> = ({ activePage, setActivePage, currentUser }) => {
  
  const filteredNavItems = NAV_ITEMS.filter(item => {
      if (currentUser.role === UserRole.Admin) return true;
      
      // Gérant (Manager) permissions strictes :
      // Dashboard (Accueil), Ventes du jour (Ventes), Produits, Dépenses.
      if (currentUser.role === UserRole.Manager) {
          return ['Accueil', 'Ventes', 'Produits', 'Dépenses'].includes(item.name);
      }
      
      // Serveur / Barman (Fallback)
      return ['Accueil'].includes(item.name);
  });

  return (
    <aside className="hidden md:flex flex-col w-64 bg-base-200 text-base-content shadow-lg">
      <div className="flex items-center justify-center h-20 border-b border-base-300">
        <i className="fas fa-martini-glass-citrus text-primary text-3xl"></i>
        <span className="ml-3 text-2xl font-bold">BarPro</span>
      </div>
      <nav className="flex-1 px-4 py-4">
        <ul>
          {filteredNavItems.map((item) => (
            <li key={item.name} className="mb-2">
              <button
                onClick={() => setActivePage(item.name)}
                className={`flex items-center w-full px-4 py-3 rounded-lg transition-colors duration-200 ${
                  activePage === item.name
                    ? 'bg-primary text-primary-content font-bold shadow-md'
                    : 'hover:bg-base-300'
                }`}
              >
                <span className="text-xl w-6 text-center">{item.icon}</span>
                <span className="ml-4">{item.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
};

export default Sidebar;
