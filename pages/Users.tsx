
import React, { useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import { fetchUsers, deleteUser, addUser, updateUser } from '../services/userService';
import type { User } from '../types';
import { UserRole } from '../types';

const roleColors: Record<UserRole, string> = {
    [UserRole.Admin]: 'bg-red-500/20 text-red-400',
    [UserRole.Manager]: 'bg-yellow-500/20 text-yellow-400',
    [UserRole.Server]: 'bg-blue-500/20 text-blue-400',
    [UserRole.Barman]: 'bg-green-500/20 text-green-400',
};

const Users: React.FC = () => {
    const [users, setUsers] = useState<User[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Modal State
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);
    
    // Form State
    const [formData, setFormData] = useState<{
        name: string;
        email: string;
        password: string;
        role: UserRole;
        status: 'actif' | 'inactif';
    }>({
        name: '',
        email: '',
        password: '',
        role: UserRole.Server,
        status: 'actif'
    });

    const loadUsers = async () => {
        setIsLoading(true);
        try {
            const data = await fetchUsers();
            setUsers(data);
        } catch (error) {
            console.error("Failed to load users", error);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadUsers();
    }, []);

    const handleOpenModal = (user?: User) => {
        if (user) {
            setEditingUser(user);
            setFormData({
                name: user.name,
                email: user.email,
                password: '', // On ne pré-remplit pas le mot de passe pour sécurité
                role: user.role,
                status: user.status
            });
        } else {
            setEditingUser(null);
            setFormData({
                name: '',
                email: '',
                password: '',
                role: UserRole.Server,
                status: 'actif'
            });
        }
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingUser(null);
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        try {
            if (editingUser) {
                // Mode Édition
                const updates: Partial<User> = {
                    name: formData.name,
                    email: formData.email,
                    role: formData.role,
                    status: formData.status,
                };
                
                // On ne met à jour le mot de passe que s'il a été saisi
                if (formData.password.trim()) {
                    updates.password = formData.password;
                }

                await updateUser(editingUser.id, updates);
                alert("Utilisateur mis à jour avec succès !");
            } else {
                // Mode Création
                if (!formData.password) {
                    alert("Le mot de passe est obligatoire pour un nouvel utilisateur.");
                    return;
                }

                const newUser: Omit<User, 'id'> = {
                    name: formData.name,
                    email: formData.email,
                    password: formData.password,
                    role: formData.role,
                    status: formData.status,
                    avatarUrl: `https://ui-avatars.com/api/?name=${encodeURIComponent(formData.name)}&background=random`
                };

                await addUser(newUser);
                alert("Utilisateur créé avec succès !");
            }
            
            handleCloseModal();
            loadUsers(); // Recharger la liste
        } catch (error) {
            console.error("Erreur sauvegarde utilisateur:", error);
            alert("Une erreur est survenue.");
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Êtes-vous sûr de vouloir supprimer cet utilisateur ?")) {
            try {
                await deleteUser(id);
                setUsers(users.filter(u => u.id !== id));
            } catch (error) {
                alert("Erreur lors de la suppression");
            }
        }
    };

    return (
        <div className="space-y-6 mt-6">
            <Card>
                <div className="flex flex-col md:flex-row justify-between items-center gap-4">
                    <h2 className="text-xl font-bold">Équipe</h2>
                    <button 
                        onClick={() => handleOpenModal()} 
                        className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-4 rounded-lg w-full md:w-auto"
                    >
                        <i className="fas fa-plus mr-2"></i>Ajouter Utilisateur
                    </button>
                </div>
            </Card>

            <Card title="Gestion des Utilisateurs">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-base-300">
                                <th className="p-4">Utilisateur</th>
                                <th className="p-4">Rôle</th>
                                <th className="p-4">Statut</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan={4} className="text-center p-4">Chargement des utilisateurs...</td></tr>
                            ) : (
                                users.map((user: User) => (
                                    <tr key={user.id} className="border-b border-base-300 hover:bg-base-300">
                                        <td className="p-4">
                                            <div className="flex items-center">
                                                <img src={user.avatarUrl} alt={user.name} className="w-10 h-10 rounded-full object-cover bg-base-300" />
                                                <div className="ml-4">
                                                    <p className="font-semibold">{user.name}</p>
                                                    <p className="text-sm text-gray-400">{user.email}</p>
                                                    {!user.password && <p className="text-xs text-warning"><i className="fas fa-exclamation-triangle"></i> Pas de mot de passe</p>}
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 text-sm font-semibold rounded-full ${roleColors[user.role]}`}>
                                                {user.role}
                                            </span>
                                        </td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 text-xs font-semibold rounded-full ${user.status === 'actif' ? 'bg-success/20 text-success' : 'bg-gray-500/20 text-gray-400'}`}>
                                                {user.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            <button 
                                                onClick={() => handleOpenModal(user)} 
                                                className="text-gray-400 hover:text-primary p-2 mr-2"
                                                title="Modifier / Changer mot de passe"
                                            >
                                                <i className="fas fa-pen-to-square"></i>
                                            </button>
                                            <button 
                                                onClick={() => handleDelete(user.id)} 
                                                className="text-gray-400 hover:text-error p-2"
                                                title="Supprimer"
                                            >
                                                <i className="fas fa-trash-can"></i>
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>

            {/* Modal Ajout / Édition */}
            {isModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 p-4">
                    <Card className="w-full max-w-lg bg-base-200 animate-fade-in-up">
                        <h3 className="text-xl font-bold mb-6">
                            {editingUser ? 'Modifier Utilisateur' : 'Nouvel Utilisateur'}
                        </h3>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Nom complet</label>
                                <input 
                                    type="text" 
                                    name="name"
                                    value={formData.name}
                                    onChange={handleInputChange}
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Email</label>
                                <input 
                                    type="email" 
                                    name="email"
                                    value={formData.email}
                                    onChange={handleInputChange}
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">
                                    {editingUser ? 'Nouveau Mot de passe (laisser vide pour conserver)' : 'Mot de passe'}
                                </label>
                                <input 
                                    type="password" 
                                    name="password"
                                    value={formData.password}
                                    onChange={handleInputChange}
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    placeholder={editingUser ? "••••••••" : "Mot de passe requis"}
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">Rôle</label>
                                    <select 
                                        name="role" 
                                        value={formData.role} 
                                        onChange={handleInputChange}
                                        className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    >
                                        {Object.values(UserRole).map(role => (
                                            <option key={role} value={role}>{role}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-1">Statut</label>
                                    <select 
                                        name="status" 
                                        value={formData.status} 
                                        onChange={handleInputChange}
                                        className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    >
                                        <option value="actif">Actif</option>
                                        <option value="inactif">Inactif</option>
                                    </select>
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <button 
                                    type="button"
                                    onClick={handleCloseModal}
                                    className="btn bg-base-300 hover:bg-base-100 text-base-content font-bold py-2 px-4 rounded-lg"
                                >
                                    Annuler
                                </button>
                                <button 
                                    type="submit"
                                    className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-6 rounded-lg"
                                >
                                    Enregistrer
                                </button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default Users;
