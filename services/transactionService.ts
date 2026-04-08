
import { collection, getDocs, addDoc, deleteDoc, doc, writeBatch, query, orderBy, Timestamp } from 'firebase/firestore';
import { db } from './firebase';
import type { Transaction } from '../types';
import { mockTransactions } from './mockData';

const transactionsCollectionRef = collection(db, 'inventory_transactions');

export const fetchTransactions = async (): Promise<Transaction[]> => {
    try {
        const q = query(transactionsCollectionRef, orderBy('date', 'desc'));
        const snapshot = await getDocs(q);

        if (snapshot.empty) {
            return []; // Retourne vide au lieu de générer des fausses données
        }

        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                id: doc.id,
                // Conversion Timestamp Firestore -> Date JS
                date: data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date)
            } as Transaction;
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des transactions:", error);
        return [];
    }
};

export const addTransaction = async (transaction: Omit<Transaction, 'id'>): Promise<Transaction> => {
    try {
        const docRef = await addDoc(transactionsCollectionRef, transaction);
        return { ...transaction, id: docRef.id };
    } catch (error) {
        console.error("Erreur lors de l'ajout de la transaction:", error);
        throw error;
    }
};

export const deleteTransaction = async (transactionId: string): Promise<void> => {
    try {
        const docRef = doc(db, 'inventory_transactions', transactionId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Erreur lors de la suppression de la transaction:", error);
        throw error;
    }
};

export const clearAllTransactions = async (): Promise<void> => {
    try {
        const snapshot = await getDocs(transactionsCollectionRef);
        const batch = writeBatch(db);
        
        if (snapshot.empty) return;

        // Note: Firestore limite les batchs à 500 opérations.
        // Pour une application à fort volume, il faudrait implémenter une boucle par chunks.
        // Ici, on suppose un usage standard pour ce dashboard.
        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        
        await batch.commit();
    } catch (error) {
        console.error("Erreur lors de la suppression de l'historique:", error);
        throw error;
    }
};