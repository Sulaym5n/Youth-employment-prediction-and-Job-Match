import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Upload } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alert, Button, Modal, Select, Textarea, useToast } from '@/components/ui';
import { errorMessage, get, post } from '@/services/api';
import type { CvFile, SeekerApplication, Vacancy } from '@/types/api';

const ACCEPT = '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export function ApplyModal({ job, open, onClose }: { job: Vacancy; open: boolean; onClose: () => void }) {
  const toast = useToast();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const cvs = useQuery({ queryKey: ['cvs'], queryFn: () => get<CvFile[]>('/job-seekers/me/cvs'), enabled: open });
  const [cvChoice, setCvChoice] = useState<string>(''); // '' = default, 'upload' = new file
  const [cvFile, setCvFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverText, setCoverText] = useState('');

  const apply = useMutation({
    mutationFn: () => {
      const fd = new FormData();
      if (cvChoice === 'upload' && cvFile) fd.append('cv', cvFile);
      else if (cvChoice) fd.append('cvId', cvChoice);
      if (coverFile) fd.append('coverLetter', coverFile);
      if (coverText.trim()) fd.append('coverLetterText', coverText.trim());
      return post<SeekerApplication>(`/jobs/${job.id}/applications`, fd);
    },
    onSuccess: (app) => {
      toast.success('Application submitted. Good luck!');
      qc.invalidateQueries({ queryKey: ['job', job.id] });
      qc.invalidateQueries({ queryKey: ['applications'] });
      onClose();
      navigate(`/seeker/applications/${app.id}`);
    },
  });

  const hasCvs = (cvs.data?.length ?? 0) > 0;
  const needsUpload = cvChoice === 'upload' || (!hasCvs && cvs.isSuccess);
  const tooBig = (f: File | null) => !!f && f.size > 5 * 1024 * 1024;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Apply for ${job.title}`}
      description={job.company.name}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={apply.isPending} disabled={(needsUpload && !cvFile) || tooBig(cvFile) || tooBig(coverFile)} onClick={() => apply.mutate()}>
            Submit application
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {apply.isError && <Alert tone="error">{errorMessage(apply.error)}</Alert>}
        {hasCvs && (
          <Select
            label="CV"
            value={cvChoice}
            onChange={(e) => setCvChoice(e.target.value)}
            options={[
              ...cvs.data!.map((c) => ({ value: c.isDefault ? '' : c.id, label: `${c.originalName}${c.isDefault ? ' (default)' : ''}` })),
              { value: 'upload', label: 'Upload a different CV…' },
            ]}
          />
        )}
        {needsUpload && (
          <FilePicker label="Upload your CV" required file={cvFile} onChange={setCvFile} hint="PDF, DOC or DOCX, up to 5 MB" />
        )}
        <FilePicker label="Cover letter file (optional)" file={coverFile} onChange={setCoverFile} hint="PDF, DOC or DOCX, up to 5 MB" />
        <Textarea label="Message to the employer (optional)" rows={5} maxLength={5000} value={coverText} onChange={(e) => setCoverText(e.target.value)} placeholder="Briefly explain why you are a good fit for this job." />
        <p className="text-xs text-slate-500">
          Your profile, CV and cover letter will be shared with {job.company.name} only. Keep your <Link to="/seeker/profile" className="underline">profile</Link> up to date for the best results.
        </p>
      </div>
    </Modal>
  );
}

function FilePicker({ label, file, onChange, hint, required }: { label: string; file: File | null; onChange: (f: File | null) => void; hint: string; required?: boolean }) {
  const tooBig = file && file.size > 5 * 1024 * 1024;
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="text-red-600">*</span>}
      </p>
      <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3 hover:border-brand-400 dark:border-slate-700">
        {file ? <FileText className="h-5 w-5 text-brand-600" /> : <Upload className="h-5 w-5 text-slate-400" />}
        <span className="flex-1 truncate text-sm">{file ? file.name : 'Choose a file'}</span>
        <input type="file" accept={ACCEPT} className="sr-only" onChange={(e) => onChange(e.target.files?.[0] ?? null)} />
      </label>
      <p className={tooBig ? 'mt-1 text-xs text-red-600' : 'mt-1 text-xs text-slate-500'}>{tooBig ? 'This file is larger than 5 MB' : hint}</p>
    </div>
  );
}
