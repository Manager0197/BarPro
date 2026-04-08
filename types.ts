
// FIX: Import React as a namespace to resolve the error "Cannot find namespace 'React'".
import type * as React from 'react';

export type Page = 'Accueil' | 'Ventes' | 'Produits' | 'Inventaire' | 'Utilisateurs' | 'Paramètres' | 'Approbations' | 'Dépenses' | 'Catégories';

export interface NavItem {
  name: Page;
  icon: React.ReactNode;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number; // Prix de vente
  purchasePrice: number; // Prix d'achat
  category: string;
  subCategory?: string;
  imageUrl: string;
  status: 'actif' | 'inactif';
  initialStock: number;
  stock: number; // stock actuel
  stockThreshold: number;
}

export interface OrderItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  date: Date;
  server: string;
  items: OrderItem[];
  total: number;
  paymentMethod: 'Cash' | 'Card';
  status: 'en cours' | 'complété' | 'annulé';
}

export interface Transaction {
    id: string;
    date: Date;
    productId: string;
    productName: string;
    type: 'Entrée' | 'Sortie' | 'Ajustement';
    quantity: number;
    reason: string;
}

export enum UserRole {
    Admin = 'Admin',
    Manager = 'Manager', // Gérant
    Server = 'Serveur',
    Barman = 'Barman'
}

export interface User {
    id: string;
    name: string;
    email: string;
    password?: string; // Ajouté pour la simulation d'auth
    role: UserRole;
    status: 'actif' | 'inactif';
    avatarUrl: string;
}

export interface Approval {
    id: string;
    type: 'Commande Fournisseur' | 'Ajustement Inventaire' | 'Remise Spéciale' | 'Modification Produit' | 'Nouveau Produit' | 'Suppression Produit';
    requester: string;
    details: string;
    status: 'en attente' | 'approuvé' | 'rejeté';
    date: Date;
    data?: any; // Stocke les données techniques (ex: l'objet produit modifié)
}

export type PaymentMethod = 'Espèces' | 'Carte Bancaire' | 'Mobile Money' | 'Virement';

export interface Expense {
    id: string;
    date: Date;
    description: string;
    amount: number;
    category: string;
    paymentMethod: PaymentMethod;
    proofUrl?: string; // URL du justificatif ou référence
}

export interface Category {
    id: string;
    name: string;
    type: 'Produit' | 'Dépense';
    parentId?: string; // ID of the parent category
}
