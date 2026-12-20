import { CallHandler, ExecutionContext, Injectable, NestInterceptor, StreamableFile } from '@nestjs/common';
import { map, Observable } from 'rxjs';
import { Paginated } from '../utils/paginated';

/**
 * Wraps every successful JSON response as `{ success: true, data, meta? }`.
 * File streams are passed through untouched.
 */
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(_context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((result) => {
        if (result instanceof StreamableFile) return result;
        if (result instanceof Paginated) {
          return { success: true, data: result.items, meta: result.meta };
        }
        return { success: true, data: result ?? null };
      }),
    );
  }
}
