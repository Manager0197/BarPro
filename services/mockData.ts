
import type { Product, Order, User, Approval, Expense, Category, Transaction } from '../types';
import { UserRole } from '../types';

export const mockProducts: Product[] = [];

export const mockOrders: Order[] = [];

export const mockUsers: User[] = [
    { id: 'u1', name: 'Alice (Admin)', email: 'alice@bar.com', password: 'admin123', role: UserRole.Admin, status: 'actif', avatarUrl: 'https://picsum.photos/id/237/100/100' },
    { id: 'u2', name: 'Bob (Gérant)', email: 'bob@bar.com', password: 'manager123', role: UserRole.Manager, status: 'actif', avatarUrl: 'https://picsum.photos/id/238/100/100' },
    { id: 'u3', name: 'Charlie', email: 'charlie@bar.com', password: 'user123', role: UserRole.Server, status: 'inactif', avatarUrl: 'https://picsum.photos/id/239/100/100' },
    { id: 'u4', name: 'David', email: 'david@bar.com', password: 'user123', role: UserRole.Barman, status: 'actif', avatarUrl: 'https://picsum.photos/id/240/100/100' },
];

export const mockApprovals: Approval[] = [];

export const mockExpenses: Expense[] = [];

export const mockCategories: Category[] = [];

export const mockTransactions: Transaction[] = [];
