import React, { useState, useMemo, useEffect } from 'react';
import { Plus, X, DollarSign, Receipt, AlertCircle, FileText, Hammer, ChevronDown } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Project, ProjectRoom, BudgetItem, ExpenseItem, QuoteFile, SectionId } from '../types';
import type { CatalogType } from '../types/catalogHierarchy';
import { useCatalogHierarchy } from '../hooks/useCatalogHierarchy';
import { useWorkCatalog } from '../hooks/useWorkCatalog';
import { groupItemsByGuildAndRoom } from '../lib/groupBudgetItems';
import { vatSummary } from '../lib/budgetSections';
import { RoomsCard } from './budget/RoomsCard';
import { SECTIONS } from '../data/works';
import { QuoteEditor } from './budget/QuoteEditor';
import { SectionEditor } from './budget/SectionEditor';
import { SectionsPanel } from './budget/SectionsPanel';
import { primaryButton, secondaryButton } from './budget/ui';

// Native <select> styled with appearance-none needs an explicit chevron —
// otherwise it's visually indistinguishable from a plain text input.
function SelectChevron() {
  return (
    <div className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
      <ChevronDown size={14} />
    </div>
  );
}

interface BudgetViewProps {
  project: Project;
  selectedProjectId: string;
  budgets: Record<number | string, BudgetItem[]>;
  expenses: Record<number | string, ExpenseItem[]>;
  user: unknown;
  handleAddBudgetItemFromCatalog: (item: ReturnType<typeof useCatalogHierarchy>['items'][number], qty: number, guildName?: string, roomName?: string, subcategoryName?: string) => Promise<boolean | undefined>;
  handleAddAdHocBudgetItem: (data: { concept: string; qty: number; unit: string; price: number; tipo: CatalogType; guildId?: string; guildName?: string; roomId?: string; roomName?: string; subcategoryId?: string; subcategoryName?: string }) => Promise<boolean | undefined>;
  handleSaveSection: (section: SectionId, items: BudgetItem[], newFiles?: QuoteFile[], removedFileIds?: string[]) => Promise<boolean>;
  openSourceFile: (fileId: string) => void;
  handleUpdateProjectRooms: (projectId: string, rooms: ProjectRoom[]) => Promise<boolean>;
  setEditingBudgetItem: (item: BudgetItem | null) => void;
  setDeleteConfirmation: (value: { id: any; type: string; label: string } | null) => void;
  setIsInvoiceVisible: (value: boolean) => void;
  handleGenerateInvoice: () => void;
  isGeneratingInvoice: boolean;
}

const TYPE_LABELS: Record<CatalogType, string> = {
  tareas: 'Tareas a realizar',
  material: 'Material',
};

function BudgetItemRows({ items, setEditingBudgetItem, setDeleteConfirmation }: {
  items: BudgetItem[];
  setEditingBudgetItem: (item: BudgetItem | null) => void;
  setDeleteConfirmation: (value: { id: any; type: string; label: string } | null) => void;
}) {
  return (
    <table className="w-full text-left border-collapse">
      <tbody>
        {items.map((item, idx) => (
          <motion.tr
            key={item.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: idx * 0.05 }}
            className="border-b border-slate-50 hover:bg-blue-50/30 transition-all cursor-default group"
          >
            <td className="p-6">
              <span className="text-[9px] font-medium text-slate-900">{item.concept}</span>
            </td>
            <td className="p-6 text-sm text-slate-600 font-medium text-center">
              <span className="bg-slate-100 px-3 py-1 rounded-lg border border-slate-200">{item.qty} {item.unit}</span>
            </td>
            <td className="p-6 text-sm text-slate-500 font-medium text-right">{item.price.toFixed(2)}€</td>
            <td className="p-6 text-sm text-slate-900 text-right">{item.total.toFixed(2)}€</td>
            <td className="p-6 text-right">
                <div className="flex justify-end gap-2">
                  <button
                    onClick={(e) => { e.stopPropagation(); setEditingBudgetItem(item); }}
                    className="p-2 text-blue-500 hover:bg-blue-100 rounded-xl transition-colors bg-blue-50/50"
                    title="Editar Partida"
                  >
                    <Hammer size={14}/>
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); setDeleteConfirmation({ id: item.firebaseId, type: 'budget', label: item.concept }); }}
                    className="p-2 text-rose-500 hover:bg-rose-100 rounded-xl transition-colors bg-rose-50/50"
                    title="Eliminar Partida"
                  >
                    <X size={14}/>
                  </button>
                </div>
            </td>
          </motion.tr>
        ))}
      </tbody>
    </table>
  );
}

function BudgetItemsList({ title, items, setEditingBudgetItem, setDeleteConfirmation }: {
  title: string;
  items: BudgetItem[];
  setEditingBudgetItem: (item: BudgetItem | null) => void;
  setDeleteConfirmation: (value: { id: any; type: string; label: string } | null) => void;
}) {
  if (items.length === 0) {
    return (
      <div>
        <h5 className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-6 pt-6 pb-2">{title}</h5>
        <div className="p-10 text-center">
          <div className="flex flex-col items-center gap-2 text-slate-300">
            <FileText size={32} className="opacity-20" />
            <p className="text-[10px] font-black uppercase tracking-[0.2em]">Sin partidas</p>
          </div>
        </div>
      </div>
    );
  }

  const guildGroups = groupItemsByGuildAndRoom(items);

  return (
    <div>
      <h5 className="text-[12px] font-black text-slate-600 uppercase tracking-widest px-6 pt-6 pb-2">{title}</h5>
      {guildGroups.map(g => (
        <div key={g.guildName}>
          <div className="px-6 pt-4 pb-1 flex justify-between items-baseline">
            <p className="text-[11px] font-black text-blue-600 uppercase tracking-widest">{g.guildName}</p>
            <p className="text-[11px] font-black text-blue-600">{g.total.toFixed(2)} €</p>
          </div>
          {g.rooms.map(r => (
            <div key={r.roomName}>
              <p className="px-6 pl-10 pt-1 pb-1 text-[10px] font-black text-slate-500 uppercase tracking-widest">{r.roomName}</p>
              {r.subcategories.map(s => (
                <div key={s.subcategoryName}>
                  <p className="px-6 pl-14 pb-1 text-[9px] font-black text-slate-500 uppercase tracking-widest">{s.subcategoryName}</p>
                  <BudgetItemRows items={s.items} setEditingBudgetItem={setEditingBudgetItem} setDeleteConfirmation={setDeleteConfirmation} />
                </div>
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export const BudgetView = ({
  project,
  selectedProjectId,
  budgets,
  expenses,
  user,
  handleAddBudgetItemFromCatalog,
  handleAddAdHocBudgetItem,
  handleSaveSection,
  openSourceFile,
  handleUpdateProjectRooms,
  setEditingBudgetItem,
  setDeleteConfirmation,
  setIsInvoiceVisible,
  handleGenerateInvoice,
  isGeneratingInvoice,
}: BudgetViewProps) => {
  const hierarchy = useCatalogHierarchy(user);
  const catalog = useWorkCatalog(user);
  const [openSection, setOpenSection] = useState<SectionId | null>(null);

  const [isAddingBudgetItem, setIsAddingBudgetItem] = useState(false);
  const [addSource, setAddSource] = useState<'catalog' | 'adhoc'>('catalog');

  const [guildId, setGuildId] = useState('');
  const [roomId, setRoomId] = useState('');
  const [type, setType] = useState<CatalogType>('tareas');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [selectedCatalogItemId, setSelectedCatalogItemId] = useState('');
  const [addQty, setAddQty] = useState(1);
  const [measureUnidades, setMeasureUnidades] = useState(1);
  const [measureLargo, setMeasureLargo] = useState(0);
  const [measureAncho, setMeasureAncho] = useState(0);
  const [saveAdHocToCatalog, setSaveAdHocToCatalog] = useState(false);
  const [materialEntryMode, setMaterialEntryMode] = useState<'catalog' | 'manual'>('catalog');
  const [manualConcept, setManualConcept] = useState('');
  const [manualQty, setManualQty] = useState(1);
  const [manualUnit, setManualUnit] = useState('');
  const [manualPrice, setManualPrice] = useState(0);

  const sortedGuilds = useMemo(() => [...hierarchy.guilds].sort((a, b) => a.order - b.order), [hierarchy.guilds]);
  const roomsForGuild = useMemo(() => hierarchy.rooms.filter(r => r.guildId === guildId).sort((a, b) => a.order - b.order), [hierarchy.rooms, guildId]);
  const subcatsForType = useMemo(
    () => hierarchy.subcategories.filter(s => s.guildId === guildId && s.roomId === roomId && s.type === type).sort((a, b) => a.order - b.order),
    [hierarchy.subcategories, guildId, roomId, type]
  );
  const itemsForSubcategory = useMemo(
    () => hierarchy.items.filter(i => i.guildId === guildId && i.roomId === roomId && i.type === type && i.subcategoryId === subcategoryId),
    [hierarchy.items, guildId, roomId, type, subcategoryId]
  );

  useEffect(() => { if (!guildId && sortedGuilds.length > 0) setGuildId(sortedGuilds[0].firebaseId); }, [sortedGuilds, guildId]);
  useEffect(() => {
    if (roomId && !roomsForGuild.some(r => r.firebaseId === roomId)) setRoomId('');
    if (!roomId && roomsForGuild.length > 0) setRoomId(roomsForGuild[0].firebaseId);
  }, [roomsForGuild, roomId]);
  useEffect(() => {
    if (subcategoryId && !subcatsForType.some(s => s.firebaseId === subcategoryId)) setSubcategoryId('');
    if (!subcategoryId && subcatsForType.length > 0) setSubcategoryId(subcatsForType[0].firebaseId);
  }, [subcatsForType, subcategoryId]);
  useEffect(() => {
    if (!itemsForSubcategory.some(i => i.firebaseId === selectedCatalogItemId)) {
      setSelectedCatalogItemId(itemsForSubcategory[0]?.firebaseId || '');
    }
  }, [itemsForSubcategory, selectedCatalogItemId]);

  if (!project) return <div className="p-12 text-center text-slate-400 italic">No hay ningún proyecto seleccionado.</div>;
  const projectBudget = budgets[selectedProjectId] ?? [];
  const projectExpensesForBudget = expenses[selectedProjectId] ?? [];
  const totalPresupuesto = projectBudget.reduce((acc, curr) => acc + curr.total, 0);
  const totalGastos = projectExpensesForBudget.reduce((acc, curr) => acc + curr.total, 0);
  const margen = totalPresupuesto - totalGastos;
  const pctEjecucion = totalPresupuesto > 0 ? Math.min((totalGastos / totalPresupuesto) * 100, 100) : 0;
  const overBudget = totalGastos > totalPresupuesto;

  const vat = vatSummary(projectBudget);
  // Partidas del catálogo anterior: siguen visibles y editables hasta que se retire.
  const oldItems = projectBudget.filter(i => !i.section);
  const tareasItems = oldItems.filter(i => i.tipo !== 'material');
  const materialItems = oldItems.filter(i => i.tipo === 'material');

  const selectedCatalogItem = itemsForSubcategory.find(i => i.firebaseId === selectedCatalogItemId);
  const isM2Task = type === 'tareas' && selectedCatalogItem?.unit === 'm2';
  const measuredTotalM2 = Math.round(measureUnidades * measureLargo * measureAncho * 100) / 100;

  const handleAddFromCatalog = async () => {
    const item = itemsForSubcategory.find(i => i.firebaseId === selectedCatalogItemId);
    if (!item) return;
    const qty = isM2Task ? measuredTotalM2 : addQty;
    const guildName = sortedGuilds.find(g => g.firebaseId === guildId)?.name;
    const roomName = roomsForGuild.find(r => r.firebaseId === roomId)?.name;
    const subcategoryName = subcatsForType.find(s => s.firebaseId === subcategoryId)?.name;
    const success = await handleAddBudgetItemFromCatalog(item, qty, guildName, roomName, subcategoryName);
    if (success) setIsAddingBudgetItem(false);
  };

  const handleAddManualMaterial = async () => {
    const concept = manualConcept.trim();
    const unit = manualUnit.trim();
    if (!concept || !unit) return;
    const guild = sortedGuilds.find(g => g.firebaseId === guildId);
    const room = roomsForGuild.find(r => r.firebaseId === roomId);
    const subcategory = subcatsForType.find(s => s.firebaseId === subcategoryId);
    const success = await handleAddAdHocBudgetItem({ concept, qty: manualQty, unit, price: manualPrice, tipo: 'material', guildId: guild?.firebaseId, guildName: guild?.name, roomId: room?.firebaseId, roomName: room?.name, subcategoryId: subcategory?.firebaseId, subcategoryName: subcategory?.name });
    if (success) {
      setManualConcept('');
      setManualQty(1);
      setManualUnit('');
      setManualPrice(0);
      setIsAddingBudgetItem(false);
    }
  };

  const handleAddAdHoc = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    const concept = formData.get('concept') as string;
    const unit = formData.get('unit') as string;
    const qty = parseFloat(formData.get('qty') as string) || 1;
    const price = parseFloat(formData.get('price') as string) || 0;
    const tipo = formData.get('tipo') as CatalogType;
    const guild = sortedGuilds.find(g => g.firebaseId === guildId);
    const room = roomsForGuild.find(r => r.firebaseId === roomId);
    const subcategory = subcatsForType.find(s => s.firebaseId === subcategoryId);

    const success = await handleAddAdHocBudgetItem({ concept, qty, unit, price, tipo, guildId: guild?.firebaseId, guildName: guild?.name, roomId: room?.firebaseId, roomName: room?.name, subcategoryId: subcategory?.firebaseId, subcategoryName: subcategory?.name });
    if (success) {
      if (saveAdHocToCatalog && guildId && roomId && subcategoryId) {
        await hierarchy.addItem(guildId, roomId, tipo, subcategoryId, {
          description: concept,
          unit,
          price,
        });
      }
      form.reset();
      setIsAddingBudgetItem(false);
    }
  };

  if (openSection && SECTIONS.some(s => s.id === openSection && s.kind === 'pdf')) {
    return (
      <QuoteEditor
        section={openSection}
        items={projectBudget}
        openSourceFile={openSourceFile}
        onSave={handleSaveSection}
        onClose={() => setOpenSection(null)}
      />
    );
  }

  if (openSection && catalog.ready) {
    return (
      <SectionEditor
        section={openSection}
        works={catalog.works}
        items={projectBudget}
        rooms={project.rooms ?? []}
        saveWork={catalog.saveWork}
        onSave={handleSaveSection}
        onClose={() => setOpenSection(null)}
      />
    );
  }

  return (
    <div className="space-y-8">
      {/* Financial summary: 3 cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-blue-600 p-8 rounded-[2rem] shadow-2xl shadow-blue-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-10"><DollarSign size={90} /></div>
          <div className="relative z-10">
            <p className="text-blue-100 text-[10px] font-black uppercase tracking-widest mb-2">Presupuesto</p>
            <p className="text-3xl font-black text-white tracking-tighter mb-1">{totalPresupuesto.toLocaleString('es-ES', {minimumFractionDigits:2})} €</p>
            <p className="text-blue-200 text-[10px] font-bold uppercase tracking-wider">Base imponible · IVA: {vat.vat.toLocaleString('es-ES', {minimumFractionDigits:2})} €</p>
            <p className="text-blue-100 text-[10px] font-bold uppercase tracking-wider mt-1">Total c/IVA: {vat.total.toLocaleString('es-ES', {minimumFractionDigits:2})} €</p>
          </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[2rem] shadow-2xl shadow-slate-200 relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-10"><Receipt size={90} /></div>
          <div className="relative z-10">
            <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest mb-2">Gastos Ejecutados</p>
            <p className={`text-3xl font-black tracking-tighter mb-1 ${overBudget ? 'text-rose-400' : 'text-white'}`}>{totalGastos.toLocaleString('es-ES', {minimumFractionDigits:2})} €</p>
            <div className="mt-3">
              <div className="flex justify-between text-[9px] font-bold text-slate-500 uppercase mb-1">
                <span>Ejecución del presupuesto</span>
                <span className={overBudget ? 'text-rose-400' : 'text-blue-400'}>{pctEjecucion.toFixed(1)}%</span>
              </div>
              <div className="h-2 w-full bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${overBudget ? 'bg-rose-500' : 'bg-blue-500'}`}
                  style={{ width: `${pctEjecucion}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        <div className={`p-8 rounded-[2rem] shadow-2xl relative overflow-hidden ${overBudget ? 'bg-rose-600 shadow-rose-200' : 'bg-emerald-600 shadow-emerald-200'}`}>
          <div className="absolute top-0 right-0 p-6 opacity-10"><AlertCircle size={90} /></div>
          <div className="relative z-10">
            <p className={`text-[10px] font-black uppercase tracking-widest mb-2 ${overBudget ? 'text-rose-100' : 'text-emerald-100'}`}>{overBudget ? 'Desviación (sobre presupuesto)' : 'Margen Disponible'}</p>
            <p className="text-3xl font-black text-white tracking-tighter mb-1">
              {overBudget ? '-' : '+'}{Math.abs(margen).toLocaleString('es-ES', {minimumFractionDigits:2})} €
            </p>
            <p className={`text-[10px] font-bold uppercase tracking-wider mt-1 ${overBudget ? 'text-rose-200' : 'text-emerald-200'}`}>
              {overBudget
                ? `Excedido en ${(totalGastos - totalPresupuesto).toLocaleString('es-ES', {minimumFractionDigits:2})} €`
                : `Quedan ${(totalPresupuesto > 0 ? (100 - pctEjecucion).toFixed(1) : '0')}% del presupuesto`}
            </p>
          </div>
        </div>
      </div>

      <RoomsCard rooms={project.rooms ?? []} onSave={rooms => handleUpdateProjectRooms(selectedProjectId, rooms)} />

      <SectionsPanel items={projectBudget} onOpen={setOpenSection} />

      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={() => setIsInvoiceVisible(true)} disabled={projectBudget.length === 0} className={`${secondaryButton} disabled:opacity-50 disabled:cursor-not-allowed`}>
          Vista previa del presupuesto
        </button>
        <button type="button" onClick={handleGenerateInvoice} disabled={isGeneratingInvoice || projectBudget.length === 0} className={primaryButton}>
          {isGeneratingInvoice ? 'Generando…' : 'Pasar a facturación'}
        </button>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-100/50 overflow-hidden">
        <div className="px-8 py-6 border-b border-slate-50 flex justify-between items-center bg-slate-50/30">
          <h4 className="text-sm font-black text-slate-900 uppercase tracking-widest">Otras partidas (catálogo anterior)</h4>
          {!isAddingBudgetItem ? (
            <button
              onClick={() => setIsAddingBudgetItem(true)}
              className="flex items-center gap-2 text-[10px] font-black text-blue-600 bg-blue-50 px-4 py-2 rounded-xl border border-blue-100 hover:bg-blue-100 transition-colors uppercase tracking-widest"
            >
              <Plus size={14} /> Añadir Partida
            </button>
          ) : (
            <button
              onClick={() => setIsAddingBudgetItem(false)}
              className="flex items-center gap-2 text-[10px] font-black text-slate-400 bg-slate-100 px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-200 transition-colors uppercase tracking-widest"
            >
              <X size={14} /> Cancelar
            </button>
          )}
        </div>

        <AnimatePresence>
          {isAddingBudgetItem && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden bg-blue-50/30 border-b border-blue-100"
            >
              <div className="p-8 space-y-4">
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAddSource('catalog')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${addSource === 'catalog' ? 'bg-slate-900 text-white border-slate-900' : 'text-slate-500 bg-white border-slate-200'}`}>Desde catálogo</button>
                  <button type="button" onClick={() => setAddSource('adhoc')} className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all ${addSource === 'adhoc' ? 'bg-slate-900 text-white border-slate-900' : 'text-slate-500 bg-white border-slate-200'}`}>Crear nuevo</button>
                </div>

                {addSource === 'catalog' ? (
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                     <div className="md:col-span-2 space-y-2">
                       <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Gremio</label>
                       <div className="relative">
                         <select value={guildId} onChange={e => setGuildId(e.target.value)} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none cursor-pointer">
                           {sortedGuilds.map(g => <option key={g.firebaseId} value={g.firebaseId}>{g.name}</option>)}
                         </select>
                         <SelectChevron />
                       </div>
                     </div>
                     <div className="md:col-span-2 space-y-2">
                       <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Estancia</label>
                       <div className="relative">
                         <select value={roomId} onChange={e => setRoomId(e.target.value)} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none cursor-pointer">
                           {roomsForGuild.map(r => <option key={r.firebaseId} value={r.firebaseId}>{r.name}</option>)}
                         </select>
                         <SelectChevron />
                       </div>
                     </div>
                     <div className="md:col-span-2 space-y-2">
                       <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Tipo</label>
                       <div className="relative">
                         <select value={type} onChange={e => { setType(e.target.value as CatalogType); setMaterialEntryMode('catalog'); }} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none cursor-pointer">
                           <option value="tareas">Tareas</option>
                           <option value="material">Material</option>
                         </select>
                         <SelectChevron />
                       </div>
                     </div>
                     <div className="md:col-span-2 space-y-2">
                       <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Subcategoría</label>
                       <div className="relative">
                         <select value={subcategoryId} onChange={e => setSubcategoryId(e.target.value)} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none cursor-pointer">
                           {subcatsForType.map(s => <option key={s.firebaseId} value={s.firebaseId}>{s.name}</option>)}
                         </select>
                         <SelectChevron />
                       </div>
                     </div>
                     {type === 'material' && (
                       <div className="md:col-span-12 flex gap-2">
                         <button type="button" onClick={() => setMaterialEntryMode('catalog')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${materialEntryMode === 'catalog' ? 'bg-slate-900 text-white border-slate-900' : 'text-slate-500 bg-white border-slate-200'}`}>Ítem existente</button>
                         <button type="button" onClick={() => setMaterialEntryMode('manual')} className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${materialEntryMode === 'manual' ? 'bg-slate-900 text-white border-slate-900' : 'text-slate-500 bg-white border-slate-200'}`}>Editar manualmente</button>
                       </div>
                     )}
                     {type === 'material' && materialEntryMode === 'manual' ? (
                       <>
                         <div className="md:col-span-4 space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Concepto</label>
                           <input value={manualConcept} onChange={e => setManualConcept(e.target.value)} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                         </div>
                         <div className="md:col-span-2 space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cant.</label>
                           <input type="number" step="0.01" min="0.01" value={manualQty} onChange={e => setManualQty(parseFloat(e.target.value) || 1)} onFocus={e => e.target.select()} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                         </div>
                         <div className="md:col-span-2 space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Unidad</label>
                           <input value={manualUnit} onChange={e => setManualUnit(e.target.value)} placeholder="ud, m2..." className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                         </div>
                         <div className="md:col-span-2 space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Precio €/unidad</label>
                           <input type="number" step="0.01" min="0" value={manualPrice} onChange={e => setManualPrice(parseFloat(e.target.value) || 0)} onFocus={e => e.target.select()} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                         </div>
                         <div className="md:col-span-2">
                           <button onClick={handleAddManualMaterial} disabled={!manualConcept.trim() || !manualUnit.trim()} className="w-full bg-blue-600 text-white p-3 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:bg-slate-300">
                             Añadir
                           </button>
                         </div>
                       </>
                     ) : (
                       <>
                         <div className="md:col-span-2 space-y-2">
                           <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Ítem</label>
                           <div className="relative">
                             <select value={selectedCatalogItemId} onChange={e => setSelectedCatalogItemId(e.target.value)} disabled={itemsForSubcategory.length === 0} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none disabled:bg-slate-50 cursor-pointer">
                                {itemsForSubcategory.length > 0 ? itemsForSubcategory.map(item => (
                                    <option key={item.firebaseId} value={item.firebaseId}>{item.description} ({item.price}€/{item.unit})</option>
                                )) : <option>Sin ítems</option>}
                             </select>
                             <SelectChevron />
                           </div>
                         </div>
                         {!isM2Task && (
                           <div className="md:col-span-1 space-y-2">
                             <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cant.</label>
                             <input type="number" value={addQty} onChange={e => setAddQty(parseFloat(e.target.value) || 1)} onFocus={e => e.target.select()} className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                           </div>
                         )}
                         <div className="md:col-span-1">
                           <button onClick={handleAddFromCatalog} disabled={!selectedCatalogItemId} className="w-full bg-blue-600 text-white p-3 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 disabled:bg-slate-300">
                             Añadir
                           </button>
                         </div>
                         {isM2Task && (
                           <div className="md:col-span-12 grid grid-cols-2 md:grid-cols-4 gap-4 items-end bg-white p-4 rounded-xl border border-slate-200">
                             <div className="space-y-2">
                               <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Unidades</label>
                               <input type="number" step="1" min="1" value={measureUnidades} onChange={e => setMeasureUnidades(parseFloat(e.target.value) || 1)} onFocus={e => e.target.select()} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                             </div>
                             <div className="space-y-2">
                               <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Longitud (m)</label>
                               <input type="number" step="0.5" min="0" value={measureLargo} onChange={e => setMeasureLargo(parseFloat(e.target.value) || 0)} onFocus={e => e.target.select()} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                             </div>
                             <div className="space-y-2">
                               <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Altura/Anchura (m)</label>
                               <input type="number" step="0.5" min="0" value={measureAncho} onChange={e => setMeasureAncho(parseFloat(e.target.value) || 0)} onFocus={e => e.target.select()} className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                             </div>
                             <div className="space-y-1">
                               <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Total m²</p>
                               <p className="text-lg font-black text-blue-600">{measuredTotalM2.toFixed(2)} m²</p>
                             </div>
                           </div>
                         )}
                       </>
                     )}
                  </div>
                ) : (
                  <form onSubmit={handleAddAdHoc} className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                    <div className="md:col-span-3 space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Concepto</label>
                      <input name="concept" required className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Tipo</label>
                      <div className="relative">
                        <select name="tipo" className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm appearance-none cursor-pointer">
                          <option value="tareas">Tareas</option>
                          <option value="material">Material</option>
                        </select>
                        <SelectChevron />
                      </div>
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Unidad</label>
                      <input name="unit" required placeholder="ud, m2..." className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                    </div>
                    <div className="md:col-span-1 space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Cant.</label>
                      <input name="qty" type="number" step="0.01" min="0.01" defaultValue={1} required className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                    </div>
                    <div className="md:col-span-2 space-y-2">
                      <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest px-1">Precio (€)</label>
                      <input name="price" type="number" step="0.01" min="0" required className="w-full p-3 bg-white border border-slate-200 rounded-xl outline-none focus:ring-4 focus:ring-blue-100 font-bold text-sm" />
                    </div>
                    <div className="md:col-span-2">
                      <button type="submit" className="w-full bg-blue-600 text-white p-3 rounded-xl font-black uppercase text-[10px] tracking-widest hover:bg-blue-700 transition-all shadow-lg shadow-blue-100">
                        Añadir
                      </button>
                    </div>
                    <div className="md:col-span-12">
                      <label className="flex items-center gap-2 text-[10px] font-bold text-slate-500">
                        <input type="checkbox" checked={saveAdHocToCatalog} onChange={e => setSaveAdHocToCatalog(e.target.checked)} />
                        Guardar también en catálogo ({guildId && roomId && subcategoryId ? 'en la subcategoría seleccionada arriba' : 'selecciona antes Gremio/Estancia/Subcategoría en la pestaña "Desde catálogo"'})
                      </label>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {tareasItems.length > 0 && <BudgetItemsList title={TYPE_LABELS.tareas} items={tareasItems} setEditingBudgetItem={setEditingBudgetItem} setDeleteConfirmation={setDeleteConfirmation} />}
        {materialItems.length > 0 && <BudgetItemsList title={TYPE_LABELS.material} items={materialItems} setEditingBudgetItem={setEditingBudgetItem} setDeleteConfirmation={setDeleteConfirmation} />}
      </div>
    </div>
  );
};
