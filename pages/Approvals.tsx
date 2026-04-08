
import React, { useState, useEffect } from 'react';
import Card from '../components/ui/Card';
import { fetchApprovals, updateApprovalStatus } from '../services/approvalService';
import { addProduct, updateProduct, deleteProduct } from '../services/productService';
import type { Approval } from '../types';

const statusStyles = {
    'en attente': 'bg-warning/20 text-warning',
    'approuvé': 'bg-success/20 text-success',
    'rejeté': 'bg-error/20 text-error',
};

const Approvals: React.FC = () => {
    const [approvals, setApprovals] = useState<Approval[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [processingId, setProcessingId] = useState<string | null>(null);
    // Notification State
    const [notification, setNotification] = useState<{message: string, type: 'success' | 'error'} | null>(null);
    
    // Confirmation Modal State
    const [confirmModal, setConfirmModal] = useState<{
        isOpen: boolean;
        approval: Approval | null;
        action: 'approuvé' | 'rejeté' | null;
    }>({ isOpen: false, approval: null, action: null });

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
                const data = await fetchApprovals();
                setApprovals(data);
            } catch (error) {
                console.error("Failed to load approvals", error);
            } finally {
                setIsLoading(false);
            }
        };
        loadData();
    }, []);

    const handleOpenConfirm = (approval: Approval, action: 'approuvé' | 'rejeté') => {
        setConfirmModal({ isOpen: true, approval, action });
    };

    const handleConfirmAction = async () => {
        const { approval, action } = confirmModal;
        if (!approval || !action) return;

        // Fermer la modale immédiatement pour fluidité
        setConfirmModal({ isOpen: false, approval: null, action: null });
        setProcessingId(approval.id);

        try {
            const newStatus = action;

            // Si on approuve et qu'il y a des données techniques (modif produit), on applique les changements
            if (newStatus === 'approuvé' && approval.data) {
                if (approval.type === 'Nouveau Produit') {
                    await addProduct(approval.data);
                } else if (approval.type === 'Modification Produit') {
                    // On extrait l'ID et le reste des données
                    const { id, ...updateData } = approval.data;
                    if (id) await updateProduct(id, updateData);
                } else if (approval.type === 'Suppression Produit') {
                    if (approval.data.id) await deleteProduct(approval.data.id);
                }
            }

            // Mise à jour du statut de l'approbation
            await updateApprovalStatus(approval.id, newStatus);
            
            // Mise à jour locale
            setApprovals(approvals.map(app => app.id === approval.id ? { ...app, status: newStatus } : app));
            
            // Grammaire : "approuvé" + "e" -> "approuvée", "rejeté" + "e" -> "rejetée"
            setNotification({ message: `Demande ${newStatus}e avec succès.`, type: 'success' });

        } catch (error) {
            console.error("Erreur lors du traitement de l'approbation:", error);
            setNotification({ message: "Erreur lors de la mise à jour. Vérifiez la console.", type: 'error' });
        } finally {
            setProcessingId(null);
        }
    };

    return (
        <div className="space-y-6 mt-6 relative">
             {/* Notification Toast */}
             {notification && (
                <div className={`fixed bottom-20 md:bottom-4 right-4 px-6 py-3 rounded-lg shadow-lg z-[100] transition-all duration-500 transform translate-y-0 ${notification.type === 'success' ? 'bg-success text-success-content' : 'bg-error text-error-content'}`}>
                    <div className="flex items-center gap-2">
                        <i className={`fas ${notification.type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}`}></i>
                        <span className="font-bold">{notification.message}</span>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            {confirmModal.isOpen && confirmModal.approval && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex justify-center items-center z-[100] animate-fade-in">
                    <div className="bg-base-100 rounded-lg shadow-xl p-6 max-w-sm w-full mx-4 border border-base-300">
                        <h3 className="text-lg font-bold mb-4">Confirmer l'action</h3>
                        <p className="mb-6 text-base-content/80">
                            Voulez-vous vraiment <span className={`font-bold ${confirmModal.action === 'approuvé' ? 'text-success' : 'text-error'}`}>
                                {confirmModal.action === 'approuvé' ? 'approuver' : 'rejeter'}
                            </span> cette demande ?
                        </p>
                        <div className="flex justify-end gap-3">
                            <button 
                                onClick={() => setConfirmModal({ isOpen: false, approval: null, action: null })}
                                className="btn btn-ghost"
                            >
                                Annuler
                            </button>
                            <button 
                                onClick={handleConfirmAction}
                                className={`btn ${confirmModal.action === 'approuvé' ? 'btn-success' : 'btn-error'} text-white`}
                            >
                                Confirmer
                            </button>
                        </div>
                    </div>
                </div>
            )}

            <Card title="Demandes d'Approbation">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                        <thead>
                            <tr className="border-b border-base-300">
                                <th className="p-4">Date</th>
                                <th className="p-4">Demandeur</th>
                                <th className="p-4">Type</th>
                                <th className="p-4">Détails</th>
                                <th className="p-4">Statut</th>
                                <th className="p-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {isLoading ? (
                                <tr><td colSpan={6} className="text-center p-4">Chargement...</td></tr>
                            ) : (
                                approvals.map((approval: Approval) => (
                                    <tr key={approval.id} className="border-b border-base-300 hover:bg-base-300">
                                        <td className="p-4">{approval.date.toLocaleDateString('fr-FR')}</td>
                                        <td className="p-4">{approval.requester}</td>
                                        <td className="p-4 font-semibold">{approval.type}</td>
                                        <td className="p-4 text-sm text-gray-400 max-w-xs truncate" title={approval.details}>{approval.details}</td>
                                        <td className="p-4">
                                            <span className={`px-2 py-1 rounded-full text-xs font-semibold ${statusStyles[approval.status]}`}>
                                                {approval.status}
                                            </span>
                                        </td>
                                        <td className="p-4 text-right">
                                            {approval.status === 'en attente' ? (
                                                <div className="flex justify-end gap-2">
                                                    <button 
                                                        onClick={() => handleOpenConfirm(approval, 'approuvé')}
                                                        disabled={processingId === approval.id}
                                                        className={`btn btn-xs btn-success text-white font-bold ${processingId === approval.id ? 'loading' : ''}`}
                                                        title="Approuver et appliquer les changements"
                                                    >
                                                        Approuver
                                                    </button>
                                                    <button 
                                                        onClick={() => handleOpenConfirm(approval, 'rejeté')}
                                                        disabled={processingId === approval.id}
                                                        className={`btn btn-xs btn-error text-white font-bold ${processingId === approval.id ? 'loading' : ''}`}
                                                    >
                                                        Rejeter
                                                    </button>
                                                </div>
                                            ) : (
                                                <span className="text-gray-500 text-xs italic">Traité</span>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                            {!isLoading && approvals.length === 0 && (
                                <tr><td colSpan={6} className="text-center p-4 text-gray-500">Aucune demande en attente.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
        </div>
    );
};

export default Approvals;
