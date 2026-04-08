
import React, { useState, useEffect, useRef } from 'react';
import type { Page, NavItem, User } from '../../types';
import { UserRole } from '../../types';

interface HeaderProps {
  activePageTitle: string;
  setActivePage: (page: Page) => void;
  moreNavItems: NavItem[];
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  currentUser?: User;
  onLogout?: () => void;
}

const Header: React.FC<HeaderProps> = ({ activePageTitle, setActivePage, moreNavItems, theme, toggleTheme, currentUser, onLogout }) => {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuRef]);

  const handleMenuClick = (page: Page) => {
    setActivePage(page);
    setIsMenuOpen(false);
  }

  return (
    <header className="bg-base-200 shadow-md p-4 flex justify-between items-center relative z-10 transition-colors duration-300">
      <div className="flex flex-col md:flex-row items-start md:items-center">
          <h1 className="text-xl md:text-3xl font-semibold text-base-content capitalize">{activePageTitle}</h1>
      </div>
      
      <div className="flex items-center gap-4">
        
        {/* Theme Toggle Button */}
        <button 
            onClick={toggleTheme}
            className="p-2 rounded-full hover:bg-base-300 text-base-content transition-colors duration-200"
            title={theme === 'dark' ? 'Passer en mode clair' : 'Passer en mode sombre'}
        >
            {theme === 'dark' ? (
                <i className="fas fa-sun text-yellow-400 text-xl"></i>
            ) : (
                <i className="fas fa-moon text-primary text-xl"></i>
            )}
        </button>

        {/* User profile for desktop */}
        <div className="hidden md:flex items-center gap-4">
            <div className="flex items-center">
                <img src={currentUser?.avatarUrl || "https://picsum.photos/id/237/100/100"} alt="User" className="w-10 h-10 rounded-full border-2 border-base-300" />
                <div className="ml-3">
                    <p className="font-semibold">{currentUser?.name || 'Utilisateur'}</p>
                    <p className="text-sm text-gray-400">{currentUser?.role || 'Rôle'}</p>
                </div>
            </div>
            {onLogout && (
                <button 
                    onClick={onLogout} 
                    className="btn btn-sm btn-ghost text-error hover:bg-error/10"
                    title="Se déconnecter"
                >
                    <i className="fas fa-right-from-bracket mr-1"></i> Sortir
                </button>
            )}
        </div>

        {/* Hamburger menu for mobile */}
        <div className="md:hidden" ref={menuRef}>
          <button onClick={() => setIsMenuOpen(!isMenuOpen)} className="p-2 text-base-content" aria-label="Open menu" aria-expanded={isMenuOpen}>
            <i className="fas fa-bars text-xl"></i>
          </button>
          {isMenuOpen && (
            <div className="absolute top-full right-0 mt-2 w-56 bg-base-300 rounded-lg shadow-xl border border-base-100 z-50">
              <ul className="py-1" role="menu">
                <li className="px-4 py-2 border-b border-base-200 text-sm text-gray-400 flex items-center justify-between">
                    <span>{currentUser?.name}</span>
                    {onLogout && (
                         <button onClick={onLogout} className="text-error"><i className="fas fa-right-from-bracket"></i></button>
                    )}
                </li>
                {moreNavItems.map(item => (
                  <li key={item.name} role="none">
                    <button
                      onClick={() => handleMenuClick(item.name)}
                      className="flex items-center w-full px-4 py-3 hover:bg-base-100 text-base-content text-left"
                      role="menuitem"
                    >
                      <span className="text-lg w-6 text-center">{item.icon}</span>
                      <span className="ml-3">{item.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
export default Header;
