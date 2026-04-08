
import { collection, getDocs, doc, updateDoc, query, orderBy, Timestamp, addDoc } from 'firebase/firestore';
import { db } from './firebase';
import type { Approval } from '../types';

const approvalsCollectionRef = collection(db, 'approvals');

export const fetchApprovals = async (): Promise<Approval[]> => {
    try {
        const q = query(approvalsCollectionRef, orderBy('date', 'desc'));
        const snapshot = await getDocs(q);

        return snapshot.docs.map(doc => {
            const data = doc.data();
            return {
                ...data,
                id: doc.id,
                date: data.date instanceof Timestamp ? data.date.toDate() : new Date(data.date)
            } as Approval;
        });
    } catch (error) {
        console.error("Erreur récupération approbations:", error);
        return [];
    }
};

export const updateApprovalStatus = async (id: string, status: 'approuvé' | 'rejeté'): Promise<void> => {
    const docRef = doc(db, 'approvals', id);
    await updateDoc(docRef, { status });
};

export const addApproval = async (approvalData: Omit<Approval, 'id'>): Promise<Approval> => {
    try {
        const docRef = await addDoc(approvalsCollectionRef, approvalData);
        return { ...approvalData, id: docRef.id };
    } catch (error) {
        console.error("Erreur création approbation:", error);
        throw error;
    }
};
