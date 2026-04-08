import { GoogleGenAI } from "@google/genai";
import type { Order, Product } from '../types';

const API_KEY = process.env.API_KEY;

if (!API_KEY) {
  console.warn("API_KEY environment variable not set. Gemini features will be disabled.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const generateSmartSummary = async (orders: Order[], products: Product[]): Promise<string> => {
    if (!API_KEY) {
        return "La fonctionnalité de résumé intelligent est désactivée car la clé API n'est pas configurée.";
    }

    const today = new Date();
    const todaysOrders = orders.filter(o => new Date(o.date).toDateString() === today.toDateString());
    const totalSales = todaysOrders.reduce((sum, order) => sum + order.total, 0);
    const lowStockProducts = products.filter(p => p.stock < p.stockThreshold);

    const prompt = `
    Vous êtes un assistant de gestion de bar. Analysez les données suivantes pour la journée et fournissez un résumé concis et perspicace en français.

    Données de la journée :
    - Ventes totales : ${totalSales.toFixed(2)} F CFA
    - Nombre total de commandes : ${todaysOrders.length}
    - Produits en stock bas : ${lowStockProducts.map(p => `${p.name} (stock: ${p.stock})`).join(', ') || 'Aucun'}

    Instructions pour le résumé :
    1. Commencez par une phrase générale sur la performance du jour.
    2. Mentionnez les ventes totales.
    3. Soulignez les problèmes potentiels, comme les produits en stock bas.
    4. Suggérez une action si nécessaire (par exemple, commander des produits).
    5. Le résumé doit être court, direct et facile à comprendre.
    `;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
        });
        return response.text;
    } catch (error) {
        console.error("Error calling Gemini API:", error);
        return "Désolé, une erreur s'est produite lors de la génération du résumé intelligent. Veuillez vérifier la console pour plus de détails.";
    }
};