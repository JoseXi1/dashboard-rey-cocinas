import { useState, useMemo, useEffect } from 'react';
import { 
  Wrench, DollarSign, Clock, Plus, Phone, User, CheckCircle, 
  AlertCircle, X, Search, Flame, Zap, MessageSquare, 
  Loader2, Copy, Trash2, Download, Send
} from 'lucide-react';

const initialOrders = [
  { id: 'ORD-001', client: 'María López', phone: '0414-1234567', address: 'Urb. El Centro, Calle 4', type: 'gas', appliance: 'Cocina de 4 hornillas Mabe', issue: 'Fuga de gas en hornilla principal', status: 'pending', cost: 0, date: '2026-04-16' },
];

export default function App() {
  const [orders, setOrders] = useState(() => {
    const savedOrders = localStorage.getItem('reyCocinasData');
    return savedOrders ? JSON.parse(savedOrders) : initialOrders;
  });

  useEffect(() => {
    localStorage.setItem('reyCocinasData', JSON.stringify(orders));
  }, [orders]);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [formData, setFormData] = useState({
    client: '', phone: '', address: '', type: 'gas', appliance: '', issue: '', cost: 0
  });

  const [waModalOrder, setWaModalOrder] = useState(null);
  const [aiMessage, setAiMessage] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);

const generateWhatsAppMessage = async (order) => {
    setWaModalOrder(order);
    setIsAiLoading(true);
    setAiMessage('');
    
    // 1. PEGA TU CLAVE AQUÍ (Asegúrate de que no haya espacios en blanco al inicio o al final)
    const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
    
    // 2. URL blindada
    const url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=" + apiKey.trim();
    
    const statusText = order.status === 'pending' ? 'por ser revisado por nuestro técnico' : 
                       order.status === 'parts' ? 'en espera de un repuesto para continuar' : 'reparado y listo para entregar';
    
    const prompt = `Redacta un mensaje de WhatsApp directo, amable y profesional para el cliente "${order.client}". 
    Somos "Taller El Rey de las Cocinas". 
    Informa el estado de su equipo (${order.appliance}): ${statusText}.
    Falla original: "${order.issue}".
    Costo del servicio: $${order.cost}.
    Usa emojis apropiados (👨‍🔧, ✅). Hazlo conciso, sin saludos excesivamente largos. Listo para copiar y enviar.`;

    const payload = {
      contents: [{ parts: [{ text: prompt }] }],
      systemInstruction: { parts: [{ text: "Eres un asistente de atención al cliente de un taller. Responde solo con el mensaje exacto a enviar, sin comillas ni texto adicional." }] }
    };

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      
      if (!response.ok) {
        // Si falla, capturamos la respuesta real de Google para ver el problema exacto
        const errorDetails = await response.json();
        console.error("Detalle del servidor de Google:", errorDetails);
        throw new Error('API Rechazó la petición');
      }
      
      const data = await response.json();
      setAiMessage(data.candidates?.[0]?.content?.parts?.[0]?.text || "Error al leer el mensaje de la IA.");
      
    } catch (error) {
      setAiMessage("❌ Hubo un error de conexión con la IA. Revisa la consola (F12) para ver el motivo exacto.");
    } finally {
      setIsAiLoading(false);
    }
  };

  const sendToWhatsApp = (phone, text) => {
    let finalPhone = phone.replace(/\D/g, '');
    if (finalPhone.startsWith('0')) finalPhone = '58' + finalPhone.substring(1);
    window.open(`https://wa.me/${finalPhone}?text=${encodeURIComponent(text)}`, '_blank');
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    alert("Copiado al portapapeles");
  };

  const exportData = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(orders));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `rey_cocinas_backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchorNode); 
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
  };

  const metrics = useMemo(() => {
    const pending = orders.filter(o => o.status === 'pending').length;
    const waitingParts = orders.filter(o => o.status === 'parts').length;
    const completed = orders.filter(o => o.status === 'completed').length;
    const totalRevenue = orders.filter(o => o.status === 'completed').reduce((sum, order) => sum + Number(order.cost), 0);
    return { pending, waitingParts, completed, totalRevenue };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const matchesSearch = order.client.toLowerCase().includes(searchTerm.toLowerCase()) || order.id.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [orders, searchTerm, statusFilter]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const uniqueId = `ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const newOrder = { ...formData, id: uniqueId, status: 'pending', date: new Date().toISOString().split('T')[0] };
    setOrders([newOrder, ...orders]);
    setIsModalOpen(false);
    setFormData({ client: '', phone: '', address: '', type: 'gas', appliance: '', issue: '', cost: 0 });
  };

  const updateOrderStatus = (id, newStatus) => {
    setOrders(orders.map(order => order.id === id ? { ...order, status: newStatus } : order));
  };

  const deleteOrder = (id) => {
    if (window.confirm("¿Eliminar esta orden permanentemente?")) {
      setOrders(orders.filter(order => order.id !== id));
    }
  };

  const StatusBadge = ({ status }) => {
    const styles = { pending: 'bg-yellow-100 text-yellow-800', parts: 'bg-orange-100 text-orange-800', completed: 'bg-green-100 text-green-800' };
    const labels = { pending: 'Por Revisar', parts: 'Repuesto', completed: 'Listo' };
    return <span className={`px-2.5 py-1 rounded-md text-[10px] sm:text-xs font-black uppercase tracking-wider ${styles[status]}`}>{labels[status]}</span>;
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans pb-20 sm:pb-12">
      {/* Header optimizado para móvil */}
      <header className="bg-slate-900 text-white p-3 sm:p-4 shadow-md sticky top-0 z-30">
        <div className="max-w-3xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="bg-orange-500 p-1.5 sm:p-2 rounded-lg text-slate-900 hidden sm:block">
              <Wrench size={20} strokeWidth={2.5} />
            </div>
            <div>
              <h1 className="text-base sm:text-xl font-black uppercase tracking-wide leading-tight">El Rey de las Cocinas</h1>
              <p className="text-[10px] sm:text-xs text-orange-400 font-bold uppercase">Control Móvil</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={exportData} className="bg-slate-800 text-white p-2 sm:px-3 rounded-lg border border-slate-700 active:scale-95 transition-transform">
              <Download size={18} />
            </button>
            <button onClick={() => setIsModalOpen(true)} className="bg-orange-500 text-slate-900 font-bold p-2 sm:px-4 rounded-lg flex items-center gap-1 shadow-md active:scale-95 transition-transform">
              <Plus size={18} /> <span className="hidden sm:inline">Nueva Orden</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto p-3 sm:p-6">
        {/* Métricas Móviles */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
            <p className="text-[10px] font-bold text-slate-500 uppercase">Por Revisar</p>
            <h3 className="text-2xl font-black text-slate-800">{metrics.pending}</h3>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
            <p className="text-[10px] font-bold text-slate-500 uppercase">Repuestos</p>
            <h3 className="text-2xl font-black text-slate-800">{metrics.waitingParts}</h3>
          </div>
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3">
            <p className="text-[10px] font-bold text-slate-500 uppercase">Listos</p>
            <h3 className="text-2xl font-black text-slate-800">{metrics.completed}</h3>
          </div>
          <div className="bg-slate-900 rounded-xl shadow-sm border border-slate-800 p-3">
            <p className="text-[10px] font-bold text-slate-400 uppercase">Ingresos</p>
            <h3 className="text-2xl font-black text-green-400">${metrics.totalRevenue}</h3>
          </div>
        </div>

        {/* Buscador y Filtros */}
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 sm:p-4 mb-4 flex flex-col gap-3 sticky top-[60px] sm:top-[72px] z-20">
          <div className="relative w-full">
            <input type="text" placeholder="Buscar orden o cliente..." className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}/>
            <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          </div>
          <div className="flex overflow-x-auto gap-2 pb-1 hide-scrollbar">
            <button onClick={() => setStatusFilter('all')} className={`px-4 py-1.5 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${statusFilter === 'all' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>Todos</button>
            <button onClick={() => setStatusFilter('pending')} className={`px-4 py-1.5 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${statusFilter === 'pending' ? 'bg-yellow-500 text-slate-900' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>Por Revisar</button>
            <button onClick={() => setStatusFilter('parts')} className={`px-4 py-1.5 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${statusFilter === 'parts' ? 'bg-orange-500 text-white' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>Repuesto</button>
            <button onClick={() => setStatusFilter('completed')} className={`px-4 py-1.5 text-xs font-bold rounded-full whitespace-nowrap transition-colors ${statusFilter === 'completed' ? 'bg-green-500 text-white' : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>Listos</button>
          </div>
        </div>

        {/* Lista de Órdenes (DISEÑO DE TARJETAS MÓVILES - Reemplazo de la Tabla) */}
        <div className="flex flex-col gap-3 sm:gap-4">
          {filteredOrders.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-sm font-medium">No se encontraron órdenes.</div>
          ) : (
            filteredOrders.map(order => (
              <div key={order.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col gap-3">
                
                {/* Header de la Tarjeta */}
                <div className="flex justify-between items-start border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="font-black text-slate-800 text-base leading-tight mb-1">{order.client}</h3>
                    <div className="flex items-center gap-2 text-xs text-slate-500 font-mono">
                      <span>{order.id}</span>
                      <span>•</span>
                      <span>{order.date}</span>
                    </div>
                  </div>
                  <StatusBadge status={order.status} />
                </div>

                {/* Cuerpo de la Tarjeta (Detalles) */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center gap-2 text-sm text-slate-700 font-medium bg-slate-50 p-2 rounded-lg border border-slate-100">
                    <Phone size={16} className="text-slate-400 shrink-0"/> {order.phone}
                  </div>
                  
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-800 bg-slate-50 p-2 rounded-lg border border-slate-100">
                    {order.type === 'gas' ? <Flame size={16} className="text-orange-500 shrink-0"/> : <Zap size={16} className="text-blue-500 shrink-0"/>}
                    <span className="truncate">{order.appliance}</span>
                  </div>
                  
                  <div className="text-xs text-slate-600 mt-1 pl-1 border-l-2 border-orange-300">
                    <span className="font-bold text-slate-400 uppercase text-[10px] block mb-0.5">Falla reportada:</span>
                    {order.issue}
                  </div>
                </div>

                {/* Pie de la Tarjeta (Acciones táctiles) */}
                <div className="mt-2 pt-3 border-t border-slate-100 flex flex-col sm:flex-row gap-2">
                  <select 
                    className="w-full sm:flex-1 bg-slate-50 border border-slate-300 text-slate-700 text-sm font-bold rounded-lg p-2.5 focus:ring-2 focus:ring-orange-500 outline-none"
                    value={order.status}
                    onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                  >
                    <option value="pending">Por Revisar</option>
                    <option value="parts">Espera Repuesto</option>
                    <option value="completed">Listo / Completado</option>
                  </select>
                  
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button 
                      onClick={() => generateWhatsAppMessage(order)}
                      className="flex-1 sm:px-6 bg-[#25D366] hover:bg-[#20bd5a] text-white p-2.5 rounded-lg shadow-md flex items-center justify-center transition-transform active:scale-95"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
                        <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                      </svg>
                    </button>
                    <button 
                      onClick={() => deleteOrder(order.id)}
                      className="bg-red-50 text-red-500 hover:bg-red-100 px-4 rounded-lg border border-red-100 transition-colors active:scale-95"
                    >
                      <Trash2 size={20} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {/* Modal Redactor WhatsApp */}
      {waModalOrder && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex justify-center items-end sm:items-center p-0 sm:p-4 z-50">
          <div className="bg-white rounded-t-2xl sm:rounded-2xl shadow-2xl w-full max-w-md overflow-hidden flex flex-col animate-in slide-in-from-bottom-10 sm:zoom-in duration-200">
            <div className="bg-[#25D366] p-4 text-white flex justify-between items-center shrink-0">
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
                   <path d="M13.601 2.326A7.854 7.854 0 0 0 7.994 0C3.627 0 .068 3.558.064 7.926c0 1.399.366 2.76 1.057 3.965L0 16l4.204-1.102a7.933 7.933 0 0 0 3.79.965h.004c4.368 0 7.926-3.558 7.93-7.93A7.898 7.898 0 0 0 13.6 2.326zM7.994 14.521a6.573 6.573 0 0 1-3.356-.92l-.24-.144-2.494.654.666-2.433-.156-.251a6.56 6.56 0 0 1-1.007-3.505c0-3.626 2.957-6.584 6.591-6.584a6.56 6.56 0 0 1 4.66 1.931 6.557 6.557 0 0 1 1.928 4.66c-.004 3.639-2.961 6.592-6.592 6.592zm3.615-4.934c-.197-.099-1.17-.578-1.353-.646-.182-.065-.315-.099-.445.099-.133.197-.513.646-.627.775-.114.133-.232.148-.43.05-.197-.1-.836-.308-1.592-.985-.59-.525-.985-1.175-1.103-1.372-.114-.198-.011-.304.088-.403.087-.088.197-.232.296-.346.1-.114.133-.198.198-.33.065-.134.034-.248-.015-.347-.05-.099-.445-1.076-.612-1.47-.16-.389-.323-.335-.445-.34-.114-.007-.247-.007-.38-.007a.729.729 0 0 0-.529.247c-.182.198-.691.677-.691 1.654 0 .977.71 1.916.81 2.049.098.133 1.394 2.132 3.383 2.992.47.205.84.326 1.129.418.475.152.904.129 1.246.08.38-.058 1.171-.48 1.338-.943.164-.464.164-.86.114-.943-.049-.084-.182-.133-.38-.232z"/>
                </svg>
                <h2 className="text-sm font-bold">Mensaje para {waModalOrder.client}</h2>
              </div>
              <button onClick={() => setWaModalOrder(null)} className="text-white/70 hover:text-white bg-black/10 p-1.5 rounded-full"><X size={18} /></button>
            </div>

            <div className="p-5 flex-grow bg-slate-50">
              {isAiLoading ? (
                <div className="flex flex-col items-center justify-center py-8 text-[#25D366]">
                  <Loader2 size={32} className="animate-spin mb-3" />
                  <p className="text-xs font-bold animate-pulse text-slate-600">Generando mensaje profesional...</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <textarea 
                    className="w-full h-40 p-3 text-sm border border-slate-300 rounded-xl focus:ring-2 focus:ring-[#25D366] outline-none resize-none bg-white shadow-inner"
                    value={aiMessage}
                    onChange={(e) => setAiMessage(e.target.value)}
                  />
                  
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => copyToClipboard(aiMessage)} className="py-3 bg-slate-200 text-slate-700 font-bold rounded-xl flex justify-center items-center gap-2 text-xs active:scale-95 transition-transform">
                      <Copy size={16} /> Copiar
                    </button>
                    <button onClick={() => sendToWhatsApp(waModalOrder.phone, aiMessage)} className="py-3 bg-[#25D366] text-white font-bold rounded-xl flex justify-center items-center gap-2 text-xs shadow-md active:scale-95 transition-transform">
                      <Send size={16} /> Enviar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Nueva Orden */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm flex justify-center items-start pt-10 sm:items-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden mb-10">
            <div className="bg-slate-900 p-4 text-white flex justify-between items-center">
              <h2 className="text-lg font-bold flex items-center gap-2"><Plus size={20} className="text-orange-500" /> Nueva Orden</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white"><X size={24} /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div><label className="block text-xs font-bold text-slate-700 mb-1">Cliente</label><input required type="text" name="client" value={formData.client} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" /></div>
                <div><label className="block text-xs font-bold text-slate-700 mb-1">Teléfono</label><input required type="tel" name="phone" value={formData.phone} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" placeholder="0414..." /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Dirección</label><input required type="text" name="address" value={formData.address} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tipo</label>
                  <select name="type" value={formData.type} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"><option value="gas">A Gas</option><option value="electric">Eléctrico</option></select>
                </div>
                <div><label className="block text-xs font-bold text-slate-700 mb-1">Equipo</label><input required type="text" name="appliance" value={formData.appliance} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" /></div>
              </div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Falla Reportada</label><textarea required name="issue" value={formData.issue} onChange={handleInputChange} rows="2" className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none"></textarea></div>
              <div><label className="block text-xs font-bold text-slate-700 mb-1">Costo ($)</label><input type="number" name="cost" value={formData.cost} onChange={handleInputChange} className="w-full p-2.5 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-orange-500 outline-none" min="0" /></div>
              <div className="pt-2 flex justify-end gap-2">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-3 text-sm font-bold text-slate-600 bg-slate-100 rounded-xl">Cancelar</button>
                <button type="submit" className="px-6 py-3 text-sm bg-orange-500 text-slate-900 font-bold rounded-xl shadow-md">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}