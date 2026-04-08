
import { collection, getDocs, addDoc, doc, updateDoc, writeBatch, query, where } from 'firebase/firestore';
import { db } from './firebase';
import type { Category } from '../types';

const categoriesCollectionRef = collection(db, 'categories');

export const fetchCategories = async (): Promise<Category[]> => {
    const snapshot = await getDocs(categoriesCollectionRef);
    return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as Category));
};

export const createCategory = async (categoryData: Omit<Category, 'id'>): Promise<Category> => {
    const docRef = await addDoc(categoriesCollectionRef, categoryData);
    return { ...categoryData, id: docRef.id };
};

export const updateCategoryName = async (categoryId: string, name: string): Promise<void> => {
    const docRef = doc(db, 'categories', categoryId);
    await updateDoc(docRef, { name });
};

export const removeCategory = async (categoryId: string): Promise<void> => {
    const batch = writeBatch(db);
    
    const parentDocRef = doc(db, 'categories', categoryId);
    batch.delete(parentDocRef);

    // Find and delete subcategories
    const subCategoriesQuery = query(categoriesCollectionRef, where('parentId', '==', categoryId));
    const subCategoriesSnapshot = await getDocs(subCategoriesQuery);
    subCategoriesSnapshot.forEach(doc => {
        batch.delete(doc.ref);
    });

    await batch.commit();
};
