
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { Product } from '../types';

const productsCollectionRef = collection(db, 'products');

// Récupère les produits depuis Firestore
export const fetchProducts = async (): Promise<Product[]> => {
    try {
        const snapshot = await getDocs(productsCollectionRef);
        
        return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Product));
    } catch (error) {
        console.error("Erreur lors de la récupération des produits:", error);
        throw error;
    }
};

export const addProduct = async (productData: Omit<Product, 'id'>): Promise<Product> => {
    try {
        const docRef = await addDoc(productsCollectionRef, productData);
        return { ...productData, id: docRef.id };
    } catch (error) {
        console.error("Erreur lors de l'ajout du produit:", error);
        throw error;
    }
};

export const updateProduct = async (productId: string, productData: Partial<Product>): Promise<void> => {
    try {
        const docRef = doc(db, 'products', productId);
        await updateDoc(docRef, productData);
    } catch (error) {
        console.error("Erreur lors de la mise à jour du produit:", error);
        throw error;
    }
};

export const deleteProduct = async (productId: string): Promise<void> => {
    try {
        const docRef = doc(db, 'products', productId);
        await deleteDoc(docRef);
    } catch (error) {
        console.error("Erreur lors de la suppression du produit:", error);
        throw error;
    }
};

// --- NOUVELLES FONCTIONS DE GESTION DE MASSE ---

export const resetAllProductsStock = async (): Promise<void> => {
    try {
        const snapshot = await getDocs(productsCollectionRef);
        const batch = writeBatch(db);
        
        if (snapshot.empty) return;

        snapshot.docs.forEach((doc) => {
            // On remet le stock à 0, le stock initial à 0, et on s'assure que le produit est actif
            batch.update(doc.ref, { stock: 0, initialStock: 0, status: 'actif' });
        });
        
        await batch.commit();
    } catch (error) {
        console.error("Erreur lors de la remise à zéro des stocks:", error);
        throw error;
    }
};

export const deleteAllProducts = async (): Promise<void> => {
    try {
        const snapshot = await getDocs(productsCollectionRef);
        const batch = writeBatch(db);
        
        if (snapshot.empty) return;

        snapshot.docs.forEach((doc) => {
            batch.delete(doc.ref);
        });
        
        await batch.commit();
    } catch (error) {
        console.error("Erreur lors de la suppression de tous les produits:", error);
        throw error;
    }
};
