
import React, { useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import type { Category } from '../types';
import { fetchCategories, createCategory, updateCategoryName, removeCategory } from '../services/categoryService';


const Categories: React.FC = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [editingCategory, setEditingCategory] = useState<{ id: string; name: string } | null>(null);

    // State for new categories and subcategories
    const [newCategoryName, setNewCategoryName] = useState({ product: '', expense: '' });
    const [newSubCategory, setNewSubCategory] = useState({
        product: { parentId: '', name: '' },
        expense: { parentId: '', name: '' },
    });

    useEffect(() => {
        const loadCategories = async () => {
            try {
                setIsLoading(true);
                const fetchedCategories = await fetchCategories();
                setCategories(fetchedCategories);
                setError(null);
            } catch (err) {
                console.error("Failed to fetch categories:", err);
                setError("Impossible de charger les catégories. Veuillez réessayer plus tard.");
            } finally {
                setIsLoading(false);
            }
        };
        loadCategories();
    }, []);

    const productCategories = categories.filter(c => c.type === 'Produit' && !c.parentId);
    const expenseCategories = categories.filter(c => c.type === 'Dépense' && !c.parentId);
    
    const getSubCategories = (parentId: string) => {
        return categories.filter(c => c.parentId === parentId);
    }

    const handleEditClick = (category: Category) => {
        setEditingCategory({ id: category.id, name: category.name });
    };

    const handleCancelEdit = () => {
        setEditingCategory(null);
    };

    const handleSaveEdit = async () => {
        if (!editingCategory || !editingCategory.name.trim()) return;
        
        const originalName = categories.find(c => c.id === editingCategory.id)?.name;
        if (originalName === editingCategory.name.trim()) {
            setEditingCategory(null);
            return;
        }

        const originalCategories = [...categories];
        const updatedCategories = categories.map(c => 
            c.id === editingCategory.id ? { ...c, name: editingCategory.name.trim() } : c
        );
        setCategories(updatedCategories); // Optimistic update
        
        const editingId = editingCategory.id;
        const editingName = editingCategory.name.trim();
        setEditingCategory(null);
        
        try {
            await updateCategoryName(editingId, editingName);
        } catch (err) {
            console.error("Failed to update category:", err);
            setError("La mise à jour a échoué. Annulation des modifications.");
            setCategories(originalCategories); // Revert on failure
        }
    };
    
    const handleDelete = async (categoryId: string) => {
        if (window.confirm("Êtes-vous sûr ? La suppression d'une catégorie parente supprimera aussi ses sous-catégories.")) {
            const originalCategories = [...categories];
            setCategories(prev => prev.filter(c => c.id !== categoryId && c.parentId !== categoryId)); // Optimistic update
            
            try {
                await removeCategory(categoryId);
            } catch (err) {
                console.error("Failed to delete category:", err);
                setError("La suppression a échoué. Annulation des modifications.");
                setCategories(originalCategories); // Revert on failure
            }
        }
    }

    const handleAddCategory = async (type: 'Produit' | 'Dépense') => {
        const key = type === 'Produit' ? 'product' : 'expense';
        const name = newCategoryName[key].trim();
        if (!name) return;

        try {
            const newCategoryData: Omit<Category, 'id'> = { name, type };
            const newCategory = await createCategory(newCategoryData);
            setCategories(prev => [...prev, newCategory]);
            setNewCategoryName(prev => ({ ...prev, [key]: '' }));
        } catch (err) {
            console.error("Failed to add category:", err);
            setError("L'ajout de la catégorie a échoué.");
        }
    };

    const handleAddSubCategory = async (type: 'Produit' | 'Dépense') => {
        const key = type === 'Produit' ? 'product' : 'expense';
        const { parentId, name } = newSubCategory[key];
        
        if (!parentId || !name.trim()) return;

        try {
            const newSubData: Omit<Category, 'id'> = {
                name: name.trim(),
                type,
                parentId,
            };
            const newSub = await createCategory(newSubData);
            setCategories(prev => [...prev, newSub]);
            setNewSubCategory(prev => ({ ...prev, [key]: { parentId: '', name: '' } }));
        } catch (err) {
            console.error("Failed to add subcategory:", err);
            setError("L'ajout de la sous-catégorie a échoué.");
        }
    };


    const renderCategoryItem = (cat: Category) => {
        const isEditing = editingCategory?.id === cat.id;
        return (
            <div key={cat.id} className="bg-base-200 p-2 rounded-lg flex justify-between items-center flex-grow">
                {isEditing ? (
                    <input
                        type="text"
                        value={editingCategory.name}
                        onChange={(e) => setEditingCategory({ ...editingCategory, name: e.target.value })}
                        onKeyDown={(e) => { if (e.key === 'Enter') handleSaveEdit(); if (e.key === 'Escape') handleCancelEdit();}}
                        className="flex-grow bg-base-100 border-base-300 rounded-md p-1 text-sm focus:ring-primary focus:border-primary"
                        autoFocus
                    />
                ) : (
                    <span>{cat.name}</span>
                )}
                <div className="flex items-center gap-2 ml-2">
                    {isEditing ? (
                        <>
                            <button onClick={handleSaveEdit} className="text-success hover:text-green-300 text-sm"><i className="fas fa-check"></i></button>
                            <button onClick={handleCancelEdit} className="text-gray-400 hover:text-gray-200 text-sm"><i className="fas fa-xmark"></i></button>
                        </>
                    ) : (
                        <>
                            <button onClick={() => handleEditClick(cat)} className="text-gray-400 hover:text-primary text-xs"><i className="fas fa-pen-to-square"></i></button>
                            <button onClick={() => handleDelete(cat.id)} className="text-gray-400 hover:text-error text-xs"><i className="fas fa-trash-can"></i></button>
                        </>
                    )}
                </div>
            </div>
        )
    }

    const renderCategoryList = (categoryList: Category[], title: string, type: 'Produit' | 'Dépense') => {
        const key = type === 'Produit' ? 'product' : 'expense';
        
        return (
            <Card title={title}>
                <div className="space-y-4">
                    {categoryList.map(cat => (
                        <div key={cat.id} className="bg-base-100 p-3 rounded-lg">
                            <div className="flex justify-between items-center">
                               {renderCategoryItem(cat)}
                            </div>
                            <div className="pl-6 mt-2 space-y-2 border-l-2 border-base-300">
                               {getSubCategories(cat.id).map(subCat => (
                                <div key={subCat.id} className="flex items-center">
                                    {renderCategoryItem(subCat)}
                                </div>
                               ))}
                            </div>
                        </div>
                    ))}
                     {categoryList.length === 0 && <p className="text-center text-gray-500 py-4">Aucune catégorie principale.</p>}
                </div>
                
                <div className="mt-6 border-t border-base-300 pt-4">
                     <h4 className="font-semibold mb-2">Ajouter une catégorie</h4>
                     <div className="flex gap-2">
                        <input 
                            type="text" 
                            placeholder="Nom de la catégorie..." 
                            value={newCategoryName[key]}
                            onChange={(e) => setNewCategoryName(prev => ({ ...prev, [key]: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddCategory(type)}
                            className="flex-grow bg-base-300 border-base-300 rounded-md p-2 text-sm focus:ring-primary focus:border-primary"
                        />
                        <button 
                            onClick={() => handleAddCategory(type)}
                            disabled={!newCategoryName[key].trim()}
                            className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-4 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Ajouter
                        </button>
                    </div>
                </div>

                <div className="mt-6 border-t border-base-300 pt-4">
                    <h4 className="font-semibold mb-2">Ajouter une sous-catégorie</h4>
                     <div className="flex flex-col gap-2">
                         <select 
                            value={newSubCategory[key].parentId}
                            onChange={(e) => setNewSubCategory(prev => ({...prev, [key]: {...prev[key], parentId: e.target.value}}))}
                            className="w-full bg-base-300 border-base-300 rounded-md p-2 text-sm focus:ring-primary focus:border-primary"
                         >
                             <option value="">Sélectionner une catégorie parente</option>
                             {categoryList.map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                         </select>
                        <input 
                            type="text" 
                            placeholder="Nom de la sous-catégorie..."
                            value={newSubCategory[key].name}
                            onChange={(e) => setNewSubCategory(prev => ({...prev, [key]: {...prev[key], name: e.target.value}}))}
                            onKeyDown={(e) => e.key === 'Enter' && handleAddSubCategory(type)}
                            disabled={!newSubCategory[key].parentId}
                            className="flex-grow bg-base-300 border-base-300 rounded-md p-2 text-sm focus:ring-primary focus:border-primary disabled:opacity-50"
                        />
                        <button 
                            onClick={() => handleAddSubCategory(type)}
                            disabled={!newSubCategory[key].parentId || !newSubCategory[key].name.trim()}
                            className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-4 rounded-lg text-sm self-start disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Ajouter
                        </button>
                    </div>
                </div>
            </Card>
        );
    }
    
    if (isLoading) {
        return (
            <div className="flex justify-center items-center mt-6 p-8">
                <i className="fas fa-spinner fa-spin text-primary text-4xl"></i>
                <span className="ml-4 text-xl">Chargement des catégories...</span>
            </div>
        );
    }

    if (error) {
        return (
            <Card title="Erreur" className="mt-6 border-2 border-error">
                <p className="text-error">{error}</p>
            </Card>
        );
    }

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
            {renderCategoryList(productCategories, "Catégories de Produits", 'Produit')}
            {renderCategoryList(expenseCategories, "Catégories de Dépenses", 'Dépense')}
        </div>
    );
};

export default Categories;
