
import { collection, getDocs, addDoc, deleteDoc, doc, writeBatch, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { Order, Product } from '../types';
import { fetchProducts } from './productService';

const ordersCollectionRef = collection(db, 'orders');

export const fetchOrders = async (): Promise<Order[]> => {
    try {
        const q = query(ordersCollectionRef, orderBy('date', 'desc'));
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            return []; // Retourne vide au lieu de générer des fausses données
        }

        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                id: doc.id,
                date: data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date)
            } as Order;
        });

    } catch (error) {
        console.error("Erreur lors de la récupération des commandes:", error);
        return [];
    }
};

export const addOrder = async (orderData: Omit<Order, 'id'>): Promise<Order> => {
    try {
        const docRef = await addDoc(ordersCollectionRef, orderData);
        return { ...orderData, id: docRef.id };
    } catch (error) {
        console.error("Erreur lors de l'ajout de la commande:", error);
        throw error;
    }
};

export const deleteOrder = async (orderId: string): Promise<void> => {
    try {
        const docRef = doc(db, 'orders', orderId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Erreur lors de la suppression de la commande:", error);
        throw error;
    }
};

export const clearAllOrders = async (): Promise<void> => {
    try {
        const snapshot = await getDocs(ordersCollectionRef);
        const batch = writeBatch(db);
        
        if (snapshot.empty) return;

        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        
        await batch.commit();
    } catch (error) {
        console.error("Erreur lors de la suppression de l'historique des ventes:", error);
        throw error;
    }
};
