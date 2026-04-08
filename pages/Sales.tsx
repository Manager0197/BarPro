
import React, { useState, useMemo, useEffect, useRef } from 'react';
import Card from '../components/ui/Card';
import { fetchProducts, updateProduct } from '../services/productService';
import { fetchOrders, addOrder, deleteOrder } from '../services/orderService';
import { addTransaction } from '../services/transactionService';
import type { Order, OrderItem, Product } from '../types';
import { 
    ResponsiveContainer, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    BarChart, 
    Bar
} from 'recharts';

type ActiveTab = 'liste' | 'statistique';
type View = 'main' | 'new';

const StatCard: React.FC<{ title: string; value: string; icon: string; }> = ({ title, value, icon }) => (
    <Card>
        <div className="flex items-center">
            <div className="p-3 rounded-full bg-primary/20 text-primary mr-4">
                <i className={`fas ${icon} text-xl`}></i>
            </div>
            <div>
                <p className="text-sm font-medium text-gray-400">{title}</p>
                <p className="text-2xl font-bold">{value}</p>
            </div>
        </div>
    </Card>
);


const Sales: React.FC = () => {
  const [view, setView] = useState<View>('main');
  const [activeTab, setActiveTab] = useState<ActiveTab>('liste');
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoadingOrders, setIsLoadingOrders] = useState(true);
  
  // Date Filter State (Defaults to Today)
  const [selectedDate, setSelectedDate] = useState<string>(() => {
      const date = new Date();
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
  });

  // Products state for new sales dropdown
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);

  // State for the new sale form
  const [newSaleItems, setNewSaleItems] = useState<OrderItem[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [isSaving, setIsSaving] = useState(false);
  
  // State pour suivre quel élément est en cours de suppression
  const [deletingId, setDeletingId] = useState<string | null>(null);
  
  // State pour la modale de confirmation de suppression
  const [deleteModal, setDeleteModal] = useState<{isOpen: boolean, orderId: string | null, items: OrderItem[]}>({
      isOpen: false, orderId: null, items: []
  });
  
  // Autocomplete State
  const [productSearchTerm, setProductSearchTerm] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Notification State
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error' | 'warning'} | null>(null);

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
              const [productsData, ordersData] = await Promise.all([
                  fetchProducts(),
                  fetchOrders()
              ]);
              setProducts(productsData);
              setOrders(ordersData);
          } catch (error) {
              console.error("Failed to load data for sales page:", error);
          } finally {
              setIsLoadingProducts(false);
              setIsLoadingOrders(false);
          }
      };
      loadData();
  }, []);

  // Gestion du clic à l'extérieur pour fermer le dropdown
  useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
          if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
              setIsDropdownOpen(false);
          }
      };

      document.addEventListener('mousedown', handleClickOutside);
      return () => {
          document.removeEventListener('mousedown', handleClickOutside);
      };
  }, []);

  // --- FILTERED ORDERS ---
  const filteredOrders = useMemo(() => {
      if (!selectedDate) return orders;
      return orders.filter(order => {
          const orderDate = order.date;
          const year = orderDate.getFullYear();
          const month = String(orderDate.getMonth() + 1).padStart(2, '0');
          const day = String(orderDate.getDate()).padStart(2, '0');
          const orderDateString = `${year}-${month}-${day}`;
          return orderDateString === selectedDate;
      });
  }, [orders, selectedDate]);

  // --- FILTERED PRODUCTS FOR SEARCH ---
  const filteredProductsForSelection = useMemo(() => {
      if (!productSearchTerm) return products;
      return products.filter(p => 
          p.name.toLowerCase().includes(productSearchTerm.toLowerCase())
      );
  }, [products, productSearchTerm]);

  const handleSelectProduct = (product: Product) => {
      setSelectedProductId(product.id);
      setProductSearchTerm(product.name);
      setIsDropdownOpen(false);
  };

  // --- DELETE SALE LOGIC ---
  const openDeleteModal = (orderId: string, items: OrderItem[]) => {
      setDeleteModal({ isOpen: true, orderId, items });
  };

  const confirmDeleteOrder = async () => {
      const { orderId, items } = deleteModal;
      if (!orderId) return;

      // Fermer la modale immédiatement pour réactivité
      setDeleteModal({ isOpen: false, orderId: null, items: [] });
      setDeletingId(orderId);

      try {
          // 1. Restore Stock & Create 'Entrée' (Correction) Transactions
          await Promise.all(items.map(async (item) => {
              const product = products.find(p => p.id === item.productId);
              if (product) {
                  const currentStock = product.stock || 0;
                  const newStock = currentStock + item.quantity;

                  // Update DB Stock
                  await updateProduct(product.id, { stock: newStock });

                  // Log Transaction
                  await addTransaction({
                      date: new Date(),
                      productId: product.id,
                      productName: product.name,
                      type: 'Entrée', // Retour en stock pour annulation
                      quantity: item.quantity,
                      reason: `Annulation Vente`
                  });
              }
          }));

          // 2. Delete Order from DB
          await deleteOrder(orderId);

          // 3. Update Local State
          setOrders(prev => prev.filter(o => o.id !== orderId));
          
          // Refresh products to see updated stock immediately
          const updatedProducts = await fetchProducts();
          setProducts(updatedProducts);

          setNotification({ message: "Vente supprimée et stock restauré.", type: 'success' });

      } catch (error) {
          console.error("Erreur lors de la suppression:", error);
          setNotification({ message: "Erreur lors de l'annulation.", type: 'error' });
      } finally {
          setDeletingId(null);
      }
  };

  // --- NEW SALE LOGIC ---
  const handleAddItemToSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProductId || quantity <= 0) return;
    const product = products.find(p => p.id === selectedProductId);
    if (!product) return;

    // Check existing quantity in cart
    const existingItem = newSaleItems.find(item => item.productId === selectedProductId);
    const currentQtyInCart = existingItem ? existingItem.quantity : 0;
    const totalRequestedQty = currentQtyInCart + quantity;

    // STRICT STOCK CHECK: Bloquer la vente si stock insuffisant
    if (totalRequestedQty > product.stock) {
        setNotification({ 
            message: `Stock insuffisant ! Disponible: ${product.stock}, Demandé: ${totalRequestedQty}`, 
            type: 'error' 
        });
        return; // BLOCK ACTION
    }

    setNewSaleItems(prevItems => {
      const existingItemIndex = prevItems.findIndex(item => item.productId === selectedProductId);
      
      // Si on ajoute à un item existant
      if (existingItemIndex > -1) {
          const updatedItems = [...prevItems];
          updatedItems[existingItemIndex].quantity += quantity;
          return updatedItems;
      } else {
          return [...prevItems, {
              productId: product.id,
              productName: product.name,
              quantity,
              price: product.price
          }];
      }
    });
    
    setQuantity(1);
    setSelectedProductId('');
    setProductSearchTerm('');
  };

  const handleRemoveItemFromSale = (productId: string) => {
    setNewSaleItems(prevItems => prevItems.filter(item => item.productId !== productId));
  };

  const handleSaveSale = async () => {
    if (newSaleItems.length === 0) {
      setNotification({ message: "Veuillez ajouter au moins un produit.", type: 'error' });
      return;
    }
    
    setIsSaving(true);
    const total = newSaleItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    
    try {
        // 1. Create Order
        const newOrderData: Omit<Order, 'id'> = {
            date: new Date(),
            server: 'Serveur', // Idéalement récupérer l'user connecté
            items: newSaleItems,
            total,
            paymentMethod: 'Cash', // Default
            status: 'complété',
        };

        const savedOrder = await addOrder(newOrderData);

        // 2. Update Stock & Create "Sortie" Transactions
        await Promise.all(newSaleItems.map(async (item) => {
            const product = products.find(p => p.id === item.productId);
            if (product) {
                const currentStock = product.stock || 0;
                // Calcul du nouveau stock (ne devrait pas être négatif grâce au contrôle strict à l'ajout)
                const newStock = Math.max(0, currentStock - item.quantity);

                // Update product stock in DB
                await updateProduct(product.id, { stock: newStock });
                
                 // Log Transaction
                await addTransaction({
                    date: new Date(),
                    productId: product.id,
                    productName: product.name,
                    type: 'Sortie',
                    quantity: item.quantity,
                    reason: 'Vente'
                });
            }
        }));

        setOrders(prev => [savedOrder, ...prev]);
        setNewSaleItems([]);
        setView('main');
        // Refresh products to reflect new stock
        const updatedProducts = await fetchProducts();
        setProducts(updatedProducts);
        
        setNotification({ message: "Vente enregistrée !", type: 'success' });
    } catch (error) {
        console.error("Erreur lors de la vente:", error);
        setNotification({ message: "Erreur lors de l'enregistrement.", type: 'error' });
    } finally {
        setIsSaving(false);
    }
  };

  // --- CHARTS DATA PREPARATION ---
  const dailySalesData = useMemo(() => {
      // Group sales by day for the last 7 days
      const last7Days = [...Array(7)].map((_, i) => {
          const d = new Date();
          d.setDate(d.getDate() - i);
          return d.toISOString().split('T')[0];
      }).reverse();

      return last7Days.map(dateStr => {
          const daySales = orders.filter(o => o.date.toISOString().split('T')[0] === dateStr)
                                .reduce((acc, curr) => acc + curr.total, 0);
          const dayName = new Date(dateStr).toLocaleDateString('fr-FR', { weekday: 'short' });
          return { name: dayName, vente: daySales };
      });
  }, [orders]);

  const topProductsData = useMemo(() => {
      const productSales: {[key: string]: number} = {};
      orders.forEach(order => {
          order.items.forEach(item => {
              if (productSales[item.productName]) {
                  productSales[item.productName] += item.quantity;
              } else {
                  productSales[item.productName] = item.quantity;
              }
          });
      });
      
      return Object.entries(productSales)
          .map(([name, quantity]) => ({ name, quantity }))
          .sort((a, b) => b.quantity - a.quantity)
          .slice(0, 5);
  }, [orders]);

  // --- VIEW RENDERERS ---
  const renderMainView = () => (
      <div className="space-y-6">
           <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <StatCard 
                  title="Ventes du jour" 
                  value={`${filteredOrders.reduce((sum, o) => sum + o.total, 0).toFixed(0)} F`} 
                  icon="fa-cash-register" 
              />
              <StatCard 
                  title="Commandes" 
                  value={String(filteredOrders.length)} 
                  icon="fa-receipt" 
              />
              <StatCard 
                  title="Panier Moyen" 
                  value={`${filteredOrders.length > 0 ? (filteredOrders.reduce((sum, o) => sum + o.total, 0) / filteredOrders.length).toFixed(0) : 0} F`} 
                  icon="fa-chart-line" 
              />
          </div>

          <div className="flex justify-between items-center">
              <div className="tabs tabs-boxed bg-base-300 p-1 rounded-lg">
                  <a 
                      className={`tab ${activeTab === 'liste' ? 'tab-active bg-primary text-primary-content' : ''}`} 
                      onClick={() => setActiveTab('liste')}
                  >
                      <i className="fas fa-list mr-2"></i> Liste
                  </a>
                  <a 
                      className={`tab ${activeTab === 'statistique' ? 'tab-active bg-primary text-primary-content' : ''}`} 
                      onClick={() => setActiveTab('statistique')}
                  >
                      <i className="fas fa-chart-pie mr-2"></i> Statistiques
                  </a>
              </div>
              
              <button 
                  onClick={() => setView('new')}
                  className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold gap-2 shadow-lg animate-fade-in"
              >
                  <i className="fas fa-plus"></i> Nouvelle Vente
              </button>
          </div>

          <Card title={activeTab === 'liste' ? `Historique des Ventes (${selectedDate})` : "Analyses"}>
              {activeTab === 'liste' ? (
                  <>
                      <div className="mb-4 flex justify-end">
                          <input 
                              type="date" 
                              value={selectedDate} 
                              onChange={(e) => setSelectedDate(e.target.value)}
                              className="bg-base-200 border-base-300 rounded-md p-2 focus:ring-primary focus:border-primary"
                          />
                      </div>
                      <div className="overflow-x-auto">
                          <table className="w-full text-left">
                              <thead>
                                  <tr className="border-b border-base-300">
                                      <th className="p-4">Heure</th>
                                      <th className="p-4">Détails</th>
                                      <th className="p-4 text-right">Total</th>
                                      <th className="p-4 text-center">Action</th>
                                  </tr>
                              </thead>
                              <tbody>
                                  {isLoadingOrders ? (
                                      <tr><td colSpan={4} className="p-6 text-center">Chargement...</td></tr>
                                  ) : filteredOrders.length === 0 ? (
                                      <tr><td colSpan={4} className="p-6 text-center text-gray-500">Aucune vente ce jour.</td></tr>
                                  ) : (
                                      filteredOrders.map(order => (
                                          <tr key={order.id} className="border-b border-base-300 hover:bg-base-300">
                                              <td className="p-4 text-gray-400">
                                                  {new Date(order.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                              </td>
                                              <td className="p-4">
                                                  <div className="text-sm">
                                                      {order.items.map((item, idx) => (
                                                          <span key={idx} className="block">
                                                              {item.quantity}x {item.productName}
                                                          </span>
                                                      ))}
                                                  </div>
                                              </td>
                                              <td className="p-4 text-right font-bold font-mono">
                                                  {order.total.toFixed(0)} F
                                              </td>
                                              <td className="p-4 text-center">
                                                  <button 
                                                      type="button"
                                                      disabled={deletingId === order.id}
                                                      onClick={(e) => {
                                                          e.preventDefault();
                                                          e.stopPropagation();
                                                          openDeleteModal(order.id, order.items);
                                                      }}
                                                      className="btn btn-error btn-sm text-white font-bold z-10"
                                                      title="Supprimer"
                                                      style={{ minWidth: '90px' }}
                                                  >
                                                      {deletingId === order.id ? (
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
                              </tbody>
                          </table>
                      </div>
                  </>
              ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="h-64">
                          <h4 className="text-center mb-2 font-semibold text-gray-400">Ventes sur 7 jours</h4>
                          <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={dailySalesData}>
                                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                                  <XAxis dataKey="name" stroke="#9CA3AF" />
                                  <YAxis stroke="#9CA3AF" />
                                  <Tooltip contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151' }} />
                                  <Bar dataKey="vente" fill="rgb(var(--color-primary))" radius={[4, 4, 0, 0]} />
                              </BarChart>
                          </ResponsiveContainer>
                      </div>
                      <div className="h-64">
                          <h4 className="text-center mb-2 font-semibold text-gray-400">Top 5 Produits</h4>
                          <ResponsiveContainer width="100%" height="100%">
                              <BarChart data={topProductsData} layout="vertical">
                                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                                  <XAxis type="number" stroke="#9CA3AF" />
                                  <YAxis dataKey="name" type="category" width={100} stroke="#9CA3AF" />
                                  <Tooltip contentStyle={{ backgroundColor: '#1F2937', borderColor: '#374151' }} />
                                  <Bar dataKey="quantity" fill="rgb(var(--color-secondary))" radius={[0, 4, 4, 0]} />
                              </BarChart>
                          </ResponsiveContainer>
                      </div>
                  </div>
              )}
          </Card>
      </div>
  );

  const renderNewSaleView = () => (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
              <Card title="Nouvelle Commande" className="min-h-[400px] flex flex-col">
                  <div className="flex-1 overflow-y-auto mb-4">
                      {newSaleItems.length === 0 ? (
                          <div className="h-full flex flex-col items-center justify-center text-gray-500 opacity-50">
                              <i className="fas fa-basket-shopping text-6xl mb-4"></i>
                              <p className="text-xl">Le panier est vide</p>
                          </div>
                      ) : (
                          <table className="w-full">
                              <thead className="bg-base-200 sticky top-0">
                                  <tr>
                                      <th className="p-3 text-left">Produit</th>
                                      <th className="p-3 text-center">Qté</th>
                                      <th className="p-3 text-right">Prix</th>
                                      <th className="p-3 text-right">Total</th>
                                      <th className="p-3 text-center"></th>
                                  </tr>
                              </thead>
                              <tbody>
                                  {newSaleItems.map((item, idx) => (
                                      <tr key={idx} className="border-b border-base-200">
                                          <td className="p-3 font-medium">{item.productName}</td>
                                          <td className="p-3 text-center">{item.quantity}</td>
                                          <td className="p-3 text-right">{item.price} F</td>
                                          <td className="p-3 text-right font-bold">{(item.price * item.quantity).toFixed(0)} F</td>
                                          <td className="p-3 text-center">
                                              <button onClick={() => handleRemoveItemFromSale(item.productId)} className="text-error hover:bg-error/20 p-2 rounded-full transition-colors">
                                                  <i className="fas fa-times"></i>
                                              </button>
                                          </td>
                                      </tr>
                                  ))}
                              </tbody>
                          </table>
                      )}
                  </div>
                  
                  <div className="border-t border-base-300 pt-4 mt-auto">
                      <div className="flex justify-between items-center text-2xl font-bold mb-4">
                          <span>Total</span>
                          <span className="text-primary">{newSaleItems.reduce((sum, item) => sum + item.price * item.quantity, 0).toFixed(0)} F CFA</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                          <button onClick={() => { setView('main'); setNewSaleItems([]); }} className="btn bg-base-300 hover:bg-base-200 text-base-content font-bold">
                              Annuler
                          </button>
                          <button 
                              onClick={handleSaveSale} 
                              disabled={newSaleItems.length === 0 || isSaving}
                              className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold"
                          >
                              {isSaving ? <span className="loading loading-spinner"></span> : <><i className="fas fa-check mr-2"></i> Valider</>}
                          </button>
                      </div>
                  </div>
              </Card>
          </div>

          <div className="lg:col-span-1">
              <Card title="Ajouter un produit">
                  <form onSubmit={handleAddItemToSale} className="space-y-4">
                      {/* Replaced Select with Autocomplete Search */}
                      <div className="relative" ref={dropdownRef}>
                          <label className="block text-sm font-medium text-gray-300 mb-1">Rechercher un produit</label>
                          <div className="relative">
                              <i className="fas fa-search absolute left-3 top-3 text-gray-500 z-10"></i>
                              <input
                                  type="text"
                                  className="w-full bg-base-300 border-base-300 rounded-md p-2 pl-10 focus:ring-primary focus:border-primary transition-all"
                                  placeholder="Tapez pour chercher..."
                                  value={productSearchTerm}
                                  onChange={(e) => {
                                      setProductSearchTerm(e.target.value);
                                      setIsDropdownOpen(true);
                                      if (selectedProductId) setSelectedProductId(''); // Reset si on change le texte
                                  }}
                                  onFocus={() => setIsDropdownOpen(true)}
                              />
                              {selectedProductId && (
                                <i className="fas fa-check-circle absolute right-3 top-3 text-success"></i>
                              )}
                          </div>
                          
                          {isDropdownOpen && (
                              <div className="absolute z-50 w-full bg-base-200 border border-base-300 mt-1 max-h-60 overflow-y-auto rounded-md shadow-xl animate-fade-in">
                                  {filteredProductsForSelection.length > 0 ? (
                                      filteredProductsForSelection.map(product => (
                                          <div
                                              key={product.id}
                                              className={`p-3 hover:bg-primary hover:text-primary-content cursor-pointer flex justify-between items-center transition-colors border-b border-base-300 last:border-0 ${product.stock <= 0 ? 'bg-error/10' : ''}`}
                                              onClick={() => {
                                                  handleSelectProduct(product);
                                                  // Avertissement immédiat si stock bas
                                                  if (product.stock <= 0) {
                                                      setNotification({message: "Stock épuisé : Impossible de vendre ce produit.", type: 'error'});
                                                  }
                                              }}
                                          >
                                              <div>
                                                  <div className="font-semibold">{product.name}</div>
                                                  <div className="text-xs opacity-70">{product.category}</div>
                                              </div>
                                              <div className="text-right">
                                                  <div className="font-mono font-bold">{product.price} F</div>
                                                  <div className={`text-xs ${product.stock <= 0 ? 'text-error font-bold' : product.stock <= product.stockThreshold ? 'text-warning' : 'opacity-70'}`}>
                                                      Stock: {product.stock}
                                                  </div>
                                              </div>
                                          </div>
                                      ))
                                  ) : (
                                      <div className="p-4 text-gray-500 text-center italic">Aucun produit trouvé</div>
                                  )}
                              </div>
                          )}
                      </div>

                      <div>
                          <label className="block text-sm font-medium text-gray-300 mb-1">Quantité</label>
                          <div className="flex items-center">
                              <button 
                                  type="button"
                                  onClick={() => setQuantity(Math.max(1, quantity - 1))}
                                  className="btn btn-sm btn-square bg-base-300 border-none"
                              >
                                  <i className="fas fa-minus"></i>
                              </button>
                              <input 
                                  type="number" 
                                  value={quantity} 
                                  onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value) || 0))}
                                  min="1"
                                  className="w-full text-center bg-transparent font-bold text-xl mx-2 border-b border-base-300 focus:border-primary outline-none"
                              />
                              <button 
                                  type="button"
                                  onClick={() => setQuantity(quantity + 1)}
                                  className="btn btn-sm btn-square bg-base-300 border-none"
                              >
                                  <i className="fas fa-plus"></i>
                              </button>
                          </div>
                      </div>

                      <button 
                          type="submit" 
                          disabled={!selectedProductId}
                          className="btn bg-secondary hover:bg-secondary-focus text-secondary-content font-bold w-full disabled:opacity-50"
                      >
                          Ajouter au panier
                      </button>
                  </form>

                  {/* Quick products shortcuts (Top 4 sold or random) could go here */}
                  <div className="mt-6 pt-6 border-t border-base-300">
                      <h4 className="text-sm font-semibold text-gray-400 mb-3">Suggestions rapides</h4>
                      <div className="grid grid-cols-2 gap-2">
                          {products.slice(0, 4).map(p => (
                              <button 
                                  key={p.id}
                                  type="button"
                                  onClick={() => {
                                      handleSelectProduct(p);
                                      if (p.stock <= 0) setNotification({message: "Attention: Stock épuisé (Impossible de vendre)", type: 'error'});
                                  }}
                                  className={`btn btn-xs h-auto py-2 flex flex-col items-center gap-1 ${p.stock <= 0 ? 'btn-error btn-outline' : 'btn-outline'}`}
                              >
                                  <span className="truncate w-full">{p.name}</span>
                                  {p.stock <= 0 && <span className="text-[10px] font-bold">(Épuisé)</span>}
                              </button>
                          ))}
                      </div>
                  </div>
              </Card>
          </div>
      </div>
  );

  return (
    <div className="space-y-6 mt-6 relative">
        {/* Notification Toast */}
        {notification && (
            <div className={`fixed bottom-20 md:bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg z-[100] transition-all duration-500 transform translate-y-0 ${notification.type === 'success' ? 'bg-success text-success-content' : notification.type === 'error' ? 'bg-error text-error-content' : 'bg-warning text-warning-content'}`}>
                <div className="flex items-center gap-2">
                    <i className={`fas ${notification.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
                    <span className="font-bold">{notification.message}</span>
                </div>
            </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteModal.isOpen && (
            <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-[200] animate-fade-in">
                <div className="bg-base-100 rounded-lg shadow-2xl p-6 max-w-sm w-full mx-4 border border-base-300 transform scale-100 transition-transform">
                    <h3 className="text-xl font-bold text-error mb-4 flex items-center">
                        <i className="fas fa-exclamation-triangle mr-2"></i>
                        Supprimer la vente ?
                    </h3>
                    <p className="mb-6 text-base-content">
                        Voulez-vous vraiment annuler cette vente ? 
                        <br/>
                        <span className="text-sm text-gray-400 mt-2 block bg-base-200 p-2 rounded border border-base-300">
                            <i className="fas fa-info-circle mr-1"></i> Le stock des produits sera automatiquement restauré.
                        </span>
                    </p>
                    <div className="flex justify-end gap-3">
                        <button 
                            onClick={() => setDeleteModal({ isOpen: false, orderId: null, items: [] })}
                            className="btn btn-ghost"
                        >
                            Annuler
                        </button>
                        <button 
                            onClick={confirmDeleteOrder}
                            className="btn btn-error text-white shadow-md"
                        >
                            Oui, supprimer
                        </button>
                    </div>
                </div>
            </div>
        )}

        {view === 'main' && renderMainView()}
        {view === 'new' && renderNewSaleView()}
    </div>
  );
};

export default Sales;
