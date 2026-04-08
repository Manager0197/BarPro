
import React, { useState, useMemo, useEffect } from 'react';
import Card from '../components/ui/Card';
import { fetchProducts, updateProduct, resetAllProductsStock } from '../services/productService';
import { fetchTransactions, addTransaction, deleteTransaction, clearAllTransactions } from '../services/transactionService';
import { fetchOrders, clearAllOrders } from '../services/orderService';
import { db } from '../services/firebase';
import type { Product, Transaction, Order } from '../types';

const StatCard: React.FC<{ title: string; value: string; icon: string; color: { bg: string; text: string; } }> = ({ title, value, icon, color }) => (
    <Card>
        <div className="flex items-center">
            <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${color.bg}`}>
                <i className={`fas ${icon} text-2xl ${color.text}`}></i>
            </div>
            <div className="ml-4 overflow-hidden">
                <p className="text-sm font-medium text-gray-400 truncate">{title}</p>
                <p className="text-2xl font-bold truncate">{value}</p>
            </div>
        </div>
    </Card>
);

const Inventory: React.FC = () => {
    const [activeTab, setActiveTab] = useState<'produit' | 'transaction'>('produit');
    const [products, setProducts] = useState<Product[]>([]);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    // State pour suivre la suppression d'une transaction
    const [deletingId, setDeletingId] = useState<string | null>(null);
    
    // State pour la modale de confirmation de suppression
    const [deleteModal, setDeleteModal] = useState<{isOpen: boolean, transaction: Transaction | null}>({
        isOpen: false, transaction: null
    });

    // State pour la modale d'ajustement
    const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
    const [adjustmentType, setAdjustmentType] = useState<'add' | 'remove' | 'set'>('add');
    const [adjustmentQuantity, setAdjustmentQuantity] = useState<number | ''>('');
    const [adjustmentReason, setAdjustmentReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        const loadData = async () => {
            try {
                // Chargement parallèle des produits, transactions et commandes depuis la DB
                const [productsData, transactionsData, ordersData] = await Promise.all([
                    fetchProducts(),
                    fetchTransactions(),
                    fetchOrders()
                ]);
                setProducts(productsData);
                setTransactions(transactionsData);
                setOrders(ordersData);
            } catch (error) {
                console.error("Failed to fetch inventory data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, []);

    const inventoryStats = useMemo(() => {
        const totalProducts = products.length;
        
        // Calcul robuste de la valeur d'inventaire
        // Si le prix d'achat est 0, on estime une valeur basée sur le prix de vente (x 0.7)
        const inventoryValue = products.reduce((sum, p) => {
            const stock = p.stock || 0;
            const costPrice = p.purchasePrice > 0 ? p.purchasePrice : (p.price * 0.7);
            return sum + (stock * costPrice);
        }, 0);

        const stockAlerts = products.filter(p => (p.stock || 0) < p.stockThreshold).length;
        
        // Utilisation des vraies commandes (orders) au lieu des mocks
        const totalSold = orders.reduce((sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0), 0);
        const totalTransactions = transactions.length;

        return { totalProducts, inventoryValue, stockAlerts, totalSold, totalTransactions };
    }, [products, transactions, orders]);

    const transactionTypeStyles = {
        'Entrée': 'bg-success/20 text-success',
        'Sortie': 'bg-error/20 text-error',
        'Ajustement': 'bg-warning/20 text-warning',
    };

    const openAdjustmentModal = (product: Product) => {
        setSelectedProduct(product);
        setAdjustmentType('add');
        setAdjustmentQuantity('');
        setAdjustmentReason('');
        setIsAdjustmentModalOpen(true);
    };

    const handleAdjustmentSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        // On autorise 0 seulement si c'est un "set" (correction/RAZ)
        if (!selectedProduct || adjustmentQuantity === '' || Number(adjustmentQuantity) < 0) return;
        if (adjustmentType !== 'set' && Number(adjustmentQuantity) === 0) return;

        const qty = Number(adjustmentQuantity);
        const currentStock = selectedProduct.stock || 0;
        let newStock = currentStock;
        
        // On détermine le type exact pour que les stats soient justes (Entrée ou Sortie)
        let transactionType: 'Entrée' | 'Sortie' | 'Ajustement';
        let transactionQty = 0;

        // Logique de calcul du nouveau stock
        if (adjustmentType === 'add') {
            newStock = currentStock + qty;
            transactionType = 'Entrée';
            transactionQty = qty;
        } else if (adjustmentType === 'remove') {
            newStock = Math.max(0, currentStock - qty);
            transactionType = 'Sortie'; 
            transactionQty = qty;
        } else { // adjustmentType === 'set'
            newStock = qty;
            const diff = newStock - currentStock;
            
            if (diff > 0) {
                // Surplus d'inventaire = Entrée
                transactionType = 'Entrée';
                transactionQty = diff;
            } else if (diff < 0) {
                // Manque d'inventaire = Sortie
                transactionType = 'Sortie';
                transactionQty = Math.abs(diff);
            } else {
                // Pas de changement
                setIsAdjustmentModalOpen(false);
                return;
            }
        }

        setIsSubmitting(true);
        try {
            // 1. Update Product Stock
            await updateProduct(selectedProduct.id, { stock: newStock });

            // 2. Create Transaction
            const newTxData = {
                date: new Date(),
                productId: selectedProduct.id,
                productName: selectedProduct.name,
                type: transactionType,
                quantity: transactionQty,
                reason: adjustmentReason || (
                    adjustmentType === 'add' ? 'Approvisionnement' : 
                    adjustmentType === 'remove' ? 'Sortie manuelle (Perte/Casse)' : 
                    newStock === 0 ? 'Remise à Zéro' :
                    'Correction Inventaire Physique'
                )
            };
            const newTx = await addTransaction(newTxData);

            // 3. Update Local State
            setProducts(prev => prev.map(p => p.id === selectedProduct.id ? { ...p, stock: newStock } : p));
            setTransactions(prev => [newTx, ...prev]);
            
            // Close modal
            setIsAdjustmentModalOpen(false);
            setSelectedProduct(null);
            setAdjustmentQuantity('');

        } catch (error) {
            console.error("Erreur lors de l'ajustement:", error);
            alert("Une erreur est survenue lors de l'ajustement.");
        } finally {
            setIsSubmitting(false);
        }
    };
    
    const openDeleteModal = (transaction: Transaction) => {
        setDeleteModal({ isOpen: true, transaction });
    };
    
    const confirmDeleteTransaction = async () => {
        const { transaction } = deleteModal;
        if (!transaction) return;
        
        setDeleteModal({ isOpen: false, transaction: null });
        setDeletingId(transaction.id);

        try {
            // MODIFICATION : On ne touche PLUS au stock du produit.
            // On supprime uniquement la trace dans l'historique des transactions.
            
            // 1. Delete Transaction
            await deleteTransaction(transaction.id);

            // 2. Update Local State (La transaction disparaît de la liste)
            setTransactions(prev => prev.filter(t => t.id !== transaction.id));

        } catch (error) {
            console.error(error);
            alert("Erreur lors de la suppression.");
        } finally {
            setDeletingId(null);
        }
    };

    // Option 1 : Conserver le stock actuel, mais effacer l'historique
    const handleNewPeriod = async () => {
        if (window.confirm("NOUVELLE PÉRIODE :\n\nCette action va conserver votre STOCK ACTUEL mais :\n1. Effacer tout l'historique des transactions.\n2. Définir le Stock Initial = Stock Actuel.\n\nUtilisez ceci si vos stocks sont justes et que vous voulez nettoyer la liste des mouvements.\n\nVoulez-vous continuer ?")) {
            setIsLoading(true);
            try {
                // 1. Effacer toutes les transactions
                await clearAllTransactions();

                // 2. Mettre à jour le stock initial pour qu'il corresponde au stock actuel
                const updatePromises = products.map(product => {
                    if (product.initialStock !== product.stock) {
                        return updateProduct(product.id, { initialStock: product.stock });
                    }
                    return Promise.resolve();
                });

                await Promise.all(updatePromises);

                // 3. Update Local State
                setTransactions([]);
                setProducts(prev => prev.map(p => ({ ...p, initialStock: p.stock })));

                alert("Nouvelle période démarrée. L'historique est vide.");
            } catch (error) {
                console.error("Failed to reset history:", error);
                alert("Erreur lors de la réinitialisation.");
            } finally {
                setIsLoading(false);
            }
        }
    };

    // Option 2 : Tout remettre à 0 (Grand nettoyage)
    const handleTotalReset = async () => {
        if (window.confirm("ATTENTION : REMISE À ZÉRO TOTALE !\n\nVous êtes sur le point de tout effacer :\n1. TOUTES les Ventes seront supprimées.\n2. TOUTES les Transactions seront supprimées.\n3. Le stock de TOUS les produits sera mis à 0.\n\nLes produits eux-mêmes (noms, prix) SERONT CONSERVÉS.\n\nC'est comme si vous ouvriez le bar pour la première fois.\n\nÊTES-VOUS SÛR ?")) {
            setIsLoading(true);
            try {
                // 1. Supprimer Ventes et Transactions
                await Promise.all([
                    clearAllTransactions(),
                    clearAllOrders()
                ]);

                // 2. Remettre Stock et Stock Initial à 0 pour tous les produits via la fonction batch
                await resetAllProductsStock();

                // 3. Update Local State
                setTransactions([]);
                setOrders([]);
                setProducts(prev => prev.map(p => ({ ...p, stock: 0, initialStock: 0 })));

                alert("Grand nettoyage effectué ! Tout est à 0.");
            } catch (error) {
                console.error("Failed to total reset:", error);
                alert("Erreur lors de la remise à zéro.");
            } finally {
                setIsLoading(false);
            }
        }
    };

    const renderProductTable = () => (
        <div className="overflow-x-auto">
            <table className="w-full text-left">
                <thead>
                    <tr className="border-b border-base-300 text-sm">
                        <th className="p-4 min-w-[200px]">Produit</th>
                        {/* Suppression des colonnes Stock Initial, Entrées, Sorties pour éviter la confusion mathématique */}
                        <th className="p-4 text-right text-lg">Stock Actuel</th>
                        <th className="p-4 text-right">Val. Stock</th>
                        <th className="p-4 text-center">Action</th>
                    </tr>
                </thead>
                <tbody>
                    {isLoading ? (
                         <tr><td colSpan={4} className="p-4 text-center">Chargement de l'inventaire...</td></tr>
                    ) : (
                        products.map((product: Product) => {
                            const stock = product.stock || 0;
                            
                            // Plus de calcul d'écart théorique. On affiche juste les données de la BDD.
                            const costPrice = product.purchasePrice > 0 ? product.purchasePrice : (product.price * 0.7);
                            const totalStockValue = stock * costPrice;
                            
                            return (
                                <tr key={product.id} className="border-b border-base-300 hover:bg-base-300 text-sm">
                                    <td className="p-4 font-semibold text-base">{product.name}</td>
                                    {/* Affichage simple et direct du stock réel */}
                                    <td className={`p-4 text-right font-bold text-lg ${stock <= product.stockThreshold ? 'text-error' : 'text-success'}`}>{stock}</td>
                                    <td className="p-4 text-right text-gray-400">{totalStockValue.toFixed(0)}</td>
                                    <td className="p-4 text-center">
                                        <button 
                                            onClick={() => openAdjustmentModal(product)}
                                            className="btn btn-sm btn-ghost text-info hover:bg-info/20" 
                                            title="Ajuster le stock"
                                        >
                                            <i className="fas fa-pen-to-square text-lg"></i>
                                        </button>
                                    </td>
                                </tr>
                            );
                        })
                    )}
                </tbody>
            </table>
        </div>
    );
    
    const renderTransactionTable = () => (
        <div>
             <div className="flex justify-between items-center mb-4 p-2">
                <span className="text-sm text-gray-400 self-center">{transactions.length} transactions affichées</span>
             </div>
             <div className="overflow-x-auto">
                <table className="w-full text-left">
                    <thead>
                        <tr className="border-b border-base-300">
                            <th className="p-4">Date</th>
                            <th className="p-4">Produit</th>
                            <th className="p-4">Type</th>
                            <th className="p-4 text-right">Quantité</th>
                            <th className="p-4">Raison</th>
                            <th className="p-4 text-center">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr><td colSpan={6} className="p-4 text-center">Chargement des transactions...</td></tr>
                        ) : (
                            transactions.map((tx: Transaction) => (
                                <tr key={tx.id} className="border-b border-base-300 hover:bg-base-300 group">
                                    <td className="p-4 text-sm text-gray-400">{tx.date.toLocaleString('fr-FR')}</td>
                                    <td className="p-4 font-semibold">{tx.productName}</td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded-full text-xs font-semibold ${transactionTypeStyles[tx.type]}`}>
                                            {tx.type}
                                        </span>
                                    </td>
                                    <td className="p-4 text-right font-mono font-bold">
                                        {tx.type === 'Entrée' ? '+' : tx.type === 'Sortie' ? '-' : ''}{tx.quantity}
                                    </td>
                                    <td className="p-4 text-sm text-gray-400">{tx.reason}</td>
                                    <td className="p-4 text-center">
                                        <button 
                                            type="button"
                                            disabled={deletingId === tx.id}
                                            onClick={(e) => {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                openDeleteModal(tx);
                                            }}
                                            className="btn btn-error btn-sm text-white font-bold z-10"
                                            title="Supprimer"
                                            style={{ minWidth: '90px' }}
                                        >
                                            {deletingId === tx.id ? (
                                                <span className="loading loading-spinner loading-sm"></span>
                                            ) : (
                                                <>
                                                    <i className="fas fa-trash mr-1"></i> Suppr.
                                                </>
                                            )}
                                        </button>
                                    </td>
                                </tr>
                            ))
                        )}
                        {!isLoading && transactions.length === 0 && (
                            <tr><td colSpan={6} className="p-4 text-center text-gray-500">Aucune transaction trouvée.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );


    return (
        <div className="space-y-6 mt-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
                <StatCard title="Total Produits" value={isLoading ? "..." : String(inventoryStats.totalProducts)} icon="fa-box-open" color={{ bg: 'bg-primary/20', text: 'text-primary' }} />
                <StatCard title="Total Vendu" value={String(inventoryStats.totalSold)} icon="fa-cart-arrow-down" color={{ bg: 'bg-error/20', text: 'text-error' }} />
                <StatCard title="Valeur Stock (Est.)" value={isLoading ? "..." : `${(inventoryStats.inventoryValue / 1000).toFixed(1)}k F`} icon="fa-sack-dollar" color={{ bg: 'bg-success/20', text: 'text-success' }} />
                <StatCard title="Alert Stock" value={isLoading ? "..." : String(inventoryStats.stockAlerts)} icon="fa-exclamation-triangle" color={{ bg: 'bg-warning/20', text: 'text-warning' }} />
                <StatCard title="Transaction" value={isLoading ? "..." : String(inventoryStats.totalTransactions)} icon="fa-exchange-alt" color={{ bg: 'bg-info/20', text: 'text-info' }} />
            </div>

             {/* Delete Confirmation Modal */}
             {deleteModal.isOpen && deleteModal.transaction && (
                <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-[200] animate-fade-in">
                    <div className="bg-base-100 rounded-lg shadow-2xl p-6 max-w-sm w-full mx-4 border border-base-300 transform scale-100 transition-transform">
                        <h3 className="text-xl font-bold text-error mb-4 flex items-center">
                            <i className="fas fa-exclamation-triangle mr-2"></i>
                            Supprimer la transaction ?
                        </h3>
                        <p className="mb-6 text-base-content">
                            Voulez-vous vraiment supprimer cette transaction de 
                            <span className="font-bold mx-1">{deleteModal.transaction.type}</span> 
                            de 
                            <span className="font-bold mx-1">{deleteModal.transaction.productName}</span> ?
                            <br/>
                            <span className="text-sm text-gray-400 mt-2 block bg-base-200 p-2 rounded border border-base-300">
                                <i className="fas fa-info-circle mr-1"></i> Cela effacera la ligne de l'historique sans modifier le stock actuel.
                            </span>
                        </p>
                        <div className="flex justify-end gap-3">
                            <button 
                                onClick={() => setDeleteModal({ isOpen: false, transaction: null })}
                                className="btn btn-ghost"
                            >
                                Annuler
                            </button>
                            <button 
                                onClick={confirmDeleteTransaction}
                                className="btn btn-error text-white shadow-md"
                            >
                                Oui, supprimer
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Card>
                <div className="border-b border-base-300 mb-4 pb-4">
                    <div className="flex flex-col xl:flex-row justify-between items-center gap-4">
                        <div className="flex">
                            <button
                                onClick={() => setActiveTab('produit')}
                                className={`py-3 px-6 font-semibold text-lg transition-colors duration-300 ${activeTab === 'produit' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-primary'}`}
                            >
                            Produits
                            </button>
                            <button
                                onClick={() => setActiveTab('transaction')}
                                className={`py-3 px-6 font-semibold text-lg transition-colors duration-300 ${activeTab === 'transaction' ? 'border-b-2 border-primary text-primary' : 'text-gray-400 hover:text-primary'}`}
                            >
                            Transactions
                            </button>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3">
                            {/* BOUTON RESET PERIOD (Garde Stock, Vide historique) */}
                            <button 
                                onClick={handleNewPeriod} 
                                className="btn btn-sm btn-outline btn-warning hover:text-white"
                                title="Vide l'historique mais GARDE votre stock actuel."
                            >
                                <i className="fas fa-calendar-check mr-2"></i> 
                                Nouvelle Période
                            </button>

                             {/* BOUTON TOTAL RESET (Stock 0, Historique 0) */}
                             <button 
                                onClick={handleTotalReset} 
                                className="btn btn-sm btn-error text-white shadow-md"
                                title="Remet TOUT à zéro (Stocks et Historiques)"
                            >
                                <i className="fas fa-radiation mr-2"></i> 
                                RAZ Totale (Tout à 0)
                            </button>
                        </div>
                    </div>
                </div>
                
                {activeTab === 'produit' ? renderProductTable() : renderTransactionTable()}
            </Card>

            {/* Modal d'Ajustement de Stock */}
            {isAdjustmentModalOpen && selectedProduct && (
                <div className="fixed inset-0 bg-black bg-opacity-70 flex justify-center items-center z-50 p-4">
                    <Card className="w-full max-w-md bg-base-200 animate-fade-in-up overflow-visible">
                        <h3 className="text-xl font-bold mb-4 flex items-center">
                            <i className="fas fa-sliders text-info mr-3"></i>
                            Modifier le Stock
                        </h3>
                        <div className="mb-6 text-center">
                             <div className="text-sm text-gray-400 mb-1">Produit</div>
                             <div className="text-xl font-bold text-primary">{selectedProduct.name}</div>
                             <div className="text-sm text-gray-400 mt-1">Stock actuel : <span className="text-white font-mono font-bold">{selectedProduct.stock}</span></div>
                        </div>

                        <form onSubmit={handleAdjustmentSubmit}>
                            {/* Type Selection - Nouvelle Grille 2x2 */}
                            <div className="grid grid-cols-2 gap-3 mb-6">
                                <button
                                    type="button"
                                    onClick={() => { setAdjustmentType('add'); setAdjustmentQuantity(''); }}
                                    className={`py-3 px-2 rounded-lg text-sm font-bold transition-all flex flex-col items-center justify-center gap-1 border border-transparent ${adjustmentType === 'add' ? 'bg-success text-white shadow-lg scale-105' : 'bg-base-300 text-gray-400 hover:border-success/50'}`}
                                >
                                    <i className="fas fa-plus-circle text-lg"></i>
                                    <span>Ajouter (Entrée)</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => { setAdjustmentType('remove'); setAdjustmentQuantity(''); }}
                                    className={`py-3 px-2 rounded-lg text-sm font-bold transition-all flex flex-col items-center justify-center gap-1 border border-transparent ${adjustmentType === 'remove' ? 'bg-error text-white shadow-lg scale-105' : 'bg-base-300 text-gray-400 hover:border-error/50'}`}
                                >
                                    <i className="fas fa-minus-circle text-lg"></i>
                                    <span>Réduire (Sortie)</span>
                                </button>

                                <button
                                    type="button"
                                    onClick={() => { setAdjustmentType('set'); setAdjustmentQuantity(''); }}
                                    className={`py-3 px-2 rounded-lg text-sm font-bold transition-all flex flex-col items-center justify-center gap-1 border border-transparent ${(adjustmentType === 'set' && adjustmentQuantity !== 0) ? 'bg-info text-white shadow-lg scale-105' : 'bg-base-300 text-gray-400 hover:border-info/50'}`}
                                >
                                    <i className="fas fa-equals text-lg"></i>
                                    <span>Corriger (Inventaire)</span>
                                </button>
                                
                                <button
                                    type="button"
                                    onClick={() => { setAdjustmentType('set'); setAdjustmentQuantity(0); setAdjustmentReason('Remise à zéro manuelle'); }}
                                    className={`py-3 px-2 rounded-lg text-sm font-bold transition-all flex flex-col items-center justify-center gap-1 border border-transparent ${(adjustmentType === 'set' && adjustmentQuantity === 0) ? 'bg-red-600 text-white shadow-lg scale-105' : 'bg-base-300 text-gray-400 hover:border-red-600/50 hover:text-red-400'}`}
                                >
                                    <i className="fas fa-trash-alt text-lg"></i>
                                    <span>Vider (RAZ 0)</span>
                                </button>
                            </div>

                            <div className="mb-4">
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {adjustmentType === 'add' ? 'Quantité à ajouter (+)' : 
                                     adjustmentType === 'remove' ? 'Quantité à retirer (-)' : 
                                     adjustmentQuantity === 0 ? 'Confirmation RAZ' :
                                     'Nouveau stock réel (=)'}
                                </label>
                                <input 
                                    type="number" 
                                    value={adjustmentQuantity}
                                    onChange={(e) => setAdjustmentQuantity(e.target.value === '' ? '' : Number(e.target.value))}
                                    min="0"
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-3 focus:ring-2 focus:ring-primary focus:border-transparent outline-none text-2xl font-bold text-center"
                                    placeholder="0"
                                    autoFocus
                                />
                            </div>

                            {/* Preview New Stock */}
                            <div className="mb-4 text-center p-3 bg-base-300 rounded-lg">
                                <span className="text-sm text-gray-400">Nouveau Stock : </span>
                                <span className="font-mono font-bold text-lg">
                                    {selectedProduct.stock} 
                                    {adjustmentType === 'add' ? ' + ' : adjustmentType === 'remove' ? ' - ' : ' ➔ '} 
                                    {adjustmentQuantity || 0} 
                                    {' = '}
                                    <span className={`
                                        ${adjustmentType === 'add' ? 'text-success' : adjustmentType === 'remove' ? 'text-error' : 'text-info'}
                                    `}>
                                        {adjustmentType === 'add' 
                                            ? (selectedProduct.stock || 0) + Number(adjustmentQuantity) 
                                            : adjustmentType === 'remove' 
                                                ? Math.max(0, (selectedProduct.stock || 0) - Number(adjustmentQuantity))
                                                : Number(adjustmentQuantity)
                                        }
                                    </span>
                                </span>
                            </div>

                            <div className="mb-6">
                                <label className="block text-sm font-medium text-gray-300 mb-2">Raison (Optionnel)</label>
                                <input 
                                    type="text" 
                                    value={adjustmentReason}
                                    onChange={(e) => setAdjustmentReason(e.target.value)}
                                    className="w-full bg-base-100 border border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary text-sm"
                                    placeholder={
                                        adjustmentType === 'add' ? "Approvisionnement..." : 
                                        adjustmentType === 'remove' ? "Casse, Perte, Vol..." : 
                                        adjustmentQuantity === 0 ? "Vidage de stock..." :
                                        "Correction Inventaire Physique..."
                                    }
                                />
                            </div>

                            <div className="flex justify-end gap-3">
                                <button 
                                    type="button"
                                    onClick={() => setIsAdjustmentModalOpen(false)}
                                    className="btn bg-base-300 hover:bg-base-100 text-base-content font-bold py-2 px-4 rounded-lg"
                                >
                                    Annuler
                                </button>
                                <button 
                                    type="submit"
                                    // Désactivé si quantité invalide, SAUF si c'est un "set" à 0 (le bouton RAZ)
                                    disabled={isSubmitting || adjustmentQuantity === '' || Number(adjustmentQuantity) < 0 || (Number(adjustmentQuantity) === 0 && adjustmentType !== 'set')}
                                    className={`btn font-bold py-2 px-6 rounded-lg disabled:opacity-50 flex items-center text-white
                                        ${adjustmentType === 'add' ? 'bg-success hover:bg-green-600' : 
                                          adjustmentType === 'remove' ? 'bg-error hover:bg-red-600' : 
                                          adjustmentQuantity === 0 ? 'bg-red-600 hover:bg-red-700' :
                                          'bg-info hover:bg-cyan-600'}
                                    `}
                                >
                                    {isSubmitting && <i className="fas fa-spinner fa-spin mr-2"></i>}
                                    {adjustmentQuantity === 0 && adjustmentType === 'set' ? 'Confirmer RAZ' : 'Confirmer'}
                                </button>
                            </div>
                        </form>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default Inventory;
