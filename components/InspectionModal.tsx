
import React, { useState, useEffect, useMemo } from 'react';
import { SheetRow, InspectionData, WarehouseSlot, SlotContent } from '../types';

interface InspectionModalProps {
  row: SheetRow;
  isOpen: boolean;
  onClose: () => void;
  onSave: (data: InspectionData) => void;
  availableSlots: WarehouseSlot[];
  palletStep: number;
}

export const InspectionModal: React.FC<InspectionModalProps> = ({ row, isOpen, onClose, onSave, availableSlots, palletStep }) => {
  const [bottles, setBottles] = useState<number>(0);
  const [caps, setCaps] = useState<number>(0);
  const [boxes, setBoxes] = useState<number>(0);
  const [assignedSlot, setAssignedSlot] = useState<string>('');
  const [contentType, setContentType] = useState<SlotContent>(SlotContent.BOTTLES);
  const [isAutoDetected, setIsAutoDetected] = useState(false);

  const parseVolume = (desc: string): number | null => {
    const match = desc.match(/(\d+)\s*(ML|L)/i);
    if (!match) return null;
    const value = parseInt(match[1]);
    const unit = match[2].toUpperCase();
    return unit === 'L' ? value : value / 1000;
  };

  const calculatedBase = useMemo(() => {
    const volumeInLiters = parseVolume(row.description);
    if (!volumeInLiters) return { bottles: 0, caps: 0, boxes: 0 };
    const qty = Math.floor(1000 / volumeInLiters);
    return {
      bottles: qty,
      caps: qty,
      boxes: Math.ceil(qty / 12)
    };
  }, [row.description]);

  useEffect(() => {
    if (isOpen) {
      setIsAutoDetected(true);
      const filteredSlots = availableSlots.filter(s => s.rack !== 'D');
      if (filteredSlots.length > 0) {
        setAssignedSlot(filteredSlots[0].id);
      }
      const initialType = (row.pallets === 2 && palletStep > 1) ? SlotContent.SUPPLIES : SlotContent.BOTTLES;
      setContentType(initialType);
      if (row.pallets === 2) {
        if (initialType === SlotContent.BOTTLES) {
          setBottles(calculatedBase.bottles);
          setCaps(0);
          setBoxes(0);
        } else {
          setBottles(0);
          setCaps(calculatedBase.caps);
          setBoxes(calculatedBase.boxes);
        }
      } else {
        setBottles(calculatedBase.bottles);
        setCaps(calculatedBase.caps);
        setBoxes(calculatedBase.boxes);
      }
      const timer = setTimeout(() => setIsAutoDetected(false), 3000);
      return () => clearTimeout(timer);
    }
  }, [isOpen, palletStep, row.description, row.pallets, availableSlots, calculatedBase]);

  const handleTypeChange = (type: SlotContent) => {
    setContentType(type);
    if (row.pallets === 2) {
      if (type === SlotContent.BOTTLES) {
        setBottles(calculatedBase.bottles);
        setCaps(0);
        setBoxes(0);
      } else {
        setBottles(0);
        setCaps(calculatedBase.caps);
        setBoxes(calculatedBase.boxes);
      }
    } else {
      setBottles(calculatedBase.bottles);
      setCaps(calculatedBase.caps);
      setBoxes(calculatedBase.boxes);
    }
  };

  if (!isOpen) return null;

  const handleSavePallet = () => {
    onSave({ bottles, caps, boxes, assignedSlot, contentType, palletNumber: palletStep });
  };

  const isBottlesDisabled = row.pallets === 2 && contentType !== SlotContent.BOTTLES;
  const isSuppliesDisabled = row.pallets === 2 && contentType !== SlotContent.SUPPLIES;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/90 backdrop-blur-2xl p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-[48px] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)] w-full max-w-xl overflow-hidden animate-in fade-in zoom-in-95 duration-500 my-auto">
        
        <div className="bg-slate-800/30 p-8 flex flex-col gap-6 border-b border-slate-800/50">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
               <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-900/40 transform -rotate-6">
                  <i className="fas fa-pallet text-white text-xl"></i>
               </div>
               <div>
                  <h3 className="font-black text-2xl italic uppercase tracking-tighter text-white">Inspeção Pallet {palletStep}</h3>
                  <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Carregamento {row.loadingId}</p>
               </div>
            </div>
            <button onClick={onClose} className="w-12 h-12 flex items-center justify-center bg-slate-950/50 rounded-2xl text-slate-500 hover:text-white hover:bg-red-500/20 transition-all">
              <i className="fas fa-times text-lg"></i>
            </button>
          </div>
          <div className="flex gap-2">
            {Array.from({ length: row.pallets }).map((_, i) => (
              <div key={i} className={`h-2 flex-1 rounded-full transition-all duration-500 ${i + 1 === palletStep ? 'bg-blue-600 shadow-[0_0_15px_rgba(37,99,235,0.5)]' : i + 1 < palletStep ? 'bg-blue-900/40' : 'bg-slate-800'}`}></div>
            ))}
          </div>
        </div>
        
        <div className="p-8 lg:p-10 space-y-8">
          <div className="bg-slate-950/50 p-6 rounded-3xl border border-slate-800/50 shadow-inner relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3">
              {isAutoDetected && (
                <span className="bg-blue-600/10 text-blue-500 text-[8px] font-black px-2 py-1 rounded-full border border-green-500/20 animate-pulse uppercase tracking-widest">
                  {row.pallets === 2 ? 'Regra de 2 Pallets Ativa' : 'Modo Livre Ativado'}
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-600 font-black uppercase tracking-[0.2em] mb-2">Material Identificado</p>
            <h4 className="text-lg text-white font-black uppercase leading-tight mb-4 tracking-tight">{row.description}</h4>
            <div className="flex gap-6">
               <div className="flex flex-col"><span className="text-[9px] text-slate-700 font-bold uppercase mb-1">OP</span><span className="text-sm text-blue-500 font-black font-mono">{row.originOP}</span></div>
               <div className="flex flex-col"><span className="text-[9px] text-slate-700 font-bold uppercase mb-1">Lote</span><span className="text-sm text-amber-500 font-black font-mono">{row.lot}</span></div>
            </div>
          </div>

          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest italic"><i className="fas fa-tags text-[8px]"></i> Classificação</label>
                <div className="flex flex-col gap-2">
                  <button type="button" onClick={() => handleTypeChange(SlotContent.BOTTLES)} className={`py-4 rounded-2xl border text-[10px] font-black uppercase transition-all flex items-center justify-center gap-3 ${contentType === SlotContent.BOTTLES ? 'bg-blue-600 border-blue-500 text-white shadow-xl shadow-blue-900/30' : 'bg-slate-950 border-slate-800 text-slate-600 hover:border-slate-700'}`}>
                    <i className="fas fa-flask"></i> Frascaria
                  </button>
                  <button type="button" onClick={() => handleTypeChange(SlotContent.SUPPLIES)} className={`py-4 rounded-2xl border text-[10px] font-black uppercase transition-all flex items-center justify-center gap-3 ${contentType === SlotContent.SUPPLIES ? 'bg-amber-600 border-amber-500 text-white shadow-xl shadow-amber-900/30' : 'bg-slate-950 border-slate-800 text-slate-600 hover:border-slate-700'}`}>
                    <i className="fas fa-box-open"></i> Insumos
                  </button>
                </div>
              </div>
              <div className="space-y-3">
                <label className="flex items-center gap-2 text-[10px] font-black text-slate-500 uppercase tracking-widest italic"><i className="fas fa-location-dot text-[8px]"></i> Vaga Sugerida (G0)</label>
                <div className="relative">
                  <input type="text" value={assignedSlot} onChange={(e) => setAssignedSlot(e.target.value.toUpperCase())} placeholder="Ex: A.1.1" className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-5 py-4 text-blue-400 text-xl font-black focus:border-blue-600 outline-none shadow-inner transition-all placeholder:text-slate-800" />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-700"><i className="fas fa-magic animate-bounce text-xs"></i></div>
                </div>
              </div>
            </div>

            <div className="bg-slate-800/20 p-6 rounded-[32px] border border-slate-800/40">
              <p className="text-[10px] text-slate-600 font-black uppercase tracking-[0.2em] mb-4 text-center">Conferência Técnica por Pallet</p>
              <div className="grid grid-cols-3 gap-4">
                <div className={`space-y-2 transition-opacity duration-300 ${isBottlesDisabled ? 'opacity-30' : 'opacity-100'}`}><label className="block text-[9px] font-black text-slate-600 uppercase text-center tracking-widest">Frascos</label><input type="number" value={bottles} onChange={e => setBottles(Number(e.target.value))} disabled={isBottlesDisabled} className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-2 py-4 text-white font-black text-center text-lg shadow-inner focus:border-blue-600 outline-none transition-all disabled:cursor-not-allowed" /></div>
                <div className={`space-y-2 transition-opacity duration-300 ${isSuppliesDisabled ? 'opacity-30' : 'opacity-100'}`}><label className="block text-[9px] font-black text-slate-600 uppercase text-center tracking-widest">Tampas</label><input type="number" value={caps} onChange={e => setCaps(Number(e.target.value))} disabled={isSuppliesDisabled} className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-2 py-4 text-white font-black text-center text-lg shadow-inner focus:border-blue-600 outline-none transition-all disabled:cursor-not-allowed" /></div>
                <div className={`space-y-2 transition-opacity duration-300 ${isSuppliesDisabled ? 'opacity-30' : 'opacity-100'}`}><label className="block text-[9px] font-black text-slate-600 uppercase text-center tracking-widest">Caixas (1/12)</label><input type="number" value={boxes} onChange={e => setBoxes(Number(e.target.value))} disabled={isSuppliesDisabled} className="w-full bg-slate-950 border border-slate-800 rounded-2xl px-2 py-4 text-white font-black text-center text-lg shadow-inner focus:border-blue-600 outline-none transition-all disabled:cursor-not-allowed" /></div>
              </div>
            </div>
          </div>
          
          <div className="flex gap-4 pt-4">
            <button onClick={handleSavePallet} disabled={!assignedSlot} className={`w-full py-5 rounded-[24px] font-black text-sm uppercase tracking-[0.3em] shadow-2xl transition-all active:scale-95 flex items-center justify-center gap-3 ${!assignedSlot ? 'bg-slate-800 text-slate-700 cursor-not-allowed' : 'bg-blue-600 text-white hover:bg-blue-500 shadow-blue-900/40'}`}>
              {palletStep === row.pallets ? <>Finalizar Inspeção <i className="fas fa-check-double"></i></> : <>Próximo Pallet ({palletStep + 1}/{row.pallets}) <i className="fas fa-arrow-right"></i></>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
