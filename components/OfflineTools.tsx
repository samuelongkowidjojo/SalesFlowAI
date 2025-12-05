import React, { useState, useEffect } from 'react';
import { InventoryItem, Supplier } from '../types';
import { onSnapshot, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { getUserCollection, storage } from '../services/firebase';
import { generateProductVariations, generateProductVideo } from '../services/geminiService';

interface OfflineToolsProps {
  view: 'pos' | 'inventory' | 'suppliers';
  userId: string;
}

// Format IDR Currency
const formatIDR = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(amount);
};

const OfflineTools: React.FC<OfflineToolsProps> = ({ view, userId }) => {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [cart, setCart] = useState<{item: InventoryItem, qty: number}[]>([]);
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [showAddInventory, setShowAddInventory] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form States
  const [supplierForm, setSupplierForm] = useState({
      name: '', contactPerson: '', phone: '', address: '', category: '', paymentTerm: 'Cash'
  });

  // Changed numeric fields to strings to allow empty input (better UX than starting with 0)
  const [inventoryForm, setInventoryForm] = useState({
      name: '', category: '', price: '', cost: '', stock: '', minStock: '5', unit: 'pcs', supplierId: ''
  });
  
  // Image Upload State
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  // Video State
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoPreviewUrl, setVideoPreviewUrl] = useState<string | null>(null);
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoAspectRatio, setVideoAspectRatio] = useState<'16:9' | '9:16'>('16:9');

  // AI Variation States
  const [isGeneratingVars, setIsGeneratingVars] = useState(false);
  const [showVariationModal, setShowVariationModal] = useState(false);
  const [generatedVariations, setGeneratedVariations] = useState<string[]>([]);

  // Firestore Listeners
  useEffect(() => {
    const unsubInv = onSnapshot(getUserCollection(userId, 'inventory'), 
        (snap) => {
            setInventory(snap.docs.map(d => ({ id: d.id, ...d.data() } as InventoryItem)));
            setError(null);
        },
        (err) => {
            console.error("Inventory Sync Error:", err);
            if (err.code === 'permission-denied') setError("Access to Inventory denied. Check Firestore Rules.");
        }
    );
    
    const unsubSupp = onSnapshot(getUserCollection(userId, 'suppliers'), 
        (snap) => {
            setSuppliers(snap.docs.map(d => ({ id: d.id, ...d.data() } as Supplier)));
            setError(null);
        },
        (err) => {
            console.error("Suppliers Sync Error:", err);
            if (err.code === 'permission-denied') setError("Access to Suppliers denied. Check Firestore Rules.");
        }
    );

    return () => { unsubInv(); unsubSupp(); };
  }, [userId]);


  // --- Actions ---
  const handleAddSupplier = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSubmitting(true);
      try {
        await addDoc(getUserCollection(userId, 'suppliers'), supplierForm);
        setShowAddSupplier(false);
        setSupplierForm({ name: '', contactPerson: '', phone: '', address: '', category: '', paymentTerm: 'Cash' });
      } catch (err: any) {
        alert("Failed to add supplier: " + err.message);
      } finally {
        setIsSubmitting(false);
      }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      if (e.target.files && e.target.files[0]) {
          const file = e.target.files[0];
          setImageFile(file);
          // Create local preview
          const objectUrl = URL.createObjectURL(file);
          setImagePreview(objectUrl);
          // Reset video if image changes
          setVideoBlob(null);
          setVideoPreviewUrl(null);
      }
  };

  // Helper to convert URL/Blob to Base64
  const urlToBase64 = async (url: string): Promise<string> => {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Helper to convert Base64 back to File
  const base64ToFile = async (base64: string, filename: string): Promise<File> => {
      const res = await fetch(base64);
      const blob = await res.blob();
      return new File([blob], filename, { type: 'image/jpeg' });
  };

  const handleGenerateVariations = async () => {
    if (!imagePreview) {
        alert("Please upload or select an image first to generate variations.");
        return;
    }
    
    // Validasi sederhana
    if (!inventoryForm.category) {
        alert("Please enter a Category first (e.g., 'Kaos', 'Baju', 'Makanan') so the AI knows what to generate.");
        return;
    }

    setIsGeneratingVars(true);
    setGeneratedVariations([]);
    setShowVariationModal(true);

    try {
        const base64 = await urlToBase64(imagePreview);
        // Pass category to AI service
        const variations = await generateProductVariations(base64, inventoryForm.category);
        
        setGeneratedVariations(variations);
        if (variations.length === 0) {
            alert("AI could not generate variations. Please try a different image.");
            setShowVariationModal(false);
        }
    } catch (err) {
        console.error(err);
        alert("Error generating variations.");
        setShowVariationModal(false);
    } finally {
        setIsGeneratingVars(false);
    }
  };

  const handleSelectVariation = async (base64Img: string, index: number) => {
    try {
        // Convert the selected AI image to a File object
        const newFile = await base64ToFile(base64Img, `ai_variant_${Date.now()}_${index}.jpg`);
        
        // Update state
        setImageFile(newFile);
        setImagePreview(base64Img); // Show immediate preview
        
        // Reset video since image changed
        setVideoBlob(null);
        setVideoPreviewUrl(null);

        // Close modal
        setShowVariationModal(false);
        setGeneratedVariations([]);
    } catch (e) {
        console.error("Error processing selection", e);
        alert("Could not select image.");
    }
  };

  // --- VEO VIDEO GENERATION ---
  
  // Helper to get suggested prompts based on category
  const getSuggestedPrompts = () => {
    const cat = inventoryForm.category.toLowerCase();
    const fashionKeywords = ['baju', 'kaos', 'kemeja', 'celana', 'rok', 'dress', 'gaun', 'jaket', 'fashion', 'pakaian'];
    const foodKeywords = ['makanan', 'minuman', 'food', 'drink', 'beverage', 'snack', 'kopi', 'teh', 'cake', 'roti'];

    if (fashionKeywords.some(k => cat.includes(k))) {
        return [
            "Cinematic slow motion, fashion model walking confidently on street, 4k",
            "Professional studio fashion shoot, soft lighting, close up on fabric texture",
            "360 degree product turnaround on a mannequin, white background, high quality",
            "Lifestyle shot, model wearing the item in a sunny park, happy vibe"
        ];
    } else if (foodKeywords.some(k => cat.includes(k))) {
        return [
            "Delicious macro shot, steam rising, warm cinematic lighting, slow pan",
            "Slow motion splash, fresh ingredients falling, high speed camera commercial look",
            "Elegant restaurant plating presentation, bokeh background, 4k resolution",
            "Rotating shot of the food/drink, appetizing steam, refreshing look"
        ];
    } else {
        return [
            "Cinematic product showcase, professional studio lighting, 4k resolution",
            "Slow smooth camera pan, minimalist clean background, high quality commercial",
            "Dramatic lighting reveal, luxury product commercial style, slow motion",
            "360 degree rotating view of the product, sharp details, neutral background"
        ];
    }
  };

  const handleOpenVideoModal = () => {
      if (!imagePreview) {
          alert("Upload an image first.");
          return;
      }
      setShowVideoModal(true);
      // Pre-fill with a generic prompt if empty, but let user choose suggestions
      if (!videoBlob && !videoPrompt) {
          setVideoPrompt(''); // Start empty so they can click suggestions
      }
  };

  const handleGenerateVideo = async () => {
    if (!imagePreview) return;
    
    // Check for Paid Key requirement for Veo via window.aistudio
    if ((window as any).aistudio) {
        const hasKey = await (window as any).aistudio.hasSelectedApiKey();
        if (!hasKey) {
            try {
                // Trigger Key Selection Dialog
                await (window as any).aistudio.openSelectKey();
            } catch (e) {
                console.error("Key selection failed", e);
                return;
            }
        }
    }

    setIsGeneratingVideo(true);
    
    try {
        const base64 = await urlToBase64(imagePreview);
        const promptToUse = videoPrompt.trim() || "Cinematic product showcase, professional lighting, slow smooth camera movement, high resolution, 4k";
        
        const blob = await generateProductVideo(base64, promptToUse, videoAspectRatio);
        
        if (blob) {
            setVideoBlob(blob);
            setVideoPreviewUrl(URL.createObjectURL(blob));
        }
    } catch (err: any) {
        console.error("Video Generation Error:", err);
        
        // Special handling for Veo Key errors (Requested entity not found)
        if (err.message && err.message.includes("Requested entity was not found")) {
             if ((window as any).aistudio) {
                 await (window as any).aistudio.openSelectKey();
                 alert("Your selected API Key does not support Veo or is invalid. Please select a valid Paid API Key.");
             }
        } else {
            alert("Failed to generate video: " + err.message);
        }
    } finally {
        setIsGeneratingVideo(false);
    }
  };

  const handleSaveVideoSelection = () => {
      // Just closes the modal, keeping the blob in state 'videoBlob' to be uploaded upon 'Save Item'
      setShowVideoModal(false);
  };

  const handleDownloadVideo = () => {
      if (videoPreviewUrl) {
          const a = document.createElement('a');
          a.href = videoPreviewUrl;
          a.download = `veo_video_${Date.now()}.mp4`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
      }
  };


  // --- ADD INVENTORY HANDLER ---
  const handleAddInventory = async (e: React.FormEvent) => {
      e.preventDefault();
      setIsSubmitting(true);
      setError(null);
      
      let imageUrl = '';
      let videoUrl = '';

      try {
        // 1. Upload Image if exists
        if (imageFile) {
            if (!userId) throw new Error("User ID is missing.");
            
            const safeName = imageFile.name.replace(/[^a-zA-Z0-9.]/g, '_');
            const path = `inventory/${userId}/${Date.now()}_${safeName}`;
            const storageRef = ref(storage, path);
            
            try {
                const snapshot = await uploadBytes(storageRef, imageFile);
                imageUrl = await getDownloadURL(snapshot.ref);
            } catch (storageErr: any) {
                console.error("Image Storage Error:", storageErr);
                 if (storageErr.code === 'storage/unauthorized') {
                    const proceed = window.confirm("Gagal upload gambar (Permission Denied). Simpan tanpa gambar?");
                    if (!proceed) { setIsSubmitting(false); return; }
                } else {
                    throw new Error("Image upload failed: " + storageErr.message);
                }
            }
        }

        // 2. Upload Video if exists
        if (videoBlob) {
             const path = `inventory/${userId}/videos/${Date.now()}_veo.mp4`;
             const storageRef = ref(storage, path);
             try {
                 const snapshot = await uploadBytes(storageRef, videoBlob);
                 videoUrl = await getDownloadURL(snapshot.ref);
             } catch (vidErr: any) {
                 console.error("Video Storage Error", vidErr);
                 // We continue even if video fails, just alert user?
                 alert("Video upload failed (Check permissions), saving item without video.");
             }
        }

        // 3. Save Data to Firestore
        const newItem = {
            ...inventoryForm,
            price: Number(inventoryForm.price),
            cost: Number(inventoryForm.cost),
            stock: Number(inventoryForm.stock),
            minStock: Number(inventoryForm.minStock),
            imageUrl: imageUrl, 
            videoUrl: videoUrl
        };
        
        await addDoc(getUserCollection(userId, 'inventory'), newItem);
        
        // Reset
        setShowAddInventory(false);
        setInventoryForm({ name: '', category: '', price: '', cost: '', stock: '', minStock: '5', unit: 'pcs', supplierId: '' });
        setImageFile(null);
        setImagePreview(null);
        setVideoBlob(null);
        setVideoPreviewUrl(null);

      } catch (err: any) {
        console.error(err);
        alert(err.message);
        setError(err.message);
      } finally {
        setIsSubmitting(false);
      }
  };

  const deleteInventory = async (id: string) => {
      if(window.confirm('Delete item?')) await deleteDoc(doc(getUserCollection(userId, 'inventory'), id));
  };


  // POS Functions
  const addToCart = (item: InventoryItem) => {
    const existing = cart.find(c => c.item.id === item.id);
    if (existing) {
      setCart(cart.map(c => c.item.id === item.id ? { ...c, qty: c.qty + 1 } : c));
    } else {
      setCart([...cart, { item, qty: 1 }]);
    }
  };

  const removeFromCart = (id: string) => {
      setCart(cart.filter(c => c.item.id !== id));
  };

  const cartTotal = cart.reduce((acc, curr) => acc + (curr.item.price * curr.qty), 0);
  
  const handleCheckout = async () => {
    if (cart.length === 0) return;
    
    // Decrease stock in DB
    try {
        const batchPromises = cart.map(c => {
            const newStock = c.item.stock - c.qty;
             const itemRef = doc(getUserCollection(userId, 'inventory'), c.item.id);
             return updateDoc(itemRef, { stock: newStock });
        });
        await Promise.all(batchPromises);
        alert(`Payment Success! Total: ${formatIDR(cartTotal)}`);
        setCart([]);
    } catch (e: any) {
        console.error(e);
        alert("Transaction failed: " + e.message);
    }
  };


  // Supplier Helper
  const getSupplierName = (id: string) => suppliers.find(s => s.id === id)?.name || '-';
  
  const handleRestock = (item: InventoryItem) => {
    const supplier = suppliers.find(s => s.id === item.supplierId);
    if (supplier) {
        // Sanitize phone for WhatsApp Web
        let phone = supplier.phone.replace(/[^0-9]/g, '');
        if (phone.startsWith('0')) phone = '62' + phone.substring(1);
        
        const text = `Halo ${supplier.contactPerson} (${supplier.name}), saya mau order restock *${item.name}*. Stok saat ini tinggal ${item.stock} ${item.unit}. Mohon info ketersediaan.`;
        const url = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
        window.open(url, '_blank');
    } else {
        alert("Supplier belum diatur untuk item ini.");
    }
  };

  const handleContactSupplier = (supplier: Supplier) => {
    // Sanitize phone for WhatsApp Web
    let phone = supplier.phone.replace(/[^0-9]/g, '');
    if (phone.startsWith('0')) phone = '62' + phone.substring(1);

    const text = `Halo ${supplier.contactPerson}, saya mau cek pesanan untuk *${supplier.name}*...`;
    const url = `https://web.whatsapp.com/send?phone=${phone}&text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // --- ERROR DISPLAY ---
  const ErrorBanner = () => (
      error ? (
          <div className="bg-red-50 text-red-600 px-6 py-4 border-b border-red-100 flex flex-col gap-1">
              <div className="flex items-center gap-2 font-bold">
                <i className="fa-solid fa-triangle-exclamation"></i>
                <span>Error Occurred</span>
              </div>
              <span className="text-sm ml-6">{error}</span>
          </div>
      ) : null
  );

  // --- VIEW: SUPPLIERS ---
  if (view === 'suppliers') {
      return (
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
            <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                <h2 className="text-xl font-bold text-slate-800">Daftar Supplier</h2>
                <button 
                    onClick={() => setShowAddSupplier(true)}
                    className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 shadow"
                >
                    <i className="fa-solid fa-plus mr-2"></i>Tambah Supplier
                </button>
            </div>
            
            <ErrorBanner />

            {showAddSupplier && (
                <div className="p-6 bg-slate-50 border-b border-slate-200">
                    <form onSubmit={handleAddSupplier} className="grid grid-cols-2 gap-4">
                        <input value={supplierForm.name} onChange={e => setSupplierForm({...supplierForm, name: e.target.value})} placeholder="Supplier Name" required className="p-2 border rounded" />
                        <input value={supplierForm.contactPerson} onChange={e => setSupplierForm({...supplierForm, contactPerson: e.target.value})} placeholder="Contact Person" required className="p-2 border rounded" />
                        <input value={supplierForm.phone} onChange={e => setSupplierForm({...supplierForm, phone: e.target.value})} placeholder="Phone (628...)" required className="p-2 border rounded" />
                        <input value={supplierForm.address} onChange={e => setSupplierForm({...supplierForm, address: e.target.value})} placeholder="Address" required className="p-2 border rounded" />
                        <input value={supplierForm.category} onChange={e => setSupplierForm({...supplierForm, category: e.target.value})} placeholder="Category" required className="p-2 border rounded" />
                        <select value={supplierForm.paymentTerm} onChange={e => setSupplierForm({...supplierForm, paymentTerm: e.target.value as any})} className="p-2 border rounded">
                            <option value="Cash">Cash</option>
                            <option value="Tempo 7 Hari">Tempo 7 Hari</option>
                            <option value="Tempo 14 Hari">Tempo 14 Hari</option>
                            <option value="Tempo 30 Hari">Tempo 30 Hari</option>
                        </select>
                        <div className="col-span-2 flex gap-2">
                            <button type="submit" disabled={isSubmitting} className="bg-green-600 text-white px-4 py-2 rounded disabled:opacity-50">{isSubmitting ? 'Saving...' : 'Save'}</button>
                            <button type="button" onClick={() => setShowAddSupplier(false)} className="bg-slate-300 px-4 py-2 rounded">Cancel</button>
                        </div>
                    </form>
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-6">
                {suppliers.length === 0 && !showAddSupplier && !error && (
                    <div className="col-span-full text-center text-slate-400 py-10">No suppliers found. Add one to get started.</div>
                )}
                {suppliers.map(supplier => (
                    <div key={supplier.id} className="border border-slate-200 rounded-xl p-5 hover:border-indigo-300 transition shadow-sm bg-white">
                        <div className="flex justify-between items-start mb-3">
                            <div>
                                <h3 className="font-bold text-slate-800 text-lg">{supplier.name}</h3>
                                <p className="text-sm text-slate-500 flex items-center gap-1">
                                    <i className="fa-regular fa-user"></i> {supplier.contactPerson}
                                </p>
                            </div>
                            <span className={`text-xs px-2 py-1 rounded font-bold ${supplier.paymentTerm === 'Cash' ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                {supplier.paymentTerm}
                            </span>
                        </div>
                        <div className="space-y-2 text-sm text-slate-600 mb-4">
                            <p className="flex items-center gap-2"><i className="fa-brands fa-whatsapp text-green-500"></i> {supplier.phone}</p>
                            <p className="flex items-center gap-2"><i className="fa-solid fa-map-pin text-slate-400"></i> {supplier.address}</p>
                            <p className="flex items-center gap-2"><i className="fa-solid fa-tag text-slate-400"></i> {supplier.category}</p>
                        </div>
                        <div className="pt-4 border-t border-slate-100 flex gap-2">
                             <button 
                                onClick={() => handleContactSupplier(supplier)}
                                className="flex-1 bg-green-50 text-green-600 hover:bg-green-100 py-2 rounded-lg text-sm font-semibold transition flex items-center justify-center gap-2"
                             >
                                <i className="fa-brands fa-whatsapp"></i> Chat WA
                             </button>
                             <button className="flex-1 bg-slate-50 text-slate-600 hover:bg-slate-100 py-2 rounded-lg text-sm font-semibold transition">
                                History
                             </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      );
  }

  // --- VIEW: INVENTORY ---
  if (view === 'inventory') {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden relative">
        {/* MODAL WINDOW FOR AI VARIATIONS */}
        {showVariationModal && (
            <div className="absolute inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl max-w-2xl w-full p-6 shadow-2xl overflow-hidden">
                    <div className="flex justify-between items-center mb-4 border-b pb-2">
                        <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
                            <i className="fa-solid fa-wand-magic-sparkles"></i> AI Product Variations
                        </h3>
                        <button onClick={() => setShowVariationModal(false)} className="text-slate-400 hover:text-slate-600">
                            <i className="fa-solid fa-times text-xl"></i>
                        </button>
                    </div>

                    <p className="text-sm text-slate-600 mb-6">
                        Generating 3 variations of your product using <strong>Nano Banana (Gemini 2.5 Flash Image)</strong>. 
                        Based on category: <strong>{inventoryForm.category || 'General'}</strong>.
                        Select the best one to replace your current image.
                    </p>

                    {isGeneratingVars ? (
                        <div className="flex flex-col items-center justify-center py-12 space-y-4">
                            <div className="flex gap-2">
                                <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                                <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                                <div className="w-3 h-3 bg-indigo-500 rounded-full animate-bounce"></div>
                            </div>
                            <p className="text-indigo-600 font-medium animate-pulse">Dreaming up variations...</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {generatedVariations.map((imgUrl, idx) => (
                                <div key={idx} className="border rounded-lg p-2 hover:border-indigo-500 transition group">
                                    <div className="aspect-square bg-slate-100 rounded overflow-hidden mb-3 relative">
                                        <img src={imgUrl} alt={`Var ${idx}`} className="w-full h-full object-cover" />
                                    </div>
                                    <button 
                                        onClick={() => handleSelectVariation(imgUrl, idx)}
                                        className="w-full bg-slate-100 hover:bg-indigo-600 hover:text-white text-slate-700 font-medium py-2 rounded text-sm transition"
                                    >
                                        Select This
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        )}

        {/* MODAL WINDOW FOR VIDEO GENERATION (VEO) */}
        {showVideoModal && (
            <div className="absolute inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
                <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
                    <div className="flex justify-between items-center mb-4 border-b pb-2">
                        <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
                            <i className="fa-solid fa-video"></i> Veo Video Studio
                        </h3>
                        <button onClick={() => setShowVideoModal(false)} className="text-slate-400 hover:text-slate-600">
                            <i className="fa-solid fa-times text-xl"></i>
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto space-y-4">
                        {/* Video Player or Placeholder */}
                        <div className="bg-black rounded-lg aspect-video flex items-center justify-center overflow-hidden relative">
                            {isGeneratingVideo ? (
                                <div className="text-center text-white p-4">
                                     <i className="fa-solid fa-circle-notch fa-spin text-3xl mb-3 text-indigo-400"></i>
                                     <p className="text-sm">Veo is generating video...</p>
                                     <p className="text-xs opacity-70">(This takes 30-60 seconds)</p>
                                </div>
                            ) : videoPreviewUrl ? (
                                <video src={videoPreviewUrl} controls autoPlay loop className="w-full h-full object-contain"></video>
                            ) : (
                                <div className="text-white/50 text-center">
                                    <i className="fa-solid fa-clapperboard text-4xl mb-2"></i>
                                    <p>Ready to generate</p>
                                </div>
                            )}
                        </div>

                        {/* Controls */}
                        <div className="space-y-3">
                            
                            {/* Suggested Prompts */}
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase flex items-center gap-1 mb-2">
                                    <i className="fa-solid fa-lightbulb text-yellow-500"></i> Suggested Ideas (Click to use)
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {getSuggestedPrompts().map((suggestion, idx) => (
                                        <button 
                                            key={idx}
                                            onClick={() => setVideoPrompt(suggestion)}
                                            disabled={isGeneratingVideo}
                                            className="text-[10px] bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-full px-3 py-1.5 transition text-left truncate max-w-full"
                                        >
                                            {suggestion.substring(0, 40)}...
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase">Prompt (Optional)</label>
                                <textarea 
                                    className="w-full border rounded p-2 text-sm mt-1 focus:ring-2 focus:ring-indigo-500 outline-none" 
                                    rows={2}
                                    placeholder="Describe movement (e.g., Cinematic pan, slow motion, zoom in)"
                                    value={videoPrompt}
                                    onChange={(e) => setVideoPrompt(e.target.value)}
                                    disabled={isGeneratingVideo}
                                />
                            </div>
                            <div>
                                <label className="text-xs font-bold text-slate-500 uppercase">Aspect Ratio</label>
                                <select 
                                    className="w-full border rounded p-2 text-sm mt-1"
                                    value={videoAspectRatio}
                                    onChange={(e) => setVideoAspectRatio(e.target.value as any)}
                                    disabled={isGeneratingVideo}
                                >
                                    <option value="16:9">Landscape (16:9)</option>
                                    <option value="9:16">Portrait (9:16) - for Story/Reels</option>
                                </select>
                            </div>
                        </div>
                        
                        <div className="bg-indigo-50 border border-indigo-100 p-3 rounded text-[10px] text-indigo-700">
                            <i className="fa-solid fa-circle-info mr-1"></i>
                            <strong>Note:</strong> Veo requires a specific Paid API Key. If prompted, please select a project with billing enabled.
                        </div>
                    </div>

                    <div className="mt-6 flex flex-col gap-2">
                        {videoPreviewUrl ? (
                            <>
                                <div className="flex gap-2">
                                    <button 
                                        onClick={handleGenerateVideo}
                                        disabled={isGeneratingVideo}
                                        className="flex-1 bg-white border border-slate-300 text-slate-700 py-2 rounded hover:bg-slate-50 font-medium"
                                    >
                                        <i className="fa-solid fa-rotate-right mr-1"></i> Regenerate
                                    </button>
                                    <button 
                                        onClick={handleDownloadVideo}
                                        className="flex-1 bg-white border border-slate-300 text-slate-700 py-2 rounded hover:bg-slate-50 font-medium"
                                    >
                                        <i className="fa-solid fa-download mr-1"></i> Download
                                    </button>
                                </div>
                                <button 
                                    onClick={handleSaveVideoSelection}
                                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3 rounded-lg font-bold shadow-lg transition"
                                >
                                    <i className="fa-solid fa-check mr-2"></i> Save to Item
                                </button>
                            </>
                        ) : (
                            <button 
                                onClick={handleGenerateVideo}
                                disabled={isGeneratingVideo}
                                className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3 rounded-lg font-bold shadow-lg transition disabled:opacity-50"
                            >
                                {isGeneratingVideo ? 'Generating...' : 'Generate Video (Veo)'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        )}

        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50">
          <div>
              <h2 className="text-xl font-bold text-slate-800">Manajemen Stok & HPP</h2>
              <p className="text-sm text-slate-500">Pantau stok bahan baku dan harga modal.</p>
          </div>
          <div className="flex gap-2">
            <button className="bg-white border border-slate-300 text-slate-600 px-4 py-2 rounded-lg text-sm hover:bg-slate-50">
                <i className="fa-solid fa-download mr-2"></i>Export
            </button>
            <button 
                onClick={() => setShowAddInventory(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 shadow"
            >
                <i className="fa-solid fa-plus mr-2"></i>Item Baru
            </button>
          </div>
        </div>

        <ErrorBanner />

        {showAddInventory && (
             <div className="p-6 bg-slate-50 border-b border-slate-200">
                <form onSubmit={handleAddInventory} className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="col-span-full md:col-span-1 row-span-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Product Photo</label>
                        <div className="border-2 border-dashed border-slate-300 rounded-lg h-32 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-100 relative overflow-hidden mb-2">
                            {imagePreview ? (
                                <img src={imagePreview} className="w-full h-full object-cover" alt="Preview" />
                            ) : (
                                <>
                                    <i className="fa-solid fa-camera text-slate-400 text-xl mb-1"></i>
                                    <span className="text-xs text-slate-400">Upload</span>
                                </>
                            )}
                            <input 
                                type="file" 
                                accept="image/*" 
                                onChange={handleImageChange}
                                className="absolute inset-0 opacity-0 cursor-pointer" 
                            />
                        </div>
                        <div className="flex gap-1 flex-col">
                            <div className="flex gap-1">
                                <button
                                    type="button"
                                    onClick={handleGenerateVariations}
                                    disabled={!imagePreview}
                                    className="flex-1 bg-gradient-to-r from-purple-500 to-indigo-600 text-white text-[10px] font-bold py-1.5 rounded shadow hover:shadow-lg transition flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <i className="fa-solid fa-wand-magic-sparkles"></i> AI Vars
                                </button>
                                <button
                                    type="button"
                                    onClick={handleOpenVideoModal}
                                    disabled={!imagePreview}
                                    className="flex-1 bg-slate-800 text-white text-[10px] font-bold py-1.5 rounded shadow hover:shadow-lg transition flex items-center justify-center gap-1 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <i className="fa-solid fa-video"></i> Make Video
                                </button>
                            </div>
                             {videoBlob && (
                                 <div className="text-[10px] bg-green-100 text-green-700 px-2 py-1 rounded text-center font-bold">
                                     <i className="fa-solid fa-check mr-1"></i> Video Attached
                                 </div>
                             )}
                        </div>
                        <p className="text-[10px] text-slate-400 mt-1 text-center">Isi Kategori dulu (Mis: 'Kaos') agar AI akurat.</p>
                    </div>

                    <div className="col-span-3 grid grid-cols-3 gap-4">
                        <input value={inventoryForm.name} onChange={e => setInventoryForm({...inventoryForm, name: e.target.value})} placeholder="Item Name" required className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none" />
                        <input value={inventoryForm.category} onChange={e => setInventoryForm({...inventoryForm, category: e.target.value})} placeholder="Category (e.g. Baju, Makanan)" required className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none" />
                        <select value={inventoryForm.supplierId} onChange={e => setInventoryForm({...inventoryForm, supplierId: e.target.value})} className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none bg-white">
                            <option value="">Select Supplier</option>
                            {suppliers.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                        
                        {/* Improved Money Inputs */}
                        <div className="relative">
                            <span className="absolute left-3 top-2.5 text-slate-500 text-sm font-semibold z-10">Rp</span>
                            <input 
                                value={inventoryForm.price} 
                                onChange={e => setInventoryForm({...inventoryForm, price: e.target.value})} 
                                type="number" 
                                placeholder="Harga Jual" 
                                required 
                                className="w-full pl-10 pr-2 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none transition" 
                            />
                        </div>
                        <div className="relative">
                            <span className="absolute left-3 top-2.5 text-slate-500 text-sm font-semibold z-10">Rp</span>
                            <input 
                                value={inventoryForm.cost} 
                                onChange={e => setInventoryForm({...inventoryForm, cost: e.target.value})} 
                                type="number" 
                                placeholder="HPP (Modal)" 
                                required 
                                className="w-full pl-10 pr-2 py-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none transition" 
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <input value={inventoryForm.stock} onChange={e => setInventoryForm({...inventoryForm, stock: e.target.value})} type="number" placeholder="Stock" required className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none" />
                            <input value={inventoryForm.unit} onChange={e => setInventoryForm({...inventoryForm, unit: e.target.value})} placeholder="Unit" required className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none" />
                        </div>
                        <input value={inventoryForm.minStock} onChange={e => setInventoryForm({...inventoryForm, minStock: e.target.value})} type="number" placeholder="Min Alert" required className="p-2 border border-slate-300 rounded focus:ring-2 focus:ring-indigo-500 outline-none" />
                    </div>

                    <div className="col-span-full flex gap-2 justify-end mt-2">
                        <button type="submit" disabled={isSubmitting} className="bg-green-600 text-white px-6 py-2 rounded disabled:opacity-50">
                            {isSubmitting ? 'Saving...' : 'Save Item'}
                        </button>
                        <button type="button" onClick={() => setShowAddInventory(false)} className="bg-slate-300 px-6 py-2 rounded">Cancel</button>
                    </div>
                </form>
             </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider text-xs">
              <tr>
                <th className="p-4 w-16">Img</th>
                <th className="p-4">Item Name</th>
                <th className="p-4">Kategori</th>
                <th className="p-4">Supplier</th>
                <th className="p-4 text-right">HPP (Modal)</th>
                <th className="p-4 text-right">Harga Jual</th>
                <th className="p-4 text-center">Stok</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.map(item => {
                const isLowStock = item.stock <= item.minStock;
                const margin = item.price > 0 ? ((item.price - item.cost) / item.price * 100).toFixed(0) : 0;

                return (
                    <tr key={item.id} className="hover:bg-slate-50 transition">
                    <td className="p-4">
                        <div className="w-10 h-10 rounded-lg bg-slate-200 overflow-hidden flex items-center justify-center relative group">
                            {item.imageUrl ? (
                                <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                                <i className="fa-solid fa-image text-slate-400"></i>
                            )}
                            {item.videoUrl && (
                                <a href={item.videoUrl} target="_blank" rel="noopener noreferrer" className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                                    <i className="fa-solid fa-play text-white"></i>
                                </a>
                            )}
                        </div>
                    </td>
                    <td className="p-4">
                        <p className="font-bold text-slate-800">{item.name}</p>
                        {isLowStock && (
                            <span className="text-[10px] bg-red-100 text-red-600 px-1.5 py-0.5 rounded font-bold uppercase mt-1 inline-block">
                                Stok Menipis
                            </span>
                        )}
                        {item.videoUrl && (
                             <a href={item.videoUrl} target="_blank" rel="noopener noreferrer" className="block mt-1 text-[10px] text-indigo-600 font-medium">
                                 <i className="fa-solid fa-film mr-1"></i> Watch Video
                             </a>
                        )}
                    </td>
                    <td className="p-4 text-slate-600">
                        <span className="bg-slate-200 text-slate-600 px-2 py-1 rounded text-xs">{item.category}</span>
                    </td>
                    <td className="p-4 text-indigo-600 font-medium">{getSupplierName(item.supplierId)}</td>
                    <td className="p-4 text-right font-mono text-slate-600">{formatIDR(item.cost)}</td>
                    <td className="p-4 text-right font-mono text-slate-800">
                        {item.price > 0 ? (
                            <div>
                                {formatIDR(item.price)}
                                <div className="text-[10px] text-green-600 font-bold">Margin {margin}%</div>
                            </div>
                        ) : (
                            <span className="text-slate-400 italic">Bahan Baku</span>
                        )}
                    </td>
                    <td className="p-4 text-center">
                        <div className={`font-bold text-lg ${isLowStock ? 'text-red-500' : 'text-slate-700'}`}>
                            {item.stock} <span className="text-xs font-normal text-slate-500">{item.unit}</span>
                        </div>
                    </td>
                    <td className="p-4 text-center flex gap-2 justify-center">
                        {item.supplierId && (
                            <button 
                                onClick={() => handleRestock(item)}
                                title="Order ke Supplier (WA Web)"
                                className="bg-green-50 text-green-600 hover:bg-green-100 w-8 h-8 rounded-full transition flex items-center justify-center"
                            >
                                <i className="fa-brands fa-whatsapp"></i>
                            </button>
                        )}
                        <button onClick={() => deleteInventory(item.id)} className="text-red-300 hover:text-red-500">
                             <i className="fa-solid fa-trash"></i>
                        </button>
                    </td>
                    </tr>
                );
              })}
            </tbody>
          </table>
          {inventory.length === 0 && !showAddInventory && !error && (
              <div className="p-8 text-center text-slate-400">Inventory is empty. Add items above.</div>
          )}
        </div>
      </div>
    );
  }

  // --- VIEW: POS ---
  const saleableItems = inventory.filter(i => i.price > 0);

  return (
    <div className="flex h-full gap-6">
      {/* Product Grid */}
      <div className="flex-[2] bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex gap-4">
           <div className="relative flex-1">
                <i className="fa-solid fa-search absolute left-3 top-3 text-slate-400"></i>
                <input type="text" placeholder="Cari menu..." className="w-full pl-10 pr-4 py-2 border border-slate-300 rounded-lg outline-none focus:ring-2 focus:ring-indigo-500" />
           </div>
           <select className="px-4 py-2 border border-slate-300 rounded-lg outline-none bg-white text-slate-600">
                <option>All Category</option>
                <option>Makanan</option>
                <option>Minuman</option>
           </select>
        </div>

        <ErrorBanner />
        
        <div className="flex-1 p-4 grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 overflow-y-auto content-start">
          {saleableItems.map(item => (
             <div 
                key={item.id} 
                onClick={() => addToCart(item)}
                className="bg-slate-50 border border-slate-200 rounded-xl cursor-pointer hover:border-indigo-500 hover:shadow-md transition group flex flex-col overflow-hidden h-48"
             >
                <div className="h-28 bg-slate-200 flex items-center justify-center relative overflow-hidden">
                    {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition duration-300" />
                    ) : (
                        <i className="fa-solid fa-utensils text-3xl text-slate-300 group-hover:text-indigo-500 transition"></i>
                    )}
                    {item.stock <= item.minStock && (
                        <div className="absolute top-2 right-2 bg-red-500 text-white text-[10px] px-2 py-0.5 rounded font-bold uppercase shadow-sm">Habis</div>
                    )}
                </div>
                <div className="p-3 flex-1 flex flex-col justify-between">
                    <h4 className="font-bold text-slate-700 text-sm truncate leading-tight mb-1">{item.name}</h4>
                    <p className="text-indigo-600 font-bold text-sm">{formatIDR(item.price)}</p>
                </div>
             </div>
          ))}
          {saleableItems.length === 0 && !error && (
              <div className="col-span-full text-center py-10 text-slate-400">
                  <p>Tidak ada item menu yang dijual. <br/>Silakan set Harga Jual {'>'} 0 di Inventory.</p>
              </div>
          )}
        </div>
      </div>

      {/* Cart / Checkout */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden flex flex-col h-full">
         <div className="p-4 border-b border-slate-100 bg-slate-50 flex justify-between items-center">
            <h3 className="font-bold text-slate-800">Pesanan Aktif</h3>
            <span className="bg-indigo-100 text-indigo-700 text-xs px-2 py-1 rounded font-bold">#ORD-NEW</span>
         </div>
         
         <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-slate-400">
                    <i className="fa-solid fa-cash-register text-4xl mb-3 opacity-30"></i>
                    <p>Keranjang kosong</p>
                </div>
            ) : (
                cart.map((c, idx) => (
                    <div key={idx} className="flex justify-between items-center bg-slate-50 p-3 rounded-lg border border-slate-100">
                        <div className="flex-1">
                            <p className="font-bold text-slate-800 text-sm">{c.item.name}</p>
                            <div className="flex items-center gap-2 mt-1">
                                <span className="text-xs text-slate-500">{c.qty} x {formatIDR(c.item.price)}</span>
                            </div>
                        </div>
                        <div className="flex items-center gap-3">
                             <span className="font-mono font-bold text-sm text-slate-700">{formatIDR(c.item.price * c.qty)}</span>
                             <button onClick={() => removeFromCart(c.item.id)} className="text-red-400 hover:text-red-600">
                                <i className="fa-solid fa-trash text-xs"></i>
                             </button>
                        </div>
                    </div>
                ))
            )}
         </div>

         <div className="p-5 bg-slate-50 border-t border-slate-200 shadow-[0_-5px_15px_rgba(0,0,0,0.02)]">
            <div className="space-y-2 mb-4">
                <div className="flex justify-between text-sm text-slate-600">
                    <span>Subtotal</span>
                    <span>{formatIDR(cartTotal)}</span>
                </div>
                <div className="flex justify-between text-sm text-slate-600">
                    <span>Pajak (10%)</span>
                    <span>{formatIDR(cartTotal * 0.1)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-slate-800 pt-2 border-t border-slate-200">
                    <span>Total Bayar</span>
                    <span>{formatIDR(cartTotal * 1.1)}</span>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
                <button className="bg-white border border-slate-300 text-slate-700 font-bold py-3 rounded-lg hover:bg-slate-50 transition text-sm">
                    Simpan (Hold)
                </button>
                <button 
                    onClick={handleCheckout}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-3 rounded-lg shadow-lg hover:shadow-xl transition text-sm"
                >
                    Bayar (Charge)
                </button>
            </div>
         </div>
      </div>
    </div>
  );
};

export default OfflineTools;