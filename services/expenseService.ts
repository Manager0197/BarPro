
import { collection, getDocs, addDoc, doc, deleteDoc, Timestamp, orderBy, query } from 'firebase/firestore';
import { db } from './firebase';
import type { Expense } from '../types';

const expensesCollectionRef = collection(db, 'expenses');

// Récupère les dépenses depuis Firestore
export const fetchExpenses = async (): Promise<Expense[]> => {
    try {
        // On trie par date descendante pour avoir les plus récentes en premier
        const q = query(expensesCollectionRef, orderBy('date', 'desc'));
        const snapshot = await getDocs(q);
        
        return snapshot.docs.map(doc => {
            const data = doc.data();
            // Conversion du Timestamp Firestore en Date JS
            const date = data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date);
            return { ...data, id: doc.id, date } as Expense;
        });
    } catch (error) {
        console.error("Erreur lors de la récupération des dépenses:", error);
        return []; // Retourne un tableau vide en cas d'erreur (ex: collection inexistante)
    }
};

export const addExpense = async (expenseData: Omit<Expense, 'id'>): Promise<Expense> => {
    try {
        // Nettoyage des données pour Firestore (pas de undefined)
        const cleanData = {
            date: expenseData.date, // Doit être un objet Date JS
            category: expenseData.category,
            amount: Number(expenseData.amount), // Sécurité : on force le type Number
            paymentMethod: expenseData.paymentMethod,
            description: expenseData.description || "",
            proofUrl: expenseData.proofUrl || null // Firestore préfère null à undefined
        };

        const docRef = await addDoc(expensesCollectionRef, cleanData);
        return { ...expenseData, id: docRef.id };
    } catch (error) {
        console.error("Erreur lors de l'ajout de la dépense:", error);
        throw error;
    }
};

export const deleteExpense = async (expenseId: string): Promise<void> => {
    try {
        const docRef = doc(db, 'expenses', expenseId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Erreur lors de la suppression de la dépense:", error);
        throw error;
    }
};
