
import React from 'react';
import { NAV_ITEMS } from '../../constants';
import type { Page, NavItem } from '../../types';

interface BottomNavProps {
  activePage: Page;
  setActivePage: (page: Page) => void;
  authorizedPages: string[];
}

const NavButton: React.FC<{item: NavItem; activePage: Page; setActivePage: (page: Page) => void; isVisible: boolean}> = ({ item, activePage, setActivePage, isVisible }) => {
      if (!isVisible) return <div className="w-full"></div>; // Placeholder invisible pour garder l'espacement
      
      return (
        <button
            key={item.name}
            onClick={() => setActivePage(item.name)}
            className={`flex flex-col items-center justify-center w-full pt-3 pb-2 transition-colors duration-200 ${
            activePage === item.name ? 'text-primary' : 'text-gray-400'
            }`}
        >
            <span className="text-2xl">{item.icon}</span>
            <span className="text-xs mt-1">{item.name}</span>
        </button>
    );
};

const BottomNav: React.FC<BottomNavProps> = ({ activePage, setActivePage, authorizedPages }) => {
  const findItem = (name: Page): NavItem | undefined => NAV_ITEMS.find(item => item.name === name);

  const items = {
    produits: findItem('Produits'),
    categories: findItem('Catégories'),
    accueil: findItem('Accueil'),
    ventes: findItem('Ventes'),
    parametres: findItem('Paramètres'),
  };

  if (Object.values(items).some(item => !item)) {
    return null; 
  }

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-base-200 border-t border-base-300 shadow-lg flex justify-between items-center z-50">
      <div className="flex w-2/5">
        <NavButton item={items.produits!} activePage={activePage} setActivePage={setActivePage} isVisible={authorizedPages.includes('Produits')} />
        <NavButton item={items.categories!} activePage={activePage} setActivePage={setActivePage} isVisible={authorizedPages.includes('Catégories')} />
      </div>
      <div className="flex w-1/5 justify-center">
        <NavButton item={items.accueil!} activePage={activePage} setActivePage={setActivePage} isVisible={authorizedPages.includes('Accueil')} />
      </div>
      <div className="flex w-2/5">
        <NavButton item={items.ventes!} activePage={activePage} setActivePage={setActivePage} isVisible={authorizedPages.includes('Ventes')} />
        <NavButton item={items.parametres!} activePage={activePage} setActivePage={setActivePage} isVisible={authorizedPages.includes('Paramètres')} />
      </div>
    </nav>
  );
};

export default BottomNav;
