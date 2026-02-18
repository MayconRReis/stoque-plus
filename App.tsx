
import React, { useState, useEffect, useMemo } from 'react';
import { SheetRow, StockStatus, InspectionData, DashboardStats, WarehouseSlot, SlotContent, HistoryEntry, HistoryType } from './types';
import { InspectionModal } from './components/InspectionModal';
import { InventoryDetailModal } from './components/InventoryDetailModal';
import { FinishedProductModal } from './components/FinishedProductModal';
import { InventoryBulkConfirmModal } from './components/InventoryBulkConfirmModal';

const generateSlots = (): WarehouseSlot[] => {
  const slots: WarehouseSlot[] = [];
  for (let l = 1; l <= 3; l++) {
    for (let p = 1; p <= 20; p++) slots.push({ id: `A.${l}.${p}`, rack: 'A', level: l, position: p, status: SlotContent.EMPTY });
  }
  for (let l = 1; l <= 3; l++) {
    for (let p = 1; p <= 16; p++) slots.push({ id: `B.${l}.${p}`, rack: 'B', level: l, position: p, status: SlotContent.EMPTY });
  }
  for (let l = 1; l <= 3; l++) {
    for (let p = 1; p <= 16; p++) slots.push({ id: `C.${l}.${p}`, rack: 'C', level: l, position: p, status: SlotContent.EMPTY });
  }
  for (let l = 1; l <= 3; l++) {
    for (let p = 1; p <= 14; p++) slots.push({ id: `D.${l}.${p}`, rack: 'D', level: l, position: p, status: SlotContent.EMPTY });
  }
  return slots;
};

const Logo: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'md' }) => {
  const isSm = size === 'sm';
  return (
    <div className="flex items-center gap-3">
      <svg 
        width={isSm ? "32" : "44"} 
        height={isSm ? "32" : "44"} 
        viewBox="0 0 40 40" 
        fill="none" 
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <rect x="4" y="24" width="32" height="8" rx="3" fill="#3B82F6"/>
        <rect x="4" y="12" width="18" height="8" rx="3" fill="#3B82F6"/>
        <path d="M28 10V20M23 15H33" stroke="#3B82F6" strokeWidth="4" strokeLinecap="round"/>
      </svg>
      <div>
        <h1 className={`${isSm ? 'text-xl' : 'text-3xl'} font-black tracking-tighter text-white flex items-center`}>
          Stoque<span className="text-blue-500">+</span>
        </h1>
        {!isSm && <p className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.3em] -mt-1">Ybera Paris</p>}
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [data, setData] = useState<SheetRow[]>([]);
  const [slots, setSlots] = useState<WarehouseSlot[]>(generateSlots());
  const [activeTab, setActiveTab] = useState<'dashboard' | 'inventory' | 'inspection' | 'map' | 'history' | 'finished'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [selectedRow, setSelectedRow] = useState<SheetRow | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isFinishedModalOpen, setIsFinishedModalOpen] = useState(false);
  const [palletStep, setPalletStep] = useState(1);
  const [currentInspections, setCurrentInspections] = useState<InspectionData[]>([]);
  
  // Selection and Search State
  const [inventorySearch, setInventorySearch] = useState('');
  const [selectedPallets, setSelectedPallets] = useState<string[]>([]); // Format: "rowId::palletIdx"
  const [isBulkConfirmOpen, setIsBulkConfirmOpen] = useState(false);

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    const saved = localStorage.getItem('stoque_history');
    return saved ? JSON.parse(saved) : [];
  });

  const [deleteContext, setDeleteContext] = useState<{ type: 'row' | 'pallet', rowId: string, palletIdx?: number } | null>(null);
  const [matrixConfirmContext, setMatrixConfirmContext] = useState<{ rowId: string, palletIdx: number, slotId?: string } | null>(null);
  const [importConfirmationContext, setImportConfirmationContext] = useState<{ targetId: string, entries: SheetRow[] } | null>(null);
  const [notifications, setNotifications] = useState<{ id: string, message: string, type?: 'info' | 'error' }[]>([]);
  
  const [detailContext, setDetailContext] = useState<{ row: SheetRow, inspection: InspectionData, idx: number } | null>(null);
  const [searchLoadingId, setSearchLoadingId] = useState('');
  const [isSearching, setIsSearching] = useState(false);

  const [processedIds, setProcessedIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('stoque_processed_ids');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('stoque_processed_ids', JSON.stringify(processedIds));
    localStorage.setItem('stoque_history', JSON.stringify(history));
  }, [processedIds, history]);

  const stats = useMemo((): DashboardStats => {
    const occupied = slots.filter(s => s.status !== SlotContent.EMPTY).length;
    const total = slots.length;
    return {
      freeSlots: total - occupied,
      pendingEntries: data.filter(i => i.status === StockStatus.PENDING).length,
      occupancyRate: Math.round((occupied / total) * 100),
      dailyMovements: history.length,
      totalSlots: total,
      occupiedSlots: occupied
    };
  }, [data, slots, history]);

  const showNotification = (message: string, type: 'info' | 'error' = 'info') => {
    const id = Math.random().toString(36).substr(2, 9);
    setNotifications(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 4000);
  };

  const addToHistory = (type: HistoryType, row: SheetRow, inspection: InspectionData, palletNum: number) => {
    let details = '';
    if (inspection.contentType === SlotContent.BOTTLES) details = `${inspection.bottles} frascos`;
    else if (inspection.contentType === SlotContent.SUPPLIES) details = `${inspection.caps} tampas / ${inspection.boxes} caixas`;
    else if (inspection.contentType === SlotContent.FINISHED_PRODUCT) details = `${inspection.bottles} unidades`;

    const newEntry: HistoryEntry = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      timestamp: new Date().toLocaleString('pt-BR'),
      loadingId: row.loadingId,
      description: row.description,
      op: row.originOP,
      lot: row.lot,
      palletNumber: palletNum,
      totalPallets: row.pallets,
      slot: inspection.assignedSlot || 'N/A',
      details
    };

    setHistory(prev => [newEntry, ...prev]);
  };

  // --- FUNÇÃO DE BUSCA NA PLANILHA (VERSÃO JSON) ---
  const searchByLoadingId = async (targetId: string) => {
    // 1. Se o campo de busca estiver vazio, não faz nada
    if (!targetId.trim()) return;
    
    // 2. Ativa o ícone de "carregando"
    setIsSearching(true);

    try {
      // 3. Link do seu Google Apps Script (o mesmo que você já estava usando)
      const url = "https://script.google.com/macros/s/AKfycbz4ymyUF9w8JrK2CciIay2C3jqeYYgwq7ldO5Ccn6Y-YrxacgoUICmtr_6CARZ9UzVY/exec";
      
      const response = await fetch(url);
      
      if (!response.ok) throw new Error("Erro ao conectar com a planilha");

      // 4. Recebe os dados como uma "tabela" (array de arrays)
      const rows: any[][] = await response.json(); 
      
      const newEntries: SheetRow[] = [];

      // 5. O loop percorre a tabela linha por linha
      // Começamos do 1 porque a linha 0 são os nomes das colunas
      for (let i = 1; i < rows.length; i++) {
        const row = rows[i];
        
        /* Mapeamento das colunas conforme seu JSON:
           row[0] = ID_CARREGAMENTO ("0001")
           row[2] = OP ("430-107")
           row[3] = EXPEDIÇÃO (Nome do Produto)
           row[4] = LOTE
           row[5] = PALLETS (Quantidade)
        */
        
        const rowId = String(row[0] || '').trim();
        const rowOp = String(row[2] || '').trim();
        const rowLot = String(row[4] || '').trim();

        // Só adiciona se o ID for o que você digitou e a OP começar com o número 4
        if (rowId === targetId && rowOp.startsWith('4')) {
          const uniqueId = `${rowId}-${rowOp}-${rowLot}`;
          
          // Verifica se essa linha já não foi adicionada antes no seu app
          if (!data.some(d => d.id === uniqueId)) {
            newEntries.push({
              id: uniqueId,
              loadingId: rowId,
              date: String(row[1] || ''), // Data do E-mail
              originOP: rowOp,
              description: String(row[3] || ''), // Descrição do produto
              lot: rowLot,
              pallets: parseInt(String(row[5] || '0')) || 0,
              status: StockStatus.PENDING // Começa como Pendente
            });
          }
        }
      }

      // 6. Se não encontrou nada com aquele ID
      if (newEntries.length === 0) {
        showNotification(`ID "${targetId}" não encontrado ou sem OPs iniciando em '4'.`, 'error');
        setIsSearching(false);
        return;
      }

      // 7. Lógica para evitar duplicar carregamentos inteiros
      if (processedIds.includes(targetId)) {
        setImportConfirmationContext({ targetId, entries: newEntries });
      } else {
        // Adiciona os novos dados à lista que já aparece na tela
        setData(prev => [...prev, ...newEntries]);
        // Marca esse ID como processado
        setProcessedIds(prev => [...prev, targetId]);
        // Limpa o campo de busca
        setSearchLoadingId('');
        showNotification(`ID ${targetId} importado com sucesso!`);
      }

    } catch (e) {
      console.error("Erro:", e);
      showNotification("Não consegui buscar os dados. Verifique a internet ou o link da planilha.", "error");
    } finally {
      // 8. Desativa o ícone de "carregando"
      setIsSearching(false);
    }
  };
  const confirmImportAgain = () => {
    if (!importConfirmationContext) return;
    const { entries, targetId } = importConfirmationContext;
    setData(prev => [...prev, ...entries]);
    // In theory already in processedIds, but let's ensure it stays there
    if (!processedIds.includes(targetId)) {
      setProcessedIds(prev => [...prev, targetId]);
    }
    setImportConfirmationContext(null);
    setSearchLoadingId('');
    showNotification(`ID ${targetId} reimportado.`);
  };

  const handleInspect = (row: SheetRow) => {
    setSelectedRow(row);
    setPalletStep(1);
    setCurrentInspections([]);
    setIsModalOpen(true);
  };

  const confirmDelete = () => {
    if (!deleteContext) return;
    if (deleteContext.type === 'row') {
      setData(prev => prev.filter(item => item.id !== deleteContext.rowId));
    } else if (deleteContext.type === 'pallet' && deleteContext.palletIdx !== undefined) {
      const row = data.find(r => r.id === deleteContext.rowId);
      if (row && row.inspections) {
        const inspection = row.inspections[deleteContext.palletIdx];
        addToHistory(HistoryType.REMOVAL, row, inspection, deleteContext.palletIdx + 1);
        if (inspection.assignedSlot) {
          setSlots(prev => prev.map(s => s.id === inspection.assignedSlot ? { ...s, status: SlotContent.EMPTY, occupiedBy: undefined } : s));
        }
        setData(prev => prev.map(r => {
          if (r.id === deleteContext.rowId) {
            const newInsps = r.inspections?.filter((_, i) => i !== deleteContext.palletIdx);
            return { ...r, inspections: newInsps, status: (newInsps?.length === 0) ? StockStatus.PENDING : r.status };
          }
          return r;
        }));
      }
    }
    setDeleteContext(null);
  };

  const confirmMatrixSend = () => {
    if (!matrixConfirmContext) return;
    const { rowId, palletIdx, slotId } = matrixConfirmContext;
    const row = data.find(r => r.id === rowId);
    if (!row || !row.inspections) return;

    const inspection = row.inspections[palletIdx];
    addToHistory(HistoryType.EXIT, row, inspection, palletIdx + 1);
    
    if (slotId) {
      setSlots(prev => prev.map(s => s.id === slotId ? { ...s, status: SlotContent.EMPTY, occupiedBy: undefined } : s));
    }
    
    setData(prev => prev.map(r => {
      if (r.id === rowId) {
         const newInsps = r.inspections?.filter((_, i) => i !== palletIdx);
         return { ...r, inspections: newInsps, status: (newInsps?.length === 0) ? StockStatus.PENDING : r.status };
      }
      return r;
    }));

    showNotification(`A OP ${row.originOP} foi enviada para matriz com sucesso`);
    setMatrixConfirmContext(null);
  };

  const handleBulkSend = () => {
    selectedPallets.forEach(key => {
      const [rowId, palletIdxStr] = key.split('::');
      const palletIdx = parseInt(palletIdxStr);
      const row = data.find(r => r.id === rowId);
      if (row && row.inspections) {
        const inspection = row.inspections[palletIdx];
        addToHistory(HistoryType.EXIT, row, inspection, palletIdx + 1);
        if (inspection.assignedSlot) {
           setSlots(prev => prev.map(s => s.id === inspection.assignedSlot ? { ...s, status: SlotContent.EMPTY, occupiedBy: undefined } : s));
        }
      }
    });

    setData(prev => prev.map(row => {
      const rowSelectedIndices = selectedPallets
        .filter(key => key.startsWith(`${row.id}::`))
        .map(key => parseInt(key.split('::')[1]));
      
      if (rowSelectedIndices.length === 0) return row;

      const newInsps = row.inspections?.filter((_, i) => !rowSelectedIndices.includes(i));
      return { 
        ...row, 
        inspections: newInsps, 
        status: (newInsps?.length === 0) ? StockStatus.PENDING : row.status 
      };
    }));

    showNotification(`${selectedPallets.length} pallets enviados para matriz`);
    setSelectedPallets([]);
    setIsBulkConfirmOpen(false);
  };

  const handleSaveInspection = (inspection: InspectionData) => {
    if (selectedRow) {
      const updatedInspections = [...currentInspections, inspection];
      addToHistory(HistoryType.ENTRY, selectedRow, inspection, palletStep);
      if (inspection.assignedSlot) {
        setSlots(prev => prev.map(s => 
          s.id === inspection.assignedSlot ? { ...s, status: inspection.contentType, occupiedBy: `${selectedRow.originOP} (P${palletStep})` } : s
        ));
      }
      if (palletStep < selectedRow.pallets) {
        setCurrentInspections(updatedInspections);
        setPalletStep(prev => prev + 1);
      } else {
        setData(prev => prev.map(row => (row.id === selectedRow.id) ? { ...row, status: StockStatus.INSPECTED, inspections: updatedInspections } : row));
        setIsModalOpen(false);
        setSelectedRow(null);
        setPalletStep(1);
        setCurrentInspections([]);
      }
    }
  };

  const handleSaveFinishedProduct = (fData: any) => {
    const newId = `FINISHED-${Date.now()}`;
    const newRow: SheetRow = {
      id: newId,
      loadingId: 'RETR-MATRIZ',
      originOP: fData.op,
      description: fData.description,
      lot: fData.lot,
      pallets: fData.pallets,
      date: new Date().toLocaleDateString('pt-BR'),
      status: StockStatus.INSPECTED,
      inspections: fData.inspections
    };
    setData(prev => [...prev, newRow]);
    fData.inspections.forEach((insp: InspectionData, i: number) => {
      addToHistory(HistoryType.ENTRY, newRow, insp, i + 1);
      if (insp.assignedSlot) {
        setSlots(prev => prev.map(s => s.id === insp.assignedSlot ? { ...s, status: SlotContent.FINISHED_PRODUCT, occupiedBy: `${fData.op} (ACABADO)` } : s));
      }
    });
    setIsFinishedModalOpen(false);
    setActiveTab('inventory');
  };

  const handleSendToMatrix = (rowId: string, palletIdx: number, slotId?: string) => {
    setMatrixConfirmContext({ rowId, palletIdx, slotId });
  };

  const togglePalletSelection = (rowId: string, idx: number) => {
    const key = `${rowId}::${idx}`;
    setSelectedPallets(prev => prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key]);
  };

  const pendingItems = data.filter(item => item.status === StockStatus.PENDING);
  const inspectedItems = data.filter(item => item.status === StockStatus.INSPECTED);

  const filteredInventory = useMemo(() => {
    const term = inventorySearch.toLowerCase().trim();
    const allPallets: { row: SheetRow, inspection: InspectionData, idx: number }[] = [];
    inspectedItems.forEach(item => {
      item.inspections?.forEach((insp, idx) => {
        if (!term || item.description.toLowerCase().includes(term) || item.originOP.includes(term) || item.lot.toLowerCase().includes(term)) {
          allPallets.push({ row: item, inspection: insp, idx });
        }
      });
    });
    return allPallets;
  }, [inspectedItems, inventorySearch]);

  const RackView = ({ rack }: { rack: 'A' | 'B' | 'C' | 'D' }) => {
    const rackSlots = slots.filter(s => s.rack === rack);
    const freeCount = rackSlots.filter(s => s.status === SlotContent.EMPTY).length;
    const totalCount = rackSlots.length;
    
    return (
      <div className="bg-slate-900 p-4 md:p-6 rounded-3xl border border-slate-800 shadow-xl overflow-hidden mb-8">
        <div className="flex flex-wrap justify-between items-center mb-6 gap-4">
          <div className="flex items-center gap-3">
             <div className={`w-2 h-6 rounded-full ${rack === 'D' ? 'bg-green-600' : 'bg-blue-600'}`}></div>
             <div className="flex flex-col">
                <h4 className="text-lg md:text-xl font-black text-white uppercase tracking-tighter flex items-center gap-2">
                  Porta Pallet {rack} 
                  {rack === 'D' && <span className="text-[8px] md:text-[10px] text-green-500 font-black px-2 py-0.5 rounded bg-green-500/10 border border-green-500/20 uppercase tracking-widest">(ACABADOS)</span>}
                </h4>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-0.5">Topografia Interna</p>
             </div>
          </div>
          
          <div className="bg-slate-950 px-4 py-2 rounded-2xl border border-slate-800 flex items-center gap-6">
            <div className="flex flex-col items-center">
              <span className="text-[7px] text-slate-600 font-black uppercase mb-0.5">Livres</span>
              <span className="text-sm font-black text-blue-500">{freeCount}</span>
            </div>
            <div className="w-px h-6 bg-slate-800"></div>
            <div className="flex flex-col items-center">
              <span className="text-[7px] text-slate-600 font-black uppercase mb-0.5">Total</span>
              <span className="text-sm font-black text-white">{totalCount}</span>
            </div>
          </div>
        </div>
        
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2 md:gap-2.5">
          {rackSlots.map(slot => (
            <div key={slot.id} className={`aspect-square rounded-xl border flex flex-col items-center justify-center p-1 transition-all group relative ${
              slot.status === SlotContent.EMPTY ? 'bg-slate-950/50 border-slate-800 hover:border-slate-700' : 
              slot.status === SlotContent.BOTTLES ? 'bg-blue-600/20 border-blue-600/50' : 
              slot.status === SlotContent.SUPPLIES ? 'bg-amber-600/20 border-amber-600/50' :
              'bg-green-600/20 border-green-600/50'
            }`}>
              <span className="text-[7px] md:text-[8px] font-black text-slate-600 mb-0.5">{slot.id}</span>
              <i className={`fa-solid ${
                slot.status === SlotContent.EMPTY ? 'fa-plus' :
                slot.status === SlotContent.BOTTLES ? 'fa-flask' : 
                slot.status === SlotContent.FINISHED_PRODUCT ? 'fa-dolly' :
                'fa-pallet'
              } ${slot.status === SlotContent.EMPTY ? 'text-[8px] md:text-[9px]' : 'text-[10px] md:text-[11px]'} ${
                slot.status === SlotContent.EMPTY ? 'text-slate-800' : 
                slot.status === SlotContent.BOTTLES ? 'text-blue-500' : 
                slot.status === SlotContent.SUPPLIES ? 'text-amber-500' :
                'text-green-500'
              }`}></i>
              {slot.occupiedBy && (
                <div className="absolute inset-0 opacity-0 group-hover:opacity-100 bg-slate-900/95 backdrop-blur-sm rounded-xl flex items-center justify-center z-10 transition-opacity border border-slate-700">
                  <span className="text-[6px] md:text-[7px] font-black text-white px-1 text-center leading-tight">{slot.occupiedBy}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const DonutChart = ({ percentage, color, label }: { percentage: number, color: string, label: string }) => {
    const radius = 36;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (percentage / 100) * circumference;

    return (
      <div className="flex flex-col items-center">
        <div className="relative w-24 h-24 md:w-32 md:h-32">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            <circle className="text-slate-800 stroke-current" strokeWidth="8" fill="transparent" r={radius} cx="50" cy="50" />
            <circle className={`${color} stroke-current transition-all duration-1000 ease-out`} strokeWidth="8" strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} strokeLinecap="round" fill="transparent" r={radius} cx="50" cy="50" />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-xl md:text-2xl font-black text-white">{percentage}%</span>
            <span className="text-[6px] md:text-[8px] font-black text-slate-500 uppercase">{label}</span>
          </div>
        </div>
      </div>
    );
  };

  const BarChart = ({ data }: { data: { label: string, value: number, color: string }[] }) => {
    const max = Math.max(...data.map(d => d.value), 1);
    return (
      <div className="space-y-4 w-full">
        {data.map((item, i) => (
          <div key={i} className="space-y-1.5">
            <div className="flex justify-between items-end">
              <span className="text-[8px] md:text-[10px] font-black text-slate-400 uppercase tracking-widest">{item.label}</span>
              <span className="text-[10px] md:text-xs font-black text-white">{item.value}</span>
            </div>
            <div className="h-2 md:h-3 bg-slate-950 rounded-full border border-slate-800 overflow-hidden">
              <div 
                className={`h-full ${item.color} transition-all duration-1000 ease-out rounded-full`} 
                style={{ width: `${(item.value / max) * 100}%` }}
              ></div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const NavItem = ({ tab, icon, label, badge }: { tab: typeof activeTab, icon: string, label: string, badge?: number }) => (
    <button 
      onClick={() => { setActiveTab(tab); setIsSidebarOpen(false); }} 
      className={`w-full flex items-center gap-3.5 px-5 py-4 rounded-2xl transition-all ${activeTab === tab ? (tab === 'finished' ? 'bg-green-600 shadow-green-900/20' : 'bg-blue-600 shadow-blue-900/20') : 'hover:bg-slate-800/60 text-slate-400'} text-white shadow-xl`}
    >
      <i className={`fa-solid ${icon} text-sm opacity-70`}></i>
      <span className="font-bold text-sm">{label}</span>
      {badge ? <span className="ml-auto text-[10px] font-black px-2.5 py-1 rounded-full bg-slate-950 text-blue-400">{badge}</span> : null}
    </button>
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col lg:flex-row font-sans selection:bg-blue-600/30 overflow-x-hidden">
      
      {/* Toast Notifications */}
      <div className="fixed top-4 right-4 md:top-6 md:right-6 z-[200] flex flex-col gap-3 pointer-events-none w-full max-w-[90%] md:max-w-sm">
        {notifications.map(n => (
          <div key={n.id} className={`bg-slate-900 border ${n.type === 'error' ? 'border-red-500/30' : 'border-green-500/30'} text-white px-4 md:px-6 py-3 md:py-4 rounded-2xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-right duration-300 pointer-events-auto`}>
            <div className={`w-8 h-8 md:w-10 md:h-10 ${n.type === 'error' ? 'bg-red-500/10 text-red-500 border-red-500/20' : 'bg-green-500/10 text-green-500 border-green-500/20'} rounded-xl flex items-center justify-center border shrink-0`}>
              <i className={`fa-solid ${n.type === 'error' ? 'fa-circle-exclamation' : 'fa-check'}`}></i>
            </div>
            <p className="text-xs md:text-sm font-black uppercase tracking-tight line-clamp-2">{n.message}</p>
          </div>
        ))}
      </div>

      {/* Sidebar Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden animate-in fade-in duration-300"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`fixed lg:sticky top-0 left-0 h-screen w-72 bg-slate-900/80 backdrop-blur-xl border-r border-slate-800 shadow-2xl z-50 transition-transform duration-300 ease-in-out ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'} flex-shrink-0 flex flex-col`}>
        <div className="p-8 border-b border-slate-800/60 flex justify-between items-center">
          <Logo />
          <button onClick={() => setIsSidebarOpen(false)} className="lg:hidden text-slate-500 hover:text-white transition-colors">
            <i className="fa-solid fa-xmark text-xl"></i>
          </button>
        </div>

        <nav className="p-5 py-8 space-y-2.5 flex-1 overflow-y-auto">
          <NavItem tab="dashboard" icon="fa-chart-line" label="Dashboard" />
          <NavItem tab="inspection" icon="fa-clipboard-check" label="Inspeção" badge={pendingItems.length} />
          <NavItem tab="finished" icon="fa-dolly" label="Produto Acabado" />
          <NavItem tab="inventory" icon="fa-boxes-stacked" label="Estoque Geral" />
          <NavItem tab="map" icon="fa-warehouse" label="Mapa de vagas" />
          <NavItem tab="history" icon="fa-clock-rotate-left" label="Histórico" />
        </nav>

        <div className="p-6 bg-slate-900/30 border-t border-slate-800/50">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center text-[10px] font-black text-blue-500">G0</div>
            <div>
              <p className="text-[10px] font-black text-white uppercase tracking-tighter">Status Operacional</p>
              <p className="text-[8px] text-slate-500 font-bold uppercase tracking-widest">Tempo Real</p>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex justify-between text-[8px] font-black text-slate-500 uppercase">
              <span>Carga Armazém</span>
              <span>{stats.occupancyRate}%</span>
            </div>
            <div className="h-1.5 bg-slate-950 rounded-full border border-slate-800 overflow-hidden">
               <div className="h-full bg-blue-600 rounded-full" style={{ width: `${stats.occupancyRate}%` }}></div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-h-screen lg:h-screen overflow-hidden">
        <header className="bg-slate-950/80 backdrop-blur-xl border-b border-slate-900/50 p-4 md:p-6 lg:px-10 flex justify-between items-center sticky top-0 z-30">
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="lg:hidden w-10 h-10 bg-slate-900 border border-slate-800 rounded-xl flex items-center justify-center text-slate-400 hover:text-white transition-all active:scale-95"
            >
              <i className="fa-solid fa-bars"></i>
            </button>
            <h2 className="text-xl md:text-2xl font-black text-white tracking-tighter uppercase italic line-clamp-1">
              {activeTab === 'dashboard' && 'Painel de Controle'}
              {activeTab === 'inspection' && 'Inspeção'}
              {activeTab === 'finished' && 'Produto Acabado'}
              {activeTab === 'inventory' && 'Inventário G0'}
              {activeTab === 'map' && 'Mapa de vagas'}
              {activeTab === 'history' && 'Histórico'}
            </h2>
          </div>
          
          <div className="flex items-center gap-2.5 shrink-0">
             <span className={`w-2.5 h-2.5 rounded-full ${isSearching ? 'bg-amber-500 animate-pulse' : 'bg-green-500'}`}></span>
             <span className="hidden sm:inline text-[11px] font-black text-slate-500 uppercase tracking-widest">{isSearching ? 'Sincronizando...' : 'Sistema Ativo'}</span>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 md:p-8 lg:p-14">
          {activeTab === 'dashboard' && (
            <div className="max-w-7xl mx-auto space-y-8 md:space-y-10 animate-in fade-in duration-700">
                {/* Stats Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 md:gap-6">
                    <div className="bg-slate-900/60 p-6 md:p-8 rounded-[32px] border border-slate-800 shadow-2xl hover:border-blue-500/50 transition-all">
                       <div className="flex justify-between items-center mb-4">
                         <div className="w-10 h-10 md:w-12 md:h-12 bg-blue-600/10 text-blue-500 rounded-2xl flex items-center justify-center border border-blue-500/20 shadow-lg shadow-blue-900/20"><i className="fa-solid fa-pallet"></i></div>
                         <span className="text-[7px] md:text-[8px] font-black text-slate-600 uppercase tracking-widest italic">Capacidade G0</span>
                       </div>
                       <p className="text-[10px] md:text-[11px] text-slate-500 font-black uppercase mb-1 tracking-widest">Pallets Alocados</p>
                       <p className="text-4xl md:text-6xl font-black text-white tracking-tighter">{stats.occupiedSlots}</p>
                       <div className="h-1 bg-slate-950 rounded-full mt-4 overflow-hidden"><div className="h-full bg-blue-600" style={{width: `${stats.occupancyRate}%`}}></div></div>
                    </div>
                    <div className="bg-slate-900/60 p-6 md:p-8 rounded-[32px] border border-slate-800 shadow-2xl hover:border-amber-500/50 transition-all">
                       <div className="flex justify-between items-center mb-4">
                         <div className="w-10 h-10 md:w-12 md:h-12 bg-amber-600/10 text-amber-500 rounded-2xl flex items-center justify-center border border-amber-500/20 shadow-lg shadow-amber-900/20"><i className="fa-solid fa-warehouse"></i></div>
                       </div>
                       <p className="text-[10px] md:text-[11px] text-slate-500 font-black uppercase mb-1 tracking-widest">Vagas Disponíveis</p>
                       <p className="text-4xl md:text-6xl font-black text-white tracking-tighter">{stats.freeSlots}</p>
                       <p className="text-[8px] md:text-[10px] text-slate-600 font-bold mt-2 uppercase italic tracking-widest">Total: {stats.totalSlots}</p>
                    </div>
                    <div className="bg-slate-900/60 p-6 md:p-8 rounded-[32px] border border-slate-800 shadow-2xl hover:border-indigo-500/50 transition-all">
                       <div className="flex justify-between items-center mb-4">
                         <div className="w-10 h-10 md:w-12 md:h-12 bg-indigo-600/10 text-indigo-500 rounded-2xl flex items-center justify-center border border-indigo-500/20 shadow-lg shadow-indigo-900/20"><i className="fa-solid fa-clipboard-list"></i></div>
                       </div>
                       <p className="text-[10px] md:text-[11px] text-slate-500 font-black uppercase mb-1 tracking-widest">Cargas Pendentes</p>
                       <p className="text-4xl md:text-6xl font-black text-white tracking-tighter">{stats.pendingEntries}</p>
                       <p className="text-[8px] md:text-[10px] text-slate-600 font-bold mt-2 uppercase italic tracking-widest">Aguardando Inspeção</p>
                    </div>
                    <div className="bg-slate-900/60 p-6 md:p-8 rounded-[32px] border border-slate-800 shadow-2xl hover:border-green-500/50 transition-all">
                       <div className="flex justify-between items-center mb-4">
                         <div className="w-10 h-10 md:w-12 md:h-12 bg-green-600/10 text-green-500 rounded-2xl flex items-center justify-center border border-green-500/20 shadow-lg shadow-green-900/20"><i className="fa-solid fa-clock-rotate-left"></i></div>
                       </div>
                       <p className="text-[10px] md:text-[11px] text-slate-500 font-black uppercase mb-1 tracking-widest">Movimentações</p>
                       <p className="text-4xl md:text-6xl font-black text-white tracking-tighter">{stats.dailyMovements}</p>
                       <p className="text-[8px] md:text-[10px] text-slate-600 font-bold mt-2 uppercase italic tracking-widest">Últimas 24 Horas</p>
                    </div>
                </div>

                {/* Charts Area */}
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 md:gap-8">
                  {/* Occupancy Chart */}
                  <div className="bg-slate-900 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-slate-800 shadow-3xl">
                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
                      <div>
                        <h4 className="text-lg md:text-xl font-black text-white uppercase italic tracking-tighter">Ocupação do Armazém</h4>
                        <p className="text-[8px] md:text-[10px] text-slate-600 font-black uppercase tracking-widest">Análise Geográfica de Vagas</p>
                      </div>
                      <div className="flex gap-4">
                        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-blue-600"></div><span className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Ocupado</span></div>
                        <div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-slate-800"></div><span className="text-[8px] md:text-[10px] font-black text-slate-500 uppercase tracking-widest">Livre</span></div>
                      </div>
                    </div>
                    <div className="flex flex-col sm:flex-row items-center gap-8 md:gap-12">
                       <DonutChart percentage={stats.occupancyRate} color="text-blue-600" label="Ocupação" />
                       <div className="flex-1 space-y-6 w-full">
                          <div className="grid grid-cols-2 gap-3 md:gap-4">
                             <div className="p-3 md:p-4 bg-slate-950/50 rounded-2xl md:rounded-3xl border border-slate-800/50 text-center">
                                <p className="text-[7px] md:text-[9px] font-black text-slate-600 uppercase mb-1">Total Vagas</p>
                                <p className="text-lg md:text-xl font-black text-white italic">{stats.totalSlots}</p>
                             </div>
                             <div className="p-3 md:p-4 bg-slate-950/50 rounded-2xl md:rounded-3xl border border-slate-800/50 text-center">
                                <p className="text-[7px] md:text-[9px] font-black text-slate-600 uppercase mb-1">Vagas Livres</p>
                                <p className="text-lg md:text-xl font-black text-blue-500 italic">{stats.freeSlots}</p>
                             </div>
                          </div>
                          <p className="text-[10px] md:text-[11px] text-slate-500 font-bold leading-relaxed italic text-center sm:text-left">
                            O armazém G0 opera com <span className="text-white font-black">{stats.occupancyRate}%</span> de utilização total.
                          </p>
                       </div>
                    </div>
                  </div>

                  {/* Pending Movements Chart */}
                  <div className="bg-slate-900 p-6 md:p-10 rounded-[32px] md:rounded-[48px] border border-slate-800 shadow-3xl">
                    <div className="flex justify-between items-center mb-8">
                      <div>
                        <h4 className="text-lg md:text-xl font-black text-white uppercase italic tracking-tighter">Logística de Pendências</h4>
                        <p className="text-[8px] md:text-[10px] text-slate-600 font-black uppercase tracking-widest">Status de Movimentação</p>
                      </div>
                      <i className="fa-solid fa-truck-moving text-slate-800 text-xl md:text-2xl"></i>
                    </div>
                    <div className="flex flex-col justify-center min-h-[132px]">
                      <BarChart data={[
                        { label: 'Pendentes de Inspeção', value: stats.pendingEntries, color: 'bg-indigo-600' },
                        { label: 'Armazenados (Estoque)', value: stats.occupiedSlots, color: 'bg-green-600' },
                        { label: 'Saídas Realizadas', value: history.filter(h => h.type === HistoryType.EXIT).length, color: 'bg-blue-600' }
                      ]} />
                    </div>
                  </div>
                </div>

                {/* Map Shortcut Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-[32px] md:rounded-[48px] p-6 md:p-8 flex flex-col sm:flex-row items-center justify-between overflow-hidden relative group cursor-pointer gap-6" onClick={() => setActiveTab('map')}>
                   <div className="absolute inset-0 bg-blue-600/5 opacity-0 group-hover:opacity-100 transition-all duration-700"></div>
                   <div className="flex flex-col sm:flex-row items-center gap-4 md:gap-8 relative z-10 text-center sm:text-left">
                     <div className="w-16 h-16 md:w-20 md:h-20 bg-slate-950 rounded-2xl md:rounded-3xl flex items-center justify-center border border-slate-800 shadow-2xl group-hover:border-blue-600/50 transition-all duration-500"><i className="fa-solid fa-warehouse text-2xl md:text-3xl text-blue-500"></i></div>
                     <div>
                        <h4 className="text-xl md:text-2xl font-black text-white uppercase italic tracking-tighter">Mapa de vagas G0</h4>
                        <p className="text-[10px] md:text-xs text-slate-500 font-black uppercase tracking-widest mt-1">Visualize a alocação física de cada pallet nos racks</p>
                     </div>
                   </div>
                   <div className="w-12 h-12 md:w-16 md:h-16 bg-blue-600 rounded-full flex items-center justify-center text-white shadow-2xl shadow-blue-900/40 transform group-hover:scale-110 transition-all duration-500 shrink-0"><i className="fa-solid fa-arrow-right"></i></div>
                </div>
            </div>
          )}

          {activeTab === 'inspection' && (
            <div className="max-w-5xl mx-auto space-y-8 md:space-y-10 animate-in fade-in duration-500">
                <div className="flex flex-col md:flex-row gap-4 items-center">
                    <div className="relative flex-1 group w-full">
                        <input 
                            type="text" 
                            value={searchLoadingId}
                            onChange={(e) => setSearchLoadingId(e.target.value)}
                            placeholder="Escaneie o ID do Carregamento..." 
                            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-6 py-4 text-white font-bold focus:border-blue-600 outline-none transition-all placeholder:text-slate-700"
                            onKeyDown={(e) => e.key === 'Enter' && searchByLoadingId(searchLoadingId)}
                        />
                        <i className="fa-solid fa-barcode absolute right-6 top-1/2 -translate-y-1/2 text-slate-700"></i>
                    </div>
                    <button onClick={() => searchByLoadingId(searchLoadingId)} disabled={isSearching || !searchLoadingId} className="w-full md:w-auto h-full px-8 py-4 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 rounded-2xl font-black text-xs uppercase tracking-widest text-white flex items-center justify-center gap-2 transition-all shadow-xl shadow-blue-900/10">
                        {isSearching ? <i className="fa-solid fa-circle-notch animate-spin"></i> : <i className="fa-solid fa-plus"></i>} Importar
                    </button>
                </div>
                
                <div className="space-y-4">
                    {pendingItems.length === 0 ? (
                        <div className="py-20 text-center border-2 border-dashed border-slate-900 rounded-[32px]">
                            <p className="text-slate-700 font-black uppercase text-xs tracking-[0.4em]">Sem cargas pendentes para inspeção</p>
                        </div>
                    ) : (
                        pendingItems.map((row) => (
                            <div key={row.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col md:flex-row items-start md:items-center gap-6 hover:border-slate-700 transition-colors">
                                <div className="min-w-[140px] w-full md:w-auto"><p className="text-[10px] font-black text-blue-500 uppercase mb-0.5">ID: {row.loadingId}</p><p className="text-[9px] text-slate-600 font-bold">{row.date}</p></div>
                                <div className="flex-1 w-full md:w-auto"><h4 className="text-sm font-black text-white uppercase line-clamp-2 md:line-clamp-1 leading-tight">{row.description}</h4></div>
                                <div className="flex flex-wrap gap-x-8 gap-y-4 w-full md:w-auto">
                                    <div className="flex flex-col"><span className="text-[8px] text-slate-600 uppercase mb-0.5">OP</span><span className="text-[11px] font-mono font-bold text-slate-300">{row.originOP}</span></div>
                                    <div className="flex flex-col"><span className="text-[8px] text-slate-600 uppercase mb-0.5">Lote</span><span className="text-[11px] font-mono font-bold text-slate-300">{row.lot}</span></div>
                                    <div className="flex flex-col"><span className="text-[8px] text-slate-600 uppercase mb-0.5">Qtd</span><span className="text-[11px] font-black text-amber-500 uppercase">{row.pallets} Pallets</span></div>
                                </div>
                                <div className="ml-auto flex gap-2 w-full md:w-auto justify-end">
                                    <button onClick={() => setDeleteContext({ type: 'row', rowId: row.id })} className="bg-slate-950 border border-slate-800 hover:border-red-600 hover:text-red-500 w-12 h-12 rounded-xl transition-all flex items-center justify-center shrink-0"><i className="fa-solid fa-trash-alt text-[11px]"></i></button>
                                    <button onClick={() => handleInspect(row)} className="flex-1 md:flex-none md:w-12 h-12 bg-slate-950 border border-slate-800 hover:border-blue-600 hover:text-blue-500 rounded-xl transition-all flex items-center justify-center gap-2 md:gap-0"><span className="md:hidden text-[10px] font-black uppercase tracking-widest">Inspecionar</span><i className="fa-solid fa-arrow-right text-[11px]"></i></button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
          )}

          {activeTab === 'finished' && (
            <div className="flex flex-col items-center justify-center h-full min-h-[60vh] py-10 animate-in fade-in duration-500">
               <div className="bg-slate-900 p-8 md:p-16 rounded-[48px] md:rounded-[64px] border border-slate-800 shadow-3xl text-center max-w-lg w-full">
                  <div className="w-20 h-20 md:w-24 md:h-24 bg-green-600/10 text-green-500 rounded-[24px] md:rounded-[32px] flex items-center justify-center mx-auto mb-8 md:mb-10 border border-green-500/20 shadow-xl shadow-green-900/10">
                    <i className="fa-solid fa-dolly text-3xl md:text-4xl"></i>
                  </div>
                  <h3 className="text-2xl md:text-3xl font-black text-white uppercase italic tracking-tighter mb-4">Produto Acabado</h3>
                  <p className="text-slate-500 text-xs md:text-sm font-bold uppercase tracking-widest leading-relaxed mb-8 md:mb-10">Use a OP do material enviado para matriz para resgatar os dados automaticamente.</p>
                  <button onClick={() => setIsFinishedModalOpen(true)} className="w-full py-5 md:py-6 bg-green-600 hover:bg-green-500 text-white rounded-[24px] md:rounded-[28px] font-black text-xs md:text-sm uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-3 shadow-xl">
                    Iniciar Processamento <i className="fa-solid fa-plus"></i>
                  </button>
               </div>
            </div>
          )}

          {activeTab === 'map' && <div className="animate-in fade-in duration-500 max-w-7xl mx-auto"><RackView rack="A" /><RackView rack="B" /><RackView rack="C" /><RackView rack="D" /></div>}

          {activeTab === 'history' && (
            <div className="max-w-6xl mx-auto space-y-4 animate-in fade-in duration-500">
                {history.length === 0 ? (
                    <div className="py-40 text-center border-2 border-dashed border-slate-900 rounded-[48px]">
                        <i className="fa-solid fa-clock-rotate-left text-5xl text-slate-800 mb-6"></i>
                        <p className="text-slate-700 font-black uppercase text-xs tracking-[0.4em]">Sem movimentações registradas</p>
                    </div>
                ) : (
                    history.map(entry => (
                        <div key={entry.id} className="bg-slate-900 border border-slate-800 rounded-3xl p-6 flex flex-col md:flex-row items-start md:items-center gap-6 md:gap-8 hover:border-slate-700 transition-all">
                            <div className="flex flex-col items-start min-w-[140px] w-full md:w-auto">
                                <span className={`px-4 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border mb-3 ${
                                    entry.type === HistoryType.ENTRY ? 'bg-green-600/10 text-green-500 border-green-500/20' : 
                                    entry.type === HistoryType.EXIT ? 'bg-blue-600/10 text-blue-500 border-blue-500/20' : 
                                    'bg-red-600/10 text-red-500 border-red-500/20'
                                }`}>{entry.type === HistoryType.ENTRY ? 'Entrada G0' : entry.type === HistoryType.EXIT ? 'Saída Matriz' : 'Removido'}</span>
                                <p className="text-[10px] text-slate-600 font-black font-mono">{entry.timestamp}</p>
                            </div>
                            <div className="flex-1 space-y-2 w-full md:w-auto">
                                <div className="flex items-center gap-3"><p className="text-[10px] font-black text-slate-400">ID: {entry.loadingId}</p><div className="h-px flex-1 bg-slate-800 rounded-full"></div><span className="text-[10px] font-black text-slate-600 uppercase italic">Vaga {entry.slot}</span></div>
                                <h4 className="text-white font-black uppercase text-sm leading-tight">{entry.description}</h4>
                                <div className="flex flex-wrap gap-4"><span className="text-[10px] font-bold text-blue-500">OP {entry.op}</span><span className="text-[10px] font-bold text-amber-500">Lote {entry.lot}</span><span className="text-[10px] font-bold text-slate-500">P{entry.palletNumber}/{entry.totalPallets}</span></div>
                            </div>
                            <div className="bg-slate-950 px-6 py-4 rounded-2xl border border-slate-800/50 min-w-[160px] w-full md:w-auto text-center"><p className="text-[11px] font-black text-white uppercase">{entry.details}</p></div>
                        </div>
                    ))
                )}
            </div>
          )}

          {activeTab === 'inventory' && (
            <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
                {/* Search and Filter Area */}
                <div className="flex flex-col md:flex-row gap-4 items-center">
                    <div className="relative flex-1 w-full">
                        <i className="fa-solid fa-magnifying-glass absolute left-6 top-1/2 -translate-y-1/2 text-slate-700"></i>
                        <input 
                            type="text" 
                            value={inventorySearch}
                            onChange={(e) => setInventorySearch(e.target.value)}
                            placeholder="Buscar por OP, Produto ou Lote..." 
                            className="w-full bg-slate-900 border border-slate-800 rounded-2xl px-14 py-4 text-white font-bold focus:border-blue-600 outline-none transition-all placeholder:text-slate-700"
                        />
                    </div>
                    {selectedPallets.length > 0 && (
                        <button 
                            onClick={() => setIsBulkConfirmOpen(true)}
                            className="w-full md:w-auto px-8 py-4 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl shadow-purple-900/20 animate-in zoom-in duration-200"
                        >
                            <i className="fa-solid fa-paper-plane"></i> Enviar Selecionados ({selectedPallets.length})
                        </button>
                    )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 md:gap-8">
                    {filteredInventory.length === 0 ? (
                        <div className="col-span-full py-20 text-center border-2 border-dashed border-slate-900 rounded-[48px]">
                            <p className="text-slate-700 font-black uppercase text-xs tracking-[0.4em]">Nenhum item encontrado no estoque</p>
                        </div>
                    ) : (
                        filteredInventory.map(({ row: item, inspection: insp, idx }) => {
                            const isSelected = selectedPallets.includes(`${item.id}::${idx}`);
                            return (
                                <div 
                                    key={`${item.id}::${idx}`} 
                                    onClick={() => togglePalletSelection(item.id, idx)}
                                    className={`bg-slate-900/40 backdrop-blur-xl p-6 md:p-8 rounded-[2.5rem] md:rounded-[3rem] border border-slate-800 shadow-2xl group hover:-translate-y-1.5 transition-all duration-500 border-t-8 cursor-pointer relative overflow-hidden flex flex-col justify-between h-full min-h-[320px] ${isSelected ? 'border-t-purple-500 ring-2 ring-purple-500/50 bg-purple-900/10' : insp.contentType === SlotContent.BOTTLES ? 'border-t-blue-600' : insp.contentType === SlotContent.SUPPLIES ? 'border-t-amber-600' : 'border-t-green-600'}`}
                                >
                                  {/* Selection Indicator */}
                                  <div className={`absolute top-6 left-6 w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${isSelected ? 'bg-purple-600 border-purple-400 text-white' : 'bg-slate-950/50 border-slate-800 text-transparent'}`}>
                                    <i className="fa-solid fa-check text-[10px]"></i>
                                  </div>

                                  <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-white/5 to-transparent opacity-50"></div>
                                  
                                  <div className="mt-4">
                                    <div className="flex justify-between items-start mb-6">
                                      <div className={`w-12 h-12 md:w-14 md:h-14 bg-slate-950/80 rounded-2xl flex items-center justify-center border border-slate-800 shadow-inner ${insp.contentType === SlotContent.BOTTLES ? 'text-blue-400' : insp.contentType === SlotContent.SUPPLIES ? 'text-amber-400' : 'text-green-500'}`}>
                                        <i className={`fa-solid ${
                                            insp.contentType === SlotContent.BOTTLES ? 'fa-flask' : 
                                            insp.contentType === SlotContent.FINISHED_PRODUCT ? 'fa-dolly' :
                                            'fa-box-open'
                                        } text-xl md:text-2xl`}></i>
                                      </div>
                                      <div className="flex flex-col items-end gap-1.5">
                                        <span className={`bg-slate-950/90 text-[8px] md:text-[10px] font-black px-3 md:px-4 py-1.5 rounded-xl border border-slate-800 uppercase shadow-xl tracking-widest ${insp.assignedSlot?.startsWith('D') ? 'text-green-400 border-green-500/20' : 'text-slate-300'}`}>VAGA {insp.assignedSlot}</span>
                                        <span className="text-[8px] md:text-[9px] text-slate-500 font-black uppercase tracking-widest">Pallet {idx + 1} de {item.pallets}</span>
                                      </div>
                                    </div>

                                    <h4 className="font-black text-white text-sm md:text-base mb-6 uppercase tracking-tight h-10 md:h-12 overflow-hidden leading-tight line-clamp-2">{item.description}</h4>

                                    <div className="grid grid-cols-2 gap-3 mb-6">
                                       <div className="bg-slate-950/80 p-3 md:p-3.5 rounded-2xl border border-slate-800/50 flex flex-col items-center">
                                          <p className="text-[7px] md:text-[8px] text-slate-600 font-black uppercase mb-1 tracking-widest">OP</p>
                                          <p className="text-sm md:text-base font-black text-blue-400 font-mono italic">{item.originOP}</p>
                                       </div>
                                       <div className="bg-slate-950/80 p-3 md:p-3.5 rounded-2xl border border-slate-800/50 flex flex-col items-center">
                                          <p className="text-[7px] md:text-[8px] text-slate-600 font-black uppercase mb-1 tracking-widest">Lote</p>
                                          <p className="text-sm md:text-base font-black text-amber-400 font-mono italic">{item.lot}</p>
                                       </div>
                                    </div>
                                  </div>
                                  
                                  <div className="flex gap-2.5">
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setDetailContext({ row: item, inspection: insp, idx }); }} 
                                      className="flex-1 py-3 bg-slate-950 hover:bg-slate-800 text-slate-400 border border-slate-800 rounded-2xl text-[9px] md:text-[10px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2"
                                    >
                                      <i className="fa-solid fa-circle-info"></i> Detalhes
                                    </button>
                                    
                                    <button 
                                      onClick={(e) => { e.stopPropagation(); setDeleteContext({ type: 'pallet', rowId: item.id, palletIdx: idx }); }} 
                                      className="w-12 h-12 bg-slate-950 hover:bg-red-500/10 text-slate-600 hover:text-red-500 border border-slate-800 hover:border-red-600/50 rounded-2xl transition-all flex items-center justify-center shrink-0"
                                    >
                                      <i className="fa-solid fa-trash-alt text-xs"></i>
                                    </button>
                                  </div>
                                </div>
                            );
                        })
                    )}
                </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals & Dialogs */}
      <FinishedProductModal isOpen={isFinishedModalOpen} onClose={() => setIsFinishedModalOpen(false)} onSave={handleSaveFinishedProduct} history={history} availableSlots={slots.filter(s => s.status === SlotContent.EMPTY)} />
      
      {isBulkConfirmOpen && (
        <InventoryBulkConfirmModal 
          isOpen={isBulkConfirmOpen}
          onClose={() => setIsBulkConfirmOpen(false)}
          onConfirm={handleBulkSend}
          onRemovePallet={(key) => setSelectedPallets(prev => prev.filter(k => k !== key))}
          selectedPallets={selectedPallets.map(key => {
            const parts = key.split('::');
            const rowId = parts.slice(0, parts.length - 1).join('::');
            const palletIdx = parseInt(parts[parts.length - 1]);
            const row = data.find(r => r.id === rowId);
            if (!row || !row.inspections || !row.inspections[palletIdx]) return null;
            return { row, inspection: row.inspections[palletIdx], idx: palletIdx, selectionKey: key };
          }).filter((p): p is { row: SheetRow, inspection: InspectionData, idx: number, selectionKey: string } => p !== null)}
        />
      )}

      {/* Import Duplicate Confirmation Modal */}
      {importConfirmationContext && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 max-w-sm w-full shadow-3xl text-center space-y-6 animate-in zoom-in duration-200">
            <div className="w-14 h-14 md:w-16 md:h-16 bg-amber-600/10 text-amber-500 rounded-full flex items-center justify-center mx-auto border border-amber-500/20 shadow-xl shadow-amber-900/20"><i className="fa-solid fa-triangle-exclamation text-xl md:text-2xl"></i></div>
            <h3 className="text-white font-black uppercase text-lg md:text-xl italic tracking-tight">Carregamento Já Importado</h3>
            <p className="text-slate-500 text-[10px] md:text-xs font-bold uppercase tracking-widest leading-relaxed px-4">O ID <strong>{importConfirmationContext.targetId}</strong> já foi importado anteriormente. Deseja importar os dados novamente?</p>
            <div className="flex gap-4 pt-4">
              <button onClick={() => { setImportConfirmationContext(null); setIsSearching(false); }} className="flex-1 py-3 md:py-3.5 bg-slate-800 text-slate-400 font-black text-[9px] md:text-[10px] uppercase rounded-2xl transition-all">Cancelar</button>
              <button onClick={confirmImportAgain} className="flex-1 py-3 md:py-3.5 bg-amber-600 text-white font-black text-[9px] md:text-[10px] uppercase rounded-2xl shadow-lg shadow-amber-900/40 transition-all active:scale-95">Sim, Importar</button>
            </div>
          </div>
        </div>
      )}

      {deleteContext && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 max-w-sm w-full shadow-3xl text-center space-y-6 animate-in zoom-in duration-200">
            <div className="w-14 h-14 md:w-16 md:h-16 bg-red-600/10 text-red-500 rounded-full flex items-center justify-center mx-auto border border-red-500/20"><i className="fa-solid fa-exclamation-triangle text-xl md:text-2xl"></i></div>
            <h3 className="text-white font-black uppercase text-lg md:text-xl italic tracking-tight">Confirmar Exclusão</h3>
            <p className="text-slate-500 text-[10px] md:text-xs font-bold uppercase tracking-widest leading-relaxed">{deleteContext.type === 'row' ? 'Deseja remover este carregamento da fila?' : 'Deseja remover este pallet do inventário?'}</p>
            <div className="flex gap-4 pt-4"><button onClick={() => setDeleteContext(null)} className="flex-1 py-3 md:py-3.5 bg-slate-800 text-slate-400 font-black text-[9px] md:text-[10px] uppercase rounded-2xl transition-all">Cancelar</button><button onClick={confirmDelete} className="flex-1 py-3 md:py-3.5 bg-red-600 text-white font-black text-[9px] md:text-[10px] uppercase rounded-2xl shadow-lg transition-all active:scale-95">Remover</button></div>
          </div>
        </div>
      )}

      {matrixConfirmContext && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 md:p-8 max-w-sm w-full shadow-3xl text-center space-y-6 animate-in zoom-in duration-200">
            <div className="w-14 h-14 md:w-16 md:h-16 bg-blue-600/10 text-blue-500 rounded-full flex items-center justify-center mx-auto border border-red-500/20 shadow-xl shadow-blue-900/20"><i className="fa-solid fa-dolly text-xl md:text-2xl"></i></div>
            <h3 className="text-white font-black uppercase text-lg md:text-xl italic tracking-tight">Confirmar Envio</h3>
            <p className="text-slate-500 text-[10px] md:text-xs font-bold uppercase tracking-widest leading-relaxed px-4">Tem certeza que deseja enviar este pallet para processamento na Matriz?</p>
            <div className="flex gap-4 pt-4">
              <button onClick={() => setMatrixConfirmContext(null)} className="flex-1 py-3 md:py-3.5 bg-slate-800 text-slate-400 font-black text-[9px] md:text-[10px] uppercase rounded-2xl transition-all">Não</button>
              <button onClick={confirmMatrixSend} className="flex-1 py-3 md:py-3.5 bg-blue-600 text-white font-black text-[9px] md:text-[10px] uppercase rounded-2xl shadow-lg shadow-blue-900/40 transition-all active:scale-95">Sim, Enviar</button>
            </div>
          </div>
        </div>
      )}

      {detailContext && <InventoryDetailModal isOpen={!!detailContext} onClose={() => setDetailContext(null)} row={detailContext.row} inspection={detailContext.inspection} palletIdx={detailContext.idx} />}
      {selectedRow && <InspectionModal isOpen={isModalOpen} row={selectedRow} onClose={() => { setIsModalOpen(false); setSelectedRow(null); }} onSave={handleSaveInspection} availableSlots={slots.filter(s => s.status === SlotContent.EMPTY)} palletStep={palletStep} />}
    </div>
  );
};

export default App;
