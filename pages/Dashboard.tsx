
import React, { useMemo, useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import { fetchProducts } from '../services/productService';
import { fetchOrders } from '../services/orderService';
import { fetchCategories } from '../services/categoryService';
import type { Page, Product, Order, Category } from '../types';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';

interface DashboardProps {
  setActivePage: (page: Page) => void;
}

const StatCard: React.FC<{ title: string; value: string; icon: string; color: { bg: string; text: string; }; tooltip?: string }> = ({ title, value, icon, color, tooltip }) => (
    <Card>
        <div className="flex items-center" title={tooltip}>
            <div className={`flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center ${color.bg}`}>
                <i className={`fas ${icon} text-2xl ${color.text}`}></i>
            </div>
            <div className="ml-4 overflow-hidden w-full">
                <div className="flex justify-between items-start">
                    <p className="text-sm font-medium text-gray-400 truncate flex items-center gap-2">
                        {title}
                    </p>
                    {tooltip && (
                        <div className="tooltip tooltip-left" data-tip={tooltip}>
                            <i className="fas fa-info-circle text-xs text-gray-500 cursor-help"></i>
                        </div>
                    )}
                </div>
                <p className="text-2xl font-bold truncate">{value}</p>
            </div>
        </div>
    </Card>
);


const Dashboard: React.FC<DashboardProps> = ({ setActivePage }) => {
    const [products, setProducts] = useState<Product[]>([]);
    const [orders, setOrders] = useState<Order[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            try {
                const [productsData, ordersData, categoriesData] = await Promise.all([
                    fetchProducts(),
                    fetchOrders(),
                    fetchCategories()
                ]);
                setProducts(productsData);
                setOrders(ordersData);
                setCategories(categoriesData);
            } catch (error) {
                console.error("Erreur chargement dashboard:", error);
            } finally {
                setIsLoading(false);
            }
        }
        loadData();
    }, []);

    const todaySales = useMemo(() => {
        const today = new Date().toDateString();
        return orders
            .filter(order => new Date(order.date).toDateString() === today)
            .reduce((total, order) => total + order.total, 0);
    }, [orders]);

    const inventoryValue = useMemo(() => {
        return products.reduce((total, product) => {
            // Si le prix d'achat est 0 ou manquant, on estime la valeur du stock basée sur 70% du prix de vente
            // pour éviter d'afficher une valeur d'inventaire à 0.
            const costPrice = product.purchasePrice > 0 ? product.purchasePrice : (product.price * 0.7);
            return total + (costPrice * product.stock);
        }, 0);
    }, [products]);

    const totalProducts = useMemo(() => products.length, [products]);

    const totalCategories = useMemo(() => {
        return categories.filter(c => c.type === 'Produit' && !c.parentId).length;
    }, [categories]);
    
    const lowStockProductsList = useMemo(() => products.filter(p => p.stock < p.stockThreshold), [products]);
    
    const lowStockItemsCount = useMemo(() => lowStockProductsList.length, [lowStockProductsList]);

    const netProfitToday = useMemo(() => {
        const today = new Date().toDateString();
        const todaysOrders = orders.filter(order => new Date(order.date).toDateString() === today);

        let totalCost = 0;
        let calculatedSales = 0;

        todaysOrders.forEach(order => {
            calculatedSales += order.total;
            order.items.forEach(item => {
                // On cherche le produit réel pour obtenir son prix d'achat (Coût)
                const product = products.find(p => p.id === item.productId);
                
                // LOGIQUE CORRIGÉE : Le bénéfice ne peut pas être égal aux ventes.
                // Si le prix d'achat (purchasePrice) est > 0, on l'utilise.
                // Sinon, on utilise une estimation de sécurité (70% du prix de vente) pour déduire un coût approximatif.
                let itemCost = 0;
                if (product && product.purchasePrice > 0) {
                    itemCost = product.purchasePrice;
                } else {
                    itemCost = item.price * 0.7; // Estime une marge de 30% par défaut
                }

                totalCost += itemCost * item.quantity;
            });
        });

        return calculatedSales - totalCost;
    }, [products, orders]);
    
    const stockDistributionData = useMemo(() => {
        const valueByCategory: { [key: string]: number } = {};
        products.forEach(product => {
            if (!valueByCategory[product.category]) {
                valueByCategory[product.category] = 0;
            }
            // Même logique de sécurité pour le graphe
            const costPrice = product.purchasePrice > 0 ? product.purchasePrice : (product.price * 0.7);
            valueByCategory[product.category] += costPrice * product.stock;
        });
        return Object.entries(valueByCategory)
            .map(([name, value]) => ({ name, value: parseFloat(value.toFixed(2)) }))
            .sort((a, b) => b.value - a.value);
    }, [products]);

    const COLORS = ['#FACC15', '#38BDF8', '#4ADE80', '#F87171', '#22D3EE', '#A78BFA'];

    return (
        <div className="space-y-6 mt-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <StatCard 
                    title="Ventes du jour" 
                    value={isLoading ? "..." : `${todaySales.toFixed(0)} F`}
                    icon="fa-coins"
                    color={{ bg: 'bg-success/20', text: 'text-success' }}
                />
                <StatCard 
                    title="Marge Brute (Jour)" 
                    value={isLoading ? "..." : `${netProfitToday.toFixed(0)} F`}
                    icon="fa-chart-pie"
                    color={{ bg: 'bg-warning/20', text: 'text-warning' }}
                    tooltip="Calcul : (Prix Vente - Prix Achat) × Quantité Vendue aujourd'hui. Ne prend pas en compte les frais fixes (loyer, électricité)."
                />
                <StatCard 
                    title="Valeur Stock (Est.)" 
                    value={isLoading ? "..." : `${(inventoryValue / 1000).toFixed(1)}k F`}
                    icon="fa-dolly"
                    color={{ bg: 'bg-info/20', text: 'text-info' }}
                    tooltip="Valeur estimée : Utilise le prix d'achat si disponible, sinon 70% du prix de vente."
                />
                <StatCard 
                    title="Total Produits" 
                    value={isLoading ? "..." : String(totalProducts)}
                    icon="fa-tag"
                    color={{ bg: 'bg-primary/20', text: 'text-primary' }}
                />
                <StatCard 
                    title="Total Catégories" 
                    value={isLoading ? "..." : String(totalCategories)}
                    icon="fa-tags"
                    color={{ bg: 'bg-secondary/20', text: 'text-secondary' }}
                />
                <StatCard 
                    title="Produits en Alerte" 
                    value={isLoading ? "..." : String(lowStockItemsCount)}
                    icon="fa-exclamation-triangle"
                    color={{ bg: 'bg-error/20', text: 'text-error' }}
                />
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-6">
                    <Card title="Produits en Alerte de Stock">
                        <div className="overflow-auto max-h-96">
                            <table className="w-full text-left">
                                <thead className="sticky top-0 bg-base-200">
                                    <tr className="border-b border-base-300">
                                        <th className="p-4">Produit</th>
                                        <th className="p-4 text-right">Stock Actuel</th>
                                        <th className="p-4 text-right">Seuil</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {isLoading ? (
                                        <tr><td colSpan={3} className="p-4 text-center">Chargement...</td></tr>
                                    ) : (
                                        lowStockProductsList.map(product => (
                                            <tr key={product.id} className="border-b border-base-300 hover:bg-base-300">
                                                <td className="p-4 font-semibold">{product.name}</td>
                                                <td className="p-4 text-right font-bold text-error">{product.stock}</td>
                                                <td className="p-4 text-right">{product.stockThreshold}</td>
                                            </tr>
                                        ))
                                    )}
                                    {!isLoading && lowStockProductsList.length === 0 && (
                                        <tr>
                                            <td colSpan={3} className="text-center p-8 text-gray-400">Aucun produit en alerte.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>

                    <Card title="Accès Rapide">
                        <div className="flex flex-col sm:flex-row gap-4">
                            <button onClick={() => setActivePage('Produits')} className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-3 px-6 rounded-lg w-full flex items-center justify-center text-lg">
                                <i className="fas fa-tag mr-2"></i> Gérer les Produits
                            </button>
                            <button onClick={() => setActivePage('Catégories')} className="btn bg-base-300 hover:bg-base-100 text-base-content font-bold py-3 px-6 rounded-lg w-full flex items-center justify-center text-lg">
                                <i className="fas fa-tags mr-2"></i> Gérer les Catégories
                            </button>
                        </div>
                    </Card>
                </div>

                <div className="lg:col-span-1">
                    <Card title="Répartition de la Valeur du Stock">
                        <ResponsiveContainer width="100%" height={450}>
                            {isLoading || products.length === 0 ? (
                                <div className="flex justify-center items-center h-full text-gray-400">
                                    {isLoading ? "Chargement..." : "Aucun produit"}
                                </div>
                            ) : (
                                <PieChart>
                                    <Pie data={stockDistributionData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={120} labelLine={false} label={({ cx, cy, midAngle, innerRadius, outerRadius, percent }) => {
                                        const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
                                        const x = cx + radius * Math.cos(-midAngle * (Math.PI / 180));
                                        const y = cy + radius * Math.sin(-midAngle * (Math.PI / 180));
                                        return (
                                            <text x={x} y={y} fill="white" textAnchor={x > cx ? 'start' : 'end'} dominantBaseline="central" className="text-sm font-bold">
                                                {`${(percent * 100).toFixed(0)}%`}
                                            </text>
                                        );
                                    }}>
                                        {stockDistributionData.map((entry, index) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip contentStyle={{ backgroundColor: '#374151', border: 'none', borderRadius: '0.5rem' }} formatter={(value: number) => `${value.toFixed(0)} F CFA`} />
                                    <Legend wrapperStyle={{ paddingTop: '20px' }}/>
                                </PieChart>
                            )}
                        </ResponsiveContainer>
                    </Card>
                </div>
            </div>
        </div>
    );
};

export default Dashboard;
