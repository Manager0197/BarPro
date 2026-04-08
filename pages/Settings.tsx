
import React from 'react';
import Card from '../components/ui/Card';

const Settings: React.FC = () => {
    return (
        <div className="space-y-6 mt-6">
            <Card title="Paramètres du Bar">
                <form className="space-y-4">
                    <div>
                        <label htmlFor="barName" className="block text-sm font-medium text-gray-300">Nom du Bar</label>
                        <input type="text" id="barName" defaultValue="BarPro" className="mt-1 block w-full bg-base-300 border-base-300 rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm p-2" />
                    </div>
                    <div>
                        <label htmlFor="barAddress" className="block text-sm font-medium text-gray-300">Adresse</label>
                        <input type="text" id="barAddress" defaultValue="123 Rue de la Soif, 75000 Paris" className="mt-1 block w-full bg-base-300 border-base-300 rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm p-2" />
                    </div>
                     <div>
                        <label htmlFor="barLogo" className="block text-sm font-medium text-gray-300">Logo</label>
                        <div className="mt-1 flex items-center">
                            <span className="inline-block h-12 w-12 rounded-full overflow-hidden bg-base-300">
                                <i className="fas fa-martini-glass-citrus text-primary text-3xl w-full h-full flex items-center justify-center"></i>
                            </span>
                            <button type="button" className="ml-5 bg-base-200 py-2 px-3 border border-base-300 rounded-md shadow-sm text-sm leading-4 font-medium hover:bg-base-300">Changer</button>
                        </div>
                    </div>
                </form>
            </Card>

            <Card title="Paramètres de Vente">
                <form className="space-y-4">
                    <div>
                        <label htmlFor="vatRate" className="block text-sm font-medium text-gray-300">Taux de TVA (%)</label>
                        <input type="number" id="vatRate" defaultValue="20" className="mt-1 block w-full bg-base-300 border-base-300 rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm p-2" />
                    </div>
                    <div>
                        <label htmlFor="currency" className="block text-sm font-medium text-gray-300">Devise</label>
                        <input type="text" id="currency" defaultValue="EUR" className="mt-1 block w-full bg-base-300 border-base-300 rounded-md shadow-sm focus:ring-primary focus:border-primary sm:text-sm p-2" />
                    </div>
                </form>
            </Card>
            
            <div className="flex justify-end">
                <button className="btn bg-primary hover:bg-primary-focus text-primary-content font-bold py-2 px-6 rounded-lg">
                    Sauvegarder
                </button>
            </div>
        </div>
    );
};

export default Settings;
