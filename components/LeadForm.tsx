import React, { useState } from 'react';
import { Lead, LeadStatus } from '../types';
import { addDoc } from 'firebase/firestore';
import { getUserCollection } from '../services/firebase';

interface LeadFormProps {
  userId: string;
}

const LeadForm: React.FC<LeadFormProps> = ({ userId }) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    whatsapp: '',
    trigger: '',
    perception: '',
    problem: ''
  });

  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    const newLead: Omit<Lead, 'id'> = {
      name: formData.name,
      email: formData.email,
      whatsapp: formData.whatsapp,
      status: LeadStatus.NEW,
      responses: {
        trigger: formData.trigger,
        perception: formData.perception,
        problem: formData.problem
      },
      tags: ['New Entry', 'Form Submission'],
      createdAt: new Date().toISOString(),
      score: 10
    };

    try {
        await addDoc(getUserCollection(userId, 'leads'), newLead);
        setSubmitted(true);
        setTimeout(() => {
            setSubmitted(false);
            setFormData({ name: '', email: '', whatsapp: '', trigger: '', perception: '', problem: ''});
        }, 3000);
    } catch (error) {
        console.error("Error saving lead", error);
        alert("Could not save lead");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden">
      <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-6 text-white text-center">
        <h2 className="text-2xl font-bold mb-2">Unlock Exclusive Access</h2>
        <p className="text-indigo-100">Answer 3 simple questions to get your personalized solution.</p>
      </div>
      
      {submitted ? (
        <div className="p-12 text-center text-green-600">
            <i className="fa-solid fa-circle-check text-5xl mb-4"></i>
            <h3 className="text-xl font-bold">Thank You!</h3>
            <p className="text-slate-600">Your details have been added to the Cloud Database.</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                    <input 
                        required
                        type="text" 
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        placeholder="John Doe"
                    />
                </div>
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">WhatsApp Number</label>
                    <input 
                        required
                        type="tel" 
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                        value={formData.whatsapp}
                        onChange={(e) => setFormData({...formData, whatsapp: e.target.value})}
                        placeholder="+1 234 567 890"
                    />
                </div>
            </div>

            <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                <input 
                    required
                    type="email" 
                    className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                    value={formData.email}
                    onChange={(e) => setFormData({...formData, email: e.target.value})}
                    placeholder="john@example.com"
                />
            </div>

            <div className="border-t border-slate-100 pt-4 space-y-4">
                <h4 className="font-semibold text-slate-800">Help us customize your experience:</h4>
                
                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">What made you click this offer?</label>
                    <select 
                        required
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none bg-white"
                        value={formData.trigger}
                        onChange={(e) => setFormData({...formData, trigger: e.target.value})}
                    >
                        <option value="">Select an option...</option>
                        <option value="Curiosity">Pure Curiosity</option>
                        <option value="Urgency">Limited Time Offer</option>
                        <option value="Pain">Desperate for a solution</option>
                        <option value="Recommendation">Recommended by friend</option>
                    </select>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">What is your perception/expectation of this product?</label>
                    <textarea 
                        required
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        rows={2}
                        value={formData.perception}
                        onChange={(e) => setFormData({...formData, perception: e.target.value})}
                        placeholder="e.g., I hope it saves me time..."
                    ></textarea>
                </div>

                <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">What specific problem do you want to solve?</label>
                    <textarea 
                        required
                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                        rows={2}
                        value={formData.problem}
                        onChange={(e) => setFormData({...formData, problem: e.target.value})}
                        placeholder="e.g., Struggling with manual data entry..."
                    ></textarea>
                </div>
            </div>

            <button 
                type="submit" 
                disabled={loading}
                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 px-6 rounded-lg shadow-lg hover:shadow-xl transition-all transform hover:-translate-y-0.5 disabled:opacity-50"
            >
                {loading ? 'Submitting...' : 'Get Access Now'}
            </button>
        </form>
      )}
    </div>
  );
};

export default LeadForm;