import { Brain, Lock, Scale, Target } from 'lucide-react';
import { ButtonLink } from '@/components/ui';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-extrabold tracking-tight">About Gambia Jobs</h1>
      <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">
        Gambia Jobs is an employment platform designed for the Gambian labour market. It connects job seekers in all eight local government areas with employers, and uses data to make job search easier — not to replace human judgement.
      </p>

      <div className="mt-12 grid gap-6 sm:grid-cols-2">
        {[
          { icon: Target, title: 'Inclusive by design', text: 'Profiles work for people with no formal education, madrassa education, vocational training, apprenticeships, informal work experience, and university degrees alike. A degree is never assumed.' },
          { icon: Brain, title: 'Transparent matching', text: 'Job recommendations combine skills, experience, location, category preferences and text similarity (TF-IDF). Every score comes with an explanation of matched and missing skills.' },
          { icon: Scale, title: 'People decide', text: 'Match scores describe similarity between a profile and a vacancy. They are not hiring probabilities, and the platform never rejects anyone automatically.' },
          { icon: Lock, title: 'Your data is protected', text: 'CVs and cover letters are stored privately and can only be opened by you and the employers you apply to. Employers are verified by our team before they can publish.' },
        ].map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <Icon className="h-6 w-6 text-brand-600" />
            <h2 className="mt-3 font-semibold">{title}</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-14 text-2xl font-bold">About the employment outlook</h2>
      <p className="mt-3 text-slate-600 dark:text-slate-300">
        Job seekers can see a statistical employment outlook based on the 2018 Gambia Labour Force Survey. It uses only age, sex, region and education level and shows how people with similar characteristics were distributed between employment, unemployment and being outside the labour force in 2018. It is context, not a forecast about any individual, and the labour market has changed since then.
      </p>

      <div className="mt-12 flex flex-wrap gap-3">
        <ButtonLink to="/register/job-seeker">Create a job seeker profile</ButtonLink>
        <ButtonLink to="/register/employer" variant="outline">
          Register as an employer
        </ButtonLink>
      </div>
    </div>
  );
}
