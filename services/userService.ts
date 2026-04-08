
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { User } from '../types';
import { mockUsers } from './mockData';

const usersCollectionRef = collection(db, 'users');

export const fetchUsers = async (): Promise<User[]> => {
    try {
        const snapshot = await getDocs(usersCollectionRef);
        
        if (snapshot.empty) {
            console.log("Initialisation des utilisateurs dans Firestore...");
            const batch = writeBatch(db);
            mockUsers.forEach(user => {
                const docRef = doc(usersCollectionRef);
                const { id, ...data } = user;
                batch.set(docRef, data);
            });
            await batch.commit();
            return mockUsers;
        }

        return snapshot.docs.map(doc => ({ ...doc.data(), id: doc.id } as User));
    } catch (error) {
        console.error("Erreur récupération utilisateurs:", error);
        return [];
    }
};

export const addUser = async (userData: Omit<User, 'id'>): Promise<User> => {
    const docRef = await addDoc(usersCollectionRef, userData);
    return { ...userData, id: docRef.id };
};

export const updateUser = async (userId: string, userData: Partial<User>): Promise<void> => {
    const docRef = doc(db, 'users', userId);
    await updateDoc(docRef, userData);
};

export const deleteUser = async (userId: string): Promise<void> => {
    const docRef = doc(db, 'users', userId);
    await deleteDoc(docRef);
};
