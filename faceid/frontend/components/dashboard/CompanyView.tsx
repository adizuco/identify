import React from 'react';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import i18n from '@/lib/i18n';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/Table';
import { Edit2, MapPin, Plus } from 'lucide-react';

// Dynamic import for Map to avoid SSR issues
const CompanyMap = dynamic(() => import('@/components/CompanyMap'), { 
    ssr: false,
    loading: () => <div className="h-full w-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 font-medium animate-pulse rounded-2xl">{i18n.t('common.map_loading')}</div>
});

interface CompanyViewProps {
  companies: any[];
  onAddCompany: () => void;
  onEditCompany: (company: any) => void;
}

export default function CompanyView({ companies, onAddCompany, onEditCompany }: CompanyViewProps) {
  const { t } = useTranslation();

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{t('companies.title')}</h2>
        <Button onClick={onAddCompany} className="gap-2">
            <Plus className="h-4 w-4" />
            {t('companies.add_button')}
        </Button>
      </div>

      <Card className="overflow-hidden flex flex-col border-0 shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 dark:bg-slate-900 max-h-[400px]">
          <div className="overflow-auto flex-1">
              <Table>
                  <TableHeader className="sticky top-0 bg-slate-50 dark:bg-slate-900 z-10 shadow-sm">
                      <TableRow className="dark:border-slate-800">
                          <TableHead className="w-[80px]">{t('companies.table.id')}</TableHead>
                          <TableHead>{t('companies.table.name')}</TableHead>
                          <TableHead>{t('companies.table.admin')}</TableHead>
                          <TableHead className="text-right">{t('companies.table.location')}</TableHead>
                          <TableHead className="text-right">{t('companies.table.actions')}</TableHead>
                      </TableRow>
                  </TableHeader>
                  <TableBody>
                      {companies.map((company) => (
                          <TableRow key={company.id} className="group cursor-pointer hover:bg-slate-50/80 dark:hover:bg-slate-800/80 transition-colors" onClick={() => onEditCompany(company)}>
                              <TableCell className="font-medium text-slate-500 dark:text-slate-400">#{company.id}</TableCell>
                              <TableCell className="font-semibold text-slate-900 dark:text-white">{company.name}</TableCell>
                              <TableCell>
                                  <div className="flex items-center gap-2">
                                      <div className="h-6 w-6 rounded-full bg-indigo-100 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center text-xs font-bold">
                                          {company.admin_name?.charAt(0) || '?'}
                                      </div>
                                      <span className="text-sm text-slate-600 dark:text-slate-300">{company.admin_name || 'Admin yo\'q'}</span>
                                  </div>
                              </TableCell>
                              <TableCell className="text-right text-xs text-slate-500 dark:text-slate-400">
                                  {company.address || `${company.lat.toFixed(4)}, ${company.lon.toFixed(4)}`}
                              </TableCell>
                              <TableCell className="text-right">
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:text-indigo-600 dark:text-slate-500 dark:hover:text-indigo-400">
                                      <Edit2 className="h-4 w-4" />
                                  </Button>
                              </TableCell>
                          </TableRow>
                      ))}
                  </TableBody>
              </Table>
          </div>
      </Card>

      {/* Map Container */}
      <div className="h-[400px]">
          <div className="h-full w-full rounded-2xl shadow-2xl border-4 border-white dark:border-slate-800 overflow-hidden relative ring-1 ring-slate-200/50 dark:ring-slate-700/50">
              <CompanyMap companies={companies} />

              <div className="absolute bottom-4 left-4 right-4 bg-white/90 dark:bg-slate-900/90 backdrop-blur-sm p-3 rounded-xl shadow-lg border border-white/50 dark:border-slate-800/50 z-[400]">
                  <div className="flex items-center gap-3">
                      <div className="p-2 bg-indigo-600 rounded-lg text-white shadow-md">
                          <MapPin className="h-5 w-5" />
                      </div>
                      <div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-medium uppercase tracking-wider">{t('companies.map.total_objects')}</p>
                          <p className="text-xl font-bold text-slate-900 dark:text-white">{companies.length}</p>
                      </div>
                  </div>
              </div>
          </div>
      </div>
    </div>
  );
}
