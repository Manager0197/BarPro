
import React, { useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import type { Expense, Category, Page, PaymentMethod } from '../types';
import { fetchExpenses, addExpense, deleteExpense } from '../services/expenseService';
import { fetchCategories, createCategory } from '../services/categoryService';

interface ExpensesProps {
  setActivePage: (page: Page) => void;
}

const Expenses: React.FC<ExpensesProps> = ({ setActivePage }) => {
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [expenseCategories, setExpenseCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isFormOpen, setIsFormOpen] = useState(false);

    // Notification & Loading State
    const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // State pour la modale de catégorie rapide
    const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');

    // Form State
    const [formData, setFormData] = useState<{
        date: string;
        category: string;
        amount: number | string;
        paymentMethod: PaymentMethod;
        description: string;
        proofUrl: string;
    }>({
        date: new Date().toISOString().split('T')[0],
        category: '',
        amount: '',
        paymentMethod: 'Espèces',
        description: '',
        proofUrl: ''
    });

    // Auto-dismiss notification
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 3000);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    useEffect(() => {
        const loadData = async () => {
            try {
                setIsLoading(true);
                const [expensesData, allCategories] = await Promise.all([
                    fetchExpenses(),
                    fetchCategories()
                ]);
                setExpenses(expensesData);
                
                const expCats = allCategories.filter(c => c.type === 'Dépense');
                setExpenseCategories(expCats);
                
                // Pré-sélectionner la première catégorie si disponible
                if (expCats.length > 0) {
                    setFormData(prev => ({ ...prev, category: expCats[0].name }));
                }

            } catch (error) {
                console.error("Erreur de chargement des dépenses:", error);
                setNotification({ message: "Erreur lors du chargement des données.", type: 'error' });
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, []);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setFormData(prev => ({
            ...prev,
            [name]: value // On garde la valeur en string pour éviter les bugs de saisie (décimales)
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const amountValue = parseFloat(String(formData.amount));

        if (!formData.category) {
            setNotification({ message: "Veuillez sélectionner une catégorie.", type: 'error' });
            return;
        }

        if (isNaN(amountValue) || amountValue <= 0) {
            setNotification({ message: "Veuillez entrer un montant valide (> 0).", type: 'error' });
            return;
        }

        setIsSubmitting(true);
        try {
            // Correction Date : On force l'heure à midi pour éviter les décalages de fuseau horaire
            const dateObj = new Date(formData.date);
            dateObj.setHours(12, 0, 0, 0);

            const newExpenseData: Omit<Expense, 'id'> = {
                date: dateObj,
                category: formData.category,
                amount: amountValue,
                paymentMethod: formData.paymentMethod,
                description: formData.description,
                proofUrl: formData.proofUrl || undefined
            };

            const addedExpense = await addExpense(newExpenseData);
            setExpenses(prev => [addedExpense, ...prev]); // Ajout en haut de liste
            setIsFormOpen(false);
            setFormData(prev => ({
                ...prev,
                amount: '',
                description: '',
                proofUrl: ''
            }));
            setNotification({ message: "Dépense enregistrée avec succès !", type: 'success' });
        } catch (error) {
            console.error(error);
            setNotification({ message: "Erreur lors de l'enregistrement.", type: 'error' });
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCreateCategory = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newCategoryName.trim()) return;

        try {
            const newCat = await createCategory({ name: newCategoryName, type: 'Dépense' });
            setExpenseCategories(prev => [...prev, newCat]);
            setNewCategoryName('');
            setIsCategoryModalOpen(false);
            // Sélectionner automatiquement la nouvelle catégorie dans le formulaire principal
            setFormData(prev => ({ ...prev, category: newCat.name }));
            setNotification({ message: "Catégorie créée !", type: 'success' });
        } catch (error) {
            console.error(error);
            setNotification({ message: "Erreur création catégorie.", type: 'error' });
        }
    };

    const handleDelete = async (id: string) => {
        if (window.confirm("Confirmer la suppression de cette dépense ?")) {
            try {
                await deleteExpense(id);
                setExpenses(prev => prev.filter(e => e.id !== id));
                setNotification({ message: "Dépense supprimée.", type: 'success' });
            } catch (error) {
                setNotification({ message: "Erreur lors de la suppression.", type: 'error' });
            }
        }
    };

    const toggleForm = () => {
        setIsFormOpen(!isFormOpen);
    };

    return (
        <div className="space-y-6 mt-6 relative">
            {/* Notification Toast */}
            {notification && (
                <div className={`fixed bottom-20 md:bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg z-[100] transition-all duration-500 transform translate-y-0 ${notification.type === 'success' ? 'bg-success text-success-content' : 'bg-error text-error-content'}`}>
                    <div className="flex items-center gap-2">
                        <i className={`fas ${notification.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
                        <span className="font-bold">{notification.message}</span>
                    </div>
                </div>
            )}

            <Card>
                <div className="flex flex-col sm:flex-row justify-between items-center gap-4">
                    <h2 className="text-xl font-bold">Gestion des Dépenses</h2>
                    <div className="flex gap-3">
                        <button 
                            onClick={() => setIsCategoryModalOpen(true)}
                            className={`btn ${expenseCategories.length === 0 ? 'btn-warning animate-pulse' : 'bg-base-300 hover:bg-base-100'} text-base-content font-bold py-2 px-4 rounded-lg flex items-center`}
                        >
                            <i className="fas fa-tags mr-2"></i> 
                            {expenseCategories.length === 0 ? "Créer une catégorie !" : "Catégorie Dépense"}
                        </button>
                        <button 
                            onClick={toggleForm}
                            disabled={expenseCategories.length === 0}
                            className={`btn ${isFormOpen ? 'bg-base-300' : 'bg-primary hover:bg-primary-focus text-primary-content'} font-bold py-2 px-4 rounded-lg flex items-center transition-colors disabled:opacity-50`}
                        >
                            <i className={`fas ${isFormOpen ? 'fa-xmark' : 'fa-plus'} mr-2`}></i>
                            {isFormOpen ? 'Annuler' : 'Ajouter Dépense'}
                        </button>
                    </div>
                </div>
                {expenseCategories.length === 0 && (
                    <div className="mt-4 text-sm text-warning text-center">
                        <i className="fas fa-exclamation-triangle mr-2"></i>
                        Vous devez créer au moins une catégorie de dépense (ex: Loyer, Approvisionnement) avant de pouvoir ajouter une dépense.
                    </div>
                )}
            </Card>

            {/* Modale Nouvelle Catégorie */}
            {isCategoryModalOpen && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 p-4">
                    <Card className="w-full max-w-md bg-base-200 shadow-2xl border border-base-300 animate-fade-in-up">
                        <h3 className="text-xl font-bold mb-4">Nouvelle Catégorie de Dépense</h3>
                        <form onSubmit={handleCreateCategory}>
                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-300 mb-2">Nom de la catégorie</label>
                                <input 
                                    type="text" 
                                    value={newCategoryName}
                                    onChange={(e) => setNewCategoryName(e.target.value)}
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none transition-all"
                                    placeholder="Ex: Loyer, Transport, Electricité..."
                                    autoFocus
                                />
                            </div>
                            <div className="flex justify-end gap-3">
                                <button 
                                    type="button"
                                    onClick={() => setIsCategoryModalOpen(false)}
                                    className="btn bg-base-300 hover:bg-base-100 text-base-content font-bold py-2 px-4 rounded-lg"
                                >
                                    Fermer
                                </button>
                                <button 
                                    type="submit" 
                                    disabled={!newCategoryName.trim()}
                                    className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-6 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Créer
                                </button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}

            {isFormOpen && (
                <Card title="Nouvelle Dépense" className="animate-fade-in-down">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Date</label>
                                <input 
                                    type="date" 
                                    name="date" 
                                    value={formData.date} 
                                    onChange={handleInputChange}
                                    className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    required 
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Catégorie</label>
                                <select 
                                    name="category" 
                                    value={formData.category} 
                                    onChange={handleInputChange}
                                    className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    required
                                >
                                    <option value="">Sélectionner une catégorie</option>
                                    {expenseCategories.map(cat => (
                                        <option key={cat.id} value={cat.name}>{cat.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Montant (F CFA)</label>
                                <input 
                                    type="number" 
                                    name="amount" 
                                    value={formData.amount} 
                                    onChange={handleInputChange}
                                    min="0"
                                    className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                    placeholder="0"
                                    required 
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-1">Mode de paiement</label>
                                <select 
                                    name="paymentMethod" 
                                    value={formData.paymentMethod} 
                                    onChange={handleInputChange}
                                    className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                >
                                    <option value="Espèces">Espèces</option>
                                    <option value="Carte Bancaire">Carte Bancaire</option>
                                    <option value="Mobile Money">Mobile Money</option>
                                    <option value="Virement">Virement</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1">Description</label>
                            <textarea 
                                name="description" 
                                value={formData.description} 
                                onChange={handleInputChange}
                                rows={2}
                                className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                                placeholder="Détails de la dépense..."
                            ></textarea>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-300 mb-1">Justificatif (Optionnel)</label>
                            <input 
                                type="text" 
                                name="proofUrl" 
                                value={formData.proofUrl} 
                                onChange={handleInputChange}
                                placeholder="Lien vers le document ou référence"
                                className="w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                            />
                        </div>
                        <div className="flex justify-end pt-2">
                            <button 
                                type="submit" 
                                disabled={isSubmitting}
                                className="btn bg-success hover:bg-green-600 text-white font-bold py-2 px-6 rounded-lg shadow-lg flex items-center disabled:opacity-50"
                            >
                                {isSubmitting && <i className="fas fa-spinner fa-spin mr-2"></i>}
                                Enregistrer
                            </button>
                        </div>
                    </form>
                </Card>
            )}

            <Card title="Suivi des Dépenses">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-base-300">
                                <th className="p-4">Date</th>
                                <th className="p-4">Description</th>
                                <th className="p-4">Catégorie</th>
                                <th className="p-4">Paiement</th>
                                <th className="p-4 text-right">Montant</th>
                                <th className="p-4 text-center">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan={6} className="text-center p-6">Chargement des dépenses...</td></tr>
                            ) : expenses.length === 0 ? (
                                <tr><td colSpan={6} className="text-center p-6 text-gray-500">Aucune dépense enregistrée.</td></tr>
                            ) : (
                                expenses.map((expense) => (
                                    <tr key={expense.id} className="border-b border-base-300 hover:bg-base-300">
                                        <td className="p-4 text-sm text-gray-400">{expense.date.toLocaleDateString('fr-FR')}</td>
                                        <td className="p-4 font-semibold">
                                            {expense.description}
                                            {expense.proofUrl && (
                                                <div className="text-xs text-info mt-1">
                                                    <i className="fas fa-paperclip mr-1"></i> {expense.proofUrl}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4">
                                            <span className="px-2 py-1 text-xs font-semibold rounded-full bg-secondary/20 text-secondary">
                                                {expense.category}
                                            </span>
                                        </td>
                                        <td className="p-4 text-sm">{expense.paymentMethod}</td>
                                        <td className="p-4 text-right font-mono font-bold text-error">
                                            -{typeof expense.amount === 'number' && !isNaN(expense.amount) ? expense.amount.toFixed(0) : '0'} F
                                        </td>
                                        <td className="p-4 text-center">
                                            <button 
                                                onClick={() => handleDelete(expense.id)}
                                                className="text-gray-400 hover:text-error p-2 transition-colors"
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
        </div>
    );
};

export default Expenses;
