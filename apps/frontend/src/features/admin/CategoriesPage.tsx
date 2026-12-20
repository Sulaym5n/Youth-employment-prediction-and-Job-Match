import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Alert, Badge, Button, Checkbox, Input, Modal, PageHeader, Textarea, useToast } from '@/components/ui';
import { errorMessage, get, patch, post } from '@/services/api';
import { DataTable } from './Table';

interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  _count: { vacancies: number };
}

export function CategoriesPage() {
  const list = useQuery({ queryKey: ['admin-categories'], queryFn: () => get<AdminCategory[]>('/admin/categories') });
  const [editing, setEditing] = useState<AdminCategory | 'new' | null>(null);
  return (
    <>
      <PageHeader title="Job categories" description="Categories used to classify vacancies and job-seeker preferences. Inactive categories are hidden from new vacancies." actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setEditing('new')}>New category</Button>} />
      <DataTable
        rows={list.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No categories yet"
        columns={[
          { header: 'Name', cell: (c) => <><p className="font-medium">{c.name}</p>{c.description && <p className="text-xs text-slate-500">{c.description}</p>}</> },
          { header: 'Vacancies', cell: (c) => c._count.vacancies },
          { header: 'Status', cell: (c) => <Badge tone={c.isActive ? 'emerald' : 'slate'}>{c.isActive ? 'Active' : 'Inactive'}</Badge> },
          { header: '', cell: (c) => <Button size="sm" variant="outline" onClick={() => setEditing(c)}>Edit</Button> },
        ]}
      />
      {editing && <CategoryModal category={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}

function CategoryModal({ category, onClose }: { category: AdminCategory | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [isActive, setIsActive] = useState(category?.isActive ?? true);
  const m = useMutation({
    mutationFn: () => {
      const body = { name: name.trim(), description: description.trim() || undefined, isActive };
      return category ? patch(`/admin/categories/${category.id}`, body) : post('/admin/categories', body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-categories'] });
      qc.invalidateQueries({ queryKey: ['categories'] });
      toast.success(category ? 'Category updated' : 'Category created');
      onClose();
    },
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={category ? 'Edit category' : 'New category'}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={m.isPending} disabled={name.trim().length < 2} onClick={() => m.mutate()}>Save</Button></>}
    >
      <div className="space-y-4">
        <Input label="Name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        <Textarea label="Description" rows={3} maxLength={300} value={description} onChange={(e) => setDescription(e.target.value)} />
        <Checkbox label="Active" description="Employers can choose this category for new vacancies." checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
        {m.isError && <Alert tone="error">{errorMessage(m.error)}</Alert>}
      </div>
    </Modal>
  );
}
