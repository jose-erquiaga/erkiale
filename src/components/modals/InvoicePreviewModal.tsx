import React from 'react';
import { FileText, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import type { Project, CompanyInfo, BudgetItem } from '../../types';
import { groupItemsByGuildAndRoom } from '../../lib/groupBudgetItems';
import { vatSummary } from '../../lib/budgetSections';
import { SectionsDocument } from '../budget/SectionsDocument';
import logo from '../../assets/logo.jpg';

interface InvoicePreviewModalProps {
  isInvoiceVisible: boolean;
  setIsInvoiceVisible: (value: boolean) => void;
  activeTab: string;
  invoices: Record<number | string, BudgetItem[]>;
  budgets: Record<number | string, BudgetItem[]>;
  selectedProjectId: string;
  selectedProject: Project | null;
  companyInfo: CompanyInfo;
}

export const InvoicePreviewModal = ({
  isInvoiceVisible,
  setIsInvoiceVisible,
  activeTab,
  invoices,
  budgets,
  selectedProjectId,
  selectedProject,
  companyInfo,
}: InvoicePreviewModalProps) => (
  <AnimatePresence>
    {isInvoiceVisible && (
      <div className="fixed inset-0 z-[200] flex items-center justify-center p-0 md:p-6 bg-[#0F172A]/80 backdrop-blur-md overflow-y-auto">
        <motion.div initial={{ opacity: 0, y: 50 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 50 }} className="bg-white w-full max-w-4xl min-h-screen md:min-h-[auto] md:rounded-[2.5rem] shadow-2xl relative">
          <div className="p-8 border-b flex justify-between items-center sticky top-0 bg-white/80 backdrop-blur z-20 print:hidden md:rounded-t-[2.5rem]">
            <h3 className="text-sm font-black uppercase tracking-widest">Vista Previa de {activeTab === 'billing' ? 'Factura' : 'Presupuesto'}</h3>
            <div className="flex gap-2">
              <button onClick={() => {
                const content = document.getElementById('invoice-content');
                if (!content) return;
                const pw = window.open('', '_blank', 'width=900,height=700');
                if (!pw) return;
                const pdoc = pw.document;
                pdoc.open();
                pdoc.write('<!DOCTYPE html>');
                pdoc.close();
                pdoc.documentElement.lang = 'es';
                const head = pdoc.head;
                const meta = pdoc.createElement('meta'); meta.setAttribute('charset', 'UTF-8'); head.appendChild(meta);
                const title = pdoc.createElement('title'); title.textContent = 'Erkiale'; head.appendChild(title);

                // Reuse the app's own compiled stylesheets instead of an external
                // CDN so the print output matches the on-screen preview exactly.
                const styleNodes = document.querySelectorAll('link[rel="stylesheet"], style');
                const stylesheetsLoaded = Array.from(styleNodes).map(node => {
                  const clone = node.cloneNode(true) as HTMLLinkElement | HTMLStyleElement;
                  head.appendChild(clone);
                  if (clone.tagName === 'LINK') {
                    return new Promise<void>(resolve => {
                      clone.addEventListener('load', () => resolve());
                      clone.addEventListener('error', () => resolve());
                    });
                  }
                  return Promise.resolve();
                });

                const style = pdoc.createElement('style'); style.textContent = '@page{size:A4 portrait;margin:12mm 14mm;}body{font-family:sans-serif;background:white;}' +
                  'tr[data-item-row]{page-break-inside:avoid;break-inside:avoid;}' +
                  'tr[data-group-header]{page-break-after:avoid;break-after:avoid;page-break-inside:avoid;break-inside:avoid;}';
                head.appendChild(style);
                pdoc.body.appendChild(content.cloneNode(true));

                Promise.all(stylesheetsLoaded).then(() => {
                  pw.focus();
                  pw.print();
                });
              }} className="px-5 py-2.5 bg-blue-600 text-white rounded-xl text-[10px] font-black uppercase flex items-center gap-2 shadow-lg shadow-blue-100">
                <FileText size={14}/> Imprimir / PDF
              </button>
              <button onClick={() => setIsInvoiceVisible(false)} className="p-2.5 bg-slate-100 text-slate-500 rounded-xl hover:bg-slate-200 transition-all">
                <X size={20}/>
              </button>
            </div>
          </div>

          {(() => {
            const isInvoice = activeTab === 'billing';
            const docItems = (isInvoice ? invoices : budgets)[selectedProjectId] || [];
            const sectionItems = docItems.filter(i => i.section);
            const oldItems = docItems.filter(i => !i.section);
            const vat = vatSummary(docItems);
            const total = vat.total;
            const docYear = new Date().getFullYear();
            const docNum = String(selectedProject?.id || 0).slice(-4);
            const docDate = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
            return (
            <div id="invoice-content" className="p-12 text-slate-900 bg-white min-h-[29.7cm] font-sans">

              {/* Header: Logo + Company */}
              <div className="flex justify-between items-start mb-8">
                <img src={logo} alt="Erkiale" style={{width:'112px',height:'80px',objectFit:'contain',display:'block',mixBlendMode:'multiply'}} />
                <div className="text-right text-[11px] leading-relaxed text-slate-700">
                  <p className="text-sm font-bold text-slate-900 mb-0.5">{companyInfo.name}</p>
                  {companyInfo.cif && <p>{companyInfo.cif}</p>}
                  {companyInfo.address && <p>{companyInfo.address}</p>}
                  {companyInfo.city && <p>{companyInfo.city}</p>}
                  {companyInfo.phone && <p>Telf. {companyInfo.phone}</p>}
                  {companyInfo.email && <p>{companyInfo.email}</p>}
                </div>
              </div>

              {/* Thin separator */}
              <div className="border-t border-slate-300 mb-8" />

              {/* Cliente + Factura/Presupuesto */}
              <div className="grid grid-cols-2 gap-12 mb-8">
                <div>
                  <p className="text-sm font-bold text-slate-900 mb-3 uppercase">Cliente</p>
                  <p className="text-[12px] font-black text-slate-900 uppercase mb-1">{selectedProject?.clientName || '—'}</p>
                  <div className="text-[11px] leading-snug text-slate-700 space-y-0.5">
                    <p>{selectedProject?.clientCIF || ''}</p>
                    <p>{selectedProject?.clientAddress || ''}</p>
                    {selectedProject?.clientEmail && <p className="lowercase">{selectedProject.clientEmail}</p>}
                    {selectedProject?.clientPhone && <p>{selectedProject.clientPhone}</p>}
                  </div>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900 mb-3 uppercase">{isInvoice ? 'Factura' : 'Presupuesto'}</p>
                  <table className="text-[11px] w-full">
                    <tbody>
                      <tr>
                        <td className="text-slate-600 py-0.5 pr-4">Nº de {isInvoice ? 'factura' : 'presupuesto'}</td>
                        <td className="font-bold text-right">{docYear}/{docNum}</td>
                      </tr>
                      <tr>
                        <td className="text-slate-600 py-0.5 pr-4">Fecha {isInvoice ? 'factura' : 'presupuesto'}</td>
                        <td className="font-bold text-right">{docDate}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Blue separator line */}
              <div className="h-0.5 bg-blue-500 mb-0" />

              {sectionItems.length > 0 && <SectionsDocument items={sectionItems} />}

              {/* Partidas del catálogo anterior */}
              {oldItems.length > 0 && <table className="w-full text-[11px] mb-8">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="py-3 text-left font-semibold text-slate-600">Conceptos</th>
                    <th className="py-3 text-right font-semibold text-slate-600 w-16">Cant.</th>
                    <th className="py-3 text-right font-semibold text-slate-600 w-28">Precio uni.</th>
                    <th className="py-3 text-right font-semibold text-slate-600 w-16">Imp.</th>
                    <th className="py-3 text-right font-semibold text-slate-600 w-28">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(['tareas', 'material'] as const).map(group => {
                    const groupItems = oldItems.filter(item => (group === 'material' ? item.tipo === 'material' : item.tipo !== 'material'));
                    if (groupItems.length === 0) return null;
                    const guildGroups = groupItemsByGuildAndRoom(groupItems);
                    return (
                      <React.Fragment key={group}>
                        <tr data-group-header="true">
                          <td colSpan={5} className="pt-4 pb-1 text-[12px] font-black text-slate-600 uppercase tracking-widest">
                            {group === 'material' ? 'Material' : (isInvoice ? 'Tareas realizadas' : 'Tareas a realizar')}
                          </td>
                        </tr>
                        {guildGroups.map(g => (
                          <React.Fragment key={g.guildName}>
                            <tr data-group-header="true">
                              <td colSpan={5} className="pt-2 pb-1 pl-2 text-[11px] font-black text-blue-600 uppercase tracking-widest">
                                <div className="flex justify-between">
                                  <span>{g.guildName}</span>
                                  <span>{g.total.toFixed(2)} €</span>
                                </div>
                              </td>
                            </tr>
                            {g.rooms.map(r => (
                              <React.Fragment key={r.roomName}>
                                <tr data-group-header="true">
                                  <td colSpan={5} className="pb-1 pl-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">{r.roomName}</td>
                                </tr>
                                {r.subcategories.map(s => (
                                  <React.Fragment key={s.subcategoryName}>
                                    <tr data-group-header="true">
                                      <td colSpan={5} className="pb-1 pl-6 text-[9px] font-black text-slate-500 uppercase tracking-widest">{s.subcategoryName}</td>
                                    </tr>
                                    {s.items.map(item => (
                                      <tr key={item.firebaseId ?? item.id} className="border-b border-slate-100" data-item-row="true">
                                        <td className="py-4 pr-4 pl-6">
                                          <p className="text-[9px] font-medium text-slate-900">{item.concept}</p>
                                          {item.description && (
                                            <p className="text-[10px] text-slate-600 mt-1 leading-snug whitespace-pre-line">{item.description}</p>
                                          )}
                                        </td>
                                        <td className="py-4 text-right text-slate-700">{item.qty.toFixed(2)}</td>
                                        <td className="py-4 text-right text-slate-700">{item.price.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</td>
                                        <td className="py-4 text-right text-slate-700">21%</td>
                                        <td className="py-4 text-right text-slate-900">{(item.price * item.qty * 1.21).toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</td>
                                      </tr>
                                    ))}
                                  </React.Fragment>
                                ))}
                              </React.Fragment>
                            ))}
                          </React.Fragment>
                        ))}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>}

              {/* Blue separator line */}
              <div className="h-0.5 bg-blue-500 mb-6" />

              {/* Totals */}
              <div className="flex justify-end mb-12">
                <div className="w-72 text-[12px] space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-slate-600">Base Imponible</span>
                    <span className="font-medium">{vat.base.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                  </div>
                  {vat.rates.map(r => (
                    <div key={r.rate} className="flex justify-between">
                      <span className="text-slate-600">IVA {String(r.rate).replace('.', ',')}%{vat.rates.length > 1 && ` sobre ${r.base.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €`}</span>
                      <span className="font-medium">{r.vat.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                    </div>
                  ))}
                  <div className="border-b border-slate-200" />
                  <div className="flex justify-between pt-1">
                    <span className="font-bold text-slate-900">Total</span>
                    <span className="font-bold text-slate-900">{total.toLocaleString('es-ES', { minimumFractionDigits: 2 })} €</span>
                  </div>
                </div>
              </div>

              {/* Payment methods */}
              <div className="mb-12 text-[11px]">
                <p className="font-semibold text-slate-700 mb-1">Métodos de pago</p>
                <p className="text-slate-600">Transferencia bancaria al número de cuenta <span className="font-bold text-slate-900">ES38 0182 1078 8602 0152 6785</span></p>
                {total < 1000 && (
                  <p className="text-slate-600 mt-1">O en efectivo</p>
                )}
              </div>

              {/* Footer */}
              <div className="flex justify-between items-center text-[10px] text-slate-400 border-t border-slate-100 pt-4">
                <span>B92898287</span>
                <span>1 / 1</span>
              </div>
            </div>
            );
          })()}
        </motion.div>
      </div>
    )}
  </AnimatePresence>
);
