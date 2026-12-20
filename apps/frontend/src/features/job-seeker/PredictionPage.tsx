import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Info } from 'lucide-react';
import { Alert, Button, ButtonLink, Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { errorMessage, errorStatus, get, post } from '@/services/api';
import type { EmploymentPrediction, Prediction } from '@/types/api';

const LABEL: Record<EmploymentPrediction, string> = {
  EMPLOYED: 'Employed',
  UNEMPLOYED: 'Unemployed (looking for work)',
  NOT_IN_LABOUR_FORCE: 'Outside the labour force',
};
const COLOR: Record<EmploymentPrediction, string> = { EMPLOYED: 'bg-emerald-500', UNEMPLOYED: 'bg-amber-500', NOT_IN_LABOUR_FORCE: 'bg-slate-400' };

export function PredictionPage() {
  const qc = useQueryClient();
  const status = useQuery({ queryKey: ['prediction-status'], queryFn: () => get<{ available: boolean; serviceReachable: boolean }>('/predictions/status') });
  const history = useQuery({ queryKey: ['predictions'], queryFn: () => get<{ disclaimer: string; items: Prediction[] }>('/predictions/history') });
  const run = useMutation({ mutationFn: () => post<Prediction>('/predictions'), onSuccess: () => qc.invalidateQueries({ queryKey: ['predictions'] }) });

  const latest = run.data ?? history.data?.items[0];
  const disclaimer = run.data?.disclaimer ?? history.data?.disclaimer;

  return (
    <>
      <PageHeader title="Employment outlook" description="A statistical view based on the 2018 Gambia Labour Force Survey." />
      <Alert tone="warning" className="mb-6" title="Please read before using">
        This is not a prediction about you personally. The model only knows your age, sex, region and education level, and shows how people with those characteristics were distributed in 2018. Your skills, experience and effort are not part of it, and the labour market has changed since 2018.
      </Alert>

      {status.data && !status.data.available && (
        <Alert tone="info" className="mb-6" title="The outlook model is not available yet">
          {status.data.serviceReachable
            ? 'The model has not been trained on the Labour Force Survey data yet. An administrator needs to complete this step.'
            : 'The AI service cannot be reached right now. Please try again later.'}
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <Card>
          <CardHeader title="Your outlook" action={<Button onClick={() => run.mutate()} loading={run.isPending} disabled={!status.data?.available} icon={<BarChart3 className="h-4 w-4" />}>{latest ? 'Recalculate' : 'Calculate'}</Button>} />
          <CardBody>
            {run.isError && (
              <Alert tone={errorStatus(run.error) === 422 ? 'warning' : 'error'} className="mb-4">
                {errorMessage(run.error)}
                {errorStatus(run.error) === 422 && <ButtonLink to="/seeker/profile" size="sm" variant="outline" className="mt-3">Complete profile</ButtonLink>}
              </Alert>
            )}
            {!latest && !run.isError && <p className="py-8 text-center text-sm text-slate-500">No outlook calculated yet.</p>}
            {latest && (
              <div className="space-y-5">
                <p className="text-sm text-slate-600 dark:text-slate-400">Among people similar to you in the 2018 survey, the most common situation was:</p>
                <p className="text-2xl font-bold">{LABEL[latest.predictedStatus]}</p>
                <div className="space-y-3">
                  {(Object.keys(LABEL) as EmploymentPrediction[]).map((k) => {
                    const v = latest.probabilities[k] ?? 0;
                    return (
                      <div key={k}>
                        <div className="flex justify-between text-sm"><span>{LABEL[k]}</span><span className="font-medium">{Math.round(v * 100)}%</span></div>
                        <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div className={`h-full ${COLOR[k]}`} style={{ width: `${v * 100}%` }} /></div>
                      </div>
                    );
                  })}
                </div>
                <p className="text-xs text-slate-500">Model {latest.modelName} · version {latest.modelVersion} · {formatDateTime(latest.createdAt)}</p>
                {disclaimer && <p className="flex gap-1.5 text-xs text-slate-500"><Info className="mt-px h-3.5 w-3.5 shrink-0" />{disclaimer}</p>}
              </div>
            )}
          </CardBody>
        </Card>
        <Card className="self-start">
          <CardHeader title="What can I do with this?" />
          <CardBody className="space-y-3 text-sm text-slate-700 dark:text-slate-300">
            <p className="flex gap-2"><AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />Treat it as background on the labour market, not advice about your chances.</p>
            <p>Skills and training make a real difference that this model cannot see. Check your <a className="text-brand-700 underline dark:text-brand-300" href="/seeker/recommendations">recommended jobs</a> to see which skills employers are asking for.</p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
