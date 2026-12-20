import { Injectable, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import { EmploymentStatusPrediction, Prisma } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MlClientService } from '../../integrations/ml/ml-client.service';
import { buildFeatures } from './prediction-features';

export const PREDICTION_DISCLAIMER =
  'This estimate comes from a statistical model trained on the 2018 Gambia Labour Force Survey. ' +
  'It describes patterns among people with similar characteristics in 2018, not your personal future, ' +
  'and labour-market conditions have changed since then. Use it as context only.';

@Injectable()
export class PredictionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ml: MlClientService,
  ) {}

  async predictForUser(userId: string) {
    const profile = await this.prisma.jobSeekerProfile.findUnique({
      where: { userId },
      select: { id: true, dateOfBirth: true, gender: true, region: true, highestEducationLevel: true },
    });
    if (!profile) throw new NotFoundException('Job seeker profile not found');

    const { features, missing } = buildFeatures(profile);
    if (!features) {
      throw new UnprocessableEntityException(`Complete your profile to get an estimate. Missing: ${missing.join(', ')}.`);
    }
    if (features.age < 15) throw new UnprocessableEntityException('Estimates are only available for people aged 15 and over');

    const result = await this.ml.predict({ ...features });
    const saved = await this.prisma.predictionHistory.create({
      data: {
        profileId: profile.id,
        predictedStatus: result.predicted_status as EmploymentStatusPrediction,
        probabilities: result.probabilities as Prisma.InputJsonValue,
        inputFeatures: features as unknown as Prisma.InputJsonValue,
        modelName: result.model_name,
        modelVersion: result.model_version,
      },
    });
    return {
      id: saved.id,
      predictedStatus: saved.predictedStatus,
      probabilities: result.probabilities,
      featuresUsed: features,
      modelName: result.model_name,
      modelVersion: result.model_version,
      createdAt: saved.createdAt,
      disclaimer: result.disclaimer || PREDICTION_DISCLAIMER,
    };
  }

  async history(userId: string) {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Job seeker profile not found');
    const items = await this.prisma.predictionHistory.findMany({
      where: { profileId: profile.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: { id: true, predictedStatus: true, probabilities: true, inputFeatures: true, modelName: true, modelVersion: true, createdAt: true },
    });
    return { disclaimer: PREDICTION_DISCLAIMER, items };
  }

  async status() {
    const health = await this.ml.health();
    return { available: !!health?.prediction_model_loaded, serviceReachable: !!health };
  }
}
