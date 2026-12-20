import { HttpException, HttpStatus, Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppConfig } from '../../config/configuration';
import {
  MlMatchResponse,
  MlPredictionInput,
  MlPredictionResponse,
  MlProfileInput,
  MlVacancyInput,
} from './ml.types';

/**
 * HTTP client for the independent Python ML service. NestJS remains the
 * system of record; the ML service is stateless and never touches the DB.
 */
@Injectable()
export class MlClientService {
  private readonly logger = new Logger(MlClientService.name);
  private readonly cfg: AppConfig['ml'];

  constructor(config: ConfigService<AppConfig, true>) {
    this.cfg = config.get('ml', { infer: true });
  }

  calculateMatches(profile: MlProfileInput, vacancies: MlVacancyInput[]): Promise<MlMatchResponse> {
    return this.post<MlMatchResponse>('/api/v1/matching/calculate', { profile, vacancies });
  }

  predict(input: MlPredictionInput): Promise<MlPredictionResponse> {
    return this.post<MlPredictionResponse>('/api/v1/predictions/predict', input);
  }

  async health(): Promise<{ status: string; prediction_model_loaded: boolean } | null> {
    try {
      const res = await fetch(`${this.cfg.url}/health`, { signal: AbortSignal.timeout(3000) });
      return res.ok ? ((await res.json()) as { status: string; prediction_model_loaded: boolean }) : null;
    } catch {
      return null;
    }
  }

  private async post<T>(path: string, body: unknown): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${this.cfg.url}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': this.cfg.apiKey },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.cfg.timeoutMs),
      });
    } catch (err) {
      this.logger.warn(`ML service unreachable (${path}): ${(err as Error).message}`);
      throw new ServiceUnavailableException('The AI service is temporarily unavailable. Please try again later.');
    }
    if (!res.ok) {
      let detail = `ML service error (${res.status})`;
      try {
        const json = (await res.json()) as { detail?: unknown };
        if (typeof json.detail === 'string') detail = json.detail;
      } catch {
        /* ignore body parse errors */
      }
      this.logger.warn(`ML ${path} -> ${res.status}: ${detail}`);
      if (res.status === 503) throw new ServiceUnavailableException(detail);
      if (res.status === 422 || res.status === 400) throw new HttpException(detail, HttpStatus.UNPROCESSABLE_ENTITY);
      throw new ServiceUnavailableException('The AI service returned an error');
    }
    return (await res.json()) as T;
  }
}
