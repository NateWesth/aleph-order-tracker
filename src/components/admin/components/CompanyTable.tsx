
import { Button } from "@/components/ui/button";
import { Building2, Copy, Edit, Mail, Phone, Trash2, UserRound, UserRoundCog } from "lucide-react";

interface Company {
  id: string;
  name: string;
  code: string;
  contact_person?: string;
  email?: string;
  phone?: string;
  address?: string;
  vat_number?: string;
  account_manager?: string;
  created_at: string;
  purchasing_invoicing_user_id?: string | null;
}

interface CompanyTableProps {
  companies: Company[];
  onCopyCode: (code: string) => void;
  onEditCompany: (company: Company) => void;
  onDeleteCompany: (company: Company) => void;
  onAssignCompany?: (company: Company) => void;
  assignmentNames?: Record<string, string>;
}

export default function CompanyTable({ companies, onCopyCode, onEditCompany, onDeleteCompany, onAssignCompany, assignmentNames = {} }: CompanyTableProps) {
  if (companies.length === 0) {
    return (
      <div className="rounded-md border-2 border-dashed border-border bg-card/45 py-12 text-center text-muted-foreground">
        <Building2 className="mx-auto mb-3 h-10 w-10 opacity-40" />
        <p className="font-semibold text-foreground">No clients found</p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-border bg-card">
      <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_110px] gap-4 border-b border-border bg-muted/30 px-4 py-2 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground lg:grid"><span>Customer</span><span>Contact details</span><span>Purchasing & invoicing</span><span className="text-right">Actions</span></div>
      {companies.map(company => <article key={company.id} className="grid min-w-0 gap-3 border-b border-border px-4 py-3 last:border-0 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1fr)_110px] lg:items-center">
        <div className="min-w-0"><h3 className="break-words text-sm font-semibold">{company.name}</h3><button onClick={() => onCopyCode(company.code)} className="mt-1 inline-flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground hover:text-primary" aria-label={`Copy code ${company.code}`}>{company.code}<Copy className="h-3 w-3" /></button></div>
        <div className="min-w-0 space-y-1 text-xs text-muted-foreground"><p className="break-words">{company.contact_person || "No contact assigned"}</p><p className="break-all">{company.email || "No email"}</p><p>{company.phone || "No phone"}</p></div>
        <div className="min-w-0">{onAssignCompany ? <Button variant="ghost" size="sm" className="h-auto max-w-full justify-start px-0 py-1 text-xs" onClick={() => onAssignCompany(company)}><UserRoundCog className="mr-1.5 h-3.5 w-3.5 shrink-0" /><span className="truncate">{company.purchasing_invoicing_user_id ? assignmentNames[company.purchasing_invoicing_user_id] || "Linked user" : "Unassigned"}</span></Button> : <span className="text-xs text-muted-foreground">{company.account_manager || "–"}</span>}</div>
        <div className="flex justify-end gap-1">{onAssignCompany && <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onAssignCompany(company)} aria-label={`Assign purchasing and invoicing for ${company.name}`}><UserRoundCog className="h-3.5 w-3.5" /></Button>}<Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onEditCompany(company)} aria-label={`Edit ${company.name}`}><Edit className="h-3.5 w-3.5" /></Button><Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={() => onDeleteCompany(company)} aria-label={`Delete ${company.name}`}><Trash2 className="h-3.5 w-3.5" /></Button></div>
      </article>)}
    </div>
  );
}
