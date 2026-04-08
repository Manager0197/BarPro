
import React, { useState, useMemo, useEffect } from 'react';
import Card from '../components/ui/Card';
import { fetchCategories } from '../services/categoryService';
import { fetchProducts, addProduct, updateProduct, deleteProduct, deleteAllProducts, resetAllProductsStock } from '../services/productService';
import { addApproval } from '../services/approvalService';
import { addTransaction } from '../services/transactionService';
import type { Product, Category, User } from '../types';
import { UserRole } from '../types';

type View = 'recap' | 'gallery' | 'add';

interface ProductsProps {
    currentUser?: User;
}

const Products: React.FC<ProductsProps> = ({ currentUser }) => {
    const [view, setView] = useState<View>('recap');
    
    // State
    const [products, setProducts] = useState<Product[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('all');
    const [editingProduct, setEditingProduct] = useState<Product | null>(null);

    // State for add/edit product form
    const [formData, setFormData] = useState<Partial<Product>>({});
    
    // Notification State
    const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);

    // Auto-dismiss notification
    useEffect(() => {
        if (notification) {
            const timer = setTimeout(() => setNotification(null), 4000);
            return () => clearTimeout(timer);
        }
    }, [notification]);

    // Load Data
    useEffect(() => {
        const loadData = async () => {
            setIsLoading(true);
            try {
                const [productsData, categoriesData] = await Promise.all([
                    fetchProducts(),
                    fetchCategories()
                ]);
                setProducts(productsData);
                setCategories(categoriesData);
            } catch (error) {
                console.error("Erreur lors du chargement des données:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, []);
    
    useEffect(() => {
        if (editingProduct) {
            setFormData(editingProduct);
        } else {
            setFormData({ status: 'actif' }); // Valeur par défaut
        }
    }, [editingProduct]);
    
    const parentCategories = useMemo(() => categories.filter(c => c.type === 'Produit' && !c.parentId), [categories]);
    
    const subCategories = useMemo(() => {
        const categoryName = view === 'add' ? formData.category : editingProduct?.category;
        if (!categoryName) return [];
        const parent = parentCategories.find(p => p.name === categoryName);
        if (!parent) return [];
        return categories.filter(c => c.parentId === parent.id);
    }, [formData.category, editingProduct, parentCategories, view, categories]);

    const filteredProducts = useMemo(() => {
        return products
            .filter(product => product.name.toLowerCase().includes(searchTerm.toLowerCase()))
            .filter(product => categoryFilter === 'all' || product.category === categoryFilter);
    }, [searchTerm, categoryFilter, products]);

    const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        
        // Ajout de 'stock' à la liste des champs numériques
        const isNumeric = ['price', 'purchasePrice', 'initialStock', 'stockThreshold', 'stock'].includes(name);

        setFormData(prev => ({
            ...prev,
            [name]: isNumeric ? (value === '' ? 0 : parseFloat(value)) : value
        }));
    };

    // Fonction utilitaire pour vérifier si l'utilisateur est admin
    const isAdmin = currentUser?.role === UserRole.Admin;

    const handleRequestApproval = async (type: 'Nouveau Produit' | 'Modification Produit' | 'Suppression Produit', details: string, data: any) => {
        try {
            // Nettoyage des données : Firestore n'accepte pas 'undefined'
            const cleanData = Object.fromEntries(
                Object.entries(data).filter(([_, v]) => v !== undefined)
            );
            
            await addApproval({
                type,
                requester: currentUser?.name || 'Gérant',
                details,
                status: 'en attente',
                date: new Date(),
                data: cleanData
            });
            // Affichage de la notification demandée
            setNotification({ message: "Demande envoyée. En attente d'approbation", type: 'success' });
        } catch (error) {
            console.error("Erreur envoi approbation:", error);
            setNotification({ message: "Erreur lors de l'envoi de la demande.", type: 'error' });
        }
    };

    const handleDeleteProduct = async (productId: string) => {
        const productToDelete = products.find(p => p.id === productId);
        if (!productToDelete) return;

        if (window.confirm("Êtes-vous sûr de vouloir supprimer ce produit ?")) {
            if (isAdmin) {
                // Admin : Suppression directe
                try {
                    await deleteProduct(productId);
                    setProducts(prev => prev.filter(p => p.id !== productId));
                    setNotification({ message: "Produit supprimé avec succès", type: 'success' });
                } catch (error) {
                    console.error("Erreur lors de la suppression:", error);
                    alert("Erreur lors de la suppression du produit.");
                }
            } else {
                // Gérant : Demande d'approbation
                await handleRequestApproval(
                    'Suppression Produit',
                    `Suppression du produit : ${productToDelete.name}`,
                    { id: productId, name: productToDelete.name }
                );
            }
        }
    }

    const handleDeleteAllProducts = async () => {
        if (!isAdmin) return;
        if (window.confirm("ZONE DANGER : TOUT SUPPRIMER\n\nVous êtes sur le point de supprimer DÉFINITIVEMENT tous les produits.\n\nÊtes-vous sûr ?")) {
             if (window.confirm("Confirmez-vous la suppression TOTALE du catalogue ? C'est irréversible.")) {
                 setIsLoading(true);
                 try {
                     await deleteAllProducts();
                     setProducts([]);
                     setNotification({ message: "Catalogue entièrement supprimé.", type: 'success' });
                 } catch (error) {
                     console.error(error);
                     setNotification({ message: "Erreur lors de la suppression.", type: 'error' });
                 } finally {
                     setIsLoading(false);
                 }
             }
        }
    };

    const handleResetAllStocks = async () => {
        if (!isAdmin) return;
        if (window.confirm("RÉINITIALISATION STOCKS\n\nCela va mettre le stock de TOUS les produits à 0.\nVos produits (noms, prix) seront conservés.\n\nVoulez-vous continuer ?")) {
            setIsLoading(true);
            try {
                await resetAllProductsStock();
                // Mise à jour locale
                setProducts(prev => prev.map(p => ({ ...p, stock: 0, initialStock: 0, status: 'actif' })));
                setNotification({ message: "Tous les produits ont été remis à zéro (Stock 0).", type: 'success' });
            } catch (error) {
                console.error(error);
                setNotification({ message: "Erreur lors de la réinitialisation.", type: 'error' });
            } finally {
                setIsLoading(false);
            }
        }
    };
    
    const handleSaveProduct = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            if (editingProduct) {
                // MODE MODIFICATION
                if (isAdmin) {
                    // Clean data before update
                    const cleanUpdateData = Object.fromEntries(
                        Object.entries(formData).filter(([_, v]) => v !== undefined)
                    );
                    
                    // En mode édition, on autorise maintenant la modification directe du stock si présent dans cleanUpdateData
                    await updateProduct(editingProduct.id, cleanUpdateData);
                    setProducts(prev => prev.map(p => p.id === editingProduct.id ? { ...p, ...formData } as Product : p));
                    setEditingProduct(null);
                    setNotification({ message: "Produit mis à jour avec succès", type: 'success' });
                } else {
                    // Gérant : Request Approval
                    await handleRequestApproval(
                        'Modification Produit',
                        `Modification de ${editingProduct.name} (Prix: ${formData.price}F, Stock: ${formData.stock})`,
                        { id: editingProduct.id, ...formData }
                    );
                    setEditingProduct(null);
                }
            } else {
                // MODE CRÉATION
                if (!formData.name || !formData.price) {
                    alert("Le nom et le prix sont obligatoires.");
                    return;
                }
                const initialStockValue = formData.initialStock || 0;
                const currentStockValue = formData.stock !== undefined ? formData.stock : initialStockValue;
                
                const newProductData = {
                    ...formData,
                    initialStock: initialStockValue,
                    // Si le stock actuel est défini, on l'utilise, sinon on prend le stock initial
                    stock: currentStockValue,
                    imageUrl: formData.imageUrl || 'https://placehold.co/200x200?text=No+Image',
                    status: formData.status || 'actif'
                } as Omit<Product, 'id'>;

                if (isAdmin) {
                     // Clean data before add
                    const cleanNewData = Object.fromEntries(
                        Object.entries(newProductData).filter(([_, v]) => v !== undefined)
                    );
                    const newProduct = await addProduct(cleanNewData as Omit<Product, 'id'>);
                    
                    // --- AUTOMATISATION : Créer une transaction pour le stock initial ---
                    if (currentStockValue > 0) {
                        try {
                            await addTransaction({
                                date: new Date(),
                                productId: newProduct.id,
                                productName: newProduct.name,
                                type: 'Entrée',
                                quantity: currentStockValue,
                                reason: 'Stock Initial (Création)'
                            });
                        } catch (txError) {
                            console.warn("Impossible de créer la transaction initiale", txError);
                        }
                    }

                    setProducts(prev => [...prev, newProduct]);
                    setView('recap');
                    setFormData({});
                    setNotification({ message: "Produit créé. Stock initial enregistré.", type: 'success' });
                } else {
                    // Gérant : Request Approval
                    await handleRequestApproval(
                        'Nouveau Produit',
                        `Ajout du produit : ${newProductData.name}`,
                        newProductData
                    );
                    setView('recap');
                    setFormData({});
                }
            }
        } catch (error) {
            console.error("Erreur lors de la sauvegarde:", error);
            alert("Erreur lors de l'enregistrement du produit.");
        }
    }

    const renderFormFields = () => (
        <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                    <label htmlFor="name" className="block text-sm font-medium text-gray-300">Nom du produit</label>
                    <input type="text" id="name" name="name" value={formData.name || ''} onChange={handleFormChange} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" required />
                </div>
                <div>
                    <label htmlFor="category" className="block text-sm font-medium text-gray-300">Catégorie</label>
                    <select id="category" name="category" value={formData.category || ''} onChange={handleFormChange} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" required>
                        <option value="">Sélectionner</option>
                        {parentCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                </div>
                 <div>
                    <label htmlFor="subCategory" className="block text-sm font-medium text-gray-300">Sous-catégorie</label>
                    <select id="subCategory" name="subCategory" value={formData.subCategory || ''} onChange={handleFormChange} disabled={subCategories.length === 0} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary disabled:opacity-50">
                        <option value="">Sélectionner</option>
                        {subCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                </div>
                 <div>
                    <label htmlFor="imageUrl" className="block text-sm font-medium text-gray-300">URL de l'image</label>
                    <input type="text" id="imageUrl" name="imageUrl" value={formData.imageUrl || ''} onChange={handleFormChange} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" />
                </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <div>
                    <label htmlFor="initialStock" className="block text-sm font-medium text-gray-300">
                        Stock Initial (Départ)
                    </label>
                    <input 
                        type="number" 
                        id="initialStock" 
                        name="initialStock" 
                        value={formData.initialStock ?? 0} 
                        onChange={handleFormChange} 
                        className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" 
                        title="Stock de référence (début de période ou création)."
                    />
                </div>
                
                 <div>
                    <label htmlFor="stock" className="block text-sm font-medium text-gray-300">
                        Stock Actuel
                    </label>
                    <input 
                        type="number" 
                        id="stock" 
                        name="stock" 
                        value={formData.stock ?? 0} 
                        onChange={handleFormChange} 
                        className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" 
                        title="Quantité réelle disponible maintenant."
                    />
                </div>
                
                 <div>
                    <label htmlFor="stockThreshold" className="block text-sm font-medium text-gray-300">Seuil d'alerte</label>
                    <input type="number" id="stockThreshold" name="stockThreshold" value={formData.stockThreshold ?? 0} onChange={handleFormChange} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" />
                </div>
            </div>

             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                 <div>
                    <label htmlFor="purchasePrice" className="block text-sm font-medium text-gray-300">Prix d'achat (F CFA)</label>
                    <input type="number" id="purchasePrice" name="purchasePrice" value={formData.purchasePrice ?? 0} onChange={handleFormChange} className="mt-1 block w-full bg-base-200 border-base-200 rounded-md p-2 focus:ring-primary focus:border-primary" />
                </div>
                 <div>
                    <label htmlFor="sellingPrice" className="block text-sm font-medium text-gray-300">Prix de vente (F CFA)</label>
                    <input type="number" id="sellingPrice" name="price" value={formData.price ?? 0} onChange={handleFormChange} className="mt-1 block w-full bg-base-300 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary" required/>
                </div>
            </div>
        </>
    );

    const renderRecapView = () => (
        <Card title="Liste des Produits">
            <div className="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                <div className="relative w-full md:w-64">
                    <i className="fas fa-search absolute left-3 top-3 text-gray-500"></i>
                    <input 
                        type="text" 
                        placeholder="Rechercher..." 
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-base-100 border-base-300 rounded-md pl-10 p-2 focus:ring-primary focus:border-primary"
                    />
                </div>
                <div className="flex flex-col sm:flex-row items-center gap-2">
                    <select 
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="bg-base-100 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary w-full sm:w-auto"
                    >
                        <option value="all">Toutes les catégories</option>
                        {parentCategories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                    </select>
                    
                    {/* Admin Batch Actions */}
                    {isAdmin && (
                        <div className="flex gap-2">
                            <button 
                                onClick={handleResetAllStocks}
                                className="btn btn-warning btn-outline btn-sm"
                                title="Remettre tous les stocks à 0"
                            >
                                <i className="fas fa-rotate-left mr-1"></i> Stocks à 0
                            </button>
                            <button 
                                onClick={handleDeleteAllProducts}
                                className="btn btn-error btn-outline btn-sm"
                                title="Supprimer tout le catalogue"
                            >
                                <i className="fas fa-trash-alt mr-1"></i> Tout Supprimer
                            </button>
                        </div>
                    )}
                </div>
            </div>
            <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b border-base-300">
                            <th className="p-4">Produit</th>
                            <th className="p-4">Catégorie</th>
                            <th className="p-4 text-right">Prix</th>
                            <th className="p-4 text-right">Stock</th>
                            <th className="p-4">Statut</th>
                            <th className="p-4 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filteredProducts.map(product => (
                            <tr key={product.id} className="border-b border-base-300 hover:bg-base-300">
                                <td className="p-4 flex items-center gap-3">
                                    <div className="avatar">
                                        <div className="w-10 h-10 rounded-full">
                                            <img src={product.imageUrl} alt={product.name} />
                                        </div>
                                    </div>
                                    <div>
                                        <div className="font-bold">{product.name}</div>
                                        <div className="text-sm opacity-50">{product.description}</div>
                                    </div>
                                </td>
                                <td className="p-4">
                                    <span className="badge badge-ghost badge-sm">{product.category}</span>
                                    {product.subCategory && <div className="text-xs text-gray-500 mt-1">{product.subCategory}</div>}
                                </td>
                                <td className="p-4 text-right font-mono">{product.price.toFixed(0)} F</td>
                                <td className={`p-4 text-right font-bold ${product.stock <= product.stockThreshold ? 'text-error' : 'text-success'}`}>
                                    {product.stock}
                                </td>
                                <td className="p-4">
                                    <span className={`badge ${product.status === 'actif' ? 'badge-success' : 'badge-error'} badge-outline`}>
                                        {product.status}
                                    </span>
                                </td>
                                <td className="p-4 text-center">
                                    <button onClick={() => setEditingProduct(product)} className="btn btn-ghost btn-xs text-info">
                                        <i className="fas fa-pen"></i>
                                    </button>
                                    <button onClick={() => handleDeleteProduct(product.id)} className="btn btn-ghost btn-xs text-error">
                                        <i className="fas fa-trash"></i>
                                    </button>
                                </td>
                            </tr>
                        ))}
                        {filteredProducts.length === 0 && (
                            <tr>
                                <td colSpan={6} className="text-center p-8 text-gray-500">
                                    Aucun produit trouvé.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </Card>
    );

    const renderGalleryView = () => (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredProducts.map(product => (
                <div key={product.id} className="card bg-base-200 shadow-xl hover:shadow-2xl transition-shadow duration-300">
                    <figure className="px-4 pt-4">
                        <img src={product.imageUrl} alt={product.name} className="rounded-xl h-48 w-full object-cover" />
                    </figure>
                    <div className="card-body p-4 items-center text-center">
                        <h2 className="card-title text-base">{product.name}</h2>
                        <p className="text-primary font-bold text-xl">{product.price} F</p>
                        <div className="w-full flex justify-between items-center mt-2 text-xs text-gray-400">
                            <span>Stock: <b className={product.stock <= product.stockThreshold ? 'text-error' : 'text-success'}>{product.stock}</b></span>
                            <span>{product.category}</span>
                        </div>
                        <div className="card-actions mt-3 w-full flex justify-center gap-2">
                            <button onClick={() => setEditingProduct(product)} className="btn btn-sm btn-primary btn-outline">Modifier</button>
                            <button onClick={() => handleDeleteProduct(product.id)} className="btn btn-sm btn-error btn-outline">Supprimer</button>
                        </div>
                    </div>
                </div>
            ))}
        </div>
    );

    const renderAddView = () => (
        <Card title={isAdmin ? "Ajouter un nouveau produit" : "Demander un ajout de produit"}>
            {!isAdmin && (
                <div className="alert alert-warning shadow-lg mb-4">
                    <div>
                        <i className="fas fa-info-circle"></i>
                        <span>En tant que Gérant, vos modifications seront soumises à l'approbation de l'administrateur.</span>
                    </div>
                </div>
            )}
            <form onSubmit={handleSaveProduct} className="space-y-4">
                {renderFormFields()}
                <div className="flex justify-end pt-4">
                    <button type="submit" className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-6 rounded-lg">
                        {isAdmin ? 'Ajouter le produit' : 'Demander Ajout'}
                    </button>
                </div>
            </form>
        </Card>
    );
    
    const ProductModal = () => {
        if (!editingProduct) return null;

        return (
            <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 p-4">
                <Card title={isAdmin ? "Modifier le produit" : "Demander une modification"} className="bg-base-300 w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                    {!isAdmin && (
                        <div className="alert alert-warning shadow-lg mb-4">
                            <div>
                                <i className="fas fa-info-circle"></i>
                                <span>En tant que Gérant, vos modifications seront soumises à l'approbation de l'administrateur.</span>
                            </div>
                        </div>
                    )}
                    <form onSubmit={handleSaveProduct} className="space-y-4">
                        {renderFormFields()}
                        <div className="flex justify-end pt-4">
                            <button type="button" onClick={() => setEditingProduct(null)} className="btn btn-ghost mr-2">Annuler</button>
                            <button type="submit" className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-6 rounded-lg">
                                {isAdmin ? 'Enregistrer Produit' : 'Demander Modification'}
                            </button>
                        </div>
                    </form>
                </Card>
            </div>
        );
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

            <ProductModal />
            <div className="flex border-b border-base-300">
                <button 
                    onClick={() => setView('recap')}
                    className={`py-3 px-6 font-semibold text-lg transition-colors duration-300 ${view === 'recap' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-primary'}`}
                >
                    Récap Produit
                </button>
                <button 
                    onClick={() => setView('gallery')}
                    className={`py-3 px-6 font-semibold text-lg transition-colors duration-300 ${view === 'gallery' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-primary'}`}
                >
                    Galerie
                </button>
                <button 
                    onClick={() => { setView('add'); setFormData({}); setEditingProduct(null); }}
                    className={`py-3 px-6 font-semibold text-lg transition-colors duration-300 ${view === 'add' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-primary'}`}
                >
                    {isAdmin ? 'Ajouter un produit' : 'Demander un ajout'}
                </button>
            </div>

            {isLoading ? (
                <div className="flex justify-center p-12">
                    <i className="fas fa-spinner fa-spin text-4xl text-primary"></i>
                    <span className="ml-4 text-xl">Chargement de l'inventaire...</span>
                </div>
            ) : (
                <>
                    {view === 'recap' && renderRecapView()}
                    {view === 'gallery' && renderGalleryView()}
                    {view === 'add' && renderAddView()}
                </>
            )}
        </div>
    );
};

export default Products;
