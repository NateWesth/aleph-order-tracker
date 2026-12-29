import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Plus, Search, Users, Building2, RefreshCw } from "lucide-react";
import DirectoryHeader from "./components/DirectoryHeader";
import { Input } from "@/components/ui/input";

import CompanyForm, { companySchema, type CompanyFormValues } from "./components/CompanyForm";
import CompanyTable from "./components/CompanyTable";
import DeleteCompanyDialog from "./components/DeleteCompanyDialog";
import { useCompanyData } from "./hooks/useCompanyData";
import { generateCompanyCode, copyToClipboard } from "./utils/companyUtils";
import { PageSkeleton } from "@/components/ui/PageSkeleton";
import ClientInviteDialog from "./ClientInviteDialog";
import ClientOrderAssignmentDialog, { type AssignmentClient, type AssignmentMember } from "./ClientOrderAssignmentDialog";
import { readAllRows } from "@/lib/readAllRows";

export default function ClientCompaniesPage() {
  const { companies, loading, refetch, isAdmin } = useCompanyData();
  const [assignmentCompany, setAssignmentCompany] = useState<AssignmentClient | null>(null);
  const [assignmentTeam, setAssignmentTeam] = useState<AssignmentMember[]>([]);
  const [teamLoading, setTeamLoading] = useState(true);
  const [teamError, setTeamError] = useState<string | null>(null);
  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    setTeamLoading(true);
    setTeamError(null);
    readAllRows<AssignmentMember>((from, to) => supabase.from("profiles").select("id, full_name, email").eq("approved", true).order("full_name").order("id").range(from, to))
      .then(rows => { if (active) setAssignmentTeam(rows); })
      .catch(() => { if (active) setTeamError("Could not load approved users. Reopen Clients to try again."); })
      .finally(() => { if (active) setTeamLoading(false); });
    return () => { active = false; };
  }, [isAdmin]);
  const { toast } = useToast();
  const [isNewCompanyDialogOpen, setIsNewCompanyDialogOpen] = useState(false);
  const [isEditCompanyDialogOpen, setIsEditCompanyDialogOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState<any>(null);
  const [syncing, setSyncing] = useState(false);

  const syncFromZoho = async () => {
    setSyncing(true);
    try {
      const { data, error } = await supabase.functions.invoke("zoho-sync", { body: { sync_type: "contacts" } });
      if (error) {
        const details = (error as any).context?.text ? await (error as any).context.text() : error.message;
        throw new Error(details);
      }
      await refetch();
      toast({ title: "Clients updated from Zoho", description: `${data?.synced ?? data?.total_synced ?? "All"} clients checked. Duplicates are merged automatically.` });
    } catch (e: any) {
      toast({ title: "Zoho sync failed", description: e?.message || String(e), variant: "destructive" });
    } finally {
      setSyncing(false);
    }
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [companyToDelete, setCompanyToDelete] = useState<any>(null);
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false);

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: {
      name: "",
      contact_person: "",
      email: "",
      phone: "",
      address: "",
      vat_number: "",
      account_manager: "",
    },
  });

  // Handle form submission for new company
  const onSubmit = async (data: CompanyFormValues) => {
    try {
      const newCompany = {
        name: data.name,
        code: generateCompanyCode(),
        contact_person: data.contact_person,
        email: data.email,
        phone: data.phone,
        address: data.address,
        vat_number: data.vat_number,
        account_manager: data.account_manager,
      };

      const { error } = await supabase
        .from('companies')
        .insert(newCompany);

      if (error) throw error;

      await refetch();
      setIsNewCompanyDialogOpen(false);
      form.reset();

      toast({
        title: "Company Added",
        description: `${data.name} has been added successfully with code ${newCompany.code}.`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to add company: " + error.message,
        variant: "destructive",
      });
    }
  };

  // Handle edit company
  const handleEditCompany = (company: any) => {
    setEditingCompany(company);
    form.reset({
      name: company.name,
      contact_person: company.contact_person || "",
      email: company.email || "",
      phone: company.phone || "",
      address: company.address || "",
      vat_number: company.vat_number || "",
      account_manager: company.account_manager || "",
    });
    setIsEditCompanyDialogOpen(true);
  };

  // Handle update company
  const handleUpdateCompany = async (data: CompanyFormValues) => {
    if (!editingCompany) return;

    try {
      const { error } = await supabase
        .from('companies')
        .update({
          name: data.name,
          contact_person: data.contact_person,
          email: data.email,
          phone: data.phone,
          address: data.address,
          vat_number: data.vat_number,
          account_manager: data.account_manager,
        })
        .eq('id', editingCompany.id);

      if (error) throw error;

      await refetch();
      setIsEditCompanyDialogOpen(false);
      setEditingCompany(null);
      form.reset();

      toast({
        title: "Company Updated",
        description: `${data.name} has been updated successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to update company: " + error.message,
        variant: "destructive",
      });
    }
  };

  // Handle delete company
  const handleDeleteCompany = async () => {
    if (!companyToDelete) return;

    try {
      const { error } = await supabase
        .from('companies')
        .delete()
        .eq('id', companyToDelete.id);

      if (error) throw error;

      await refetch();
      setDeleteDialogOpen(false);
      setCompanyToDelete(null);

      toast({
        title: "Company Deleted",
        description: `${companyToDelete.name} has been deleted successfully.`,
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: "Failed to delete company: " + error.message,
        variant: "destructive",
      });
    }
  };

  // Reset form when dialog closes
  const handleDialogClose = () => {
    form.reset();
    setIsNewCompanyDialogOpen(false);
    setIsEditCompanyDialogOpen(false);
    setEditingCompany(null);
  };

  // Filter companies based on search term
  const filteredCompanies = companies.filter(company => 
    company.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    company.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    company.contact_person?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    company.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return <PageSkeleton variant="table" />;
  }

  return (
    <div className="aleph-page-workspace aleph-clients-workspace space-y-3">
      <DirectoryHeader
        title="Clients"
        icon={Building2}
        description="Companies you supply, their codes and portal invites."
        stats={[{ label: "clients", value: filteredCompanies.length, icon: Building2 }]}
        actions={
          <>
            <Button variant="outline" onClick={() => void syncFromZoho()} disabled={syncing}>
              <RefreshCw className={`h-4 w-4 mr-2 ${syncing ? "animate-spin" : ""}`} />
              {syncing ? "Syncing…" : "Sync from Zoho"}
            </Button>
            <Button variant="outline" onClick={() => setInviteDialogOpen(true)}>
              <Users className="h-4 w-4 mr-2" />
              Invite Client
            </Button>
            <Button onClick={() => setIsNewCompanyDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Add Client
            </Button>
          </>
        }
        toolbar={
          <div className="relative w-full sm:max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search clients..."
              className="pl-9"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        }
      />

      <CompanyTable 
        onAssignCompany={isAdmin ? setAssignmentCompany : undefined}
        assignmentNames={Object.fromEntries(assignmentTeam.map(member => [member.id, member.full_name || member.email || "Team member"]))}
        companies={filteredCompanies.map(company => ({
          ...company,
          created_at: company.created_at || new Date().toISOString()
        }))}
        onCopyCode={(code) => copyToClipboard(code, toast)}
        onEditCompany={handleEditCompany}
        onDeleteCompany={(company) => {
          setCompanyToDelete(company);
          setDeleteDialogOpen(true);
        }}
      />

      

      {/* New Company Dialog */}
      <Dialog open={isNewCompanyDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add New Client Company</DialogTitle>
          </DialogHeader>
          <CompanyForm form={form} onSubmit={onSubmit} />
        </DialogContent>
      </Dialog>

      {/* Edit Company Dialog */}
      <Dialog open={isEditCompanyDialogOpen} onOpenChange={handleDialogClose}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Company</DialogTitle>
          </DialogHeader>
          <CompanyForm form={form} onSubmit={handleUpdateCompany} isEdit />
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <DeleteCompanyDialog 
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        company={companyToDelete}
        onConfirm={handleDeleteCompany}
      />

      {/* Client Invite Dialog */}
      {isAdmin && <ClientOrderAssignmentDialog company={assignmentCompany} team={assignmentTeam} teamLoading={teamLoading} teamError={teamError} onClose={() => setAssignmentCompany(null)} onSaved={refetch} />}
      <ClientInviteDialog
        open={inviteDialogOpen}
        onOpenChange={setInviteDialogOpen}
      />
    </div>
  );
}
