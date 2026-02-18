
import React, { useState, useEffect } from 'react';
import { HistoryEntry, HistoryType, WarehouseSlot, SlotContent, InspectionData } from '../types';

interface FinishedProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: { op: string, description: string, lot: string, pallets: number, inspections: InspectionData[] }) => void;
  history: HistoryEntry[];
  availableSlots: WarehouseSlot[];
}

export const FinishedProductModal: React.FC<FinishedProductModalProps> = ({ isOpen, onClose, onSave, history, availableSlots }) => {
  const [step, setStep] = useState<'info' | 'pallets'>('info');
  const [op, setOp] = useState('');
  const [description, setDescription] = useState('');
  const [lot, setLot] = useState('');
  const [numPallets, setNumPallets] = useState<number>(1);
  
  const [currentPalletIdx, setCurrentPalletIdx] = useState(0);
  const [tempInspections, setTempInspections] = useState<InspectionData[]>([]);
  
  const [currentQty, setCurrentQty] = useState<number>(0);
  const [currentSlot, setCurrentSlot] = useState('');
  const [isAutoFilled, setIsAutoFilled] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setStep('info');
      setOp('');
      setDescription('');
      setLot('');
      setNumPallets(1);
      setCurrentPalletIdx(0);
      setTempInspections([]);
      setCurrentQty(0);
      setCurrentSlot('');
      setIsAutoFilled(false);
    }
  }, [isOpen]);

  const handleOpSearch = (searchedOp: string) => {
    setOp(searchedOp);
    const match = history.find(h => h.op === searchedOp && h.type === HistoryType.EXIT);
    if (match) {
      setDescription(match.description);
      setLot(match.lot);
      setIsAutoFilled(true);
    } else {
      setIsAutoFilled(false);
    }
  };

  const suggestSlot = (excludeIds: string[] = []) => {
    const remainingSlots = availableSlots.filter(s => !excludeIds.includes(s.id));
    const rackDSlots = remainingSlots.filter(s => s.rack === 'D');
    const suggestion = rackDSlots.length > 0 ? rackDSlots[0].id : (remainingSlots[0]?.id || '');
    setCurrentSlot(suggestion);
  };

  const goToPalletsStep = () => {
    suggestSlot();
    setStep('pallets');
  };

  const handleNextPallet = () => {
    const newInspection: InspectionData = {
      bottles: currentQty,
      caps: 0,
      boxes: 0,
      assignedSlot: currentSlot,
      contentType: SlotContent.FINISHED_PRODUCT,
      palletNumber: currentPalletIdx + 1
    };

    const updated = [...tempInspections, newInspection];
    
    if (currentPalletIdx + 1 < numPallets) {
      setTempInspections(updated);
      setCurrentPalletIdx(prev => prev + 1);
      setCurrentQty(0);
      const usedSlotIds = updated.map(insp => insp.assignedSlot || '');
      suggestSlot(usedSlotIds);
    } else {
      onSave({
        op,
        description,
        lot,
        pallets: numPallets,
        inspections: updated
      });
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-2xl p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-[48px] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)] w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-500 my-auto">
        
        <div className="bg-slate-800/30 p-8 flex justify-between items-center border-b border-slate-800/50">
          <div className="flex items-center gap-4">
             <div className="w-12 h-12 bg-green-600 rounded-2xl flex items-center justify-center shadow-lg shadow-green-900/40">
                <i className={`fa-solid ${step === 'info' ? 'fa-barcode' : 'fa-dolly'} text-white text-xl`}></i>
             </div>
             <div>
                <h3 className="font-black text-2xl italic uppercase tracking-tighter text-white">
                  {step === 'info' ? 'Identificação' : `Pallet ${currentPalletIdx + 1} de ${numPallets}`}
                </h3>
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Entrada de Produto Acabado</p>
             </div>
          </div>
          <button onClick={onClose} className="w-12 h-12 flex items-center justify-center bg-slate-950/50 rounded-2xl text-slate-500 hover:text-white transition-all">
            <i className="fa-solid fa-times text-lg"></i>
          </button>
        </div>

        <div className="p-8 lg:p-10 space-y-8">
          {step === 'info' ? (
            <>
              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest italic">Ordem de Produção (OP)</label>
                <div className="relative">
                  <input 
                    type="text"
                    value={op}
                    onChange={(e) => handleOpSearch(e.target.value)}
                    placeholder="Busque pela OP enviada à matriz..."
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-6 py-5 text-green-400 text-2xl font-black focus:border-green-600 outline-none shadow-inner transition-all placeholder:text-slate-800"
                  />
                  {isAutoFilled && (
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2 bg-green-600/10 text-green-500 px-3 py-1.5 rounded-xl border border-green-500/20">
                      <i className="fa-solid fa-magic text-xs"></i>
                      <span className="text-[8px] font-black uppercase tracking-widest">Rastreado</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Nome do Produto</label>
                  <input 
                    type="text" 
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    disabled={isAutoFilled}
                    placeholder="Preencha o nome"
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-white font-bold text-sm disabled:opacity-50"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Lote</label>
                  <input 
                    type="text" 
                    value={lot}
                    onChange={e => setLot(e.target.value)}
                    disabled={isAutoFilled}
                    placeholder="Preencha o lote"
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-white font-bold text-sm disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Total de Pallets Chegando</label>
                <div className="flex items-center gap-4">
                  <button onClick={() => setNumPallets(Math.max(1, numPallets - 1))} className="w-14 h-14 bg-slate-800 rounded-xl text-white font-black hover:bg-slate-700 transition-all">-</button>
                  <div className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl py-4 text-center text-2xl font-black text-white">{numPallets}</div>
                  <button onClick={() => setNumPallets(numPallets + 1)} className="w-14 h-14 bg-slate-800 rounded-xl text-white font-black hover:bg-slate-700 transition-all">+</button>
                </div>
              </div>

              <button 
                onClick={goToPalletsStep}
                disabled={!op || !description || !lot}
                className="w-full py-6 bg-green-600 hover:bg-green-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-[28px] font-black text-sm uppercase tracking-[0.4em] transition-all flex items-center justify-center gap-3 shadow-xl"
              >
                Conferir Volumes <i className="fa-solid fa-arrow-right"></i>
              </button>
            </>
          ) : (
            <>
              <div className="bg-slate-950/50 p-6 rounded-3xl border border-slate-800/50 flex justify-between items-center">
                 <div>
                   <p className="text-[10px] text-slate-600 font-black uppercase mb-1">Produto Acabado</p>
                   <h4 className="text-white font-black uppercase tracking-tight text-sm">{description}</h4>
                 </div>
                 <div className="text-right">
                    <p className="text-[10px] text-blue-500 font-black font-mono">OP {op}</p>
                    <p className="text-[10px] text-amber-500 font-black font-mono">LOTE {lot}</p>
                 </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Unidades</label>
                  <input 
                    type="number" 
                    value={currentQty}
                    onChange={e => setCurrentQty(Number(e.target.value))}
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-5 text-green-400 font-black text-3xl text-center focus:border-green-600 outline-none shadow-inner"
                  />
                </div>
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex justify-between">
                    Vaga
                    {currentSlot.startsWith('D') && <span className="text-blue-500 animate-pulse">Rack D Priorizado</span>}
                  </label>
                  <input 
                    type="text" 
                    value={currentSlot}
                    onChange={e => setCurrentSlot(e.target.value.toUpperCase())}
                    className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-5 text-blue-400 font-black text-3xl text-center focus:border-blue-600 outline-none shadow-inner"
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setStep('info')}
                  className="px-8 py-6 bg-slate-800 text-slate-400 rounded-[28px] font-black text-xs uppercase tracking-widest hover:bg-slate-700 transition-all"
                >
                  Voltar
                </button>
                <button 
                  onClick={handleNextPallet}
                  disabled={currentQty <= 0 || !currentSlot}
                  className="flex-1 py-6 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-600 text-white rounded-[28px] font-black text-sm uppercase tracking-[0.4em] transition-all flex items-center justify-center gap-3"
                >
                  {currentPalletIdx + 1 === numPallets ? 'Finalizar Entrada' : 'Próximo Pallet'} 
                  <i className={`fa-solid ${currentPalletIdx + 1 === numPallets ? 'fa-check-double' : 'fa-arrow-right'}`}></i>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
