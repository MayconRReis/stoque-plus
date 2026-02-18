
export enum StockStatus {
  PENDING = 'PENDING',
  INSPECTED = 'INSPECTED',
  IN_PRODUCTION = 'IN_PRODUCTION',
  FINISHED = 'FINISHED',
  REJECTED = 'REJECTED'
}

export enum SlotContent {
  EMPTY = 'EMPTY',
  BOTTLES = 'BOTTLES',
  SUPPLIES = 'SUPPLIES',
  FINISHED_PRODUCT = 'FINISHED_PRODUCT'
}

export enum HistoryType {
  ENTRY = 'ENTRY',
  EXIT = 'EXIT',
  REMOVAL = 'REMOVAL'
}

export interface HistoryEntry {
  id: string;
  type: HistoryType;
  timestamp: string;
  loadingId: string;
  description: string;
  op: string;
  lot: string;
  palletNumber: number;
  totalPallets: number;
  slot: string;
  details: string;
}

export interface WarehouseSlot {
  id: string; // e.g., A.1.1
  rack: 'A' | 'B' | 'C' | 'D';
  level: number;
  position: number;
  status: SlotContent;
  occupiedBy?: string; // OP or Lot number
}

export interface InspectionData {
  bottles: number;
  caps: number;
  boxes: number;
  assignedSlot?: string;
  contentType: SlotContent;
  palletNumber?: number;
}

export interface SheetRow {
  id: string;
  originOP: string;
  description: string;
  lot: string;
  pallets: number;
  date: string;
  status: StockStatus;
  inspections?: InspectionData[];
  loadingId: string; // ID extraído da célula B1
}

export interface DashboardStats {
  freeSlots: number;
  pendingEntries: number;
  occupancyRate: number;
  dailyMovements: number;
  totalSlots: number;
  occupiedSlots: number;
}
