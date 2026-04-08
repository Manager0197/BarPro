
import React from 'react';
import type { NavItem, Page } from './types';

export const NAV_ITEMS: NavItem[] = [
  { name: 'Accueil', icon: <i className="fas fa-house"></i> },
  { name: 'Ventes', icon: <i className="fas fa-chart-line"></i> },
  { name: 'Produits', icon: <i className="fas fa-tag"></i> },
  { name: 'Approbations', icon: <i className="fas fa-check-double"></i> },
  { name: 'Inventaire', icon: <i className="fas fa-boxes-stacked"></i> },
  { name: 'Dépenses', icon: <i className="fas fa-receipt"></i> },
  { name: 'Catégories', icon: <i className="fas fa-tags"></i> },
  { name: 'Utilisateurs', icon: <i className="fas fa-users"></i> },
  { name: 'Paramètres', icon: <i className="fas fa-gear"></i> },
];

export const BOTTOM_NAV_PAGES: Page[] = ['Produits', 'Catégories', 'Accueil', 'Ventes', 'Paramètres'];
